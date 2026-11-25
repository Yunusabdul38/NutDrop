import type { GiftTheme } from '../../types/gift';
import { getAppDatabase } from '../storage/database';

/** A fundraiser this device created (its owner secret lives in SecureStore). */
export interface OwnedFundraiser {
  id: string;
  title: string;
  organizer?: string;
  theme: GiftTheme;
  goal: number | null;
  pubkey: string;
  createdAt: number;
  /** Sats collected into this wallet so far. */
  collected: number;
}

interface Row {
  id: string;
  title: string;
  organizer: string | null;
  theme: GiftTheme;
  goal: number | null;
  pubkey: string;
  created_at: number;
  collected: number;
}

const toOwned = (r: Row): OwnedFundraiser => ({
  id: r.id,
  title: r.title,
  organizer: r.organizer ?? undefined,
  theme: r.theme,
  goal: r.goal,
  pubkey: r.pubkey,
  createdAt: r.created_at,
  collected: r.collected,
});

/** Table is created by the gifts migration (giftRepository.init runs first at app start). */
export const fundraiserRepository = {
  async add(f: OwnedFundraiser) {
    const db = await getAppDatabase();
    await db.runAsync(
      'INSERT OR REPLACE INTO fundraisers (id, title, organizer, theme, goal, pubkey, created_at, collected) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [f.id, f.title, f.organizer ?? null, f.theme, f.goal, f.pubkey, f.createdAt, f.collected],
    );
  },
  async list(): Promise<OwnedFundraiser[]> {
    const db = await getAppDatabase();
    return (await db.getAllAsync<Row>('SELECT * FROM fundraisers ORDER BY created_at DESC')).map(toOwned);
  },
  async get(id: string): Promise<OwnedFundraiser | null> {
    const db = await getAppDatabase();
    const row = await db.getFirstAsync<Row>('SELECT * FROM fundraisers WHERE id = ?', [id]);
    return row ? toOwned(row) : null;
  },
  async addCollected(id: string, sats: number) {
    const db = await getAppDatabase();
    await db.runAsync('UPDATE fundraisers SET collected = collected + ? WHERE id = ?', [sats, id]);
  },
};
