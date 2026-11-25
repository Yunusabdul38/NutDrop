// Local / single-instance server for the gift-email endpoint.
// Run: npm run server   (reads .env; listens on PORT or 8787)
import { Buffer } from 'node:buffer';
import http from 'node:http';
import { handleGiftEmail } from './gift-email.mjs';

const PORT = Number(process.env.PORT ?? 8787);
const MAX_BODY = 64 * 1024;

const server = http.createServer(async (req, res) => {
  const send = (status, json) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    });
    res.end(JSON.stringify(json));
  };
  if (req.method === 'OPTIONS') return send(204, {});
  if (req.url === '/health') return send(200, { ok: true, email: !!process.env.RESEND_API_KEY });
  if (req.method !== 'POST' || req.url !== '/api/gift-email') return send(404, { error: 'Not found' });

  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) return send(413, { error: 'Request too large.' });
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return send(400, { error: 'Invalid JSON.' });
  }
  const ip = req.socket.remoteAddress ?? 'unknown';
  try {
    const { status, json } = await handleGiftEmail(body, { ip, env: process.env });
    send(status, json);
  } catch {
    console.warn('[gift-email] unexpected error');
    send(500, { error: 'Something went wrong sending the email.' });
  }
});

server.listen(PORT, () => {
  console.log(`[gift-email] listening on http://localhost:${PORT} (email ${process.env.RESEND_API_KEY ? 'enabled' : 'NOT configured: set RESEND_API_KEY'})`);
});
