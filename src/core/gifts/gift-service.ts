import type { Gift, GiftPresentation, GiftStatus } from '../../types/gift';
import { randomId } from '../../utils/id';
import { sendService, type PreparedSend, type SendOutcome } from '../cashu/send-service';
import { NutDropError, toNutDropError } from '../cashu/errors';
import { log } from '../security/secret-redaction';
import { giftRepository } from '../storage/gift-repository';
import { buildGiftUrl } from './gift-link-service';
import { lockToken, type LockMode } from './gift-lock';
import { sanitizePresentation } from './gift-validation';

export interface CreateGiftOptions {
  delivery?: 'link' | 'email' | 'giveaway' | 'fundraiser';
  fundraiserId?: string;
  recipientEmail?: string;
  /** Lock behind a secret answer. The answer is used once to encrypt and never stored. */
  lock?: { answer: string; hint?: string; mode: LockMode };
}

let lastRefresh = 0;

const OPEN_STATUSES: GiftStatus[] = ['preparing', 'ready', 'shared', 'unknown'];

function statusFromOutcome(current: GiftStatus, outcome: SendOutcome | null): GiftStatus {
  switch (outcome) {
    case null:
      return 'unknown';
    case 'not_executed':
      return 'failed';
    case 'executing':
      return 'unknown';
    case 'outstanding':
      return current === 'shared' ? 'shared' : 'ready';
    case 'claimed':
      return 'claimed';
    case 'reclaimed':
      return 'reclaimed';
  }
}

export const giftService = {
  /**
   * Execute a prepared send and record the gift.
   *
   * The gift row is written as `preparing` BEFORE the Cashu send executes, so
   * an app kill mid-execution leaves a record that startup reconciliation can
   * resolve against Coco's persisted operation. It only becomes `ready` once
   * the SDK returned a token.
   */
  async createGift(
    prepared: PreparedSend,
    input: GiftPresentation,
    options: CreateGiftOptions = {},
  ): Promise<{ gift: Gift; url: string }> {
    const presentation = sanitizePresentation(input);
    const now = Date.now();
    const gift: Gift = {
      id: randomId(12),
      direction: 'sent',
      amount: prepared.giftAmount, // what the recipient nets; sender covered the claim fee
      unit: 'sat',
      ...presentation,
      mintUrl: prepared.mintUrl,
      status: 'preparing',
      createdAt: now,
      updatedAt: now,
      tokenReference: prepared.operationId,
      delivery: options.delivery ?? 'link',
      recipientEmail: options.recipientEmail?.trim() || undefined,
      fundraiserId: options.fundraiserId,
    };
    await giftRepository.upsert(gift);
    await giftRepository.addEvent(gift.id, 'created', {
      amount: gift.amount,
      sendFee: prepared.sendFee,
      recipientFee: prepared.recipientFee,
    });

    let token: string;
    try {
      token = await sendService.execute(prepared.operationId); // no memo: the card carries the message
    } catch (err) {
      const error = toNutDropError(err);
      const outcome = await sendService.getOutcome(prepared.operationId).catch(() => null);
      const status = statusFromOutcome('preparing', outcome);
      if (outcome === 'not_executed') await sendService.cancel(prepared.operationId);
      await giftRepository.updateStatus(gift.id, status);
      await giftRepository.addEvent(gift.id, 'failed', { kind: error.kind });
      log.warn('Gift creation failed', error.detail);
      throw error;
    }

    // Code-locked gifts: encrypt the token with the answer. Only the ciphertext is kept.
    const lock = options.lock
      ? await lockToken(token, options.lock.answer, { mode: options.lock.mode, hint: options.lock.hint })
      : undefined;
    const ready: Gift = { ...gift, status: 'ready', updatedAt: Date.now(), lock };
    await giftRepository.upsert(ready);
    const url = buildGiftUrl(
      gift.id,
      lock ? { lock, presentation, giftAmount: gift.amount } : { token, presentation, giftAmount: gift.amount },
    );
    return { gift: ready, url };
  },

  async getGift(id: string): Promise<Gift | null> {
    return giftRepository.get(id);
  },

  async getGiftHistory(): Promise<Gift[]> {
    return giftRepository.list();
  },

  /** Rebuild the share URL from the token Coco persisted on the send operation. */
  async getShareUrl(gift: Gift): Promise<string> {
    if (gift.direction !== 'sent') throw new NutDropError('invalid_token', 'Only sent gifts can be shared.');
    const { theme, senderName, recipientName, message } = gift;
    const presentation = { theme, senderName, recipientName, message };
    // Locked gifts are shared from the stored ciphertext; the answer is never needed again.
    if (gift.lock) return buildGiftUrl(gift.id, { lock: gift.lock, presentation, giftAmount: gift.amount });
    const token = await sendService.getToken(gift.tokenReference);
    if (!token) throw new NutDropError('invalid_token', 'This gift is no longer available to share.');
    return buildGiftUrl(gift.id, { token, presentation, giftAmount: gift.amount });
  },

  async markShared(gift: Gift): Promise<void> {
    if (gift.status === 'ready') {
      await giftRepository.updateStatus(gift.id, 'shared');
      await giftRepository.addEvent(gift.id, 'shared');
    }
  },

  /** Ask the mint for the current state (NUT-07). Falls back to `unknown` when unreachable. */
  async checkGiftStatus(gift: Gift): Promise<GiftStatus> {
    if (gift.direction !== 'sent') return gift.status;
    let outcome: SendOutcome | null;
    try {
      outcome = await sendService.getOutcome(gift.tokenReference, { refresh: true });
    } catch {
      return 'unknown';
    }
    const status = statusFromOutcome(gift.status, outcome);
    if (status !== gift.status) {
      await giftRepository.updateStatus(gift.id, status, status === 'claimed' ? { claimedAt: Date.now() } : undefined);
      await giftRepository.addEvent(gift.id, 'status_changed', { from: gift.status, to: status });
    }
    return status;
  },

  /**
   * Ask the mint about every gift still waiting to be opened, so claimed
   * gifts and giveaways show as used up. Throttled; safe to call on screen focus.
   */
  async refreshOpenGifts(): Promise<boolean> {
    if (Date.now() - lastRefresh < 15_000) return false;
    lastRefresh = Date.now();
    const gifts = await giftRepository.list('sent');
    const due = gifts.filter((g) => ['ready', 'shared', 'unknown'].includes(g.status) && g.delivery !== 'fundraiser');
    let changed = false;
    for (const g of due.slice(0, 25)) {
      const before = g.status;
      await this.checkGiftStatus(g).catch(() => null);
      const after = await giftRepository.get(g.id);
      if (after && after.status !== before) changed = true;
    }
    return changed;
  },

  async reclaimGift(gift: Gift): Promise<void> {
    await sendService.reclaim(gift.tokenReference);
    await giftRepository.updateStatus(gift.id, 'reclaimed');
    await giftRepository.addEvent(gift.id, 'reclaimed');
  },

  /** Startup: resolve gifts left mid-flight using Coco's persisted operation state (no network). */
  async reconcile(): Promise<void> {
    const gifts = await giftRepository.list('sent');
    for (const gift of gifts.filter((g) => OPEN_STATUSES.includes(g.status))) {
      const outcome = await sendService.getOutcome(gift.tokenReference).catch(() => null);
      const status = statusFromOutcome(gift.status, outcome);
      if (status !== gift.status) await giftRepository.updateStatus(gift.id, status);
    }
  },

  /** Keep local status in sync when the proof-state watcher sees a gift claimed. */
  async watch(onChange: () => void): Promise<() => void> {
    return sendService.onSendStateChanged(async (operationId, outcome) => {
      const gift = await giftRepository.findByTokenReference(operationId);
      if (!gift) return;
      const status = statusFromOutcome(gift.status, outcome);
      if (status !== gift.status) {
        await giftRepository.updateStatus(
          gift.id,
          status,
          status === 'claimed' ? { claimedAt: Date.now() } : undefined,
        );
        onChange();
      }
    });
  },
};
