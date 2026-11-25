import type { SQLiteDatabase } from 'expo-sqlite';
import type { GiftLock } from '../gifts/gift-lock';
import type { Gift, GiftDirection, GiftStatus } from '../../types/gift';
import { randomId } from '../../utils/id';
import { getAppDatabase } from './database';
import type { GiftEventType, GiftRepository } from './gift-repository-types';

interface GiftRow {
  id: string;
  direction: GiftDirection;
  amount: number;
  unit: 'sat';
  sender_name: string | null;
  recipient_name: string | null;
  message: string | null;
  theme: Gift['theme'];
  mint_url: string;
  status: GiftStatus;
  created_at: number;
  updated_at: number;
  claimed_at: number | null;
  token_reference: string;
  delivery: string | null;
  recipient_email: string | null;
  lock_json: string | null;
  fundraiser_id: string | null;
}

const rowToGift = (r: GiftRow): Gift => ({
  id: r.id,
  direction: r.direction,
  amount: r.amount,
  unit: r.unit,
  senderName: r.sender_name ?? undefined,
  recipientName: r.recipient_name ?? undefined,
  message: r.message ?? undefined,
  theme: r.theme,
  mintUrl: r.mint_url,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  claimedAt: r.claimed_at ?? undefined,
  tokenReference: r.token_reference,
  delivery: (r.delivery as Gift['delivery']) ?? undefined,
  recipientEmail: r.recipient_email ?? undefined,
  lock: r.lock_json ? (JSON.parse(r.lock_json) as GiftLock) : undefined,
  fundraiserId: r.fundraiser_id ?? undefined,
});

let db: SQLiteDatabase | null = null;
const requireDb = () => {
  if (!db) throw new Error('Gift repository not initialized');
  return db;
};

export const giftRepository: GiftRepository = {
  async init() {
    db = await getAppDatabase();
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS gifts (
        id TEXT PRIMARY KEY NOT NULL,
        direction TEXT NOT NULL,
        amount INTEGER NOT NULL,
        unit TEXT NOT NULL,
        sender_name TEXT,
        recipient_name TEXT,
        message TEXT,
        theme TEXT NOT NULL,
        mint_url TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        claimed_at INTEGER,
        token_reference TEXT NOT NULL UNIQUE
      );
      CREATE INDEX IF NOT EXISTS idx_gifts_created ON gifts(created_at DESC);
      CREATE TABLE IF NOT EXISTS gift_events (
        id TEXT PRIMARY KEY NOT NULL,
        gift_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        details TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_gift_events_gift ON gift_events(gift_id);
    `);
    // Versioned migrations (PRAGMA user_version).
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    let version = row?.user_version ?? 0;
    if (version < 1) {
      await db.execAsync(`
        ALTER TABLE gifts ADD COLUMN delivery TEXT;
        ALTER TABLE gifts ADD COLUMN recipient_email TEXT;
        ALTER TABLE gifts ADD COLUMN lock_json TEXT;
        PRAGMA user_version = 1;
      `);
      version = 1;
    }
    if (version < 2) {
      await db.execAsync(`
        ALTER TABLE gifts ADD COLUMN fundraiser_id TEXT;
        CREATE TABLE IF NOT EXISTS fundraisers (
          id TEXT PRIMARY KEY NOT NULL,
          title TEXT NOT NULL,
          organizer TEXT,
          theme TEXT NOT NULL,
          goal INTEGER,
          pubkey TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          collected INTEGER NOT NULL DEFAULT 0
        );
        PRAGMA user_version = 2;
      `);
      version = 2;
    }
    // Note: some dev databases reached user_version 3 (a since-removed claimed_by column,
    // harmless if present). The next migration must be `version < 4`.
  },

  async upsert(g) {
    await requireDb().runAsync(
      `INSERT INTO gifts (id, direction, amount, unit, sender_name, recipient_name, message, theme, mint_url,
         status, created_at, updated_at, claimed_at, token_reference, delivery, recipient_email, lock_json, fundraiser_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at,
         claimed_at = excluded.claimed_at, amount = excluded.amount, token_reference = excluded.token_reference,
         delivery = excluded.delivery, recipient_email = excluded.recipient_email, lock_json = excluded.lock_json, fundraiser_id = excluded.fundraiser_id`,
      [
        g.id,
        g.direction,
        g.amount,
        g.unit,
        g.senderName ?? null,
        g.recipientName ?? null,
        g.message ?? null,
        g.theme,
        g.mintUrl,
        g.status,
        g.createdAt,
        g.updatedAt,
        g.claimedAt ?? null,
        g.tokenReference,
        g.delivery ?? null,
        g.recipientEmail ?? null,
        g.lock ? JSON.stringify(g.lock) : null,
        g.fundraiserId ?? null,
      ],
    );
  },

  async get(id) {
    const row = await requireDb().getFirstAsync<GiftRow>('SELECT * FROM gifts WHERE id = ?', [id]);
    return row ? rowToGift(row) : null;
  },

  async findByTokenReference(ref) {
    const row = await requireDb().getFirstAsync<GiftRow>('SELECT * FROM gifts WHERE token_reference = ?', [ref]);
    return row ? rowToGift(row) : null;
  },

  async list(direction) {
    const rows = direction
      ? await requireDb().getAllAsync<GiftRow>('SELECT * FROM gifts WHERE direction = ? ORDER BY created_at DESC', [
          direction,
        ])
      : await requireDb().getAllAsync<GiftRow>('SELECT * FROM gifts ORDER BY created_at DESC');
    return rows.map(rowToGift);
  },

  async updateStatus(id, status, extra) {
    await requireDb().runAsync(
      'UPDATE gifts SET status = ?, updated_at = ?, claimed_at = COALESCE(?, claimed_at) WHERE id = ?',
      [status, Date.now(), extra?.claimedAt ?? null, id],
    );
  },

  async addEvent(giftId: string, type: GiftEventType, details) {
    await requireDb().runAsync(
      'INSERT INTO gift_events (id, gift_id, event_type, created_at, details) VALUES (?, ?, ?, ?, ?)',
      [randomId(), giftId, type, Date.now(), details ? JSON.stringify(details) : null],
    );
  },
};
