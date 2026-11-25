# Contributing

Thanks for helping make ecash feel like a gift.

## Setup

```bash
npm install
npx expo run:ios      # or run:android. Needs a development build (native modules)
```

## Before you open a PR

```bash
npm run typecheck
npm run lint
npm test
npm run test:integration   # live test mint, needs network
```

For anything touching Cashu flows, also run the on-device suites in a dev build (start Metro with `EXPO_PUBLIC_DEV_AUTORUN_SELFTEST=1` or `=app`).

## Ground rules

- **Never** log, display or send raw tokens, proofs, seeds or gift fragments. Use `log` from `src/core/security/secret-redaction.ts`.
- Keep Cashu calls inside `src/core/cashu`. Screens call services, never Coco directly.
- Only use Coco APIs that exist in the installed version's type definitions.
- Amounts are integer sats. No floating-point money.
- Show success only after Coco reports the operation `finalized`.
- Use `npx expo install` for Expo packages.
