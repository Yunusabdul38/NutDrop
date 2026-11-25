import { describe, expect, it } from 'vitest';
import { formatSats, MAX_GIFT_SATS, parseSats, toSats, validateGiftAmount } from '../src/utils/amount';

describe('parseSats', () => {
  it('parses plain and grouped integers', () => {
    expect(parseSats('2100')).toBe(2100);
    expect(parseSats('2,100')).toBe(2100);
    expect(parseSats(' 10 000 ')).toBe(10000);
  });
  it('rejects decimals, negatives and junk', () => {
    expect(parseSats('21.5')).toBeNull();
    expect(parseSats('-5')).toBeNull();
    expect(parseSats('abc')).toBeNull();
    expect(parseSats('')).toBeNull();
    expect(parseSats('1e3')).toBeNull();
  });
});

describe('validateGiftAmount', () => {
  it('accepts a valid amount within balance', () => {
    expect(validateGiftAmount('2100', 12500)).toEqual({ ok: true, sats: 2100 });
  });
  it('flags each failure reason', () => {
    expect(validateGiftAmount('', 100)).toEqual({ ok: false, reason: 'empty' });
    expect(validateGiftAmount('1.5', 100)).toEqual({ ok: false, reason: 'not_integer' });
    expect(validateGiftAmount('0', 100)).toEqual({ ok: false, reason: 'not_positive' });
    expect(validateGiftAmount(String(MAX_GIFT_SATS + 1), Number.MAX_SAFE_INTEGER)).toEqual({ ok: false, reason: 'too_large' });
    expect(validateGiftAmount('101', 100)).toEqual({ ok: false, reason: 'insufficient' });
  });
  it('allows spending the exact balance', () => {
    expect(validateGiftAmount('100', 100)).toEqual({ ok: true, sats: 100 });
  });
});

describe('formatSats / toSats', () => {
  it('formats with grouping', () => {
    expect(formatSats(2100)).toBe('2,100');
    expect(formatSats(12500n)).toBe('12,500');
  });
  it('converts Amount-like values', () => {
    expect(toSats({ toNumber: () => 42 })).toBe(42);
    expect(toSats(7n)).toBe(7);
    expect(toSats('9')).toBe(9);
  });
});
