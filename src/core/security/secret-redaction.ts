/**
 * Redact bearer material before anything is logged or shown in an error.
 * Cashu tokens start with "cashuA" (v3, JSON) or "cashuB" (v4, CBOR).
 */
const TOKEN_RE = /cashu[AB][A-Za-z0-9_\-+/=]{8,}/g;
const FRAGMENT_RE = /(\/gift\/[A-Za-z0-9_-]+)#[A-Za-z0-9_-]+/g;
const HEX_SECRET_RE = /\b[0-9a-f]{64,}\b/gi;

export function redact(input: unknown): string {
  const text = input instanceof Error ? input.message : typeof input === 'string' ? input : safeStringify(input);
  return text
    .replace(TOKEN_RE, 'cashu[REDACTED]')
    .replace(FRAGMENT_RE, '$1#[REDACTED]')
    .replace(HEX_SECRET_RE, '[REDACTED]');
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** The only logger the app should use. Never pass raw tokens or seeds. */
export const log = {
  info: (msg: string, extra?: unknown) => {
    if (__DEV__) console.log(`[nutdrop] ${msg}`, extra === undefined ? '' : redact(extra));
  },
  warn: (msg: string, extra?: unknown) => console.warn(`[nutdrop] ${msg}`, extra === undefined ? '' : redact(extra)),
  error: (msg: string, extra?: unknown) => console.error(`[nutdrop] ${msg}`, extra === undefined ? '' : redact(extra)),
};
