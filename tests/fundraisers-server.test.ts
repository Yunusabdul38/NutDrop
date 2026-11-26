import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDb } from '../server/db.mjs';
import { handleFundraisers } from '../server/fundraisers.mjs';

const MINT = 'https://testnut.cashu.space';
const KEY = '02' + 'ab'.repeat(32);
const OTHER = '03' + 'cd'.repeat(32);
const SECRET = 'owner-secret-'.padEnd(48, 'x');
const env = { EXPO_PUBLIC_DEFAULT_MINT_URL: MINT };
const allow = () => true;

/** Hand-built cashuA (v3 JSON) token whose proofs carry the given secrets. */
function token(secrets: string[], mint = MINT, amount = 8) {
  const proofs = secrets.map((secret) => ({ id: '009a1f293253e41e', amount, secret, C: '02' + '11'.repeat(32) }));
  const json = JSON.stringify({ token: [{ mint, proofs }], unit: 'sat' });
  return 'cashuA' + Buffer.from(json).toString('base64url');
}
const p2pk = (key: string, nonce = Math.random().toString(16).slice(2)) => JSON.stringify(['P2PK', { nonce, data: key }]);

type Db = Awaited<ReturnType<typeof openDb>>;
let db: Db;
const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  (await handleFundraisers({ method, path, body, headers, ip: '1.2.3.4' }, { db, env, allow }))!;

async function createFundraiser() {
  const res = (await call('POST', '/api/fundraisers', {
    title: 'Clean water for Kano',
    story: 'Help us build a well.',
    organizer: 'Aisha',
    goal: 100000,
    theme: 'support',
    pubkey: KEY,
    ownerHash: createHash('sha256').update(SECRET).digest('hex'),
  }));
  expect(res.status).toBe(201);
  return (res.json as { id: string }).id;
}

beforeEach(async () => {
  db = await openDb({ url: '', pgliteDir: '' }); // fresh in-memory Postgres (PGlite) with migrations applied
});
afterEach(async () => {
  await db.close();
});

describe('fundraiser server', () => {
  it('creates a fundraiser and serves a public view without secrets', async () => {
    const id = await createFundraiser();
    const view = (await call('GET', `/api/fundraisers/${id}`)).json as Record<string, unknown>;
    expect(view.title).toBe('Clean water for Kano');
    expect(view.raised).toBe(0);
    expect(JSON.stringify(view)).not.toContain('ownerHash');
  });

  it('rejects bad create input', async () => {
    expect((await call('POST', '/api/fundraisers', { title: 'ok title', pubkey: 'nope', ownerHash: 'a'.repeat(64) })).status).toBe(400);
    expect((await call('POST', '/api/fundraisers', { title: 'x', pubkey: KEY, ownerHash: 'a'.repeat(64) })).status).toBe(400);
  });

  it('accepts only donations locked to the fundraiser key, on the right mint', async () => {
    const id = await createFundraiser();
    const path = `/api/fundraisers/${id}/donations`;
    expect((await call('POST', path, { token: token([p2pk(KEY), p2pk(KEY)]), amount: 15, name: 'Musa', message: 'Good luck!' })).status).toBe(201);
    expect((await call('POST', path, { token: token([p2pk(OTHER)]) })).status).toBe(400); // someone else's key
    expect((await call('POST', path, { token: token(['plain-secret-not-locked']) })).status).toBe(400); // spendable by anyone
    expect((await call('POST', path, { token: token([p2pk(KEY), 'plain']) })).status).toBe(400); // partly unlocked
    expect((await call('POST', path, { token: token([p2pk(KEY)], 'https://evil.mint') })).status).toBe(400); // wrong mint
    expect((await call('POST', path, { token: 'garbage-token-garbage-token' })).status).toBe(400);

    const view = (await call('GET', `/api/fundraisers/${id}`)).json as { raised: number; donors: number; recent: { name: string }[] };
    expect(view.raised).toBe(15); // stated amount, capped by token value (16)
    expect(view.donors).toBe(1);
    expect(view.recent[0].name).toBe('Musa');
    expect(JSON.stringify(view)).not.toContain('cashu');
  });

  it('caps the displayed amount at the real token value and ignores duplicates', async () => {
    const id = await createFundraiser();
    const t = token([p2pk(KEY)]); // worth 8
    (await call('POST', `/api/fundraisers/${id}/donations`, { token: t, amount: 1_000_000 }));
    const dup = (await call('POST', `/api/fundraisers/${id}/donations`, { token: t, amount: 1_000_000 }));
    expect((dup.json as { duplicate?: boolean }).duplicate).toBe(true);
    const view = (await call('GET', `/api/fundraisers/${id}`)).json as { raised: number; donors: number };
    expect(view).toMatchObject({ raised: 8, donors: 1 });
  });

  it('only the owner can read the inbox; acking deletes stored tokens', async () => {
    const id = await createFundraiser();
    (await call('POST', `/api/fundraisers/${id}/donations`, { token: token([p2pk(KEY)]), anonymous: true, name: 'Hidden' }));
    expect((await call('GET', `/api/fundraisers/${id}/inbox`)).status).toBe(403);
    expect((await call('GET', `/api/fundraisers/${id}/inbox`, undefined, { 'x-owner-secret': 'wrong'.padEnd(40, 'z') })).status).toBe(403);

    const inbox = (await call('GET', `/api/fundraisers/${id}/inbox`, undefined, { 'x-owner-secret': SECRET })).json as {
      donations: { id: string; token: string }[];
    };
    expect(inbox.donations).toHaveLength(1);
    expect(inbox.donations[0].token).toMatch(/^cashuA/);

    (await call('POST', `/api/fundraisers/${id}/inbox/ack`, { ids: [inbox.donations[0].id] }, { 'x-owner-secret': SECRET }));
    const after = (await call('GET', `/api/fundraisers/${id}/inbox`, undefined, { 'x-owner-secret': SECRET })).json as {
      donations: unknown[];
    };
    expect(after.donations).toHaveLength(0);
    const stored = await db.query('SELECT token FROM donations WHERE fundraiser_id = $1', [id]);
    expect(stored.rows.every((r: { token: string | null }) => r.token === null)).toBe(true); // redeemed tokens are not kept
    // Anonymous donor's name was never stored
    expect(((await call('GET', `/api/fundraisers/${id}`)).json as { recent: { name: string | null }[] }).recent[0].name).toBeNull();
  });
});
