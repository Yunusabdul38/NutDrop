import { create } from 'zustand';
import type { PreparedSend } from '../core/cashu/send-service';
import type { GiftTheme } from '../types/gift';

/** In-progress gift in the send flow. Never holds the token. */
interface DraftState {
  amount: number;
  theme: GiftTheme;
  recipientName: string;
  senderName: string;
  message: string;
  prepared: PreparedSend | null;
  /** Set after a successful send so the success screen can show/share it. */
  result: { giftId: string; url: string } | null;
  set(patch: Partial<Omit<DraftState, 'set' | 'reset'>>): void;
  reset(): void;
}

const initial = {
  amount: 0,
  theme: 'birthday' as GiftTheme,
  recipientName: '',
  senderName: '',
  message: '',
  prepared: null,
  result: null,
};

export const useDraftStore = create<DraftState>((set) => ({
  ...initial,
  set: (patch) => set(patch),
  reset: () => set((s) => ({ ...initial, senderName: s.senderName })),
}));
