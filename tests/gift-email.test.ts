import { describe, expect, it, vi } from 'vitest';
import { handleGiftEmail, renderEmail, validate } from '../server/gift-email.mjs';

const BASE = 'https://nutdrop.app';
const URL_OK = `${BASE}/gift/abc123XYZ#eyJ2IjoxLCJ0IjoiY2FzaHVCbzJGdGVDSm9kSFJ3Y3pvdkwzUmxjM1J1ZFhRdVkyRnphSFV1YzNCaFkyVmhkV056WVhRIn0`;
const env = { RESEND_API_KEY: 're_test', EXPO_PUBLIC_GIFT_BASE_URL: BASE, RESEND_FROM_EMAIL: 'NutDrop <gifts@example.com>' };
const okFetch = () => vi.fn(async () => new Response(JSON.stringify({ id: 'email_1' }), { status: 200 }));

describe('gift email validation', () => {
  it('accepts a real gift link and a valid address', () => {
    const v = validate({ to: 'Musa@Example.com', giftUrl: URL_OK, theme: 'birthday', amount: 21 }, BASE);
    expect(v.error).toBeUndefined();
    expect(v.to).toBe('musa@example.com');
  });

  it('rejects non-gift links, other domains and bad addresses', () => {
    expect(validate({ to: 'a@b.co', giftUrl: 'https://evil.example/phish', theme: 'birthday' }, BASE).error).toBeTruthy();
    expect(validate({ to: 'a@b.co', giftUrl: 'https://evil.example/gift/abc123XYZ#aaaaaaaaaaaaaaaaaaaaaa', theme: 'x' }, BASE).error).toBeTruthy();
    expect(validate({ to: 'a@b.co', giftUrl: `${BASE}/gift/abc123XYZ`, theme: 'birthday' }, BASE).error).toBeTruthy();
    expect(validate({ to: 'not-an-email', giftUrl: URL_OK, theme: 'birthday' }, BASE).error).toBeTruthy();
  });

  it('escapes user text in the HTML so it cannot inject markup', () => {
    const v = validate(
      { to: 'a@b.co', giftUrl: URL_OK, theme: 'birthday', senderName: '<script>x</script>', message: '<img src=x onerror=alert(1)>' },
      BASE,
    );
    const { html } = renderEmail(v);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;');
  });

  it('includes the hint for locked gifts and never an answer field', () => {
    const v = validate({ to: 'a@b.co', giftUrl: URL_OK, theme: 'celebration', locked: true, hint: 'Where we met', answer: 'lagos' }, BASE);
    const { html, text, subject } = renderEmail(v);
    expect(html).toContain('Where we met');
    expect(html).not.toContain('lagos');
    expect(text).not.toContain('lagos');
    expect(subject).toMatch(/riddle/);
  });
});

describe('gift email handler', () => {
  it('sends through Resend with the fixed template and returns ok', async () => {
    const fetchImpl = okFetch();
    const res = await handleGiftEmail(
      { to: 'musa@example.com', giftUrl: URL_OK, theme: 'birthday', amount: 21, senderName: 'Yunus' },
      { ip: '10.0.0.1', env, fetchImpl },
    );
    expect(res).toEqual({ status: 200, json: { ok: true, id: 'email_1' } });
    const [endpoint, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(endpoint).toBe('https://api.resend.com/emails');
    const body = JSON.parse(String(init.body));
    expect(body.from).toBe(env.RESEND_FROM_EMAIL);
    expect(body.to).toEqual(['musa@example.com']);
    expect(body.subject).toBe('Yunus sent you a gift');
  });

  it('reports a clear error when the key is missing', async () => {
    const res = await handleGiftEmail({}, { ip: '1', env: { EXPO_PUBLIC_GIFT_BASE_URL: BASE } });
    expect(res.status).toBe(503);
  });

  it('rate-limits repeated emails to the same recipient', async () => {
    const fetchImpl = okFetch();
    const send = () =>
      handleGiftEmail({ to: 'limit@example.com', giftUrl: URL_OK, theme: 'birthday' }, { ip: '10.0.0.9', env, fetchImpl });
    const statuses = [];
    for (let i = 0; i < 4; i++) statuses.push((await send()).status);
    expect(statuses).toEqual([200, 200, 200, 429]);
  });

  it('does not leak the request when Resend fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchImpl = vi.fn(async () => new Response('{}', { status: 422 }));
    const res = await handleGiftEmail({ to: 'x@example.com', giftUrl: URL_OK, theme: 'birthday' }, { ip: '2', env, fetchImpl });
    expect(res.status).toBe(502);
    expect(warn.mock.calls.flat().join(' ')).not.toContain('#');
    warn.mockRestore();
  });
});
