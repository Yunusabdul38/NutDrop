import { base64urlnopad } from '@scure/base';
import { describe, expect, it } from 'vitest';
import {
  buildGiftUrl,
  buildShareMessage,
  decodeGiftPayload,
  displayGiftAmount,
  encodeGiftPayload,
  parseGiftUrl,
} from '../src/core/gifts/gift-link-service';

const TOKEN = 'cashuBo2FteCJodHRwczovL25vZmVlcy50ZXN0bnV0LmNhc2h1LnNwYWNlYXVjc2F0YXSBomFpSAC0zSfYhhpEYXCBo2FhAmFzeEA1ZGQ';
const presentation = { theme: 'birthday' as const, senderName: 'Yunus', recipientName: 'Musa', message: 'Happy birthday! 🎂' };

describe('gift link', () => {
  it('round-trips token and presentation, including emoji', () => {
    const url = buildGiftUrl('abc123XYZ', { token: TOKEN, presentation, giftAmount: 21 }, 'https://nutdrop.app');
    const parsed = parseGiftUrl(url);
    expect(parsed).toEqual({ giftId: 'abc123XYZ', token: TOKEN, presentation, giftAmount: 21 });
  });

  it('gift amount hint can only lower, never inflate, the displayed amount', () => {
    expect(displayGiftAmount(22, 21)).toBe(21); // sender covered 1 sat claim fee
    expect(displayGiftAmount(22, 1_000_000)).toBe(22); // tampered link
    expect(displayGiftAmount(22, undefined)).toBe(22);
    expect(displayGiftAmount(22, 0)).toBe(22);
  });

  it('keeps the token out of the path and query (fragment only)', () => {
    const url = buildGiftUrl('abc123XYZ', { token: TOKEN, presentation }, 'https://nutdrop.app');
    const [beforeHash] = url.split('#');
    expect(beforeHash).toBe('https://nutdrop.app/gift/abc123XYZ');
    expect(beforeHash).not.toContain('cashu');
    // The token lives only in the fragment, which browsers never send to servers.
    expect(url.split('#')[1]).toContain(TOKEN);
    expect(url.indexOf(TOKEN)).toBeGreaterThan(url.indexOf('#'));
  });

  it('works with the custom app scheme', () => {
    const payload = encodeGiftPayload({ token: TOKEN, presentation });
    expect(parseGiftUrl(`nutdrop://gift/abc123XYZ#${payload}`)?.token).toBe(TOKEN);
  });

  it('rejects missing or corrupted payloads', () => {
    expect(parseGiftUrl('https://nutdrop.app/gift/abc123XYZ')).toBeNull();
    expect(parseGiftUrl('https://nutdrop.app/gift/abc123XYZ#not-base64!!')).toBeNull();
    expect(decodeGiftPayload('')).toBeNull();
    const truncated = encodeGiftPayload({ token: TOKEN, presentation }).slice(0, 30);
    expect(decodeGiftPayload(truncated)).toBeNull();
  });

  it('rejects invalid gift ids', () => {
    expect(() => buildGiftUrl('../etc', { token: TOKEN, presentation })).toThrow();
  });

  it('sanitizes presentation on decode (unknown theme, control chars, length)', () => {
    const evil = base64urlnopad.encode(
      new TextEncoder().encode(
        JSON.stringify({ v: 1, t: TOKEN, p: { theme: 'hacked', message: 'hi‮there\u0007' + 'x'.repeat(500) } }),
      ),
    );
    const decoded = decodeGiftPayload(evil);
    expect(decoded?.presentation.theme).toBe('surprise');
    expect(decoded?.presentation.message?.startsWith('hithere')).toBe(true);
    expect(Array.from(decoded?.presentation.message ?? '').length).toBe(280);
  });

  it('share message contains the URL but never a bare token', () => {
    const url = buildGiftUrl('abc123XYZ', { token: TOKEN, presentation }, 'https://nutdrop.app');
    const msg = buildShareMessage(url, 'Musa');
    expect(msg).toContain(url);
    expect(msg).toContain('Musa');
    // The only place the token appears is inside the link's fragment.
    expect(msg.split(url).join('')).not.toContain(TOKEN);
  });

  it('uses the compact format and still reads legacy links', () => {
    const payload = encodeGiftPayload({ token: TOKEN, presentation, giftAmount: 21 });
    expect(payload.startsWith('3.')).toBe(true);
    expect(decodeGiftPayload(payload)).toEqual({ token: TOKEN, presentation, giftAmount: 21 });
    const legacy = base64urlnopad.encode(
      new TextEncoder().encode(JSON.stringify({ v: 1, t: TOKEN, p: presentation, a: 21 })),
    );
    expect(decodeGiftPayload(legacy)).toEqual({ token: TOKEN, presentation, giftAmount: 21 });
  });

  it('rejects tampered compact links', () => {
    const payload = encodeGiftPayload({ token: TOKEN, presentation });
    expect(decodeGiftPayload(payload.replace('.cashuB', '.notatoken'))).toBeNull();
    expect(decodeGiftPayload('3.!!!.' + TOKEN)).toBeNull();
    expect(decodeGiftPayload('5.' + payload.slice(2))).toBeNull();
  });
});
