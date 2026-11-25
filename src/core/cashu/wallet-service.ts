import { DEFAULT_MINT_URL } from '../../config';
import { toSats } from '../../utils/amount';
import { getCoco } from './cashu-client';
import { toNutDropError } from './errors';

export interface WalletBalance {
  spendable: number;
  reserved: number;
  total: number;
}

const TOP_UP_POLL_MS = 3_000;
const TOP_UP_MAX_WAIT_MS = 10 * 60_000;

export const walletService = {
  getMintUrl(): string {
    return DEFAULT_MINT_URL;
  },

  /** Balance across trusted mints, in sats. `reserved` = proofs held by in-flight sends. */
  async getBalance(): Promise<WalletBalance> {
    const coco = await getCoco();
    const snap = await coco.wallet.balances.total({ units: ['sat'], trustedOnly: true });
    return { spendable: toSats(snap.spendable), reserved: toSats(snap.reserved), total: toSats(snap.total) };
  },

  async isMintTrusted(mintUrl: string): Promise<boolean> {
    const coco = await getCoco();
    return coco.mint.isTrustedMint(mintUrl);
  },

  /** Requires explicit user consent in the UI before calling (spec §14.2). */
  async trustMint(mintUrl: string): Promise<void> {
    const coco = await getCoco();
    try {
      await coco.mint.addMint(mintUrl, { trusted: true });
    } catch (err) {
      throw toNutDropError(err);
    }
  },

  /**
   * Add funds through a Lightning invoice (bolt11 mint quote). Returns the
   * invoice to show and a promise that settles only when Coco reports the mint
   * operation finalized (proofs saved). On the testnut mint the invoice is
   * paid automatically.
   *
   * Two completion paths, whichever fires first:
   * - `mint-op:finalized` / `mint-op:failed` events from Coco's processor
   * - polling `ops.mint.checkPayment` (reconciles a paid quote immediately)
   * A hard deadline (quote expiry, max 10 min) guarantees it never hangs.
   */
  async createTopUp(amountSats: number): Promise<{ invoice: string; completed: Promise<void>; cancel: () => void }> {
    const coco = await getCoco();
    const mintUrl = DEFAULT_MINT_URL;
    try {
      const quote = await coco.quotes.mint.create({ mintUrl, amount: amountSats, method: 'bolt11' });
      const op = await coco.ops.mint.prepare({ quote, amount: amountSats });

      const expiryMs = quote.expiry ? quote.expiry * 1000 - Date.now() : Infinity;
      const deadlineMs = Math.max(30_000, Math.min(expiryMs, TOP_UP_MAX_WAIT_MS));
      let settled = false;
      let offFinalized = () => {};
      let offFailed = () => {};
      let pollTimer: ReturnType<typeof setTimeout> | undefined;
      let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
      const cancel = () => {
        settled = true;
        offFinalized();
        offFailed();
        clearTimeout(pollTimer);
        clearTimeout(deadlineTimer);
      };

      const completed = new Promise<void>((resolve, reject) => {
        const succeed = () => {
          if (settled) return;
          cancel();
          resolve();
        };
        const fail = (reason: string) => {
          if (settled) return;
          cancel();
          reject(toNutDropError(new Error(reason)));
        };

        offFinalized = coco.on('mint-op:finalized', ({ operationId }) => {
          if (operationId === op.id) succeed();
        });
        offFailed = coco.on('mint-op:failed', ({ operationId, operation }) => {
          if (operationId === op.id) fail(operation.error ?? 'Top up failed');
        });

        const poll = async () => {
          if (settled) return;
          try {
            await coco.ops.mint.checkPayment(op.id);
            const current = await coco.ops.mint.get(op.id);
            if (current?.state === 'finalized') return succeed();
            if (current?.state === 'failed') return fail(current.error ?? 'Top up failed');
          } catch {
            // Transient network error: keep polling until the deadline.
          }
          if (!settled) pollTimer = setTimeout(poll, TOP_UP_POLL_MS);
        };
        pollTimer = setTimeout(poll, 1_000);
        deadlineTimer = setTimeout(() => fail('Timed out waiting for the payment. No sats were added.'), deadlineMs);
      });
      return { invoice: op.request, completed, cancel };
    } catch (err) {
      throw toNutDropError(err);
    }
  },

  /** Subscribe to anything that can change the balance. Returns an unsubscribe fn. */
  async onBalanceChanged(cb: () => void): Promise<() => void> {
    const coco = await getCoco();
    const offs = [
      coco.on('proofs:saved', cb),
      coco.on('proofs:state-changed', cb),
      coco.on('proofs:reserved', cb),
      coco.on('proofs:released', cb),
      coco.on('proofs:deleted', cb),
    ];
    return () => offs.forEach((off) => off());
  },
};
