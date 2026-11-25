import type { Manager } from '@cashu/coco-core';
import { DEFAULT_MINT_URL } from '../../config';
import { getSeed } from '../security/seed';
import { log } from '../security/secret-redaction';
import { createCocoManager, enableNetworkWatchers } from './coco-factory';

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
  // Open the wallet without waiting on the mint: the network watchers (the
  // proof-state watcher marks a gift claimed when the mint reports its proofs
  // spent, NUT-07/NUT-17) are switched on in the background below.
  const manager = await createCocoManager({ dbName: 'coco.db', seedGetter: getSeed, deferWatchers: true });

  // Make sure the default mint is registered and trusted. addMint fetches the
  // mint info and keysets, so this needs the network on first launch only.
  try {
    if (!(await manager.mint.isTrustedMint(DEFAULT_MINT_URL))) {
      await manager.mint.addMint(DEFAULT_MINT_URL, { trusted: true });
    }
  } catch (err) {
    log.warn('Could not register default mint yet', err);
  }

  // Background: start the network watchers and recover receives interrupted by
  // an app kill (spec §14.4). Coco already ran send recovery during init.
  void (async () => {
    await enableNetworkWatchers(manager);
    await manager.ops.receive.recovery.run().catch((err) => log.warn('Receive recovery failed', err));
  })();

  return manager;
}
