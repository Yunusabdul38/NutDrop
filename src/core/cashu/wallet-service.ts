import { DEFAULT_MINT_URL } from '../../config';
import { toSats } from '../../utils/amount';
import { getCoco } from './cashu-client';
import { toNutDropError } from './errors';

export interface WalletBalance {
  spendable: number;
  reserved: number;
  total: number;
}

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
   * invoice to show and a promise that settles when the sats are in the wallet.
   * On the testnut mint the invoice is paid automatically.
   */
  async createTopUp(amountSats: number): Promise<{ invoice: string; completed: Promise<void>; cancel: () => void }> {
    const coco = await getCoco();
    const mintUrl = DEFAULT_MINT_URL;
    try {
      const quote = await coco.quotes.mint.create({ mintUrl, amount: amountSats, method: 'bolt11' });
      const op = await coco.ops.mint.prepare({ quote, amount: amountSats });

      let offFinalized = () => {};
      let offFailed = () => {};
      const cancel = () => {
        offFinalized();
        offFailed();
      };
      const completed = new Promise<void>((resolve, reject) => {
        offFinalized = coco.on('mint-op:finalized', ({ operationId }) => {
          if (operationId !== op.id) return;
          cancel();
          resolve();
        });
        offFailed = coco.on('mint-op:failed', ({ operationId, operation }) => {
          if (operationId !== op.id) return;
          cancel();
          reject(toNutDropError(new Error(operation.error ?? 'Top up failed')));
        });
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
