import type { Manager, PreparedSendOperation, SendOperation } from '@cashu/coco-core';
import { toSats } from '../../utils/amount';
import { NutDropError } from './errors';
import { estimateRecipientFee, inputFee } from './fees';

/**
 * Pure Coco logic for preparing a gift send. No Expo imports, so it runs in
 * the app, in the on-device self-test, and in Node integration tests alike.
 */

export interface PreparedSend {
  operationId: string;
  mintUrl: string;
  /** What the recipient will net after claiming. Equals the amount the sender typed. */
  giftAmount: number;
  /** Face value of the token (gift + recipientFee). */
  tokenAmount: number;
  /** Padding so the recipient's claim fee is covered by the sender. */
  recipientFee: number;
  /** Sender's own swap fee to split proofs. From the SDK, never hardcoded. */
  sendFee: number;
  /** Total leaving the sender's spendable balance. */
  totalDeducted: number;
}

/** What a send operation means for a gift. */
export type SendOutcome = 'not_executed' | 'executing' | 'outstanding' | 'claimed' | 'reclaimed';

export function sendOutcome(op: Pick<SendOperation, 'state'>): SendOutcome {
  switch (op.state) {
    case 'init':
    case 'prepared':
      return 'not_executed';
    case 'executing':
      return 'executing';
    case 'pending':
      return 'outstanding';
    case 'finalized':
      return 'claimed';
    case 'rolling_back':
    case 'rolled_back':
      return 'reclaimed';
  }
}

/**
 * Input fee rate (ppk) of the mint's active sat keysets. `mint.addMint` is
 * idempotent and returns keysets, but re-syncs them over the network, so the
 * last good value is cached per session as a fallback for flaky connections.
 */
const feePpkCache = new Map<string, number>();
async function satFeePpk(coco: Manager, mintUrl: string): Promise<number> {
  try {
    const { keysets } = await coco.mint.addMint(mintUrl);
    const active = keysets.filter((k) => k.unit === 'sat' && k.active);
    const ppk = Math.max(0, ...active.map((k) => k.feePpk ?? 0));
    feePpkCache.set(mintUrl, ppk);
    return ppk;
  } catch (err) {
    const cached = feePpkCache.get(mintUrl);
    if (cached !== undefined) return cached;
    throw err;
  }
}

/** Number of proofs that will be in the token for a prepared send. */
function tokenProofCount(op: PreparedSendOperation): number {
  return op.needsSwap ? (op.outputData?.send.length ?? 0) : op.inputProofSecrets.length;
}

const MAX_PREPARE_ATTEMPTS = 3;

/**
 * Prepare a gift send where the SENDER covers the recipient's claim fee.
 * Reserves proofs; nothing leaves the wallet until execute.
 *
 * Coco 2.0.0 only applies `includeFees` on melt, not on send, so we pad the
 * token ourselves: token value − claim fee = gift amount. The padding is then
 * checked against the ACTUAL proof count of the prepared operation; on a
 * mismatch the reservation is cancelled and we re-prepare.
 */
export async function prepareGiftSend(
  coco: Manager,
  mintUrl: string,
  giftAmount: number,
  /** Lock the outputs to a public key (fundraiser donations). Only that key's owner can redeem. */
  lockToPubkey?: string,
): Promise<PreparedSend> {
  const feePpk = await satFeePpk(coco, mintUrl);
  let padding = estimateRecipientFee(giftAmount, feePpk);
  let chosen: PreparedSendOperation | null = null;

  for (let attempt = 0; attempt < MAX_PREPARE_ATTEMPTS; attempt++) {
    const op = await coco.ops.send.prepare({
      mintUrl,
      amount: giftAmount + padding,
      unit: 'sat',
      ...(lockToPubkey ? { target: { type: 'p2pk' as const, pubkey: lockToPubkey } } : {}),
    });
    const claimFee = inputFee(tokenProofCount(op), feePpk);
    if (claimFee === padding || (attempt === MAX_PREPARE_ATTEMPTS - 1 && claimFee < padding)) {
      chosen = op;
      break;
    }
    await coco.ops.send.cancel(op.id);
    padding = claimFee;
  }
  if (!chosen)
    throw new NutDropError('unknown', 'We could not work out the fees for this gift. Try a different amount.');

  const tokenAmount = toSats(chosen.amount);
  const sendFee = toSats(chosen.fee);
  return {
    operationId: chosen.id,
    mintUrl: chosen.mintUrl,
    giftAmount,
    tokenAmount,
    recipientFee: tokenAmount - giftAmount,
    sendFee,
    totalDeducted: tokenAmount + sendFee,
  };
}
