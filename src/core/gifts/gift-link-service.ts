import { base64urlnopad } from '@scure/base';
import { z } from 'zod';
import { GIFT_BASE_URL } from '../../config';
import type { GiftPresentation } from '../../types/gift';
import { giftPresentationSchema } from './gift-validation';

/**
 * Gift link format (Approach A: client-side payload, no backend):
 *
 *   https://<host>/gift/<giftId>#<payload>
 *
 * The payload lives in the URL fragment. Browsers never send the fragment to
 * the server, so the bearer token does not reach server logs, proxies or
 * analytics that record request URLs. It IS still bearer value: anyone holding
 * the full link can claim the gift. The UI must say so.
 *
 * payload = base64url(JSON { v: 1, t: <cashu token>, p: <presentation> })
 */

const PAYLOAD_VERSION = 1;

const payloadSchema = z.object({
  v: z.literal(PAYLOAD_VERSION),
  t: z.string().min(10).max(20_000),
  p: giftPresentationSchema,
  /** Amount the recipient nets (token value minus the claim fee the sender covered). */
  a: z.number().int().positive().optional(),
});

export interface GiftLinkPayload {
  token: string;
  presentation: GiftPresentation;
  /** Untrusted hint. Display with displayGiftAmount(), never on its own. */
  giftAmount?: number;
}

/**
 * Amount to show the recipient before claiming. The link's hint is untrusted,
 * so it may only LOWER the number below the token's real value, never raise it.
 */
export function displayGiftAmount(tokenAmount: number, hint?: number): number {
  return hint !== undefined && hint > 0 && hint <= tokenAmount ? hint : tokenAmount;
}

const GIFT_ID_RE = /^[A-Za-z0-9_-]{6,64}$/;

export function encodeGiftPayload({ token, presentation, giftAmount }: GiftLinkPayload): string {
  const json = JSON.stringify({ v: PAYLOAD_VERSION, t: token, p: presentation, a: giftAmount });
  return base64urlnopad.encode(new TextEncoder().encode(json));
}

export function decodeGiftPayload(fragment: string): GiftLinkPayload | null {
  try {
    const clean = fragment.replace(/^#/, '').trim();
    if (!clean) return null;
    const json = new TextDecoder().decode(base64urlnopad.decode(clean));
    const parsed = payloadSchema.safeParse(JSON.parse(json));
    if (!parsed.success) return null;
    return { token: parsed.data.t, presentation: parsed.data.p, giftAmount: parsed.data.a };
  } catch {
    return null;
  }
}

export function buildGiftUrl(giftId: string, payload: GiftLinkPayload, baseUrl = GIFT_BASE_URL): string {
  if (!GIFT_ID_RE.test(giftId)) throw new Error('Invalid gift id');
  return `${baseUrl}/gift/${giftId}#${encodeGiftPayload(payload)}`;
}

/**
 * Parse any gift URL (https or nutdrop:// scheme). Returns null when the link
 * is missing the payload or is malformed.
 */
export function parseGiftUrl(url: string): ({ giftId: string } & GiftLinkPayload) | null {
  const hashIndex = url.indexOf('#');
  if (hashIndex < 0) return null;
  const beforeHash = url.slice(0, hashIndex);
  const match = beforeHash.match(/\/gift\/([A-Za-z0-9_-]{6,64})\/?(?:\?.*)?$/);
  if (!match) return null;
  const payload = decodeGiftPayload(url.slice(hashIndex + 1));
  if (!payload) return null;
  return { giftId: match[1], ...payload };
}

export function buildShareMessage(url: string, recipientName?: string): string {
  const greeting = recipientName ? `🎁 ${recipientName}, someone has sent you a gift!` : '🎁 Someone has sent you a gift!';
  return `${greeting}\n\nYou have a special surprise waiting for you.\n\nOpen your gift:\n${url}\n\nEnjoy! ❤️`;
}
