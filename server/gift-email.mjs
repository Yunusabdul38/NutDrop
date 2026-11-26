// NutDrop gift email: validates a request and sends the fixed NutDrop email through Resend.
// Framework-free so it can run behind node:http (server/api-server.mjs) or a serverless function.
//
// Security:
// - Only sends NutDrop's own template. Callers cannot choose the subject, sender or raw body,
//   so the endpoint cannot be used as a general spam relay.
// - Only accepts gift links on the configured EXPO_PUBLIC_SITE_URL with a payload fragment.
// - Rate-limited per client IP and per recipient (shared via the database when ctx.allow is given;
//   in memory otherwise, e.g. in tests).
// - Never logs the gift link, the message, or the recipient address.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const THEMES = {
  birthday: { label: 'Birthday', bg: '#D9482B', ink: '#FFF4E8' },
  thank_you: { label: 'Thank you', bg: '#1F4A38', ink: '#F3EEDF' },
  celebration: { label: 'Celebration', bg: '#1B2140', ink: '#F5EEDC' },
  happy: { label: 'Make them smile', bg: '#D85A78', ink: '#FFF3F1' },
  blessing: { label: 'Blessing', bg: '#0F5C63', ink: '#EFF7F2' },
  support: { label: 'Support', bg: '#5B2A5E', ink: '#FBEFF6' },
  surprise: { label: 'Just because', bg: '#E1A230', ink: '#1E1608' },
};

const LIMITS = { perIpPerHour: 10, perRecipientPerHour: 3 };
const hits = new Map(); // key -> timestamps (ms)

function allow(key, max) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 3_600_000);
  if (recent.length >= max) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

const clean = (s, max) =>
  typeof s === 'string'
    ? s
        .replace(/[\u0000-\u001F\u007F‪-‮⁦-⁩]/g, ' ')
        .trim()
        .slice(0, max)
    : '';

export function validate(body, giftBaseUrl) {
  if (!body || typeof body !== 'object') return { error: 'Invalid request.' };
  const to = clean(body.to, 254).toLowerCase();
  if (!EMAIL_RE.test(to)) return { error: 'That email address doesn’t look right.' };
  const giftUrl = typeof body.giftUrl === 'string' ? body.giftUrl : '';
  const base = giftBaseUrl.replace(/\/+$/, '');
  if (!giftUrl.startsWith(`${base}/gift/`) || !/\/gift\/[A-Za-z0-9_-]{6,64}#[A-Za-z0-9_.=-]{20,}$/.test(giftUrl)) {
    return { error: 'That isn’t a NutDrop gift link.' };
  }
  if (giftUrl.length > 40_000) return { error: 'Gift link is too long.' };
  const theme = THEMES[body.theme] ? body.theme : 'surprise';
  const amount = Number.isSafeInteger(body.amount) && body.amount > 0 && body.amount <= 10_000_000 ? body.amount : null;
  return {
    to,
    giftUrl,
    theme,
    amount,
    senderName: clean(body.senderName, 40),
    recipientName: clean(body.recipientName, 40),
    message: clean(body.message, 280),
    hint: clean(body.hint, 160),
    locked: body.locked === true,
  };
}

export function renderEmail(v) {
  const t = THEMES[v.theme];
  const from = v.senderName || 'Someone';
  const subject = v.locked ? `${from} sent you a gift with a riddle` : `${from} sent you a gift`;
  const greeting = v.recipientName ? `${esc(v.recipientName)}, you have a gift.` : 'You have a gift.';
  const amountLine = v.amount ? `${v.amount.toLocaleString('en-US')} sats` : 'A gift';
  const html = `<!doctype html><html><body style="margin:0;background:#F5F1EA;font-family:Helvetica,Arial,sans-serif;color:#16130F">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F1EA;padding:32px 16px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="font-family:Georgia,serif;font-size:22px;padding-bottom:24px">NutDrop</td></tr>
<tr><td style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#8C847A;padding-bottom:8px">A gift from ${esc(from)}</td></tr>
<tr><td style="font-family:Georgia,serif;font-size:30px;line-height:36px;padding-bottom:24px">${greeting}</td></tr>
<tr><td style="background:${t.bg};color:${t.ink};border-radius:18px;padding:24px">
  <div style="font-family:Georgia,serif;font-size:18px">NutDrop</div>
  <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;opacity:.85;padding-top:4px">${esc(t.label)}</div>
  <div style="font-family:Georgia,serif;font-size:40px;padding-top:36px">${esc(amountLine)}</div>
</td></tr>
${v.message ? `<tr><td style="font-family:Georgia,serif;font-style:italic;font-size:19px;line-height:27px;padding:24px 4px 0">“${esc(v.message)}”</td></tr>` : ''}
${v.locked ? `<tr><td style="padding-top:20px"><div style="background:#FFFDF9;border:1px solid #E2DACB;border-radius:12px;padding:16px"><div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8C847A">To open it, answer this</div><div style="font-family:Georgia,serif;font-size:20px;padding-top:6px">${esc(v.hint || 'You’ll know it when you see it.')}</div></div></td></tr>` : ''}
<tr><td style="padding-top:28px"><a href="${esc(v.giftUrl)}" style="display:inline-block;background:#16130F;color:#F5F1EA;text-decoration:none;font-weight:600;font-size:16px;border-radius:14px;padding:16px 28px">Open your gift</a></td></tr>
<tr><td style="font-size:13px;line-height:19px;color:#8C847A;padding-top:28px">This link is the gift itself, so please don’t forward it. Open it on your phone to claim it in the NutDrop app or any Cashu wallet.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${greeting}\n\n${from} sent you ${amountLine} on NutDrop.${v.message ? `\n\n“${v.message}”` : ''}${
    v.locked ? `\n\nTo open it, answer this: ${v.hint || 'You’ll know it when you see it.'}` : ''
  }\n\nOpen your gift: ${v.giftUrl}\n\nThis link is the gift itself, so please don’t forward it.`;
  return { subject, html, text };
}

/**
 * @param {object} body parsed JSON
 * @param {{ ip: string, env: Record<string,string|undefined>, fetchImpl?: typeof fetch, allow?: (key: string, max: number) => Promise<boolean> | boolean }} ctx
 * @returns {Promise<{ status: number, json: object }>}
 */
export async function handleGiftEmail(body, ctx) {
  const { env } = ctx;
  if (!env.RESEND_API_KEY) return { status: 503, json: { error: 'Email isn’t set up on this server yet.' } };
  const v = validate(body, env.EXPO_PUBLIC_SITE_URL ?? 'https://nutdrop.vercel.app');
  if (v.error) return { status: 400, json: { error: v.error } };
  const limit = ctx.allow ?? allow;
  if (!(await limit(`email-ip:${ctx.ip}`, LIMITS.perIpPerHour)) || !(await limit(`email-to:${v.to}`, LIMITS.perRecipientPerHour))) {
    return { status: 429, json: { error: 'Too many emails right now. Try again later or share the link instead.' } };
  }
  const { subject, html, text } = renderEmail(v);
  const res = await (ctx.fetchImpl ?? fetch)('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.RESEND_FROM_EMAIL || 'NutDrop <onboarding@resend.dev>',
      to: [v.to],
      subject,
      html,
      text,
    }),
  });
  if (!res.ok) {
    // Log only the status, never the request (it contains the gift link).
    console.warn(`[gift-email] Resend responded ${res.status}`);
    return { status: 502, json: { error: 'The email service didn’t accept the message. Share the link instead.' } };
  }
  const data = await res.json().catch(() => ({}));
  return { status: 200, json: { ok: true, id: data.id ?? null } };
}
