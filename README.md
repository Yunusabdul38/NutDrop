# NutDrop

**Give money a little more meaning.**

NutDrop turns [Cashu](https://cashu.space) ecash into a gift people actually feel. Pick an amount, choose a card, write a note, and send it as a link, an email or a QR code. The recipient opens an envelope, reads your card, and claims real ecash: no account, no seed phrase, no Bitcoin knowledge needed.

It also does two things a plain transfer can't: **giveaways locked behind a riddle** (the first correct answer wins) and **fundraisers** where every donation is locked so only the organiser can collect it.

Built for **[Nut November 2026](https://nutnovember.org)** · Tracks: *The Nuttiest Idea*, *Golden Nut*, *Best Design Nut*.

**Try it:** [Android app](https://nutdrop.vercel.app/android) (APK, test sats only) · [Live site and API](https://nutdrop.vercel.app) · [Watch the 48-second demo](https://nutdrop.vercel.app/demo/nutdrop-demo.mp4) · [Code](https://github.com/Yunusabdul38/NutDrop)

[![NutDrop demo video](public/demo/nutdrop-thumbnail.png)](https://nutdrop.vercel.app/demo/nutdrop-demo.mp4)

## The problem

Money used to arrive in a birthday card, with a few kind words. Now it arrives as a bank alert. Sending bitcoin is worse: wallets, QR codes, mints, or a `cashuB…` string pasted into a chat. It works, but it doesn't feel like a gift.

## What you can do

| | |
|---|---|
| **Send a gift** | Amount → card design → note → preview → confirm. Seven occasions: Birthday, Thank you, Celebration, Make them smile, Blessing, Support, Just because. Send with your name or anonymously. |
| **Deliver it your way** | Share sheet, copy link, QR code, or **email** (the recipient gets a branded email with the claim link). |
| **Lock it with a riddle** | *Private*: a question only they can answer ("Where did we first meet?"). *Giveaway*: post the QR anywhere; the first correct answer claims it. The sender sees when it has been claimed and is used up. |
| **Open it like a gift** | The recipient sees an envelope with a wax seal, opens it, reads the card, and claims. The sender covers the claim fee, so 21 sats sent is exactly 21 sats received. |
| **Pass it on** | After claiming, one tap starts a new gift with what was just received. |
| **Run a fundraiser** | One unlisted link or QR anyone can donate to. Donations are P2PK-locked to the organiser's key, so the server that holds them can't spend them. Only people you share it with can find it. |
| **Scan** | The in-app scanner opens NutDrop gift and fundraiser codes directly. |
| **Take it back** | An unclaimed gift can be reclaimed safely; if it was already claimed, the mint refuses. |

## How it works

```
Sender                                                  Recipient
──────                                                  ─────────
Amount → Card → Note → Delivery → Confirm
        │ Coco (on device): reserve proofs, real SDK fees,
        │ pad the token so the recipient's claim fee is covered
        ▼
https://<site>/gift/<id>#3.<card>.<cashuB…>      ──►   opens in the app (or browser)
https://<site>/gift/<id>#4.<card+lock>.<cipher>        envelope → card → (answer) → Claim
        │                                              Coco receive → +21 sats
"Claimed" ◄── mint reports the proofs spent (NUT-07)
```

- **Wallet on the device.** All Cashu operations run on the phone through [Coco](https://github.com/cashubtc/coco) 2.0.0 with its official Expo SQLite adapter. The seed lives in the Keychain/Keystore.
- **The token stays in the `#fragment`.** Browsers never send the fragment to a server, so gift tokens don't reach server logs, proxies or analytics.
- **Locked gifts carry no token at all**, only ciphertext: AES-256-GCM with a key derived from the answer by scrypt. The answer is checked on the recipient's phone and never stored or sent anywhere.
- **Compact links, scannable QR codes.** Tokens are encoded without DLEQ proofs and never double-encoded: a typical 21-sat gift link is ~730 characters (locked ~900), about half the naive size.
- **Honest status.** "Claimed" only when the mint says so; "Status unavailable" when it can't be checked.

A small **API** (`server/`, deployed as a Vercel Function at [nutdrop.vercel.app](https://nutdrop.vercel.app)) sends gift emails and hosts fundraiser mailboxes. It never stores a spendable gift token: an emailed link is handed straight to the email provider (never logged or saved), and fundraiser donations are locked to the organiser.

## Tech stack

| | |
|---|---|
| App | Expo SDK 58, React Native 0.88, React 19, TypeScript, Expo Router |
| Cashu | `@cashu/coco-core` 2.0.0, `@cashu/coco-expo-sqlite` 2.0.0 (cashu-ts 5 under the hood) |
| Crypto | `@noble/ciphers` (AES-GCM), `@noble/hashes` (scrypt, SHA-256), `@scure/bip39` |
| Storage | Expo SQLite (wallet, gift and fundraiser metadata), Expo SecureStore (seed, owner secrets) |
| UI | Reanimated 4, react-native-svg (card art, QR), expo-camera (scanner), DM Serif Display + Outfit |
| Server | Vercel Functions (Node.js), Neon Postgres via `pg` (PGlite locally), Resend for email |
| Tests | Vitest: unit tests and live integration tests against the test mint |
| Video | Remotion (React → MP4), synthesised soundtrack |

## Run it (reviewer guide)

### Install on Android (fastest)

1. On an Android phone, open **[nutdrop.vercel.app/android](https://nutdrop.vercel.app/android)** and tap **Install**.
2. Allow installs from your browser when asked. If Google Play Protect warns about an unknown app, tap **More details → Install anyway** (normal for apps outside the Play Store).
3. Open NutDrop → **Create my wallet** → **Add** test sats → **Send a gift**. Then follow [Try every feature](#4-try-every-feature-about-10-minutes).

If an older NutDrop build is installed, uninstall it first: Android won't update an app signed with a different key. There is no iPhone build yet; on iOS, run it from source below.

### Run from source

NutDrop is a native app with a real Cashu wallet (SQLite, SecureStore, camera), so it runs as a **development build**. **Expo Go will not work.** Everything below uses the free public **test mint**, whose Lightning invoices pay themselves: no real money is involved.

### 1. Prerequisites

- macOS with a current **Xcode** and an iOS Simulator, and/or **Android Studio** with an Android emulator
- **Node 24** (LTS) and npm
- About 10 minutes for the first native build (later launches are fast)

### 2. Install and configure

```bash
git clone https://github.com/Yunusabdul38/NutDrop.git nutdrop && cd nutdrop
npm install
cp .env.example .env
```

The defaults in `.env.example` point the app at the hosted site and API (`https://nutdrop.vercel.app`), so **email and fundraisers work without running anything else**.

### 3. Build and launch the app

```bash
npx expo run:ios                  # iOS Simulator
# or
npx expo run:android              # Android emulator
```

This compiles the app, installs it and starts Metro. To relaunch later without rebuilding: `npm start`, then open NutDrop on the device.

### 4. Try every feature (about 10 minutes)

**Tip:** run iOS and Android side by side. Each has its own wallet, and both share your Mac's clipboard, so you can **send on one and claim on the other**: copy the link, then on the other device tap the **scan** button and choose **Paste a link**. With one device you can still open your own link; the gift just comes back to you.

1. **Create a wallet.** Tap **Create my wallet**. Back up the 12 words now or later.
2. **Add test sats.** Tap **Add**, pick an amount, tap **Add … sats**, and wait a few seconds: the test mint pays the Lightning invoice itself.
3. **Send a gift.** **Send a gift** → amount → card → note (try **Send anonymously**) → delivery **Link** → preview → **Confirm**. On success, tap **Copy link**. Notice that the fees are shown and the sender covers them.
4. **Open it.** On the other device: scan button → **Paste a link** → the envelope opens → **Claim**. The recipient gets exactly the amount sent. Back on the sender, the gift turns **Opened**.
5. **Locked gift.** Send again, choose **Link** and turn on **Lock with a secret answer** (a hint plus the answer). On the recipient, a wrong answer shakes and the right one opens the gift.
6. **Giveaway.** Delivery **Giveaway**: riddle plus answer. Claim it on one device; a second correct answer finds it already claimed. The sender's gift shows **Claimed · used up**.
7. **Email.** Delivery **Email** to your own address (see [Email delivery](#email-delivery)).
8. **Fundraiser.** **Fundraisers** tab → **Start a fundraiser**. Copy its link, open it on the other device (**Paste a link**) → **Donate**. Back on the organiser's screen the donation is collected into the wallet automatically.
9. **Take a gift back.** Send one, don't claim it, then **Gifts** → the gift → **Take gift back**.
10. **Pass it on.** After claiming any gift, tap **Pass it on** to start a new gift with it.

### Troubleshooting

| Symptom | Fix |
|---|---|
| "No development build" or Expo Go opens | Use `npx expo run:ios` / `run:android`; Expo Go can't load the native modules. |
| Email or fundraiser says it can't reach NutDrop | Check `EXPO_PUBLIC_API_URL` in `.env` (default `https://nutdrop.vercel.app`) and your network. If you point it at a local `npm run server`, Android also needs `adb reverse tcp:8787 tcp:8787`. |
| First launch sits on the logo for a while | The wallet is connecting to the test mint for the first time; it's faster afterwards. Check your network. |
| "There was a problem loading the project" | Another Metro server owns port 8081. Run `npx expo start --port 8085`, then open NutDrop and pick that server (or stop the other one). |
| A gift link opens the web page instead of the app | Tap **Open in NutDrop** on the page, or copy the link and use **Paste a link** in the app. Links open the app directly only for the official APK (Android App Links); builds from source are signed with a different key. |

## Configure (`.env`)

| Variable | Default | Meaning |
|---|---|---|
| `EXPO_PUBLIC_SITE_URL` | `https://nutdrop.vercel.app` | **The live site.** Every gift link, fundraiser link and QR code points here, and Android/iOS link handling is generated from it. Must be a domain you control. Changing it needs a new app build. |
| `EXPO_PUBLIC_DEFAULT_MINT_URL` | `https://testnut.cashu.space` | Trusted mint for gifts. Testnut = fake Lightning, **test sats only**. |
| `EXPO_PUBLIC_API_URL` | `https://nutdrop.vercel.app` | Where the app reaches the API. For server development: `http://localhost:8787` with `npm run server` (Android emulator: `adb reverse tcp:8787 tcp:8787`). |
| `DATABASE_URL` | — | Server only. Postgres for fundraisers and rate limits. Set by the Neon integration on Vercel; locally, leave it unset to use PGlite in `server/data/pglite`. |
| `RESEND_API_KEY` | — | Server only. Enables gift emails. |
| `RESEND_FROM_EMAIL` | `NutDrop <onboarding@resend.dev>` | Server only. The sender address; it must be on a domain verified in Resend to reach anyone (see [Email delivery](#email-delivery)). |
| `APPLE_TEAM_ID` | — | Optional. Adds iOS universal links and writes `apple-app-site-association`. |
| `ANDROID_SHA256_CERT_FINGERPRINTS` | — | Optional, comma-separated. Writes `assetlinks.json` for verified Android App Links (the hosted site uses the EAS signing key's fingerprint). |

`EXPO_PUBLIC_*` values are bundled into the app and are not secret. The others never leave the server.

## Deploy (Vercel + Neon)

The web build and the API deploy together as one Vercel project (`vercel.json`):

- **Web:** `npm run web:build` writes `public/.well-known/*` and exports the app to `dist/`, served with a single-page fallback.
- **API:** `api/router.mjs` is one Node.js Vercel Function serving `/api/*` (gift email + fundraisers) through `server/app.mjs`.
- **Database:** Neon Postgres from the Vercel Marketplace (`DATABASE_URL`). SQL migrations live in `db/migrations/` and apply on the first request of a cold instance, inside one transaction under `pg_advisory_xact_lock`, recorded in `schema_migrations`.

```bash
npx vercel@latest link
npx vercel@latest integration add neon --name nutdrop-db --no-env-pull
npx vercel@latest env add RESEND_API_KEY production       # plus RESEND_FROM_EMAIL, the EXPO_PUBLIC_* values and ANDROID_SHA256_CERT_FINGERPRINTS
npx vercel@latest deploy --prod
NUTDROP_LIVE_API=https://nutdrop.vercel.app npx vitest run tests/integration/live-api.test.ts   # end-to-end check
```

On Neon's free plan the first request after the database has been idle can take several seconds (cold start).

**Android APK:** `eas.json` has a `preview` profile that builds an installable APK on Expo's servers: `npx eas-cli@latest build -p android --profile preview`. `/android` on the site redirects to the latest build (`redirects` in `vercel.json`).

## Web (claim page, fundraiser pages, app links)

The live web build is at `EXPO_PUBLIC_SITE_URL` (see Deploy). For the web pages alone, any static host works: run `npm run web:export` and serve `dist/` with unknown paths rewritten to `index.html` and `/.well-known/` served as-is (email and fundraisers still need the API). On Android, the official APK opens NutDrop links and scanned QR codes directly (App Links); iOS universal links also need `APPLE_TEAM_ID` and an iOS build. Otherwise the web page offers **Open in NutDrop** and a download button for the Android app.

The web claim page is preview + hand-off in this version: it shows the gift and opens it in the app (or lets a Cashu-savvy recipient copy the token). Browser-native claiming is on the roadmap.

## Email delivery

Send a gift straight to someone's inbox. Choose **Email** as the delivery, type their address, and confirm.

**What the recipient gets:** an email from NutDrop titled *"Yunus sent you a gift"* (or *"… a gift with a riddle"* for a locked gift; *"Someone"* when sent anonymously). It shows the card in the chosen design, the amount in sats, your message, and, for a locked gift, the **hint** (never the answer). A single **Open your gift** button opens the claim page, and a note asks them not to forward it, because the link is the gift.

**How it works**

1. The app creates the gift as usual (a real Cashu send on the phone).
2. It posts the link, the card details and the recipient address to `POST /api/gift-email` on the NutDrop server.
3. The server checks that the link is a real NutDrop gift link for `EXPO_PUBLIC_SITE_URL`, escapes all text, and sends **NutDrop's own fixed template** through [Resend](https://resend.com).
4. If sending fails (no key, rate limit, network), **the gift still exists**. The success screen says so and offers the share sheet, QR and copy link instead.

**Set it up**

1. Create a free account at [resend.com](https://resend.com) and an API key.
2. Set `RESEND_API_KEY=re_…` where the API runs: in the Vercel project's environment variables (then redeploy), or in `.env` for `npm run server`. `GET /api/health` reports `"email": true` when it's configured.
3. Set `RESEND_FROM_EMAIL` to an address on a domain verified in Resend, so mail can go to anyone. The hosted NutDrop sends as `NutDrop <gifts@sendzz.io>`. Without a verified domain, `NutDrop <onboarding@resend.dev>` works for testing, but Resend then only delivers to the address that owns the Resend account.
4. The **Open your gift** button opens the hosted claim page at `EXPO_PUBLIC_SITE_URL` ([nutdrop.vercel.app](https://nutdrop.vercel.app)), which hands the gift to the app. You can also copy the link and use **Paste a link** in the app.

**Privacy and abuse protection:** callers can't change the subject, sender or HTML, so the endpoint can't be used to send arbitrary mail. Requests are limited to 10 per hour per IP and 3 per hour per recipient (counted in Postgres, so the limits hold across serverless instances). The server never logs the link, the message or the address, and the Resend key never ships in the app. An emailed open gift passes through the server and the recipient's mail provider, just like a link pasted into a chat, so **lock the gift** if that matters.

## Tests

```bash
npm test                    # unit tests (58)
npm run test:integration    # live test mint: two-wallet gifts, restore, P2PK donations, link size
NUTDROP_LIVE_API=https://nutdrop.vercel.app npx vitest run tests/integration/live-api.test.ts   # deployed API, end to end
npm run typecheck && npm run lint
```

For a manual end-to-end pass on a device, follow [Try every feature](#4-try-every-feature-about-10-minutes). Every flow there was verified on **iOS and Android** during development, and the release APK was checked against the live API.

## Security considerations

An open gift link **is cash**: anyone who has it can claim it, so NutDrop keeps tokens out of URL paths and logs and tells senders to share privately. Locked gifts hold only ciphertext, but anyone with the link can guess offline, so the app nudges people toward answers that are hard to guess. Fundraiser donations are locked to the organiser's key. The seed is in the Keychain/Keystore, and new mints are never trusted automatically. Full model: [docs/security.md](docs/security.md) · reporting: [SECURITY.md](SECURITY.md).

## Nut November Contributions

**Everything in this repository was written during Nut November 2026 (24–27 November).** Before that there was only the Expo template (`create-expo-app` blank-typescript).

Built in November:

- **Cashu wallet layer**: Coco 2.0.0 on the Expo SQLite adapter, BIP-39 seed in SecureStore, startup recovery and reconciliation of interrupted sends and receives, network watchers started in the background so the wallet opens without waiting on the mint (`src/core/cashu`, `src/core/security`).
- **Fee-covered gifting**: the sender pays the recipient's claim fee, verified against the prepared operation's real proof count, because Coco only applies `includeFees` on melts (`gift-send.ts`, `fees.ts`).
- **Gift layer**: compact fragment links (token encoded without DLEQ, never double-encoded; legacy links still open), sanitised card metadata, an amount hint that can't inflate the value, status tracking via NUT-07, safe take-back, crash-safe gift records (`src/core/gifts`, `src/core/storage`).
- **Code-locked gifts**: scrypt + AES-256-GCM over the raw token bytes, private and giveaway modes, answer-strength guidance (`gift-lock.ts`).
- **Fundraisers**: seed-derived P2PK keys, donations locked to the organiser (NUT-11), a non-custodial server mailbox with owner-only collection, and the organiser's app redeeming and acknowledging donations (`src/core/fundraisers`, `server/fundraisers.mjs`).
- **Email delivery**: a fixed-template Resend endpoint that can't be used as a spam relay, with link validation and rate limits (`server/gift-email.mjs`).
- **The app**: an editorial design system (no emoji), every screen, SVG card art for seven occasions, the envelope reveal, confetti, a Fundraisers tab, an in-app QR scanner, Pass it on, and web claim and fundraiser pages (`src/app`, `src/components`).
- **Claim robustness**: resuming an interrupted receive with `ops.receive.refresh` instead of re-claiming, which would wrongly report "already claimed".
- **Verification**: unit tests; live integration tests (two-wallet send/claim/double-claim/take-back/cancel/restore, P2PK donations with a thief rejected, link-size budget); every app flow (top up, send, claim, locked gift, giveaway, fundraiser donate and collect, take back) verified end to end on iOS and Android dev builds.
- **Deployment**: web pages and API on Vercel with Neon Postgres (SQL migrations, shared rate limits), Android APK via EAS, verified Android App Links (`api/`, `server/`, `db/`, `vercel.json`, `eas.json`).
- **Launch video**: a Remotion motion piece built from real app screens, with a synthesised soundtrack and voiceover (`video/`).

Existing work we build on (not ours): [Coco](https://github.com/cashubtc/coco), [cashu-ts](https://github.com/cashubtc/cashu-ts), Expo, EAS and React Native, the `@noble`/`@scure` libraries, zustand, zod, react-native-qrcode-svg, Vercel, Neon, `pg`, PGlite, Resend, Remotion, the DM Serif Display and Outfit typefaces, and the public test mint `testnut.cashu.space`.

Development used AI assistance; the author reviewed and is responsible for the code.

## Roadmap

- **Recipient-bound gifts** (P2PK to the recipient): only the intended person can claim.
- **Browser-native claiming** (Coco + IndexedDB) for recipients without the app.
- **Restore fundraiser access** from the recovery phrase (today it is tied to the device that created it).
- Scheduled gifts and expiry · multi-mint with safe swapping · local-currency estimates · group gifts · business gift cards.

## Docs

[Architecture](docs/architecture.md) · [Cashu integration](docs/cashu-integration.md) · [Security](docs/security.md) · [User flows](docs/user-flows.md) · [Contributing](CONTRIBUTING.md)

## License

[MIT](LICENSE)
