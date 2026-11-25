/**
 * Cashu input fees (NUT-02): a mint charges `input_fee_ppk` parts-per-thousand
 * sats per input proof, rounded up per transaction:
 *
 *   fee(n proofs) = ceil(n * feePpk / 1000)
 *
 * When the recipient claims a gift they swap the token's proofs, so they pay
 * fee(proofs in token). NutDrop has the SENDER cover that by padding the token:
 * token value = gift + f, where f == fee(proofs in token). The recipient then
 * nets exactly the gift amount.
 */

export function inputFee(proofCount: number, feePpk: number): number {
  if (proofCount <= 0 || feePpk <= 0) return 0;
  return Math.ceil((proofCount * feePpk) / 1000);
}

/** Proofs created by a swap for `amount`: one per set bit (power-of-two denominations). */
export function swapProofCount(amount: number): number {
  let n = 0;
  for (let v = Math.trunc(amount); v > 0; v = Math.floor(v / 2)) n += v % 2;
  return n;
}

/**
 * Smallest padding f such that a freshly swapped token worth (gift + f) costs
 * at most f to claim. Prefers an exact match (recipient nets exactly `gift`).
 */
export function estimateRecipientFee(gift: number, feePpk: number): number {
  if (feePpk <= 0) return 0;
  let fallback: number | null = null;
  for (let f = 0; f <= 64; f++) {
    const fee = inputFee(swapProofCount(gift + f), feePpk);
    if (fee === f) return f;
    if (fee < f && fallback === null) fallback = f;
  }
  return fallback ?? inputFee(swapProofCount(gift), feePpk) + 1;
}
