export const GIFT_THEMES = ['birthday', 'thank_you', 'celebration', 'surprise'] as const;
export type GiftTheme = (typeof GIFT_THEMES)[number];

/**
 * Local gift lifecycle.
 * - draft/preparing: before the Cashu send executed
 * - ready: token created, not yet shared
 * - shared: link handed to the share sheet / copied / QR shown
 * - claimed: mint reports the gift proofs as spent (send op finalized)
 * - reclaimed: sender took the unclaimed gift back (send op rolled back)
 * - failed: Cashu operation failed; no spendable token exists
 * - unknown: we cannot determine the state (e.g. mint unreachable)
 */
export type GiftStatus =
  | 'draft'
  | 'preparing'
  | 'ready'
  | 'shared'
  | 'claiming'
  | 'claimed'
  | 'reclaimed'
  | 'failed'
  | 'unknown';

export type GiftDirection = 'sent' | 'received';

export interface Gift {
  id: string;
  direction: GiftDirection;
  amount: number; // integer sats
  unit: 'sat';
  senderName?: string;
  recipientName?: string;
  message?: string;
  theme: GiftTheme;
  mintUrl: string;
  status: GiftStatus;
  createdAt: number;
  updatedAt: number;
  claimedAt?: number;
  /**
   * Coco operation id. For sent gifts: send operation id (Coco persists the token on it).
   * For received gifts: receive operation id. Never the raw token.
   */
  tokenReference: string;
}

/** Non-secret presentation data that travels with a gift link. */
export interface GiftPresentation {
  theme: GiftTheme;
  senderName?: string;
  recipientName?: string;
  message?: string;
}

export const MESSAGE_MAX_LENGTH = 280;
export const NAME_MAX_LENGTH = 40;
