import { generateMnemonic, mnemonicToSeed, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
import { secureStorage } from './secure-storage';

/**
 * Wallet seed management (BIP-39, NUT-13 deterministic secrets).
 *
 * - The 12-word mnemonic is the user's backup. Stored in secure storage.
 * - The 64-byte BIP-39 seed is what Coco's `seedGetter` needs. Deriving it runs
 *   PBKDF2 (2048 rounds), which is slow on Hermes, so the derived seed is
 *   cached in secure storage too.
 */
const MNEMONIC_KEY = 'nutdrop.wallet.mnemonic';
const SEED_KEY = 'nutdrop.wallet.seed';
const BACKUP_ACK_KEY = 'nutdrop.wallet.backup_ack';

let cachedSeed: Uint8Array | null = null;

export async function hasWallet(): Promise<boolean> {
  return (await secureStorage.get(MNEMONIC_KEY)) !== null;
}

export async function createWallet(): Promise<void> {
  if (await hasWallet()) throw new Error('A wallet already exists on this device.');
  const mnemonic = generateMnemonic(wordlist, 128);
  await persistMnemonic(mnemonic);
}

export async function importWallet(mnemonic: string): Promise<void> {
  const normalized = mnemonic.trim().toLowerCase().split(/\s+/).join(' ');
  if (!validateMnemonic(normalized, wordlist)) throw new Error('That recovery phrase is not valid.');
  await persistMnemonic(normalized);
}

async function persistMnemonic(mnemonic: string): Promise<void> {
  const seed = await mnemonicToSeed(mnemonic);
  await secureStorage.set(MNEMONIC_KEY, mnemonic);
  await secureStorage.set(SEED_KEY, bytesToHex(seed));
  cachedSeed = seed;
}

export async function getSeed(): Promise<Uint8Array> {
  if (cachedSeed) return cachedSeed;
  const hex = await secureStorage.get(SEED_KEY);
  if (hex) {
    cachedSeed = hexToBytes(hex);
    return cachedSeed;
  }
  const mnemonic = await secureStorage.get(MNEMONIC_KEY);
  if (!mnemonic) throw new Error('No wallet found on this device.');
  cachedSeed = await mnemonicToSeed(mnemonic);
  await secureStorage.set(SEED_KEY, bytesToHex(cachedSeed));
  return cachedSeed;
}

/** Only call from the backup screen, never log the result. */
export async function revealMnemonic(): Promise<string[]> {
  const mnemonic = await secureStorage.get(MNEMONIC_KEY);
  if (!mnemonic) throw new Error('No wallet found on this device.');
  return mnemonic.split(' ');
}

export async function isBackupAcknowledged(): Promise<boolean> {
  return (await secureStorage.get(BACKUP_ACK_KEY)) === '1';
}

export async function acknowledgeBackup(): Promise<void> {
  await secureStorage.set(BACKUP_ACK_KEY, '1');
}
