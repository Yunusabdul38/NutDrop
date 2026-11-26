// Vercel Function (Node.js, Fluid Compute): the whole NutDrop API.
// vercel.json rewrites /api/* here as /api/router?path=<rest>.
import { CORS_HEADERS, handleApi, MAX_BODY } from '../server/app.mjs';

async function handle(request) {
  const url = new URL(request.url);
  const rest = url.searchParams.get('path');
  const path = rest !== null ? `/api/${rest}` : url.pathname;
  const length = Number(request.headers.get('content-length') ?? 0);
  const bodyText =
    request.method === 'POST' ? (length > MAX_BODY ? 'x'.repeat(MAX_BODY + 1) : await request.text()) : '';
  const ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  const result = await handleApi({
    method: request.method,
    path,
    headers: { 'x-owner-secret': request.headers.get('x-owner-secret') ?? undefined },
    bodyText,
    ip,
  });
  return new Response(result.status === 204 || !result.json ? null : JSON.stringify(result.json), {
    status: result.status,
    headers: CORS_HEADERS,
  });
}

export const GET = handle;
export const POST = handle;
export const OPTIONS = handle;
