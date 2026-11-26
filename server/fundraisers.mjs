// Fundraisers: a public page + a donation mailbox.
//
// Donations arrive as Cashu tokens locked (P2PK, NUT-11) to the fundraiser's
// public key, so only the organizer's wallet can redeem them. The server can
// hold them without being custodial: a leaked token is useless to anyone else.
//
// Storage: Postgres (Neon in production, PGlite locally; see db.mjs). Owner
// actions are authorised with a secret the organizer's app generates; the
// server keeps only its SHA-256.
import { Buffer } from 'node:buffer';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { getTokenMetadata } from '@cashu/cashu-ts';

const THEMES = ['birthday', 'thank_you', 'celebration', 'happy', 'blessing', 'support', 'surprise'];
const PUBKEY_RE = /^(02|03)?[0-9a-f]{64}$/;
const ID_RE = /^[A-Za-z0-9_-]{8,40}$/;

const clean = (s, max) =>
  typeof s === 'string'
    ? s
        .replace(/[\u0000-\u001F\u007F‪-‮⁦-⁩]/g, ' ')
        .trim()
        .slice(0, max)
    : '';
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const sameHash = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const normMint = (u) =>
  String(u ?? '')
    .replace(/\/+$/, '')
    .toLowerCase();

const RECENT = 12;

async function publicView(db, f) {
  const { rows: totals } = await db.query(
    'SELECT coalesce(sum(amount), 0)::bigint AS raised, count(*)::int AS donors FROM donations WHERE fundraiser_id = $1',
    [f.id],
  );
  const { rows: recent } = await db.query(
    'SELECT name, message, amount, at FROM donations WHERE fundraiser_id = $1 ORDER BY at DESC, id DESC LIMIT $2',
    [f.id, RECENT],
  );
  return {
    id: f.id,
    title: f.title,
    story: f.story,
    organizer: f.organizer,
    theme: f.theme,
    goal: f.goal === null ? null : Number(f.goal),
    pubkey: f.pubkey,
    createdAt: Number(f.created_at),
    raised: Number(totals[0].raised),
    donors: totals[0].donors,
    recent: recent.map((d) => ({
      name: d.name || null,
      message: d.message || null,
      amount: Number(d.amount),
      at: Number(d.at),
    })),
  };
}

function ownerOk(f, secret) {
  return typeof secret === 'string' && secret.length >= 32 && sameHash(f.owner_hash, sha256(secret));
}

/**
 * @param {{ method: string, path: string, body: any, headers: Record<string,string|undefined>, ip: string }} req
 * @param {{ db: import('./db.mjs').Db, env: Record<string,string|undefined>, allow: (key: string, max: number) => Promise<boolean> | boolean }} ctx
 * @returns {Promise<{ status: number, json: object } | null>}  null = not a fundraiser route
 */
export async function handleFundraisers(req, ctx) {
  const { db, env, allow } = ctx;
  const parts = req.path.split('/').filter(Boolean); // api, fundraisers, :id, ...
  if (parts[0] !== 'api' || parts[1] !== 'fundraisers') return null;
  const mint = normMint(env.EXPO_PUBLIC_DEFAULT_MINT_URL ?? 'https://testnut.cashu.space');

  // POST /api/fundraisers  (create)
  if (parts.length === 2 && req.method === 'POST') {
    if (!(await allow(`create:${req.ip}`, 10)))
      return { status: 429, json: { error: 'Too many fundraisers created. Try later.' } };
    const b = req.body ?? {};
    const title = clean(b.title, 60);
    const pubkey = typeof b.pubkey === 'string' ? b.pubkey.toLowerCase() : '';
    const ownerHash = typeof b.ownerHash === 'string' ? b.ownerHash.toLowerCase() : '';
    if (title.length < 3) return { status: 400, json: { error: 'Give the fundraiser a title.' } };
    if (!PUBKEY_RE.test(pubkey)) return { status: 400, json: { error: 'Invalid fundraiser key.' } };
    if (!/^[0-9a-f]{64}$/.test(ownerHash)) return { status: 400, json: { error: 'Invalid owner proof.' } };
    const goal = Number.isSafeInteger(b.goal) && b.goal > 0 && b.goal <= 100_000_000 ? b.goal : null;
    const id = randomBytes(9).toString('base64url');
    await db.query(
      `INSERT INTO fundraisers (id, title, story, organizer, theme, goal, pubkey, owner_hash, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        id,
        title,
        clean(b.story, 600),
        clean(b.organizer, 40),
        THEMES.includes(b.theme) ? b.theme : 'support',
        goal,
        pubkey,
        ownerHash,
        Date.now(),
      ],
    );
    return { status: 201, json: { id } };
  }

  const id = parts[2];
  if (!id || !ID_RE.test(id)) return { status: 404, json: { error: 'Fundraiser not found.' } };
  const { rows } = await db.query('SELECT * FROM fundraisers WHERE id = $1', [id]);
  const f = rows[0];
  if (!f) return { status: 404, json: { error: 'Fundraiser not found.' } };

  // GET /api/fundraisers/:id  (public page)
  if (parts.length === 3 && req.method === 'GET') return { status: 200, json: await publicView(db, f) };

  // POST /api/fundraisers/:id/donations  (donate)
  if (parts.length === 4 && parts[3] === 'donations' && req.method === 'POST') {
    if (!(await allow(`donate:${req.ip}`, 30)))
      return { status: 429, json: { error: 'Too many donations right now. Try again shortly.' } };
    const b = req.body ?? {};
    const token = typeof b.token === 'string' ? b.token.trim() : '';
    if (token.length < 20 || token.length > 40_000) return { status: 400, json: { error: 'Invalid donation.' } };
    let meta;
    try {
      meta = getTokenMetadata(token);
    } catch {
      return { status: 400, json: { error: 'Invalid donation.' } };
    }
    if (normMint(meta.mint) !== mint)
      return { status: 400, json: { error: 'Donations must use this fundraiser’s mint.' } };
    if (meta.unit !== 'sat') return { status: 400, json: { error: 'Only sats are accepted.' } };
    // Every proof must be locked to this fundraiser's key, so nobody else can spend it.
    const lockedToUs = meta.incompleteProofs.every((p) => {
      try {
        const s = JSON.parse(p.secret);
        const extraKeys = s?.[1]?.tags?.find?.((t) => t[0] === 'pubkeys');
        return s[0] === 'P2PK' && String(s[1].data).toLowerCase() === f.pubkey && !extraKeys;
      } catch {
        return false;
      }
    });
    if (!meta.incompleteProofs.length || !lockedToUs) {
      return { status: 400, json: { error: 'This donation isn’t locked to the fundraiser.' } };
    }
    const tokenAmount = meta.amount.toNumber();
    // Displayed amount: the donor's stated gift amount, never more than the token holds.
    const stated = Number.isSafeInteger(b.amount) && b.amount > 0 ? b.amount : tokenAmount;
    const inserted = await db.query(
      `INSERT INTO donations (id, fundraiser_id, token, token_hash, amount, name, message, at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (fundraiser_id, token_hash) DO NOTHING
       RETURNING id`,
      [
        randomBytes(9).toString('base64url'),
        f.id,
        token,
        sha256(token),
        Math.min(stated, tokenAmount),
        b.anonymous ? '' : clean(b.name, 40),
        clean(b.message, 200),
        Date.now(),
      ],
    );
    if (!inserted.rows.length) return { status: 200, json: { ok: true, duplicate: true } };
    return { status: 201, json: { ok: true } };
  }

  // Owner routes
  const secret = req.headers['x-owner-secret'];
  if (parts.length === 4 && parts[3] === 'inbox' && req.method === 'GET') {
    if (!ownerOk(f, secret)) return { status: 403, json: { error: 'Not allowed.' } };
    const { rows: waiting } = await db.query(
      'SELECT id, token, amount FROM donations WHERE fundraiser_id = $1 AND NOT collected ORDER BY at',
      [f.id],
    );
    return {
      status: 200,
      json: { donations: waiting.map((d) => ({ id: d.id, token: d.token, amount: Number(d.amount) })) },
    };
  }
  if (parts.length === 5 && parts[3] === 'inbox' && parts[4] === 'ack' && req.method === 'POST') {
    if (!ownerOk(f, secret)) return { status: 403, json: { error: 'Not allowed.' } };
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x) => typeof x === 'string').slice(0, 500) : [];
    if (ids.length) {
      // Redeemed: mark collected and drop the token (no reason to keep it).
      await db.query(
        'UPDATE donations SET collected = true, token = NULL WHERE fundraiser_id = $1 AND id = ANY($2::text[])',
        [f.id, ids],
      );
    }
    return { status: 200, json: { ok: true } };
  }

  return { status: 404, json: { error: 'Not found.' } };
}
