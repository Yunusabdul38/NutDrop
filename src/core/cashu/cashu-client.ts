import type { Manager } from '@cashu/coco-core';
import { DEFAULT_MINT_URL } from '../../config';
import { getSeed } from '../security/seed';
import { log } from '../security/secret-redaction';
import { createCocoManager } from './coco-factory';

/**
 * The user's wallet: a single Coco manager for the app.
 * UI code must not import this directly — use the services in this folder.
 */
let managerPromise: Promise<Manager> | null = null;

export function getCoco(): Promise<Manager> {
  if (!managerPromise) {
    managerPromise = createManager().catch((err) => {
      managerPromise = null; // allow retry after e.g. a network failure
      throw err;
    });
  }
  return managerPromise;
}

async function createManager(): Promise<Manager> {
  // Watchers are on by default: the proof-state watcher marks a gift as
  // claimed when the mint reports its proofs spent (NUT-07/NUT-17).
  const manager = await createCocoManager({ dbName: 'coco.db', seedGetter: getSeed });

  // Make sure the default mint is registered and trusted. addMint fetches the
  // mint info and keysets, so this needs the network on first launch.
  try {
    if (!(await manager.mint.isTrustedMint(DEFAULT_MINT_URL))) {
      await manager.mint.addMint(DEFAULT_MINT_URL, { trusted: true });
    }
  } catch (err) {
    log.warn('Could not register default mint yet', err);
  }

  // Recover operations interrupted by an app kill (spec §14.4).
  await Promise.allSettled([manager.ops.send.recovery.run(), manager.ops.receive.recovery.run()]);

  return manager;
}
