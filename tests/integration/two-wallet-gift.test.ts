/**
 * Real end-to-end Cashu gift between SEPARATE wallets against a live test mint
 * (fake Lightning: invoices auto-pay). Uses the app's own prepareGiftSend
 * (sender covers the recipient's claim fee) and gift-link encoding.
 *
 * Run: npm run test:integration   (needs network)
 */
import { getTokenMetadata, initializeCoco, MemoryRepositories, type Manager } from '@cashu/coco-core';
import { afterAll, describe, expect, it } from 'vitest';
import { prepareGiftSend } from '../../src/core/cashu/gift-send';
import { buildGiftUrl, displayGiftAmount, parseGiftUrl } from '../../src/core/gifts/gift-link-service';

const MINT = process.env.EXPO_PUBLIC_DEFAULT_MINT_URL ?? 'https://testnut.cashu.space';

async function newWallet(): Promise<Manager> {
  const seed = crypto.getRandomValues(new Uint8Array(64));
  const coco = await initializeCoco({ repo: new MemoryRepositories(), seedGetter: async () => seed });
  await coco.mint.addMint(MINT, { trusted: true });
  return coco;
}

async function fund(coco: Manager, amount: number) {
  const quote = await coco.quotes.mint.create({ mintUrl: MINT, amount, method: 'bolt11' });
  const op = await coco.ops.mint.prepare({ quote, amount });
  await new Promise<void>((resolve, reject) => {
    let offOk: () => void = () => {};
    let offFail: () => void = () => {};
    const done = () => {
      offOk();
      offFail();
    };
    offOk = coco.on('mint-op:finalized', ({ operationId }) => {
      if (operationId !== op.id) return;
      done();
      resolve();
    });
    offFail = coco.on('mint-op:failed', ({ operationId, operation }) => {
      if (operationId !== op.id) return;
      done();
      reject(new Error(operation.error ?? 'mint failed'));
    });
    coco.ops.mint.execute(op.id).catch(() => {});
  });
}

const spendable = async (coco: Manager) =>
  (await coco.wallet.balances.total({ units: ['sat'], trustedOnly: true })).spendable.toNumber();

async function claim(coco: Manager, token: string) {
  const prepared = await coco.ops.receive.prepare({ token });
  return coco.ops.receive.execute(prepared.id);
}

describe('two-wallet gift (live test mint)', () => {
  const wallets: Manager[] = [];
  afterAll(async () => {
    await Promise.allSettled(wallets.map((w) => w.dispose()));
  });

  it('recipient nets exactly the gift; sender pays gift + all fees; double claim fails', async () => {
    const alice = await newWallet();
    const bob = await newWallet();
    const carol = await newWallet();
    wallets.push(alice, bob, carol);

    await fund(alice, 100);
    expect(await spendable(alice)).toBe(100);

    // Sender
    const gift = 21;
    const prepared = await prepareGiftSend(alice, MINT, gift);
    expect(prepared.giftAmount).toBe(gift);
    expect(prepared.tokenAmount).toBe(gift + prepared.recipientFee);
    const { token } = await alice.ops.send.execute(prepared.operationId, { memo: 'NutDrop gift 🎁' });
    const encoded = alice.wallet.encodeToken(token);
    expect(await spendable(alice)).toBe(100 - prepared.totalDeducted);

    const url = buildGiftUrl('testgift1', {
      token: encoded,
      presentation: { theme: 'birthday', senderName: 'Alice', message: 'Happy birthday!' },
      giftAmount: gift,
    });
    expect(url.split('#')[0]).not.toContain('cashu');

    // Recipient
    const parsed = parseGiftUrl(url)!;
    const meta = getTokenMetadata(parsed.token!);
    expect(displayGiftAmount(meta.amount.toNumber(), parsed.giftAmount)).toBe(gift);

    const done = await claim(bob, parsed.token!);
    expect(done.state).toBe('finalized');
    expect(await spendable(bob)).toBe(gift); // EXACT: sender covered the claim fee

    // Sender sees it claimed (NUT-07)
    expect((await alice.ops.send.refresh(prepared.operationId)).state).toBe('finalized');

    // Double claim rejected, nothing credited
    await expect(claim(carol, parsed.token!)).rejects.toThrow();
    expect(await spendable(carol)).toBe(0);
  }, 120_000);

  it('an unclaimed gift can be taken back by the sender', async () => {
    const alice = await newWallet();
    wallets.push(alice);
    await fund(alice, 50);
    const prepared = await prepareGiftSend(alice, MINT, 10);
    await alice.ops.send.execute(prepared.operationId);
    await alice.ops.send.reclaim(prepared.operationId);
    expect((await alice.ops.send.get(prepared.operationId))?.state).toBe('rolled_back');
    // Only fees are lost: the send swap plus the reclaim swap.
    expect(await spendable(alice)).toBeGreaterThanOrEqual(50 - prepared.sendFee - 2);
  }, 120_000);

  it('cancelling a prepared gift releases every reserved sat', async () => {
    const alice = await newWallet();
    wallets.push(alice);
    await fund(alice, 30);
    const prepared = await prepareGiftSend(alice, MINT, 10);
    await alice.ops.send.cancel(prepared.operationId);
    expect(await spendable(alice)).toBe(30);
  }, 120_000);

  it('restoring from the same seed recovers the ecash (NUT-09/NUT-13)', async () => {
    const seed = crypto.getRandomValues(new Uint8Array(64));
    const original = await initializeCoco({ repo: new MemoryRepositories(), seedGetter: async () => seed });
    wallets.push(original);
    await original.mint.addMint(MINT, { trusted: true });
    await fund(original, 64);
    // Spend some so restore must find both change and remaining proofs.
    const p = await prepareGiftSend(original, MINT, 10);
    await original.ops.send.execute(p.operationId);
    const expected = await spendable(original);

    // "New phone": empty storage, same seed.
    const restored = await initializeCoco({ repo: new MemoryRepositories(), seedGetter: async () => seed });
    wallets.push(restored);
    await restored.mint.addMint(MINT, { trusted: true });
    expect(await spendable(restored)).toBe(0);
    await restored.wallet.restore(MINT);
    // Gift proofs are derived from the same seed (NUT-13), so restore (NUT-09)
    // also finds the still-unclaimed gift: it reappears in the balance.
    expect(await spendable(restored)).toBe(expected + p.tokenAmount);
  }, 180_000);
});

