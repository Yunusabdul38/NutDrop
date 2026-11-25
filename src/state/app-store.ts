import { create } from 'zustand';
import { getCoco } from '../core/cashu/cashu-client';
import { walletService, type WalletBalance } from '../core/cashu/wallet-service';
import { giftService } from '../core/gifts/gift-service';
import { log } from '../core/security/secret-redaction';
import { createWallet, hasWallet, importWallet, isBackupAcknowledged } from '../core/security/seed';
import { giftRepository } from '../core/storage/gift-repository';
import type { Gift } from '../types/gift';

type BootStatus = 'booting' | 'no_wallet' | 'starting' | 'ready' | 'error';

interface AppState {
  status: BootStatus;
  error?: string;
  backupAcknowledged: boolean;
  balance: WalletBalance | null;
  gifts: Gift[];
  /** Check for an existing wallet and start Coco if there is one. */
  boot(): Promise<void>;
  createNewWallet(): Promise<void>;
  restoreWallet(mnemonic: string): Promise<void>;
  setBackupAcknowledged(): void;
  refreshBalance(): Promise<void>;
  refreshGifts(): Promise<void>;
  /** Ask the mint which waiting gifts were opened (and who won giveaways), then refresh. */
  syncGifts(): Promise<void>;
}

let unsubscribers: (() => void)[] = [];
/** Shared in-flight work so concurrent callers (root layout, claim page, tests) await the same start. */
let startPromise: Promise<void> | null = null;
let bootPromise: Promise<void> | null = null;

export const useAppStore = create<AppState>((set, get) => {
  /** Start once; concurrent callers join the in-flight start. A failed start can be retried. */
  function start(): Promise<void> {
    if (get().status === 'ready') return Promise.resolve();
    startPromise ??= doStart().finally(() => {
      startPromise = null;
    });
    return startPromise;
  }

  /** Start Coco, wire balance + gift-status listeners, reconcile interrupted gifts. */
  async function doStart() {
    set({ status: 'starting', error: undefined });
    try {
      await giftRepository.init();
      await getCoco();
      await giftService.reconcile();
      unsubscribers.forEach((u) => u());
      unsubscribers = [
        await walletService.onBalanceChanged(() => void get().refreshBalance()),
        await giftService.watch(() => void get().refreshGifts()),
      ];
      set({ status: 'ready', backupAcknowledged: await isBackupAcknowledged() });
      await Promise.all([get().refreshBalance(), get().refreshGifts()]);
    } catch (err) {
      log.error('Wallet start failed', err);
      set({ status: 'error', error: 'We could not start your wallet. Check your connection and try again.' });
    }
  }

  return {
    status: 'booting',
    backupAcknowledged: false,
    balance: null,
    gifts: [],

    boot() {
      if (get().status === 'ready') return Promise.resolve();
      bootPromise ??= (async () => {
        if (!(await hasWallet())) {
          set({ status: 'no_wallet' });
          return;
        }
        await start();
      })().finally(() => {
        bootPromise = null;
      });
      return bootPromise;
    },

    async createNewWallet() {
      await createWallet();
      await start();
    },

    async restoreWallet(mnemonic) {
      await importWallet(mnemonic);
      await start();
      // Recover ecash from the deterministic seed (NUT-09 restore / NUT-13 derivation).
      const coco = await getCoco();
      await coco.wallet.restore(walletService.getMintUrl());
      await get().refreshBalance();
    },

    setBackupAcknowledged() {
      set({ backupAcknowledged: true });
    },

    async refreshBalance() {
      try {
        set({ balance: await walletService.getBalance() });
      } catch (err) {
        log.warn('Balance refresh failed', err);
      }
    },

    async refreshGifts() {
      set({ gifts: await giftService.getGiftHistory() });
    },

    async syncGifts() {
      if (get().status !== 'ready') return;
      if (await giftService.refreshOpenGifts().catch(() => false)) await get().refreshGifts();
    },
  };
});
