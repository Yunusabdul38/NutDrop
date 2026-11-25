/**
 * Must be imported before anything that touches @noble/* or cashu-ts.
 * Hermes has no WebCrypto; noble's randomBytes needs crypto.getRandomValues.
 * expo-crypto provides a CSPRNG-backed implementation that ships in Expo Go.
 * TextEncoder/TextDecoder are provided by Expo's runtime.
 */
import { getRandomValues } from 'expo-crypto';

const g = globalThis as { crypto?: Partial<Crypto> };
if (!g.crypto) g.crypto = {};
if (typeof g.crypto.getRandomValues !== 'function') {
  g.crypto.getRandomValues = getRandomValues as Crypto['getRandomValues'];
}
