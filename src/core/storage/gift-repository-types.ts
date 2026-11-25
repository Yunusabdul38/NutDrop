import type { Gift, GiftDirection, GiftStatus } from '../../types/gift';

export type GiftEventType =
  | 'created'
  | 'shared'
  | 'status_changed'
  | 'claim_started'
  | 'claimed'
  | 'reclaimed'
  | 'failed';

/**
 * Persistence for gift metadata (non-secret). Bearer tokens are NOT stored
 * here: Coco keeps them on its send operations, referenced by `tokenReference`.
 */
export interface GiftRepository {
  init(): Promise<void>;
  upsert(gift: Gift): Promise<void>;
  get(id: string): Promise<Gift | null>;
  findByTokenReference(ref: string): Promise<Gift | null>;
  list(direction?: GiftDirection): Promise<Gift[]>;
  updateStatus(id: string, status: GiftStatus, extra?: { claimedAt?: number }): Promise<void>;
  addEvent(giftId: string, type: GiftEventType, details?: Record<string, string | number | boolean>): Promise<void>;
}
