# NutDrop

**Give money a little more meaning.**

NutDrop turns [Cashu](https://cashu.space) ecash into a gift people actually feel. Pick an amount, choose a card, write a note, and send it as a link, an email or a QR code. The recipient opens an envelope, reads your card, and claims real ecash: no account, no seed phrase, no Bitcoin knowledge needed.

It also does two things a plain transfer can't: **giveaways locked behind a riddle** (the first correct answer wins) and **fundraisers** where every donation is locked so only the organiser can collect it.

Built for **[Nut November 2026](https://nutnovember.org)** · Tracks: *The Nuttiest Idea*, *Golden Nut*, *Best Design Nut*.

Demo video and thumbnail: [`video/`](video/) (`npm run render`, `npm run thumbnail`).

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
- **Compact links, scannable QR codes.** Tokens are encoded without DLEQ proofs and never double-encoded: a real gift link is ~730 characters (locked ~900), about half the naive size.
- **Honest status.** "Claimed" only when the mint says so; "Status unavailable" when it can't be checked.

A small optional **API server** (`server/`) sends gift emails and hosts fundraiser mailboxes. It never sees an unlocked gift token: emailed links are passed through, and fundraiser donations are locked to the organiser.

## Tech stack

| | |
|---|---|
| App | Expo SDK 58, React Native 0.88, React 19, TypeScript, Expo Router |
| Cashu | `@cashu/coco-core` 2.0.0, `@cashu/coco-expo-sqlite` 2.0.0 (cashu-ts 5 under the hood) |
| Crypto | `@noble/ciphers` (AES-GCM), `@noble/hashes` (scrypt, SHA-256), `@scure/bip39` |
| Storage | Expo SQLite (wallet, gift and fundraiser metadata), Expo SecureStore (seed, owner secrets) |
| UI | Reanimated 4, react-native-svg (card art, QR), expo-camera (scanner), DM Serif Display + Outfit |
| Server | Plain Node `http` (no framework), Resend for email, JSON file store |
| Tests | Vitest (unit + live integration against the test mint), on-device suites in dev builds |
| Video | Remotion (React → MP4), synthesised soundtrack |

## Run it

Requirements: Node 22+, Xcode (iOS) or Android Studio. The app uses native modules (SQLite, SecureStore, camera), so run a **development build**, not Expo Go.

```bash
npm install
cp .env.example .env          # then fill in what you need (see below)
npm run server                # optional: email + fundraisers API on :8787
npx expo run:ios              # or: npx expo run:android
```

Then, in the app: **Create my wallet → Add** (the test mint pays the invoice automatically) **→ Send a gift**.

### Configure (`.env`)

| Variable | Default | Meaning |
|---|---|---|
| `EXPO_PUBLIC_SITE_URL` | `https://nutdrop.app` | **The live site.** Every gift link, fundraiser link and QR code points here, and Android/iOS link handling is generated from it. Must be a domain you control. Changing it needs a new app build. |
| `EXPO_PUBLIC_DEFAULT_MINT_URL` | `https://testnut.cashu.space` | Trusted mint for gifts. Testnut = fake Lightning, **test sats only**. |
| `EXPO_PUBLIC_API_URL` | `http://localhost:8787` | Where the app reaches the API server. Android emulator: `adb reverse tcp:8787 tcp:8787`. |
| `RESEND_API_KEY` | — | Server only. Enables gift emails. |
| `RESEND_FROM_EMAIL` | `NutDrop <onboarding@resend.dev>` | Server only. Until you verify a domain in Resend, mail only reaches the Resend account owner. |
| `APPLE_TEAM_ID` | — | Optional. Adds iOS universal links and writes `apple-app-site-association`. |
| `ANDROID_SHA256_CERT_FINGERPRINTS` | — | Optional, comma-separated. Writes `assetlinks.json` for verified Android App Links. |

`EXPO_PUBLIC_*` values are bundled into the app and are not secret. The others never leave the server.

### Web (claim page, fundraiser pages, app links)

```bash
npm run web:export     # writes public/.well-known/* from .env, then exports dist/
```

Host `dist/` at `EXPO_PUBLIC_SITE_URL` with unknown paths rewritten to `index.html`, and serve `/.well-known/` as-is. With the team ID and fingerprint set, a phone camera scanning a NutDrop QR opens the installed app straight on the gift or fundraiser; otherwise the web page offers **Open in NutDrop**.

The web claim page is preview + hand-off in this version: it shows the gift and opens it in the app (or lets a Cashu-savvy recipient copy the token). Browser-native claiming is on the roadmap.

### Tests

```bash
npm test                    # unit tests (58)
npm run test:integration    # live test mint: two-wallet gifts, restore, P2PK donations, link size
npm run typecheck && npm run lint
```

On-device checks (dev build only): start Metro with `EXPO_PUBLIC_DEV_AUTORUN_SELFTEST=app` to run the app's own flows end to end (top up, create, share, claim, locked gift, giveaway, fundraiser donate and collect, take back), `=1` for the raw Cashu wallet check, or `=tour` to visit every screen. The app flow passes on **iOS and Android**.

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
- **Verification**: unit tests; live integration tests (two-wallet send/claim/double-claim/take-back/cancel/restore, P2PK donations with a thief rejected, link-size budget); on-device suites passing on iOS and Android.
- **Launch video**: a Remotion motion piece built from real app screens, with a synthesised soundtrack and voiceover (`video/`).

Existing work we build on (not ours): [Coco](https://github.com/cashubtc/coco), [cashu-ts](https://github.com/cashubtc/cashu-ts), Expo and React Native, the `@noble`/`@scure` libraries, zustand, zod, react-native-qrcode-svg, Resend, Remotion, the DM Serif Display and Outfit typefaces, and the public test mint `testnut.cashu.space`.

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
