import { describe, expect, it } from 'vitest';
import { buildGiftUrl, decodeGiftPayload, encodeGiftPayload, parseGiftUrl } from '../src/core/gifts/gift-link-service';
import { answerStrength, lockToken, normalizeAnswer, unlockToken } from '../src/core/gifts/gift-lock';

const TOKEN = 'cashuBo2FteCJodHRwczovL3Rlc3RudXQuY2FzaHUuc3BhY2VhdWNzYXRhdIGiYWlIAZY0bm9uZXhpc3RlbnRwcm9vZg';
const presentation = { theme: 'celebration' as const, senderName: 'Aisha', message: 'Guess this one!' };

describe('gift lock', () => {
  it('unlocks with the right answer, regardless of case, spacing and punctuation', async () => {
    const lock = await lockToken(TOKEN, 'Lagos Island', { mode: 'private', hint: 'Where we met' });
    expect(await unlockToken(lock, 'Lagos Island')).toBe(TOKEN);
    expect(await unlockToken(lock, '  lagos   island! ')).toBe(TOKEN);
  });

  it('returns null for a wrong answer', async () => {
    const lock = await lockToken(TOKEN, 'Lagos Island', { mode: 'private' });
    expect(await unlockToken(lock, 'Abuja')).toBeNull();
    expect(await unlockToken(lock, '')).toBeNull();
  });

  it('uses a fresh salt and nonce every time', async () => {
    const a = await lockToken(TOKEN, 'same answer', { mode: 'giveaway' });
    const b = await lockToken(TOKEN, 'same answer', { mode: 'giveaway' });
    expect(a.s).not.toBe(b.s);
    expect(a.c).not.toBe(b.c);
  });

  it('a corrupted ciphertext never unlocks', async () => {
    const lock = await lockToken(TOKEN, 'secret words', { mode: 'private' });
    const tampered = { ...lock, c: lock.c.slice(0, -4) + (lock.c.endsWith('AAAA') ? 'BBBB' : 'AAAA') };
    expect(await unlockToken(tampered, 'secret words')).toBeNull();
  });

  it('a locked link carries no token, only ciphertext, and round-trips', async () => {
    const lock = await lockToken(TOKEN, 'blue whale', { mode: 'giveaway', hint: 'Largest animal, two words' });
    const url = buildGiftUrl('giveaway01', { lock, presentation, giftAmount: 21 }, 'https://nutdrop.app');
    const decoded = new TextDecoder().decode(
      Uint8Array.from(Buffer.from(url.split('#')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64')),
    );
    expect(decoded).not.toContain('cashu');
    const parsed = parseGiftUrl(url)!;
    expect(parsed.token).toBeUndefined();
    expect(parsed.lock?.h).toBe('Largest animal, two words');
    expect(parsed.lock?.m).toBe('giveaway');
    expect(await unlockToken(parsed.lock!, 'Blue Whale')).toBe(TOKEN);
  });

  it('refuses to build a link with both or neither of token and lock', async () => {
    const lock = await lockToken(TOKEN, 'abcdef', { mode: 'private' });
    expect(() => buildGiftUrl('abcdef123', { token: TOKEN, lock, presentation })).toThrow();
    expect(() => buildGiftUrl('abcdef123', { presentation })).toThrow();
  });
});

describe('answers', () => {
  it('normalises case, accents, spacing and light punctuation', () => {
    expect(normalizeAnswer('  Café   Olé! ')).toBe('cafe ole');
    expect(normalizeAnswer("Musa's dog")).toBe('musas dog');
  });

  it('enforces minimum lengths and warns on weak codes', () => {
    expect(answerStrength('abc', 'private')).toEqual({ ok: false, message: 'Use at least 4 characters.' });
    expect(answerStrength('abcd', 'private')).toEqual({ ok: true });
    expect(answerStrength('abcde', 'giveaway').ok).toBe(false);
    const pin = answerStrength('123456', 'giveaway');
    expect(pin.ok && pin.warning).toMatch(/number codes/);
    expect(answerStrength('the blue whale song', 'giveaway')).toEqual({ ok: true });
  });

  it('compact locks encrypt raw cashuB bytes and round-trip through a v4 link', async () => {
    const token = 'cashuBo2FteCJodHRwczovL3Rlc3RudXQuY2FzaHUuc3BhY2VhdWNzYXRhdIGiYWlI';
    const lock = await lockToken(token, 'Blue Whale', { mode: 'giveaway', hint: 'Biggest animal', logN: 10 });
    expect(lock.f).toBe(1);
    expect(await unlockToken(lock, ' blue whale ')).toBe(token);
    expect(await unlockToken(lock, 'orca')).toBeNull();
    const payload = encodeGiftPayload({ lock, presentation: { theme: 'celebration' }, giftAmount: 21 });
    expect(payload.startsWith('4.')).toBe(true);
    const back = decodeGiftPayload(payload);
    expect(back?.lock).toEqual(lock);
    expect(await unlockToken(back!.lock!, 'blue whale')).toBe(token);
  });
});
