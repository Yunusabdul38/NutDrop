import { SITE_URL } from '../../config';
import { parseGiftUrl } from '../gifts/gift-link-service';

export type NutDropLink = { kind: 'gift'; id: string } | { kind: 'fund'; id: string };

const FUND_RE = /^\/fund\/([A-Za-z0-9_-]{6,64})\/?$/;

/** True for links on our live site or the app's own scheme; anything else is not ours. */
function isOurs(raw: string): URL | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol === 'nutdrop:') return url;
    if (url.protocol === 'https:' && url.host === new URL(SITE_URL).host) return url;
    return null;
  } catch {
    return null;
  }
}

/** Recognise a scanned or pasted NutDrop link (gift or fundraiser). */
export function parseNutDropLink(raw: string): NutDropLink | null {
  const url = isOurs(raw);
  if (!url) return null;
  // nutdrop://fund/<id> parses with host "fund"; normalise to a path.
  const path = url.protocol === 'nutdrop:' ? `/${url.host}${url.pathname}` : url.pathname;
  const gift = parseGiftUrl(raw.trim());
  if (gift) return { kind: 'gift', id: gift.giftId };
  const fund = path.match(FUND_RE);
  if (fund) return { kind: 'fund', id: fund[1] };
  return null;
}
