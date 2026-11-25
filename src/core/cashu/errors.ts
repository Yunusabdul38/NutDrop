import { redact } from '../security/secret-redaction';

export type CashuErrorKind =
  | 'invalid_token'
  | 'already_spent'
  | 'untrusted_mint'
  | 'network'
  | 'mint_unavailable'
  | 'wrong_unit'
  | 'in_progress'
  | 'insufficient_funds'
  | 'unknown';

export class NutDropError extends Error {
  constructor(
    public readonly kind: CashuErrorKind,
    message: string,
    public readonly detail?: string,
  ) {
    super(message);
    this.name = 'NutDropError';
  }
}

export const friendlyMessage: Record<CashuErrorKind, string> = {
  invalid_token: 'This gift link is not valid.',
  already_spent: 'This gift has already been claimed.',
  untrusted_mint: 'This gift comes from a mint you have not trusted yet.',
  network: 'We cannot connect right now. Your gift has not been confirmed.',
  mint_unavailable: 'The gift provider is temporarily unavailable. Try again later.',
  wrong_unit: 'This wallet cannot receive this gift.',
  in_progress: 'This is already being processed.',
  insufficient_funds: "You don't have enough sats for this gift.",
  unknown: 'Something went wrong. Nothing was sent or received.',
};

/**
 * Map SDK / network errors into user-facing kinds. Coco error classes are
 * matched by name (not instanceof) so this works across bundle boundaries.
 * Cashu mint error codes: 11001 = token already spent, 11002 = already issued
 * outputs, 12001/12002 keyset unknown/inactive.
 */
export function toNutDropError(err: unknown): NutDropError {
  if (err instanceof NutDropError) return err;
  const name = (err as { name?: string })?.name ?? '';
  const code = (err as { code?: number })?.code;
  const message = redact(err);
  const lower = message.toLowerCase();

  let kind: CashuErrorKind = 'unknown';
  if (code === 11001 || /already spent|token.*spent|proofs.*spent/.test(lower)) kind = 'already_spent';
  else if (name === 'OperationInProgressError' || /in progress|locked/.test(lower)) kind = 'in_progress';
  else if (name === 'UnknownMintError' || /not trusted|untrusted|unknown mint/.test(lower)) kind = 'untrusted_mint';
  else if (
    name === 'UnitMismatchError' ||
    name === 'UnitValidationError' ||
    (/unit/.test(lower) && /mismatch|unsupported/.test(lower))
  )
    kind = 'wrong_unit';
  else if (name === 'TokenValidationError' || /invalid token|decode|could not parse/.test(lower))
    kind = 'invalid_token';
  else if (/insufficient|not enough/.test(lower)) kind = 'insufficient_funds';
  else if (name === 'MintFetchError' || name === 'HttpResponseError' || /5\d\d|bad gateway|unavailable/.test(lower))
    kind = 'mint_unavailable';
  else if (name === 'NetworkError' || /network|fetch failed|timeout|timed out|failed to fetch/.test(lower))
    kind = 'network';

  return new NutDropError(kind, friendlyMessage[kind], message);
}
