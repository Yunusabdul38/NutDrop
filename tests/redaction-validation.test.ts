import { describe, expect, it } from 'vitest';
import { toNutDropError } from '../src/core/cashu/errors';
import { sanitizeText, textLength } from '../src/core/gifts/gift-validation';
import { redact } from '../src/core/security/secret-redaction';

describe('redact', () => {
  it('removes cashu tokens, gift fragments and long hex secrets', () => {
    const out = redact(
      'failed for cashuBo2FteCJodHRwczovL25vZmVl url https://nutdrop.app/gift/abc123#eyJ2IjoxfQ seed ' + 'a'.repeat(128),
    );
    expect(out).not.toContain('cashuBo2F');
    expect(out).not.toContain('eyJ2IjoxfQ');
    expect(out).not.toContain('a'.repeat(64));
    expect(out).toContain('/gift/abc123#[REDACTED]');
  });
  it('redacts error messages', () => {
    expect(redact(new Error('bad cashuAeyJ0b2tlbiI6W3sibWludCI6'))).toBe('bad cashu[REDACTED]');
  });
});

describe('sanitizeText', () => {
  it('trims, strips control/bidi chars and returns undefined for empty', () => {
    expect(sanitizeText('  hi‮  ', 10)).toBe('hi');
    expect(sanitizeText('   ', 10)).toBeUndefined();
    expect(sanitizeText(undefined, 10)).toBeUndefined();
  });
  it('keeps newlines and never splits emoji', () => {
    expect(sanitizeText('a\nb', 10)).toBe('a\nb');
    expect(sanitizeText('🎂🎂🎂', 2)).toBe('🎂🎂');
    expect(textLength('🎂🎉')).toBe(2);
  });
});

describe('toNutDropError', () => {
  it('maps already-spent, network and untrusted-mint errors', () => {
    expect(toNutDropError(Object.assign(new Error('Token already spent'), { code: 11001 })).kind).toBe('already_spent');
    expect(toNutDropError(Object.assign(new Error('x'), { name: 'NetworkError' })).kind).toBe('network');
    expect(toNutDropError(Object.assign(new Error('x'), { name: 'UnknownMintError' })).kind).toBe('untrusted_mint');
    expect(toNutDropError(new Error('Failed to fetch')).kind).toBe('network');
  });
  it('never leaks a token in the detail', () => {
    expect(toNutDropError(new Error('oops cashuBo2FteCJodHRwczovL25v')).detail).not.toContain('cashuBo2F');
  });
});
