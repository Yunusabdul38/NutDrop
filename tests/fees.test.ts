import { describe, expect, it } from 'vitest';
import { estimateRecipientFee, inputFee, swapProofCount } from '../src/core/cashu/fees';

describe('fees', () => {
  it('computes NUT-02 input fees with per-transaction rounding up', () => {
    expect(inputFee(0, 100)).toBe(0);
    expect(inputFee(1, 100)).toBe(1);
    expect(inputFee(10, 100)).toBe(1);
    expect(inputFee(11, 100)).toBe(2);
    expect(inputFee(5, 0)).toBe(0);
  });

  it('counts swap proofs as set bits', () => {
    expect(swapProofCount(21)).toBe(3); // 16+4+1
    expect(swapProofCount(22)).toBe(3); // 16+4+2
    expect(swapProofCount(1024)).toBe(1);
    expect(swapProofCount(1023)).toBe(10);
  });

  it('pads so that the recipient nets exactly the gift', () => {
    for (const ppk of [0, 100, 250, 1000]) {
      for (const gift of [1, 21, 500, 1000, 2100, 5000, 10000, 12345, 1023]) {
        const f = estimateRecipientFee(gift, ppk);
        const claimFee = inputFee(swapProofCount(gift + f), ppk);
        expect(claimFee).toBeLessThanOrEqual(f);
        expect(gift + f - claimFee).toBeGreaterThanOrEqual(gift);
      }
    }
  });

  it('matches the live testnut case: 21-sat gift needs 1 sat padding', () => {
    expect(estimateRecipientFee(21, 100)).toBe(1);
    expect(estimateRecipientFee(21, 0)).toBe(0);
  });
});
