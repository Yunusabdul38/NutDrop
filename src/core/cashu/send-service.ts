import { getCoco } from './cashu-client';
import { NutDropError, friendlyMessage, toNutDropError } from './errors';
import type { SendOperation } from '@cashu/coco-core';
import { prepareGiftSend, sendOutcome, type PreparedSend, type SendOutcome } from './gift-send';

export { prepareGiftSend, sendOutcome, type PreparedSend, type SendOutcome };

export const sendService = {
  /** Prepare a gift on the user's wallet. See prepareGiftSend. */
  async prepare(mintUrl: string, giftAmount: number, lockToPubkey?: string): Promise<PreparedSend> {
    const coco = await getCoco();
    try {
      return await prepareGiftSend(coco, mintUrl, giftAmount, lockToPubkey);
    } catch (err) {
      const e = toNutDropError(err);
      if (/not sufficient|insufficient/i.test(e.detail ?? '')) {
        throw new NutDropError(
          'insufficient_funds',
          `${friendlyMessage.insufficient_funds} Fees need a few extra sats.`,
          e.detail,
        );
      }
      throw e;
    }
  },

  /** Release reserved proofs for a prepared send the user backed out of. */
  async cancel(operationId: string): Promise<void> {
    const coco = await getCoco();
    try {
      await coco.ops.send.cancel(operationId);
    } catch {
      // Already executed or already cancelled; recovery handles the rest.
    }
  },

  /** Execute after explicit user confirmation. Returns the encoded bearer token. */
  async execute(operationId: string, memo?: string): Promise<string> {
    const coco = await getCoco();
    try {
      const { token } = await coco.ops.send.execute(operationId, memo ? { memo } : undefined);
      // No DLEQ proofs: the recipient swaps immediately, and they triple the link (and QR) size.
      return coco.wallet.encodeToken(token, { removeDleq: true });
    } catch (err) {
      throw toNutDropError(err);
    }
  },

  /** Rebuild the token for an outstanding send (e.g. "share again"). */
  async getToken(operationId: string): Promise<string | null> {
    const coco = await getCoco();
    const op = await coco.ops.send.get(operationId);
    if (!op || !('token' in op) || !op.token) return null;
    return coco.wallet.encodeToken(op.token, { removeDleq: true });
  },

  async getOutcome(operationId: string, { refresh = false } = {}): Promise<SendOutcome | null> {
    const coco = await getCoco();
    const op = refresh ? await coco.ops.send.refresh(operationId) : await coco.ops.send.get(operationId);
    return op ? sendOutcome(op) : null;
  },

  /**
   * Take an unclaimed gift back. Safe by construction: the mint swaps the gift
   * proofs back to the sender only if they are still unspent. If the recipient
   * claimed first, this fails and the gift stays claimed.
   */
  async reclaim(operationId: string): Promise<void> {
    const coco = await getCoco();
    try {
      await coco.ops.send.reclaim(operationId);
    } catch (err) {
      throw toNutDropError(err);
    }
  },

  async onSendStateChanged(cb: (operationId: string, outcome: SendOutcome) => void): Promise<() => void> {
    const coco = await getCoco();
    const handler = ({ operationId, operation }: { operationId: string; operation: SendOperation }) =>
      cb(operationId, sendOutcome(operation));
    const offs = [coco.on('send:finalized', handler), coco.on('send:rolled-back', handler)];
    return () => offs.forEach((off) => off());
  },
};
