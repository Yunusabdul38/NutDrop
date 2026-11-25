/**
 * Monetary helpers. All amounts are integer satoshis.
 * Never use floating-point arithmetic on amounts.
 */

export const MAX_GIFT_SATS = 1_000_000;

export type AmountValidation =
  | { ok: true; sats: number }
  | { ok: false; reason: 'empty' | 'not_integer' | 'not_positive' | 'too_large' | 'insufficient' };

/** Parse user input like "2,100" or "2100" into integer sats. Returns null for invalid input. */
export function parseSats(input: string): number | null {
  const cleaned = input.replace(/[\s,_]/g, '');
  if (cleaned === '' || !/^\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isSafeInteger(n) ? n : null;
}

export function validateGiftAmount(input: string, availableSats: number): AmountValidation {
  if (input.trim() === '') return { ok: false, reason: 'empty' };
  const sats = parseSats(input);
  if (sats === null) return { ok: false, reason: 'not_integer' };
  if (sats <= 0) return { ok: false, reason: 'not_positive' };
  if (sats > MAX_GIFT_SATS) return { ok: false, reason: 'too_large' };
  if (sats > availableSats) return { ok: false, reason: 'insufficient' };
  return { ok: true, sats };
}

export const amountErrorMessage: Record<Exclude<AmountValidation, { ok: true }>['reason'], string> = {
  empty: 'Enter an amount to send.',
  not_integer: 'Use whole sats only.',
  not_positive: 'The gift needs to be more than 0 sats.',
  too_large: `Gifts are limited to ${MAX_GIFT_SATS.toLocaleString('en-US')} sats for now.`,
  insufficient: "You don't have enough sats for this gift.",
};

/** Format integer sats with grouping, e.g. 2100 -> "2,100". */
export function formatSats(sats: number | bigint, locale = 'en-US'): string {
  return typeof sats === 'bigint'
    ? sats.toLocaleString(locale)
    : Math.trunc(sats).toLocaleString(locale);
}

/** "1 sat", "2,100 sats". */
export function satsLabel(sats: number): string {
  return `${formatSats(sats)} ${sats === 1 ? 'sat' : 'sats'}`;
}

/** Convert anything with toNumber()/toBigInt() (cashu-ts Amount) or a number into safe integer sats. */
export function toSats(amount: { toNumber(): number } | number | bigint | string): number {
  if (typeof amount === 'number') return amount;
  if (typeof amount === 'bigint') return Number(amount);
  if (typeof amount === 'string') return Number(BigInt(amount));
  return amount.toNumber();
}
