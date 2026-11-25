import { gcm } from '@noble/ciphers/aes.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { base64urlnopad } from '@scure/base';
import { z } from 'zod';

/**
 * Code-locked gifts.
 *
 * The bearer token is encrypted with a key derived from a secret answer:
 *   key = scrypt(normalize(answer), salt, N = 2^n, r = 8, p = 1)   (32 bytes)
 *   ciphertext = AES-256-GCM(key, nonce, {"t": token})
 * The link carries only {mode, hint, salt, n, nonce+ciphertext}. Without the
 * answer the link is useless; a wrong answer fails GCM authentication.
 *
 * Honest limit: anyone holding the link can try guesses offline, as fast as
 * their hardware allows (scrypt only slows each guess). Strength therefore
 * depends on the answer: see answerStrength().
 */

export type LockMode = 'private' | 'giveaway';

/**
 * Work factor exponent, stored per link so it can change without breaking old links.
 * 2^13 (8 MiB): measured ~4.8s per guess in an iOS dev build (Hermes, unoptimised JS);
 * release builds are several times faster. 2^14 took ~9.6s in dev, which felt broken.
 */
export const DEFAULT_LOG_N = 13;
const R = 8;
const P = 1;

export const lockSchema = z.object({
  m: z.enum(['private', 'giveaway']),
  h: z.string().max(200).optional(),
  s: z.string().min(16).max(64),
  n: z.number().int().min(10).max(20),
  c: z.string().min(20).max(30_000),
  /** Plaintext format. 1: raw bytes of a cashuB token (compact). Absent: JSON {"t": token}. */
  f: z.literal(1).optional(),
});
export type GiftLock = z.infer<typeof lockSchema>;

/** Case, spacing, accents and light punctuation don't matter: "Lagos!" == " lagos ". */
export function normalizeAnswer(answer: string): string {
  return answer
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[.,!?;:'"’‘“”`\-_()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export type Strength = { ok: true; warning?: string } | { ok: false; message: string };

export function answerStrength(answer: string, mode: LockMode): Strength {
  const a = normalizeAnswer(answer);
  const min = mode === 'giveaway' ? 6 : 4;
  if (a.length < min) return { ok: false, message: `Use at least ${min} characters.` };
  if (/^\d+$/.test(a) && a.length < 10) {
    return {
      ok: true,
      warning: 'Short number codes can be cracked quickly by anyone with the link. Add letters or make it longer.',
    };
  }
  if (mode === 'giveaway' && a.length < 10) {
    return { ok: true, warning: 'Anyone with the link can keep guessing. A longer answer is safer.' };
  }
  return { ok: true };
}

async function deriveKey(answer: string, salt: Uint8Array, logN: number): Promise<Uint8Array> {
  return scryptAsync(new TextEncoder().encode(normalizeAnswer(answer)), salt, {
    N: 2 ** logN,
    r: R,
    p: P,
    dkLen: 32,
  });
}

function random(bytes: number): Uint8Array {
  const out = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(out);
  return out;
}

export async function lockToken(
  token: string,
  answer: string,
  opts: { mode: LockMode; hint?: string; logN?: number },
): Promise<GiftLock> {
  const logN = opts.logN ?? DEFAULT_LOG_N;
  const salt = random(16);
  const nonce = random(12);
  const key = await deriveKey(answer, salt, logN);
  // cashuB tokens are base64url of CBOR: encrypt the raw bytes (a quarter smaller than the text).
  const raw = token.startsWith('cashuB') ? tryDecode(token.slice(6)) : null;
  const plain = raw ?? new TextEncoder().encode(JSON.stringify({ t: token }));
  const ct = gcm(key, nonce).encrypt(plain);
  const packed = new Uint8Array(nonce.length + ct.length);
  packed.set(nonce, 0);
  packed.set(ct, nonce.length);
  return {
    m: opts.mode,
    h: opts.hint?.trim() || undefined,
    s: base64urlnopad.encode(salt),
    n: logN,
    c: base64urlnopad.encode(packed),
    ...(raw ? { f: 1 as const } : {}),
  };
}

function tryDecode(b64url: string): Uint8Array | null {
  try {
    const bytes = base64urlnopad.decode(b64url.replace(/=+$/, ''));
    return base64urlnopad.encode(bytes) === b64url.replace(/=+$/, '') ? bytes : null;
  } catch {
    return null;
  }
}

/** Returns the token, or null when the answer is wrong (or the lock is corrupt). */
export async function unlockToken(lock: GiftLock, answer: string): Promise<string | null> {
  try {
    const salt = base64urlnopad.decode(lock.s);
    const packed = base64urlnopad.decode(lock.c);
    const key = await deriveKey(answer, salt, lock.n);
    const plain = gcm(key, packed.slice(0, 12)).decrypt(packed.slice(12));
    if (lock.f === 1) return `cashuB${base64urlnopad.encode(plain)}`;
    const parsed = z.object({ t: z.string().min(10) }).safeParse(JSON.parse(new TextDecoder().decode(plain)));
    return parsed.success ? parsed.data.t : null;
  } catch {
    return null; // GCM tag mismatch: wrong answer
  }
}
