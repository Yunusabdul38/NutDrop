import { initializeCoco, type Manager } from '@cashu/coco-core';
import { SqliteRepositories } from '@cashu/coco-expo-sqlite';
import { openDatabaseAsync } from 'expo-sqlite';

/**
 * Build a Coco manager backed by the official Expo SQLite adapter.
 * Each wallet instance gets its own database file and its own seed.
 */
export async function createCocoManager(opts: {
  dbName: string;
  seedGetter: () => Promise<Uint8Array>;
  /**
   * Start without the two network watchers (proof state, mint operations) so
   * the wallet opens without waiting on the mint; the caller enables them
   * right after with `enableNetworkWatchers`.
   */
  deferWatchers?: boolean;
}): Promise<Manager> {
  const database = await openDatabaseAsync(opts.dbName);
  const repo = new SqliteRepositories({ database });
  await repo.init(); // runs Coco's schema migrations
  return initializeCoco({
    repo,
    seedGetter: opts.seedGetter,
    ...(opts.deferWatchers
      ? { watchers: { proofStateWatcher: { disabled: true }, mintOperationWatcher: { disabled: true } } }
      : {}),
  });
}

/** Turn on the watchers deferred by `deferWatchers` (they scan existing inflight proofs/quotes). */
export async function enableNetworkWatchers(manager: Manager): Promise<void> {
  await Promise.allSettled([manager.enableProofStateWatcher(), manager.enableMintOperationWatcher()]);
}
