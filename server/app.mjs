// The NutDrop API as one transport-agnostic router. Used by the local server
// (server/api-server.mjs) and the Vercel Function (api/router.mjs).
import { dbRateLimiter, getDb } from './db.mjs';
import { handleFundraisers } from './fundraisers.mjs';
import { handleGiftEmail } from './gift-email.mjs';

export const MAX_BODY = 64 * 1024;

export const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, X-Owner-Secret',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

/** Parse a JSON body string; throws {status:400|413}. */
export function parseBody(text) {
  if (text.length > MAX_BODY) throw Object.assign(new Error('too large'), { status: 413 });
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw Object.assign(new Error('bad json'), { status: 400 });
  }
}

/**
 * @param {{ method: string, path: string, headers: Record<string,string|undefined>, bodyText?: string, ip: string }} req
 * @returns {Promise<{ status: number, json?: object }>}
 */
export async function handleApi(req, env = process.env) {
  if (req.method === 'OPTIONS') return { status: 204 };
  const path = req.path.replace(/\/+$/, '') || '/';
  try {
    if (path === '/health' || path === '/api/health') {
      return { status: 200, json: { ok: true, email: !!env.RESEND_API_KEY } };
    }
    const isEmail = path === '/api/gift-email';
    const isFund = path.startsWith('/api/fundraisers');
    if (!isEmail && !isFund) return { status: 404, json: { error: 'Not found' } };

    const body = req.method === 'POST' ? parseBody(req.bodyText ?? '') : undefined;
    const db = await getDb();
    const allow = dbRateLimiter(db);

    if (isEmail) {
      if (req.method !== 'POST') return { status: 405, json: { error: 'Method not allowed' } };
      return await handleGiftEmail(body, { ip: req.ip, env, allow });
    }
    const result = await handleFundraisers(
      { method: req.method, path, body, headers: { 'x-owner-secret': req.headers['x-owner-secret'] }, ip: req.ip },
      { db, env, allow },
    );
    return result ?? { status: 404, json: { error: 'Not found' } };
  } catch (err) {
    const status = err?.status ?? 500;
    // Never log request bodies: they contain gift links or tokens.
    if (status === 500) console.warn('[api] unexpected error', err?.code ?? err?.name ?? '');
    return {
      status,
      json: { error: status === 413 ? 'Request too large.' : status === 400 ? 'Invalid JSON.' : 'Something went wrong.' },
    };
  }
}
