/**
 * Runtime configuration. Values come from EXPO_PUBLIC_* env vars (inlined at build time).
 * Nothing here is secret.
 */

/** Default trusted mint. The testnut mint uses fake Lightning: quotes are paid automatically. */
export const DEFAULT_MINT_URL = process.env.EXPO_PUBLIC_DEFAULT_MINT_URL ?? 'https://testnut.cashu.space';

/**
 * The live site (the hosted web build), e.g. https://nutdrop.app. No trailing slash.
 * Every gift link, fundraiser link and QR code points here, and the app opens these
 * links directly when installed (universal links / app links).
 */
export const SITE_URL = (
  process.env.EXPO_PUBLIC_SITE_URL ??
  process.env.EXPO_PUBLIC_GIFT_BASE_URL ??
  'https://nutdrop.app'
).replace(/\/+$/, '');

/** True when the default mint is a test mint (fake Lightning). Used to show "test sats" UI. */
export const IS_TEST_MINT = /testnut/i.test(DEFAULT_MINT_URL);

/** Base URL of the NutDrop API (gift email endpoint). No trailing slash. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787').replace(/\/+$/, '');
