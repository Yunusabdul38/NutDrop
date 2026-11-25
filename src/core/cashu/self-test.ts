import { getTokenMetadata, type Manager } from '@cashu/coco-core';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { DEFAULT_MINT_URL } from '../../config';
import { buildGiftUrl, parseGiftUrl } from '../gifts/gift-link-service';
import { secureStorage } from '../security/secure-storage';
import { createCocoManager } from './coco-factory';
import { prepareGiftSend } from './gift-send';

/**
 * DEV-ONLY on-device integration check (Milestone 1).
 *
 * Proves, inside the Expo dev build on Hermes, that Coco + the Expo SQLite
 * adapter + SecureStore seeds can do a real send/receive of test ecash between
 * TWO SEPARATE wallet instances (separate DB files, separate seeds).
 * Never prints tokens or seeds.
 */

export type StepStatus = 'ok' | 'fail' | 'info';
export interface StepResult {
  step: string;
  status: StepStatus;
  detail?: string;
  ms?: number;
}

const GIFT_AMOUNT = 21;
const FUND_AMOUNT = 100;

export async function testSeed(name: string): Promise<() => Promise<Uint8Array>> {
  const key = `nutdrop.selftest.${name}.seed`;
  let hex = await secureStorage.get(key);
  if (!hex) {
    const seed = new Uint8Array(64);
    globalThis.crypto.getRandomValues(seed);
    hex = bytesToHex(seed);
    await secureStorage.set(key, hex);
  }
  const seed = hexToBytes(hex);
  return async () => seed;
}

export const spendable = async (m: Manager) =>
  (await m.wallet.balances.total({ units: ['sat'], trustedOnly: true })).spendable.toNumber();

export function waitForMint(m: Manager, opId: string, timeoutMs = 60_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      offOk();
      offFail();
      reject(new Error('Timed out waiting for mint operation'));
    }, timeoutMs);
    const offOk = m.on('mint-op:finalized', ({ operationId }) => {
      if (operationId !== opId) return;
      clearTimeout(timer);
      offOk();
      offFail();
      resolve();
    });
    const offFail = m.on('mint-op:failed', ({ operationId, operation }) => {
      if (operationId !== opId) return;
      clearTimeout(timer);
      offOk();
      offFail();
      reject(new Error(operation.error ?? 'Mint operation failed'));
    });
    m.ops.mint.execute(opId).catch(() => {});
  });
}

export async function runCashuSelfTest(report: (r: StepResult) => void): Promise<boolean> {
  const mintUrl = DEFAULT_MINT_URL;
  let sender: Manager | null = null;
  let recipient: Manager | null = null;

  const step = async <T>(name: string, fn: () => Promise<T>, describe?: (v: T) => string): Promise<T> => {
    const t = Date.now();
    try {
      const v = await fn();
      report({ step: name, status: 'ok', detail: describe?.(v), ms: Date.now() - t });
      return v;
    } catch (err) {
      const e = err as { name?: string; code?: number; message?: string };
      report({
        step: name,
        status: 'fail',
        detail: `${e.name ?? 'Error'}${e.code ? ` (${e.code})` : ''}: ${(e.message ?? String(err)).slice(0, 200)}`,
        ms: Date.now() - t,
      });
      throw err;
    }
  };

  try {
    report({ step: `Mint: ${mintUrl}`, status: 'info' });

    sender = await step('Init sender wallet (SQLite + SecureStore seed)', async () =>
      createCocoManager({ dbName: 'selftest-sender.db', seedGetter: await testSeed('sender') }),
    );
    recipient = await step('Init recipient wallet (separate DB + seed)', async () =>
      createCocoManager({ dbName: 'selftest-recipient.db', seedGetter: await testSeed('recipient') }),
    );

    await step(
      'Sender trusts mint',
      () => sender!.mint.addMint(mintUrl, { trusted: true }),
      () => 'keysets loaded',
    );
    await step('Recipient trusts mint', () => recipient!.mint.addMint(mintUrl, { trusted: true }));

    const startSender = await spendable(sender);
    const startRecipient = await spendable(recipient);
    report({ step: `Start balances — sender ${startSender}, recipient ${startRecipient}`, status: 'info' });

    if (startSender < GIFT_AMOUNT + 5) {
      await step(
        `Fund sender with ${FUND_AMOUNT} test sats (bolt11 quote)`,
        async () => {
          const quote = await sender!.quotes.mint.create({ mintUrl, amount: FUND_AMOUNT, method: 'bolt11' });
          const op = await sender!.ops.mint.prepare({ quote, amount: FUND_AMOUNT });
          await waitForMint(sender!, op.id);
          return spendable(sender!);
        },
        (b) => `sender spendable ${b}`,
      );
    }
    const beforeSend = await spendable(sender);

    const prepared = await step(
      `Prepare ${GIFT_AMOUNT}-sat gift (sender covers claim fee)`,
      () => prepareGiftSend(sender!, mintUrl, GIFT_AMOUNT),
      (p) => `token ${p.tokenAmount}, send fee ${p.sendFee}, recipient fee covered ${p.recipientFee}`,
    );

    const token = await step(
      'Execute send → token',
      async () => {
        const { token: t, operation } = await sender!.ops.send.execute(prepared.operationId, {
          memo: 'NutDrop self-test',
        });
        if (operation.state !== 'pending') throw new Error(`unexpected state ${operation.state}`);
        return sender!.wallet.encodeToken(t);
      },
      (t) => `token created (${t.length} chars, not shown)`,
    );

    await step(
      'Sender balance reduced by gift + all fees',
      async () => {
        const after = await spendable(sender!);
        const expected = beforeSend - prepared.totalDeducted;
        if (after !== expected) throw new Error(`expected ${expected}, got ${after}`);
        return after;
      },
      (b) => `sender spendable ${b}`,
    );

    const parsed = await step('Gift link round-trip (token only in #fragment)', async () => {
      const url = buildGiftUrl('selftest01', {
        token,
        presentation: { theme: 'birthday', senderName: 'Self test' },
        giftAmount: prepared.giftAmount,
      });
      if (url.split('#')[0].includes('cashu')) throw new Error('token leaked into path');
      const p = parseGiftUrl(url);
      if (!p || p.token !== token) throw new Error('round-trip mismatch');
      return p;
    });

    await step(
      'Token metadata (amount from proofs)',
      async () => {
        const meta = getTokenMetadata(parsed.token!);
        if (meta.amount.toNumber() !== prepared.tokenAmount) throw new Error(`amount ${meta.amount.toNumber()}`);
        return meta;
      },
      (m) => `${m.amount.toNumber()} ${m.unit} (gift ${GIFT_AMOUNT} + covered fee)`,
    );

    const recvPrepared = await step(
      'Recipient prepares receive',
      () => recipient!.ops.receive.prepare({ token: parsed.token! }),
      (r) => `fee ${r.fee.toNumber()} sat`,
    );

    await step(
      'Recipient executes receive',
      async () => {
        const op = await recipient!.ops.receive.execute(recvPrepared.id);
        if (op.state !== 'finalized') throw new Error(`state ${op.state}`);
        return op;
      },
      (op) => `finalized, +${op.amount.toNumber() - op.fee.toNumber()} sats`,
    );

    await step(
      `Recipient nets EXACTLY ${GIFT_AMOUNT} sats`,
      async () => {
        const after = await spendable(recipient!);
        const expected = startRecipient + GIFT_AMOUNT;
        if (after !== expected) throw new Error(`expected ${expected}, got ${after}`);
        return after;
      },
      (b) => `recipient spendable ${b}`,
    );

    await step('Sender sees gift claimed (NUT-07 refresh)', async () => {
      const op = await sender!.ops.send.refresh(prepared.operationId);
      if (op.state !== 'finalized') throw new Error(`state ${op.state}`);
      return op.state;
    });

    await step(
      'Double claim is rejected',
      async () => {
        try {
          const again = await recipient!.ops.receive.prepare({ token: parsed.token! });
          await recipient!.ops.receive.execute(again.id);
        } catch (err) {
          return (err as { code?: number }).code;
        }
        throw new Error('second claim succeeded');
      },
      (code) => `rejected${code ? ` (code ${code})` : ''}`,
    );

    await step(
      'Persistence: reopen sender wallet from SQLite',
      async () => {
        const before = await spendable(sender!);
        await sender!.dispose();
        sender = await createCocoManager({ dbName: 'selftest-sender.db', seedGetter: await testSeed('sender') });
        const after = await spendable(sender);
        if (after !== before) throw new Error(`before ${before}, after reopen ${after}`);
        return after;
      },
      (b) => `balance survived restart (${b})`,
    );

    report({ step: 'ALL CHECKS PASSED', status: 'ok' });
    return true;
  } catch {
    report({ step: 'Self-test stopped at the failure above', status: 'fail' });
    return false;
  } finally {
    await Promise.allSettled([sender?.dispose(), recipient?.dispose()]);
  }
}
