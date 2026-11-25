import { useMemo } from 'react';
import { decodeGiftPayload, type GiftLinkPayload } from '../core/gifts/gift-link-service';

export type GiftLinkState = { status: 'loading' } | { status: 'invalid' } | ({ status: 'ok' } & GiftLinkPayload);

/**
 * Web: the payload is in location.hash, which the browser never sends to the
 * server. It's available synchronously, so derive it rather than storing it.
 */
export function useGiftLink(giftId: string): GiftLinkState {
  return useMemo<GiftLinkState>(() => {
    const payload = decodeGiftPayload(globalThis.location?.hash ?? '');
    return payload ? { status: 'ok', ...payload } : { status: 'invalid' };
    // Re-read when the route's gift id changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [giftId]);
}

/** Native-only dev hook; no-op on web. */
export function devSetGiftLinkUrl(_url: string | null) {}

/** Web never scans in-app; links arrive in the address bar. */
export function handOffGiftLink(_url: string | null) {}

/** After a successful claim, drop the spent token from the address bar. */
export function clearGiftFragment() {
  try {
    globalThis.history?.replaceState(null, '', globalThis.location.pathname);
  } catch {
    // ignore
  }
}
