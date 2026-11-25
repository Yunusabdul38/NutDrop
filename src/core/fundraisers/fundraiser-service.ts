import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { DEFAULT_MINT_URL, GIFT_BASE_URL } from '../../config';
import type { Gift, GiftTheme } from '../../types/gift';
import { randomId } from '../../utils/id';
import { getCoco } from '../cashu/cashu-client';
import { NutDropError, toNutDropError } from '../cashu/errors';
import { receiveService } from '../cashu/receive-service';
import { sendService, type PreparedSend } from '../cashu/send-service';
import { parseGiftUrl } from '../gifts/gift-link-service';
import { giftService } from '../gifts/gift-service';
import { log } from '../security/secret-redaction';
import { secureStorage } from '../security/secure-storage';
import { giftRepository } from '../storage/gift-repository';
import { ApiError, fundraiserApi, type PublicFundraiser } from './fundraiser-api';
import { fundraiserRepository, type OwnedFundraiser } from './fundraiser-repository';

/**
 * Fundraisers.
 *
 * - The organizer's wallet derives a P2PK key from its seed (restorable).
 * - Donations are Cashu tokens locked to that key: only the organizer can
 *   redeem them, so the server mailbox that holds them is not custodial.
 * - The organizer collects by redeeming each locked token into the wallet.
 */

const secretKey = (id: string) => `nutdrop.fund.secret.${id}`;

export function fundraiserUrl(id: string): string {
  return `${GIFT_BASE_URL}/fund/${id}`;
}

export const fundraiserService = {
  async create(input: {
    title: string;
    story: string;
    organizer: string;
    goal: number | null;
    theme: GiftTheme;
  }): Promise<OwnedFundraiser> {
    const coco = await getCoco();
    const { publicKeyHex } = await coco.keyring.generateKeyPair();
    const ownerSecret = randomId(32);
    const ownerHash = bytesToHex(sha256(new TextEncoder().encode(ownerSecret)));
    const { id } = await fundraiserApi.create({ ...input, pubkey: publicKeyHex, ownerHash });
    await secureStorage.set(secretKey(id), ownerSecret);
    const owned: OwnedFundraiser = {
      id,
      title: input.title,
      organizer: input.organizer || undefined,
      theme: input.theme,
      goal: input.goal,
      pubkey: publicKeyHex,
      createdAt: Date.now(),
      collected: 0,
    };
    await fundraiserRepository.add(owned);
    return owned;
  },

  get(id: string): Promise<PublicFundraiser> {
    return fundraiserApi.get(id);
  },

  listOwned(): Promise<OwnedFundraiser[]> {
    return fundraiserRepository.list();
  },

  getOwned(id: string): Promise<OwnedFundraiser | null> {
    return fundraiserRepository.get(id);
  },

  /** Reserve proofs for a donation locked to the fundraiser's key (fees computed, nothing spent yet). */
  prepareDonation(fundraiser: PublicFundraiser, amount: number): Promise<PreparedSend> {
    return sendService.prepare(DEFAULT_MINT_URL, amount, fundraiser.pubkey);
  },

  /**
   * Execute the donation and deliver it to the fundraiser's mailbox.
   * The donation is recorded as a gift first, so if delivery fails it can be
   * retried later from Coco's stored token (it can't be taken back: only the
   * organizer's key can spend it).
   */
  async donate(
    fundraiser: PublicFundraiser,
    prepared: PreparedSend,
    input: { name?: string; anonymous: boolean; message?: string },
  ): Promise<{ gift: Gift; delivered: boolean; error?: string }> {
    const { gift, url } = await giftService.createGift(
      prepared,
      {
        theme: fundraiser.theme,
        senderName: input.anonymous ? undefined : input.name,
        recipientName: fundraiser.title,
        message: input.message,
      },
      { delivery: 'fundraiser', fundraiserId: fundraiser.id },
    );
    const token = parseGiftUrl(url)?.token;
    if (!token) throw new NutDropError('unknown', 'The donation was created but could not be read back.');
    const res = await this.deliver(fundraiser.id, gift, token, input);
    return { gift, ...res };
  },

  /** Retry delivering a donation that was created but not delivered. */
  async deliverDonation(gift: Gift): Promise<{ delivered: boolean; error?: string }> {
    if (gift.delivery !== 'fundraiser' || !gift.fundraiserId)
      throw new NutDropError('invalid_token', 'Not a donation.');
    const token = await sendService.getToken(gift.tokenReference);
    if (!token) return { delivered: false, error: 'This donation can no longer be delivered.' };
    return this.deliver(gift.fundraiserId, gift, token, {
      name: gift.senderName,
      anonymous: !gift.senderName,
      message: gift.message,
    });
  },

  async deliver(
    fundraiserId: string,
    gift: Gift,
    token: string,
    input: { name?: string; anonymous: boolean; message?: string },
  ): Promise<{ delivered: boolean; error?: string }> {
    let lastError = '';
    for (const delayMs of [0, 1500, 4000]) {
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
      try {
        await fundraiserApi.donate(fundraiserId, {
          token,
          amount: gift.amount,
          name: input.anonymous ? undefined : input.name,
          anonymous: input.anonymous,
          message: input.message,
        });
        await giftService.markShared(gift);
        return { delivered: true };
      } catch (err) {
        lastError = err instanceof ApiError ? err.message : 'We couldn’t deliver your donation.';
        if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 429) break;
      }
    }
    log.warn('Donation delivery failed');
    return { delivered: false, error: lastError };
  },

  /**
   * Organizer: redeem every waiting donation into this wallet, then
   * acknowledge the ones that finalized. Safe to run repeatedly.
   */
  async collect(id: string): Promise<{ count: number; amount: number; failed: number }> {
    const ownerSecret = await secureStorage.get(secretKey(id));
    if (!ownerSecret) throw new NutDropError('invalid_token', 'This device doesn’t manage that fundraiser.');
    const { donations } = await fundraiserApi.inbox(id, ownerSecret);
    const done: string[] = [];
    let amount = 0;
    let failed = 0;
    for (const d of donations) {
      try {
        const prepared = await receiveService.prepare(d.token);
        const { netAmount } = await receiveService.execute(prepared.operationId);
        amount += netAmount;
        done.push(d.id);
      } catch (err) {
        const e = toNutDropError(err);
        // Already redeemed earlier (e.g. app closed before ack): acknowledge it too.
        if (e.kind === 'already_spent') done.push(d.id);
        else failed++;
      }
    }
    if (done.length) {
      await fundraiserApi.ack(id, ownerSecret, done);
      await fundraiserRepository.addCollected(id, amount);
    }
    return { count: done.length, amount, failed };
  },

  /** Donations this device sent that still need delivering. */
  async undelivered(): Promise<Gift[]> {
    return (await giftRepository.list('sent')).filter((g) => g.delivery === 'fundraiser' && g.status === 'ready');
  },
};
