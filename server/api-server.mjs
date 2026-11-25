// NutDrop API server (single instance): gift emails + fundraisers.
// Run: npm run server   (reads .env; listens on PORT or 8787)
import { Buffer } from 'node:buffer';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createStore, handleFundraisers } from './fundraisers.mjs';
import { handleGiftEmail } from './gift-email.mjs';

const PORT = Number(process.env.PORT ?? 8787);
const MAX_BODY = 64 * 1024;
const DATA_FILE = process.env.NUTDROP_DATA_FILE ?? fileURLToPath(new URL('./data/fundraisers.json', import.meta.url));
const store = createStore(DATA_FILE);

const hits = new Map();
function allow(key, maxPerHour) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= maxPerHour) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error('too large'), { status: 413 });
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('bad json'), { status: 400 });
  }
}

const server = http.createServer(async (req, res) => {
  const send = (status, json) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, X-Owner-Secret',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    });
    res.end(status === 204 ? undefined : JSON.stringify(json));
  };
  if (req.method === 'OPTIONS') return send(204, {});
  const path = new URL(req.url ?? '/', 'http://localhost').pathname;
  const ip = req.socket.remoteAddress ?? 'unknown';

  try {
    if (path === '/health') return send(200, { ok: true, email: !!process.env.RESEND_API_KEY });

    if (path === '/api/gift-email') {
      if (req.method !== 'POST') return send(405, { error: 'Method not allowed' });
      const { status, json } = await handleGiftEmail(await readJson(req), { ip, env: process.env });
      return send(status, json);
    }

    if (path.startsWith('/api/fundraisers')) {
      const body = req.method === 'POST' ? await readJson(req) : undefined;
      const headers = { 'x-owner-secret': req.headers['x-owner-secret'] };
      const result = handleFundraisers(
        { method: req.method ?? 'GET', path, body, headers, ip },
        { store, env: process.env, allow },
      );
      if (result) return send(result.status, result.json);
    }

    return send(404, { error: 'Not found' });
  } catch (err) {
    const status = err?.status ?? 500;
    // Never log request bodies: they contain gift links or tokens.
    if (status === 500) console.warn('[api] unexpected error');
    return send(status, {
      error: status === 413 ? 'Request too large.' : status === 400 ? 'Invalid JSON.' : 'Something went wrong.',
    });
  }
});

server.listen(PORT, () => {
  console.log(
    `[api] listening on http://localhost:${PORT} (email ${process.env.RESEND_API_KEY ? 'enabled' : 'NOT configured'}; data ${DATA_FILE})`,
  );
});
