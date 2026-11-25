import { create } from 'zustand';
import type { PreparedSend } from '../core/cashu/send-service';
import type { GiftTheme } from '../types/gift';

/** How the gift reaches people. */
export type Delivery = 'link' | 'email' | 'giveaway';

/** In-progress gift in the send flow. Never holds the token. */
interface DraftState {
  amount: number;
  theme: GiftTheme;
  recipientName: string;
  senderName: string;
  /** Hide the sender's name from the recipient. */
  anonymous: boolean;
  message: string;
  delivery: Delivery;
  /** Only for delivery === 'email'. Stays on this device. */
  recipientEmail: string;
  /** Lock the gift behind a secret answer. Always on for giveaways. */
  lockEnabled: boolean;
  lockHint: string;
  /** Kept in memory only for the send flow; never persisted or logged. */
  lockAnswer: string;
  prepared: PreparedSend | null;
  /** Set after a successful send so the success screen can show/share it. */
  result: { giftId: string; url: string; emailed?: boolean; emailError?: string } | null;
  set(patch: Partial<Omit<DraftState, 'set' | 'reset'>>): void;
  reset(): void;
}

const initial = {
  amount: 0,
  theme: 'birthday' as GiftTheme,
  recipientName: '',
  senderName: '',
  anonymous: false,
  message: '',
  delivery: 'link' as Delivery,
  recipientEmail: '',
  lockEnabled: false,
  lockHint: '',
  lockAnswer: '',
  prepared: null,
  result: null,
};

export const useDraftStore = create<DraftState>((set) => ({
  ...initial,
  set: (patch) => set(patch),
  // Keep the sender's name (and anonymity preference) between gifts; clear everything else.
  reset: () => set((s) => ({ ...initial, senderName: s.senderName, anonymous: s.anonymous })),
}));

/** The name the recipient will see: empty when sending anonymously. */
export function effectiveSender(d: { senderName: string; anonymous: boolean }): string | undefined {
  return d.anonymous ? undefined : d.senderName.trim() || undefined;
}

/** Is the draft's lock configured (giveaways always lock)? */
export function isLocked(d: { delivery: Delivery; lockEnabled: boolean }): boolean {
  return d.delivery === 'giveaway' || d.lockEnabled;
}
