import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { parseGiftUrl, type GiftLinkPayload } from '../core/gifts/gift-link-service';

export type GiftLinkState = { status: 'loading' } | { status: 'invalid' } | ({ status: 'ok' } & GiftLinkPayload);

/**
 * Native: Expo Router strips the #fragment from route params, so read the raw
 * URL the app was opened with (cold start) or received (warm start).
 */
let handedOffUrl: string | null = null;

/**
 * Hand a gift URL to the claim screen without an OS deep link (in-app QR scanner).
 * Kept in memory only: the token never goes into route params, storage or logs.
 */
export function handOffGiftLink(url: string | null) {
  handedOffUrl = url;
}

/** DEV-ONLY alias used by the UI tour. */
export function devSetGiftLinkUrl(url: string | null) {
  if (__DEV__) handedOffUrl = url;
}

export function useGiftLink(giftId: string): GiftLinkState {
  const liveUrl = Linking.useLinkingURL();
  const [state, setState] = useState<GiftLinkState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const handed = handedOffUrl && parseGiftUrl(handedOffUrl)?.giftId === giftId ? handedOffUrl : null;
      const url = handed ?? liveUrl ?? (await Linking.getInitialURL());
      if (cancelled) return;
      const parsed = url ? parseGiftUrl(url) : null;
      if (parsed && parsed.giftId === giftId) {
        // Pass the whole payload through: open gifts carry `token`, locked gifts carry `lock`.
        const { giftId: _id, ...payload } = parsed;
        setState({ status: 'ok', ...payload });
      } else setState({ status: 'invalid' });
    })();
    return () => {
      cancelled = true;
    };
  }, [liveUrl, giftId]);

  return state;
}

/** No-op on native (the URL isn't visible). */
export function clearGiftFragment() {}
