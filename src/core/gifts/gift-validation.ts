import { z } from 'zod';
import { GIFT_THEMES, MESSAGE_MAX_LENGTH, NAME_MAX_LENGTH, type GiftPresentation } from '../../types/gift';

// Strip control characters (keep newlines/tabs) and bidi overrides that could spoof text.
const UNSAFE_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/g;

export function sanitizeText(value: string | undefined, maxLength: number): string | undefined {
  if (value == null) return undefined;
  const cleaned = value.replace(UNSAFE_CHARS, '').trim();
  if (cleaned === '') return undefined;
  // Slice by code points so emoji are never cut in half.
  return Array.from(cleaned).slice(0, maxLength).join('');
}

export const giftThemeSchema = z.enum(GIFT_THEMES);

const optionalText = (max: number) =>
  z
    .string()
    .optional()
    .transform((v) => sanitizeText(v, max));

export const giftPresentationSchema = z.object({
  theme: giftThemeSchema.catch('surprise'),
  senderName: optionalText(NAME_MAX_LENGTH),
  recipientName: optionalText(NAME_MAX_LENGTH),
  message: optionalText(MESSAGE_MAX_LENGTH),
});

export function sanitizePresentation(input: GiftPresentation): GiftPresentation {
  return giftPresentationSchema.parse(input);
}

/** Length check on user-visible characters (code points), not UTF-16 units. */
export function textLength(value: string): number {
  return Array.from(value).length;
}
