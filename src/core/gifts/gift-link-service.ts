import { base64urlnopad } from '@scure/base';
import { z } from 'zod';
import { SITE_URL } from '../../config';
import type { GiftPresentation } from '../../types/gift';
import { lockSchema, type GiftLock } from './gift-lock';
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
 * Current (compact, so QR codes stay easy to scan):
 *   open:    3.<base64url(JSON { p, a })>.<cashu token as-is>
 *   locked:  4.<base64url(JSON { p, a, m, h, s, n, f })>.<base64url ciphertext>
 * The token / ciphertext sits in its own segment instead of being base64'd a
 * second time inside JSON, and tokens are encoded without DLEQ proofs.
 *
 * Legacy (still decoded): base64url(JSON { v: 1, t, p, a }) and { v: 2, k, p, a }.
 * A locked link holds no token at all, only ciphertext that opens with the answer.
 */

/** Amount the recipient nets (token value minus the claim fee the sender covered). */
const amountHint = z.number().int().positive().optional();

const payloadSchema = z.discriminatedUnion('v', [
  z.object({ v: z.literal(1), t: z.string().min(10).max(20_000), p: giftPresentationSchema, a: amountHint }),
  z.object({ v: z.literal(2), k: lockSchema, p: giftPresentationSchema, a: amountHint }),
]);

/** Exactly one of `token` (open gift) or `lock` (code-locked gift) is present. */
export interface GiftLinkPayload {
  token?: string;
  lock?: GiftLock;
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

const b64json = (o: unknown) => base64urlnopad.encode(new TextEncoder().encode(JSON.stringify(o)));
const unb64json = (s: string): unknown => JSON.parse(new TextDecoder().decode(base64urlnopad.decode(s)));
const TOKEN_SEGMENT_RE = /^cashu[AB][A-Za-z0-9_\-+/=]+$/;

const compactOpenMeta = z.object({ p: giftPresentationSchema, a: amountHint });
const compactLockMeta = z.object({
  p: giftPresentationSchema,
  a: amountHint,
  m: lockSchema.shape.m,
  h: lockSchema.shape.h,
  s: lockSchema.shape.s,
  n: lockSchema.shape.n,
  f: lockSchema.shape.f,
});

export function encodeGiftPayload({ token, lock, presentation, giftAmount }: GiftLinkPayload): string {
  if (!!token === !!lock) throw new Error('A gift link needs exactly one of token or lock');
  if (lock) {
    const { c, ...params } = lock;
    return `4.${b64json({ p: presentation, a: giftAmount, ...params })}.${c}`;
  }
  return `3.${b64json({ p: presentation, a: giftAmount })}.${token}`;
}

function decodeCompact(clean: string): GiftLinkPayload | null {
  const first = clean.indexOf('.');
  const second = clean.indexOf('.', first + 1);
  if (first !== 1 || second < 0) return null;
  const version = clean[0];
  const meta = unb64json(clean.slice(first + 1, second));
  const tail = clean.slice(second + 1);
  if (version === '3') {
    const m = compactOpenMeta.safeParse(meta);
    if (!m.success || !TOKEN_SEGMENT_RE.test(tail) || tail.length > 20_000) return null;
    return { token: tail, presentation: m.data.p, giftAmount: m.data.a };
  }
  if (version === '4') {
    const m = compactLockMeta.safeParse(meta);
    if (!m.success) return null;
    const { p, a, ...params } = m.data;
    const lock = lockSchema.safeParse({ ...params, c: tail });
    return lock.success ? { lock: lock.data, presentation: p, giftAmount: a } : null;
  }
  return null;
}

export function decodeGiftPayload(fragment: string): GiftLinkPayload | null {
  try {
    const clean = fragment.replace(/^#/, '').trim();
    if (!clean) return null;
    if (/^[34]\./.test(clean)) return decodeCompact(clean);
    const json = new TextDecoder().decode(base64urlnopad.decode(clean));
    const parsed = payloadSchema.safeParse(JSON.parse(json));
    if (!parsed.success) return null;
    const d = parsed.data;
    return d.v === 1
      ? { token: d.t, presentation: d.p, giftAmount: d.a }
      : { lock: d.k, presentation: d.p, giftAmount: d.a };
  } catch {
    return null;
  }
}

export function buildGiftUrl(giftId: string, payload: GiftLinkPayload, baseUrl = SITE_URL): string {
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
  const greeting = recipientName ? `${recipientName}, you’ve been sent a gift.` : 'You’ve been sent a gift.';
  return `${greeting}\n\nOpen it here:\n${url}\n\nThis link is the gift itself, so keep it to yourself.`;
}
