# Architecture

```text
                      NutDrop app (Expo SDK 58, React Native 0.88, TypeScript)
                                         │
     src/app (Expo Router screens) ──────┼────── web build: claim + fundraiser pages (preview / hand-off)
                                         │
     src/state (zustand: app session, gift draft)
                                         │
 ┌───────────────────────┬───────────────┴──────────────┬──────────────────────────┐
 src/core/gifts          src/core/fundraisers            src/core/cashu             src/core/links
  gift-service            fundraiser-service              wallet-service             parse-link
  claim-service           fundraiser-api (HTTP)           send-service               (scanned/pasted
  gift-link-service       fundraiser-repository           gift-send (fee-covered)     NutDrop links)
  gift-lock (scrypt+GCM)                                  receive-service
  email-service (HTTP)                                    cashu-client / coco-factory
 └──────────┬────────────┘                                       │
 src/core/storage (nutdrop.db: gifts, fundraisers)      Coco 2.0.0 + @cashu/coco-expo-sqlite (coco.db)
 src/core/security (seed + secrets in SecureStore,              │
                    log redaction)                     Cashu mint (testnut.cashu.space)

        Vercel (nutdrop.vercel.app): static web build + api/router.mjs (one Node.js Function)
                          server/app.mjs ── gift-email.mjs (Resend) ── fundraisers.mjs ── db.mjs
                                                                                     Neon Postgres (PGlite locally)
```

## Principles

- **The wallet lives on the device.** All Cashu cryptography runs on the phone through Coco. No server ever sees a seed or an unlocked gift token.
- **The server is small and non-custodial.** It sends emails (it relays a link the sender already holds) and keeps fundraiser mailboxes, and every donation in one is P2PK-locked to the organiser. Gifts, claims and locked gifts work without it.
- **Gift layer ≠ wallet layer.** `core/gifts` knows about cards, links, locks and history; `core/cashu` knows about proofs and operations. Gift rows reference Coco operations by id (`tokenReference`); the token itself stays in Coco's storage.
- **UI never touches Coco.** Screens call services. Services return plain integer sats and typed `NutDropError`s with friendly messages.
- **Crash-safe lifecycle.** Coco's persisted operations are the source of truth. NutDrop writes its gift row *before* executing a send and reconciles on start.
- **Fast start.** The wallet opens from local state; Coco's network watchers (proof state, mint operations) start in the background right after (`deferWatchers` in `coco-factory.ts`).

## Gift links

`https://<EXPO_PUBLIC_SITE_URL>/gift/<id>#<payload>`. The payload stays in the fragment.

| Version | Fragment | Used for |
|---|---|---|
| 3 | `3.<base64url JSON {p, a}>.<cashuB token>` | open gifts |
| 4 | `4.<base64url JSON {p, a, m, h, s, n, f}>.<base64url ciphertext>` | locked gifts (private / giveaway) |
| 1, 2 | base64url JSON (legacy) | still decoded |

`p` is the card (theme, names, message), `a` the amount hint, and `m/h/s/n/f` the lock mode, hint, salt, scrypt cost and plaintext format. See `gift-link-service.ts` and `gift-lock.ts`.

## Screens (Expo Router, `src/app`)

| Route | Purpose |
|---|---|
| `/welcome`, `/backup`, `/restore` | onboarding and recovery phrase |
| `/(tabs)/home`, `/gifts`, `/fundraisers`, `/settings` | balance + Send a gift + scan, history, fundraisers (yours and ones you supported), mint & security |
| `/send/amount → design → personalize → delivery → preview → confirm → success` | gift creation (delivery = link, email or giveaway; optional lock) |
| `/sent/[id]` | a sent gift: share again, QR, check status, take back, re-deliver a donation |
| `/gift/[id]#payload` | **claim page** (deep link + web): envelope → card → answer (if locked) → claim → Pass it on |
| `/fundraiser/new`, `/fundraiser/[id]` | create a fundraiser; organiser view (share, collect) |
| `/fund/[id]`, `/fund/[id]/donate` | public fundraiser page (app + web); donate flow |
| `/scan` | in-app QR scanner (gift and fundraiser codes) |
| `/topup` | add test sats via a Lightning invoice |

## Server (`server/`)

| Route | |
|---|---|
| `POST /api/gift-email` | sends NutDrop's fixed email template with a gift link (Resend) |
| `POST /api/fundraisers` | create: title, story, goal, theme, organiser **public key**, SHA-256 of the owner secret |
| `GET /api/fundraisers/:id` | public view: totals, recent supporters (no tokens, no hashes) |
| `POST /api/fundraisers/:id/donations` | accept a donation only if it is P2PK-locked to that fundraiser's key on the configured mint |
| `GET /api/fundraisers/:id/inbox`, `POST …/inbox/ack` | owner only (`X-Owner-Secret`): fetch locked donations, then acknowledge (tokens are deleted on ack) |

Framework-free handlers behind one router (`server/app.mjs`), served by `api/router.mjs` on Vercel and by `npm run server` locally. Data and rate limits live in Postgres: Neon in production (`DATABASE_URL`), PGlite on disk locally. Migrations in `db/migrations/` apply once per cold instance inside one transaction under `pg_advisory_xact_lock`, recorded in `schema_migrations`.

## Links and the live site

`EXPO_PUBLIC_SITE_URL` is the one setting every link and QR code uses. `app.config.ts` generates the Android App Links filter (and the iOS associated domain when `APPLE_TEAM_ID` is set) from it. `scripts/well-known.mjs` writes the matching `.well-known` files for the web export.

## Platform splits

Files with a `.web.ts` suffix replace their native counterpart in the web build: `secure-storage`, `gift-repository`, `fundraiser-repository`, `coco-factory` (no browser wallet yet) and `useGiftLink` (reads `location.hash`).
