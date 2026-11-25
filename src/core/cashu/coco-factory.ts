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
}): Promise<Manager> {
  const database = await openDatabaseAsync(opts.dbName);
  const repo = new SqliteRepositories({ database });
  await repo.init(); // runs Coco's schema migrations
  return initializeCoco({ repo, seedGetter: opts.seedGetter });
}
