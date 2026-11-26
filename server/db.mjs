// Database access for the NutDrop API.
//
// - Production (Vercel): Neon Postgres via `pg` on DATABASE_URL (pooled).
// - Local dev / tests: PGlite (embedded Postgres) when DATABASE_URL is unset;
//   NUTDROP_PGLITE_DIR persists it on disk, otherwise it is in memory.
//
// Migrations (db/migrations/NNNN_*.sql) run once per process, all inside ONE
// transaction guarded by pg_advisory_xact_lock and recorded in
// schema_migrations, so concurrent cold starts can't race and a failing
// migration rolls back instead of half-applying.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MIGRATIONS_DIR = fileURLToPath(new URL('../db/migrations/', import.meta.url));
const LOCK_ID = 727_101; // arbitrary, constant for this app

/**
 * @typedef {{ rows: any[] }} Result
 * @typedef {{ query: (text: string, params?: unknown[]) => Promise<Result>, exec: (sql: string) => Promise<void> }} Queryable
 * @typedef {Queryable & { tx: <T>(fn: (q: Queryable) => Promise<T>) => Promise<T>, close: () => Promise<void> }} Db
 */

/** @returns {Promise<Db>} */
async function connectPg(url) {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 });
  const wrap = (c) => ({
    query: (text, params) => c.query(text, params),
    exec: async (sql) => {
      await c.query(sql);
    },
  });
  return {
    ...wrap(pool),
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const out = await fn(wrap(client));
        await client.query('COMMIT');
        return out;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

/** @returns {Promise<Db>} */
async function connectPglite(dir) {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = dir ? new PGlite(dir) : new PGlite();
  const wrap = (c) => ({
    query: (text, params) => c.query(text, params),
    exec: async (sql) => {
      await c.exec(sql);
    },
  });
  return { ...wrap(db), tx: (fn) => db.transaction((t) => fn(wrap(t))), close: () => db.close() };
}

async function migrate(db) {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => /^\d{4}_.+\.sql$/.test(f))
    .sort();
  await db.tx(async (q) => {
    await q.query('SELECT pg_advisory_xact_lock($1)', [LOCK_ID]);
    await q.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    const done = new Set((await q.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    for (const f of files) {
      if (done.has(f)) continue;
      await q.exec(readFileSync(MIGRATIONS_DIR + f, 'utf8'));
      await q.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
    }
  });
}

/** Open a database and bring its schema up to date. */
export async function openDb({ url = process.env.DATABASE_URL, pgliteDir = process.env.NUTDROP_PGLITE_DIR } = {}) {
  const db = url ? await connectPg(url) : await connectPglite(pgliteDir);
  await migrate(db);
  return db;
}

let shared = null;
/** One migrated database per process (a warm serverless instance reuses it). */
export function getDb() {
  shared ??= openDb().catch((err) => {
    shared = null; // let the next request retry (e.g. a Neon cold start timed out)
    throw err;
  });
  return shared;
}

/**
 * Shared, database-backed rate limit: at most `max` hits per key per hour.
 * @returns {(key: string, max: number) => Promise<boolean>}
 */
export function dbRateLimiter(db) {
  return async (key, max) => {
    const now = Date.now();
    const since = now - 3_600_000;
    if (Math.random() < 0.05) await db.query('DELETE FROM rate_hits WHERE at < $1', [since]);
    const { rows } = await db.query('SELECT count(*)::int AS n FROM rate_hits WHERE key = $1 AND at >= $2', [key, since]);
    if (rows[0].n >= max) return false;
    await db.query('INSERT INTO rate_hits (key, at) VALUES ($1, $2)', [key, now]);
    return true;
  };
}
