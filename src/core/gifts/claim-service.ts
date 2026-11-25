import type { Gift, GiftPresentation } from '../../types/gift';
import { receiveService, type PreparedReceive } from '../cashu/receive-service';
import { NutDropError, toNutDropError } from '../cashu/errors';
import { giftRepository } from '../storage/gift-repository';

/** Deterministic local id so opening the same link twice can't double-process it. */
const receivedId = (linkGiftId: string) => `rcv-${linkGiftId}`;

export const claimService = {
  /** Has this device already claimed (or started claiming) this gift link? */
  async getLocalClaim(linkGiftId: string): Promise<Gift | null> {
    return giftRepository.get(receivedId(linkGiftId));
  },

  /** Throws NutDropError('untrusted_mint') when the user must approve the mint first. */
  async prepareClaim(token: string): Promise<PreparedReceive> {
    return receiveService.prepare(token);
  },

  async cancelClaim(prepared: PreparedReceive): Promise<void> {
    await receiveService.cancel(prepared.operationId);
  },

  /**
   * Resume an interrupted claim of this link (network drop or app kill during
   * execute). The mint may already have swapped the proofs, so starting a
   * fresh receive would wrongly report "already claimed". Returns the result
   * if the earlier attempt actually succeeded, or null if a new claim is needed.
   * Throws in_progress if the earlier attempt is still unresolved.
   */
  async resumePendingClaim(linkGiftId: string): Promise<{ gift: Gift; received: number } | null> {
    const existing = await this.getLocalClaim(linkGiftId);
    if (!existing || (existing.status !== 'claiming' && existing.status !== 'unknown')) return null;
    let res: Awaited<ReturnType<typeof receiveService.refresh>>;
    try {
      res = await receiveService.refresh(existing.tokenReference);
    } catch (err) {
      throw toNutDropError(err);
    }
    if (res.state === 'finalized') return markClaimed(existing, res.netAmount);
    if (res.state === 'failed') {
      await giftRepository.updateStatus(existing.id, 'failed');
      return null;
    }
    throw new NutDropError('in_progress', 'Your gift is still being confirmed. Try again in a moment.');
  },

  /**
   * Execute the Cashu receive and record the gift. Only reports success when
   * Coco says the receive finalized — never because the button was tapped.
   */
  async claimGift(
    linkGiftId: string,
    prepared: PreparedReceive,
    presentation: GiftPresentation,
  ): Promise<{ gift: Gift; received: number }> {
    const existing = await this.getLocalClaim(linkGiftId);
    if (existing?.status === 'claimed') throw new NutDropError('already_spent', 'You already claimed this gift.');
    if (existing?.status === 'claiming' || existing?.status === 'unknown') {
      // Never start a second receive while an earlier one may have succeeded.
      const resumed = await this.resumePendingClaim(linkGiftId);
      if (resumed) {
        await receiveService.cancel(prepared.operationId);
        return resumed;
      }
    }

    const now = Date.now();
    const gift: Gift = {
      id: receivedId(linkGiftId),
      direction: 'received',
      amount: prepared.netAmount,
      unit: 'sat',
      ...presentation,
      mintUrl: prepared.mintUrl,
      status: 'claiming',
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      tokenReference: prepared.operationId,
    };
    await giftRepository.upsert(gift);
    await giftRepository.addEvent(gift.id, 'claim_started');

    try {
      const { netAmount } = await receiveService.execute(prepared.operationId);
      return markClaimed(gift, netAmount);
    } catch (err) {
      const error = toNutDropError(err);
      if (error.kind === 'network' || error.kind === 'mint_unavailable' || error.kind === 'unknown') {
        // The swap may have gone through before the connection dropped: ask Coco.
        for (const delayMs of [1500, 4000]) {
          await new Promise((r) => setTimeout(r, delayMs));
          try {
            const res = await receiveService.refresh(prepared.operationId);
            if (res.state === 'finalized') return markClaimed(gift, res.netAmount);
            if (res.state === 'failed') break;
          } catch {
            // still offline; try again / fall through
          }
        }
      }
      await giftRepository.updateStatus(gift.id, error.kind === 'network' ? 'unknown' : 'failed');
      await giftRepository.addEvent(gift.id, 'failed', { kind: error.kind });
      throw error;
    }
  },
};

async function markClaimed(gift: Gift, netAmount: number): Promise<{ gift: Gift; received: number }> {
  const claimedAt = Date.now();
  await giftRepository.updateStatus(gift.id, 'claimed', { claimedAt });
  await giftRepository.addEvent(gift.id, 'claimed', { amount: netAmount });
  return { gift: { ...gift, amount: netAmount, status: 'claimed', claimedAt }, received: netAmount };
}
