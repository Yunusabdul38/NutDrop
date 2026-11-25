import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Dynamic config on top of app.json. The live site (EXPO_PUBLIC_SITE_URL) is the
 * single source for every link: here it drives the Android App Links filter and,
 * when APPLE_TEAM_ID is set, the iOS universal-links entitlement, so a scanned
 * QR code or tapped link opens the installed app straight on the gift or
 * fundraiser. (The matching .well-known files come from `npm run web:export`.)
 */
const siteUrl = process.env.EXPO_PUBLIC_SITE_URL ?? process.env.EXPO_PUBLIC_GIFT_BASE_URL ?? 'https://nutdrop.app';
const host = new URL(siteUrl).host;
const appleTeamId = process.env.APPLE_TEAM_ID?.trim();

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  ios: {
    ...config.ios,
    ...(appleTeamId ? { associatedDomains: [`applinks:${host}`] } : {}),
  },
  android: {
    ...config.android,
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: ['/gift', '/fund'].map((pathPrefix) => ({ scheme: 'https', host, pathPrefix })),
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
});
