# NutDrop 🎁

**Give money a little more meaning.**

NutDrop turns [Cashu](https://cashu.space) ecash into a personal digital gift. Pick an amount, choose a design, write a message, and share a link. The recipient opens a gift box, sees your card, and claims real ecash. No Bitcoin knowledge needed.

Built for **[Nut November 2026](https://nutnovember.org)** · Track: *The Nuttiest Idea* (also *Golden Nut*, *Best Design Nut*).

## The problem

Sending someone bitcoin or ecash usually means explaining wallets, QR codes and mints, or pasting a `cashuB…` string into a chat. It works, but it doesn't feel like a gift.

## How it works

```
Sender                                            Recipient
──────                                            ─────────
Amount → Design → Message → Preview → Confirm
            │  Cashu send (Coco): proofs reserved,
            │  fees from the SDK, token created
            ▼
   https://nutdrop.app/gift/<id>#<token+card>  ──► opens link (app or browser)
                                                   🎁 tap to open → card → Claim
                                                   Cashu receive (Coco) → +21 sats
   "Claimed" ◄── mint reports proofs spent (NUT-07)
```

- **Real Cashu, no backend.** All wallet operations run on the device through [Coco](https://github.com/cashubtc/coco) 2.0.0 with its official Expo SQLite adapter.
- **The token never touches a server.** It lives in the URL fragment (`#…`), which browsers don't send.
- **The recipient gets exactly the gift.** The test mint charges a fee on both send and claim. NutDrop pads the token so the claim fee is covered by the sender: 21 sats sent means 21 sats received.
- **Honest status.** "Claimed" only when the mint says so; "Status unavailable" when it can't be checked; take an unclaimed gift back safely.

## Screens

Onboarding (recovery phrase in SecureStore) · Home (balance, Send a Gift) · Amount · Design (Birthday, Thank You, Celebration, Surprise) · Personalise · Preview · Confirm · Success (share sheet, QR, copy link, confetti) · My Gifts (All/Sent/Received) · Gift detail (share again, check status, take back) · Claim (gift box → reveal → claim → celebration) · Add sats · Settings.

## Tech stack

| | |
|---|---|
| App | Expo SDK 58, React Native 0.88, TypeScript, Expo Router |
| Cashu | `@cashu/coco-core` 2.0.0, `@cashu/coco-expo-sqlite` 2.0.0 (cashu-ts 5 under the hood) |
| Storage | Expo SQLite (wallet + gift metadata), Expo SecureStore (seed) |
| UI | Reanimated 4 (gift box, card reveal, confetti), react-native-svg + QR |
| State / validation | zustand, zod |
| Tests | Vitest (unit + live two-wallet integration), on-device suites in a dev build |

## Run it

Requirements: Node 22+, Xcode (iOS) or Android Studio. The app uses native modules, so run a **development build**, not Expo Go.

```bash
npm install
cp .env.example .env          # optional: change mint or gift link host
npx expo run:ios              # or: npx expo run:android
```

Then, in the app: **Create my wallet → + Add sats** (the test mint pays the invoice automatically) **→ Send a Gift**.

### Configure

| Variable | Default | Meaning |
|---|---|---|
| `EXPO_PUBLIC_DEFAULT_MINT_URL` | `https://testnut.cashu.space` | Trusted mint for gifts. Testnut = fake Lightning, **test sats only**. |
| `EXPO_PUBLIC_GIFT_BASE_URL` | `https://nutdrop.app` | Origin that serves the web claim page. **Set this to wherever you deploy the web build** (see below). |

### Web claim page

```bash
npx expo export --platform web   # static single-page app in dist/
```

Host `dist/` anywhere that rewrites unknown paths to `index.html`, then set `EXPO_PUBLIC_GIFT_BASE_URL` to that origin and rebuild the app. Until the web build is hosted, a recipient **with** the app can still open `nutdrop://gift/…` links, but browser recipients have nowhere to land.

### Tests

```bash
npm test                    # unit tests
npm run test:integration    # live: two wallets on the test mint (needs network)
npm run typecheck && npm run lint
```

On-device checks (dev build only): start Metro with `EXPO_PUBLIC_DEV_AUTORUN_SELFTEST=1` (Cashu wallet check), `=app` (the app's own send/share/receive flows) or `=tour` (visits every screen), or open **Settings → Developer**.

## Security considerations

A gift link **is cash**: anyone who has it can claim it. NutDrop keeps the token out of URL paths and logs, warns senders to share privately, never auto-trusts a new mint, and stores the seed in the Keychain/Keystore. Full model: [docs/security.md](docs/security.md) · reporting: [SECURITY.md](SECURITY.md).

## Nut November Contributions

**Everything in this repository was written during Nut November 2026 (24–27 November).** Before that there was only the Expo template (`create-expo-app` blank-typescript).

Built in November:

- **Cashu wallet layer**: Coco 2.0.0 on the Expo SQLite adapter, BIP-39 seed in SecureStore, startup recovery and reconciliation of interrupted sends/receives (`src/core/cashu`, `src/core/security`).
- **Fee-covered gifting**: sender-pays-recipient-claim-fee send preparation, verified against the prepared operation's real proof count, because Coco only applies `includeFees` on melts (`src/core/cashu/gift-send.ts`, `fees.ts`).
- **Gift layer**: gift links with the token in the URL fragment, sanitised card metadata, an amount hint that can't inflate the value, gift history and status tracking via NUT-07, safe take-back, crash-safe gift records (`src/core/gifts`, `src/core/storage`).
- **Claim robustness**: resuming an interrupted receive with `ops.receive.refresh` instead of re-claiming, which would wrongly report "already claimed".
- **The app**: all screens, gift designs, gift-box and card animations, confetti, share sheet / QR / copy, and a web preview-and-hand-off claim page (`src/app`, `src/components`).
- **Verification**: unit tests, live two-wallet integration tests (send, claim, double-claim, take-back, cancel, restore), and two on-device test suites plus a screenshot tour, all passing in dev builds on **both iOS and Android**.

Existing work we build on (not ours): [Coco](https://github.com/cashubtc/coco), [cashu-ts](https://github.com/cashubtc/cashu-ts), Expo and React Native, `@scure/bip39`, `@noble/hashes`, zustand, zod, react-native-qrcode-svg, and the public test mint `testnut.cashu.space`.

Development used AI assistance; the author reviewed and is responsible for the code.

## Roadmap

- **Recipient-bound gifts** (P2PK, NUT-11): only the intended person can claim.
- **Browser-native claiming** (Coco + IndexedDB) for recipients without the app.
- Gift expiry and scheduled gifts · multi-mint with safe swapping · local-currency estimates · group gifts · business gift cards · gift registry.

## Docs

[Architecture](docs/architecture.md) · [Cashu integration](docs/cashu-integration.md) · [Security](docs/security.md) · [User flows](docs/user-flows.md)

## License

[MIT](LICENSE)
