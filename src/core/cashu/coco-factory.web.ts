import type { Manager } from '@cashu/coco-core';

/**
 * Milestone 1: the web build is a gift PREVIEW page only (open in app / import
 * into another Cashu wallet). Browser-native claiming (Coco + @cashu/coco-indexeddb)
 * is a separate, later milestone.
 */
export async function createCocoManager(_opts: {
  dbName: string;
  seedGetter: () => Promise<Uint8Array>;
  deferWatchers?: boolean;
}): Promise<Manager> {
  throw new Error('Wallet is not available in the browser yet. Open the gift in the NutDrop app.');
}

export async function enableNetworkWatchers(_manager: Manager): Promise<void> {}
