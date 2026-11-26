// NutDrop API for local development: gift emails + fundraisers.
// Run: npm run server   (reads .env; listens on PORT or 8787)
// Without DATABASE_URL it uses PGlite stored in server/data/pglite.
import { Buffer } from 'node:buffer';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { CORS_HEADERS, handleApi, MAX_BODY } from './app.mjs';

const PORT = Number(process.env.PORT ?? 8787);
if (!process.env.DATABASE_URL && !process.env.NUTDROP_PGLITE_DIR) {
  process.env.NUTDROP_PGLITE_DIR = fileURLToPath(new URL('./data/pglite', import.meta.url));
}

async function readText(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) return 'x'.repeat(MAX_BODY + 1); // handleApi answers 413
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

const server = http.createServer(async (req, res) => {
  const result = await handleApi({
    method: req.method ?? 'GET',
    path: new URL(req.url ?? '/', 'http://localhost').pathname,
    headers: { 'x-owner-secret': req.headers['x-owner-secret'] },
    bodyText: req.method === 'POST' ? await readText(req) : '',
    ip: req.socket.remoteAddress ?? 'unknown',
  });
  res.writeHead(result.status, CORS_HEADERS);
  res.end(result.status === 204 || !result.json ? undefined : JSON.stringify(result.json));
});

server.listen(PORT, () => {
  const store = process.env.DATABASE_URL ? 'Postgres (DATABASE_URL)' : `PGlite at ${process.env.NUTDROP_PGLITE_DIR}`;
  console.log(
    `[api] listening on http://localhost:${PORT} (email ${process.env.RESEND_API_KEY ? 'enabled' : 'NOT configured'}; data: ${store})`,
  );
});
