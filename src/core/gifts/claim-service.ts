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
    if (existing?.status === 'claiming') throw new NutDropError('in_progress', 'Your gift is already being processed.');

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
      const claimedAt = Date.now();
      await giftRepository.updateStatus(gift.id, 'claimed', { claimedAt });
      await giftRepository.addEvent(gift.id, 'claimed', { amount: netAmount });
      return { gift: { ...gift, amount: netAmount, status: 'claimed', claimedAt }, received: netAmount };
    } catch (err) {
      const error = toNutDropError(err);
      await giftRepository.updateStatus(gift.id, error.kind === 'network' ? 'unknown' : 'failed');
      await giftRepository.addEvent(gift.id, 'failed', { kind: error.kind });
      throw error;
    }
  },
};
