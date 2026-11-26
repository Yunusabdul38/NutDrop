# Contributing

Thanks for helping make ecash feel like a gift.

## Setup

```bash
npm install
cp .env.example .env
npm run server        # optional: run the API locally on :8787 (PGlite; set EXPO_PUBLIC_API_URL=http://localhost:8787)
npx expo run:ios      # or run:android. Needs a development build (native modules)
```

The demo video lives in `video/` (its own `package.json`; see `video/README.md`).

## Before you open a PR

```bash
npm run typecheck
npm run lint
npm test
npm run test:integration   # live test mint, needs network
```

For anything touching Cashu flows, also walk through the affected flows on a device (the [feature checklist](README.md#4-try-every-feature-about-10-minutes)), with `npm run server` running for email and fundraisers.

## Ground rules

- **Never** log, display or send raw tokens, proofs, seeds or gift fragments. Use `log` from `src/core/security/secret-redaction.ts`.
- Keep Cashu calls inside `src/core/cashu`. Screens call services, never Coco directly.
- Only use Coco APIs that exist in the installed version's type definitions.
- Amounts are integer sats. No floating-point money.
- Show success only after Coco reports the operation `finalized`.
- Use `npx expo install` for Expo packages.
- Gift links must stay compact (they become QR codes): `tests/integration/link-size.test.ts` fails if they grow.
- The server must never receive an unlocked gift token it could spend, except an emailed link the sender chose to send.
- Every link and QR code is built from `EXPO_PUBLIC_SITE_URL` (`src/config.ts`). Never hard-code a host.
- Schema changes go in a new `db/migrations/NNNN_*.sql`; never edit an applied migration. Dry-run anything that touches existing rows against the live database inside `BEGIN … ROLLBACK` first.
