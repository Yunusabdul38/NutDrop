import { API_URL } from '../../config';
import type { GiftTheme } from '../../types/gift';

export interface GiftEmailInput {
  to: string;
  giftUrl: string;
  theme: GiftTheme;
  amount: number;
  senderName?: string;
  recipientName?: string;
  message?: string;
  /** Locked gifts: only the hint is sent, never the answer. */
  locked: boolean;
  hint?: string;
}

export type GiftEmailResult = { ok: true } | { ok: false; message: string };

/**
 * Ask the NutDrop server to email the gift link. The Resend key lives only on
 * the server. Never throws: a failed email must not undo a created gift, the
 * sender can still share the link another way.
 */
export async function sendGiftEmail(input: GiftEmailInput): Promise<GiftEmailResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(`${API_URL}/api/gift-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (res.ok && data.ok) return { ok: true };
    return { ok: false, message: data.error ?? 'We couldn’t send the email.' };
  } catch {
    return { ok: false, message: 'We couldn’t reach the email service. Share the link instead.' };
  } finally {
    clearTimeout(timer);
  }
}
