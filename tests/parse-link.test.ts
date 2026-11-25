import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/config', () => ({ SITE_URL: 'https://nutdrop.app' }));
const { parseNutDropLink } = await import('../src/core/links/parse-link');
const { buildGiftUrl } = await import('../src/core/gifts/gift-link-service');

const TOKEN = 'cashuBo2FteCJodHRwczovL25vZmVlcy50ZXN0bnV0LmNhc2h1LnNwYWNlYXVjc2F0YXSBomFpSAC0zSfYhhpEYXCBo2FhAmFzeEA1ZGQ';

describe('parseNutDropLink (QR scanner)', () => {
  it('recognises gift links on the live site', () => {
    const url = buildGiftUrl('abc123def456', { token: TOKEN, presentation: { theme: 'birthday' }, giftAmount: 21 });
    expect(parseNutDropLink(url)).toEqual({ kind: 'gift', id: 'abc123def456' });
  });

  it('recognises fundraiser links (site and app scheme)', () => {
    expect(parseNutDropLink('https://nutdrop.app/fund/s9T3_2P38YM_')).toEqual({ kind: 'fund', id: 's9T3_2P38YM_' });
    expect(parseNutDropLink(' nutdrop://fund/s9T3_2P38YM_ ')).toEqual({ kind: 'fund', id: 's9T3_2P38YM_' });
  });

  it('ignores other sites and junk', () => {
    expect(parseNutDropLink('https://evil.example/fund/s9T3_2P38YM_')).toBeNull();
    expect(parseNutDropLink('http://nutdrop.app/fund/s9T3_2P38YM_')).toBeNull();
    expect(parseNutDropLink('https://nutdrop.app/fund/../../x')).toBeNull();
    expect(parseNutDropLink('hello world')).toBeNull();
    expect(parseNutDropLink('https://nutdrop.app/gift/abc123def456')).toBeNull(); // no payload
  });
});
