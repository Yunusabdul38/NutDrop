# Architecture

```text
                    NutDrop (Expo SDK 58, React Native 0.88, TypeScript)
                                       │
          ┌────────────────────────────┴────────────────────────────┐
     src/app  (Expo Router screens)                     web build (preview-only claim page)
          │
     src/state  (zustand: app session, gift draft)
          │
   ┌──────┴───────────────────────────────┐
 src/core/gifts                     src/core/cashu
   gift-service   (create, share,      wallet-service   (balance, mint trust, top-up)
                   status, take back)  send-service     (prepare/execute/reclaim)
   claim-service  (claim, resume)      gift-send        (fee-covered prepare, pure Coco)
   gift-link-service (#fragment)       receive-service  (inspect/prepare/execute/refresh)
   gift-validation                     cashu-client     (the user's Coco manager)
          │                                   │
 src/core/storage                      Coco 2.0.0 + @cashu/coco-expo-sqlite
   nutdrop.db (gift metadata)                 │
 src/core/security                        Cashu mint (testnut.cashu.space)
   seed (SecureStore), redaction
```

## Principles

- **No backend.** All Cashu cryptography runs on the device through Coco. Nothing server-side ever sees a seed or token.
- **Gift layer ≠ wallet layer.** `core/gifts` knows about cards, links and history; `core/cashu` knows about proofs and operations. Gift rows reference Coco operations by id (`tokenReference`); the token itself stays in Coco's storage.
- **UI never touches Coco.** Screens call services; services return plain numbers (integer sats) and typed `NutDropError`s with friendly messages.
- **Crash-safe lifecycle.** Coco's persisted operations are the source of truth. NutDrop writes its gift row *before* executing a send and reconciles on start.

## Screens (Expo Router, `src/app`)

| Route | Purpose |
|---|---|
| `/welcome`, `/backup`, `/restore` | onboarding, recovery phrase |
| `/(tabs)/home`, `/gifts`, `/settings` | balance + Send a Gift, history (All/Sent/Received), mint & security |
| `/send/amount → design → personalize → preview → confirm → success` | gift creation |
| `/sent/[id]` | a sent gift: share again, QR, check status, take back |
| `/gift/[id]#payload` | **claim page** (deep link + web): envelope → reveal → claim |
| `/topup` | add test sats via a Lightning invoice |
| `/dev/*` | dev-only on-device checks and UI tour |

## Platform splits

Files with a `.web.ts` suffix replace their native counterpart in the web build: `secure-storage`, `gift-repository`, `coco-factory` (throws, since there's no browser wallet yet) and `useGiftLink` (reads `location.hash`).
