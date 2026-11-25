import * as SecureStore from 'expo-secure-store';

/**
 * Native secret storage: iOS Keychain / Android Keystore via expo-secure-store.
 * Values must be small (< 2 KB). Use only for secrets (mnemonic, seed).
 */
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export const secureStorage = {
  isHardwareBacked: true,
  async get(key: string): Promise<string | null> {
    return SecureStore.getItemAsync(key, options);
  },
  async set(key: string, value: string): Promise<void> {
    await SecureStore.setItemAsync(key, value, options);
  },
  async remove(key: string): Promise<void> {
    await SecureStore.deleteItemAsync(key, options);
  },
};
