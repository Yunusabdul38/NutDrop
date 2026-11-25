/**
 * Web fallback for secret storage.
 *
 * Browsers have no equivalent of the iOS Keychain / Android Keystore. The web
 * claim wallet stores its recovery phrase in localStorage, scoped to this
 * origin. This is weaker than native storage: any script running on the origin
 * can read it. The web wallet is intended as a lightweight "claim and move on"
 * wallet; the UI tells recipients to back up the phrase or move funds to the app.
 */
export const secureStorage = {
  isHardwareBacked: false,
  async get(key: string): Promise<string | null> {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  async set(key: string, value: string): Promise<void> {
    globalThis.localStorage.setItem(key, value);
  },
  async remove(key: string): Promise<void> {
    globalThis.localStorage?.removeItem(key);
  },
};
