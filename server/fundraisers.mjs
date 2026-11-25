// Fundraisers: a public page + a donation mailbox.
//
// Donations arrive as Cashu tokens locked (P2PK, NUT-11) to the fundraiser's
// public key, so only the organizer's wallet can redeem them. The server can
// hold them without being custodial: a leaked token is useless to anyone else.
//
// Storage is a JSON file (one instance). Owner actions are authorised with a
// secret the organizer's app generates; the server keeps only its SHA-256.
import { Buffer } from 'node:buffer';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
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

export function createStore(file) {
  let data = { fundraisers: {} };
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    // first run
  }
  const save = () => {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, JSON.stringify(data));
    renameSync(tmp, file); // atomic replace
  };
  return { data, save };
}

function publicView(f) {
  const donations = f.donations;
  return {
    id: f.id,
    title: f.title,
    story: f.story,
    organizer: f.organizer,
    theme: f.theme,
    goal: f.goal,
    pubkey: f.pubkey,
    createdAt: f.createdAt,
    raised: donations.reduce((sum, d) => sum + d.amount, 0),
    donors: donations.length,
    recent: donations
      .slice(-12)
      .reverse()
      .map((d) => ({ name: d.name || null, message: d.message || null, amount: d.amount, at: d.at })),
  };
}

function ownerOk(f, secret) {
  return typeof secret === 'string' && secret.length >= 32 && sameHash(f.ownerHash, sha256(secret));
}

/**
 * @param {{ method: string, path: string, body: any, headers: Record<string,string|undefined>, ip: string }} req
 * @param {{ store: ReturnType<typeof createStore>, env: Record<string,string|undefined>, allow: (key: string, max: number) => boolean }} ctx
 * @returns {{ status: number, json: object } | null}  null = not a fundraiser route
 */
export function handleFundraisers(req, ctx) {
  const { store, env, allow } = ctx;
  const parts = req.path.split('/').filter(Boolean); // api, fundraisers, :id, ...
  if (parts[0] !== 'api' || parts[1] !== 'fundraisers') return null;
  const mint = normMint(env.EXPO_PUBLIC_DEFAULT_MINT_URL ?? 'https://testnut.cashu.space');

  // POST /api/fundraisers  (create)
  if (parts.length === 2 && req.method === 'POST') {
    if (!allow(`create:${req.ip}`, 10))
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
    store.data.fundraisers[id] = {
      id,
      title,
      story: clean(b.story, 600),
      organizer: clean(b.organizer, 40),
      theme: THEMES.includes(b.theme) ? b.theme : 'support',
      goal,
      pubkey,
      ownerHash,
      createdAt: Date.now(),
      donations: [],
    };
    store.save();
    return { status: 201, json: { id } };
  }

  const id = parts[2];
  if (!id || !ID_RE.test(id)) return { status: 404, json: { error: 'Fundraiser not found.' } };
  const f = store.data.fundraisers[id];
  if (!f) return { status: 404, json: { error: 'Fundraiser not found.' } };

  // GET /api/fundraisers/:id  (public page)
  if (parts.length === 3 && req.method === 'GET') return { status: 200, json: publicView(f) };

  // POST /api/fundraisers/:id/donations  (donate)
  if (parts.length === 4 && parts[3] === 'donations' && req.method === 'POST') {
    if (!allow(`donate:${req.ip}`, 30))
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
    const tokenHash = sha256(token);
    if (f.donations.some((d) => d.tokenHash === tokenHash)) return { status: 200, json: { ok: true, duplicate: true } };
    const tokenAmount = meta.amount.toNumber();
    // Displayed amount: the donor's stated gift amount, never more than the token holds.
    const stated = Number.isSafeInteger(b.amount) && b.amount > 0 ? b.amount : tokenAmount;
    f.donations.push({
      id: randomBytes(9).toString('base64url'),
      token,
      tokenHash,
      amount: Math.min(stated, tokenAmount),
      name: b.anonymous ? '' : clean(b.name, 40),
      message: clean(b.message, 200),
      at: Date.now(),
      collected: false,
    });
    store.save();
    return { status: 201, json: { ok: true } };
  }

  // Owner routes
  const secret = req.headers['x-owner-secret'];
  if (parts.length === 4 && parts[3] === 'inbox' && req.method === 'GET') {
    if (!ownerOk(f, secret)) return { status: 403, json: { error: 'Not allowed.' } };
    return {
      status: 200,
      json: {
        donations: f.donations.filter((d) => !d.collected).map((d) => ({ id: d.id, token: d.token, amount: d.amount })),
      },
    };
  }
  if (parts.length === 5 && parts[3] === 'inbox' && parts[4] === 'ack' && req.method === 'POST') {
    if (!ownerOk(f, secret)) return { status: 403, json: { error: 'Not allowed.' } };
    const ids = new Set(Array.isArray(req.body?.ids) ? req.body.ids : []);
    for (const d of f.donations) {
      if (ids.has(d.id)) {
        d.collected = true;
        d.token = null; // redeemed: no reason to keep it
      }
    }
    store.save();
    return { status: 200, json: { ok: true } };
  }

  return { status: 404, json: { error: 'Not found.' } };
}
