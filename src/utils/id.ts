import { base64urlnopad } from '@scure/base';

/** URL-safe random id with 128 bits of entropy (uses crypto.getRandomValues). */
export function randomId(bytes = 16): string {
  const buf = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(buf);
  return base64urlnopad.encode(buf);
}
