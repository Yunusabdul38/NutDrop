import type { Gift } from '../../types/gift';
import type { GiftRepository } from './gift-repository-types';

/**
 * Web gift history: non-secret metadata in localStorage. The web build is the
 * recipient claim experience, so this mostly holds received gifts.
 */
const KEY = 'nutdrop.gifts.v1';

function readAll(): Gift[] {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    return raw ? (JSON.parse(raw) as Gift[]) : [];
  } catch {
    return [];
  }
}

function writeAll(gifts: Gift[]) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(gifts));
  } catch {
    // Storage unavailable (private mode). History is a convenience; ignore.
  }
}

export const giftRepository: GiftRepository = {
  async init() {},
  async upsert(gift) {
    const all = readAll().filter((g) => g.id !== gift.id);
    writeAll([gift, ...all]);
  },
  async get(id) {
    return readAll().find((g) => g.id === id) ?? null;
  },
  async findByTokenReference(ref) {
    return readAll().find((g) => g.tokenReference === ref) ?? null;
  },
  async list(direction) {
    return readAll()
      .filter((g) => !direction || g.direction === direction)
      .sort((a, b) => b.createdAt - a.createdAt);
  },
  async updateStatus(id, status, extra) {
    writeAll(
      readAll().map((g) =>
        g.id === id ? { ...g, status, updatedAt: Date.now(), claimedAt: extra?.claimedAt ?? g.claimedAt } : g,
      ),
    );
  },
  async addEvent() {},
};
