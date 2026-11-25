import { getTokenMetadata } from '@cashu/coco-core';
import { toSats } from '../../utils/amount';
import { getCoco } from './cashu-client';
import { NutDropError, friendlyMessage, toNutDropError } from './errors';

export interface TokenInfo {
  mintUrl: string;
  amount: number;
  unit: string;
}

export interface PreparedReceive {
  operationId: string;
  mintUrl: string;
  amount: number;
  fee: number;
  /** What actually lands in the wallet. */
  netAmount: number;
}

/**
 * Read mint, amount and unit from a token without touching the network or
 * the wallet. The amount comes from the token's proofs, so it cannot be faked
 * by editing gift-link metadata.
 */
export function inspectToken(token: string): TokenInfo {
  try {
    const meta = getTokenMetadata(token);
    return { mintUrl: meta.mint, amount: toSats(meta.amount), unit: meta.unit };
  } catch {
    throw new NutDropError('invalid_token', friendlyMessage.invalid_token);
  }
}

export const receiveService = {
  inspectToken,

  async prepare(token: string): Promise<PreparedReceive> {
    const info = inspectToken(token);
    if (info.unit !== 'sat') throw new NutDropError('wrong_unit', friendlyMessage.wrong_unit);
    const coco = await getCoco();
    if (!(await coco.mint.isTrustedMint(info.mintUrl))) {
      throw new NutDropError('untrusted_mint', friendlyMessage.untrusted_mint);
    }
    try {
      const op = await coco.ops.receive.prepare({ token });
      const amount = toSats(op.amount);
      const fee = toSats(op.fee);
      return { operationId: op.id, mintUrl: op.mintUrl, amount, fee, netAmount: amount - fee };
    } catch (err) {
      throw toNutDropError(err);
    }
  },

  /** Only resolves when Coco reports the receive finalized (proofs saved). */
  async execute(operationId: string): Promise<{ netAmount: number }> {
    const coco = await getCoco();
    try {
      const op = await coco.ops.receive.execute(operationId);
      if (op.state !== 'finalized') throw new Error('Receive did not finalize');
      return { netAmount: toSats(op.amount) - toSats(op.fee) };
    } catch (err) {
      throw toNutDropError(err);
    }
  },

  /**
   * Re-check a receive operation. Coco actively recovers an `executing` op
   * (the mint may have swapped the proofs before the connection dropped).
   */
  async refresh(operationId: string): Promise<{ state: 'finalized' | 'failed' | 'pending'; netAmount: number }> {
    const coco = await getCoco();
    const op = await coco.ops.receive.refresh(operationId);
    const netAmount = 'fee' in op ? toSats(op.amount) - toSats(op.fee) : toSats(op.amount);
    if (op.state === 'finalized') return { state: 'finalized', netAmount };
    if (op.state === 'rolled_back') return { state: 'failed', netAmount };
    return { state: 'pending', netAmount };
  },

  async cancel(operationId: string): Promise<void> {
    const coco = await getCoco();
    try {
      await coco.ops.receive.cancel(operationId, 'user_cancelled');
    } catch {
      // Not cancellable anymore; nothing to do.
    }
  },
};
