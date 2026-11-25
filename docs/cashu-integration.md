# Cashu integration

NutDrop uses **[Coco](https://github.com/cashubtc/coco) 2.0.0** (`@cashu/coco-core`) for every Cashu operation, persisted with the official **Expo SQLite adapter** (`@cashu/coco-expo-sqlite`). There is no backend: the wallet runs entirely on the device.

All Coco calls live in `src/core/cashu/`. UI code never imports Coco directly.

## Wallet

| Concern | Implementation |
|---|---|
| Seed | 12-word BIP-39 mnemonic (`@scure/bip39`), 64-byte seed derived once and cached. Both stored in **SecureStore** (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`). `src/core/security/seed.ts` |
| Coco manager | `initializeCoco({ repo: SqliteRepositories, seedGetter })` in `coco-factory.ts`. The user's wallet is `coco.db`; NutDrop's own gift metadata is a separate `nutdrop.db`. |
| Mint | One trusted dev mint: `https://testnut.cashu.space` (fake Lightning, invoices auto-pay). Configurable via `EXPO_PUBLIC_DEFAULT_MINT_URL`. |
| Recovery | On start: `ops.send.recovery.run()` and `ops.receive.recovery.run()`; NutDrop then reconciles its gift rows against Coco's persisted operation state. Restore from phrase uses `wallet.restore(mintUrl)`. |
| Claim detection | Coco's proof-state watcher (NUT-07/NUT-17) moves a send to `finalized` when the mint reports the gift proofs spent. |

## Send (create a gift)

```
sendService.prepare(mint, gift)          ← confirm screen mounts
  └─ prepareGiftSend()                   gift-send.ts
       ├─ mint.addMint() → keyset feePpk
       ├─ ops.send.prepare(gift + padding)   reserves proofs, SDK fee
       └─ verify padding vs real proof count; cancel + re-prepare on mismatch
giftService.createGift(prepared, card)   ← "Confirm and create gift"
  ├─ gift row written as `preparing` (crash-safe)
  ├─ ops.send.execute(id) → token
  └─ row → `ready`, link built from the token
```

### The sender covers the recipient's claim fee

The test mint charges `input_fee_ppk: 100`: about 1 sat to swap on send **and** 1 sat when the recipient claims. Coco 2.0.0 applies `includeFees` only to melts, not sends, so NutDrop pads the token itself:

- `fee(n proofs) = ceil(n × feePpk / 1000)` (NUT-02)
- token value = gift + *f*, where *f* = fee(proofs in the token)
- after `prepare`, the real proof count is read from the operation (`outputData.send.length` for a swap, `inputProofSecrets.length` for an exact match). If *f* is wrong, the reservation is cancelled and re-prepared.

Verified live: 21 → 21, 35 → 35 (swap) and 7 → 7 (exact match, no swap fee).

### Backing out

Leaving the confirm screen calls `ops.send.cancel(id)` and releases every reserved proof. Nothing leaves the wallet until the user confirms.

### Taking a gift back

`ops.send.reclaim(id)` swaps the gift proofs back **only if they are still unspent**. If the recipient claimed first, the mint refuses and the gift stays claimed, so it's safe by construction.

## Receive (claim a gift)

```
inspectToken(token)            mint, unit, amount, read from the proofs (offline)
claimService.resumePendingClaim(link)   resume an interrupted attempt first
receiveService.prepare(token)  unit must be sat; mint must be trusted, else ask the user
claimService.claimGift(...)    ops.receive.execute → success only when `finalized`
```

- **Untrusted mint:** Coco refuses (`UnknownMintError`). NutDrop shows the mint and asks for explicit consent before `addMint(url, { trusted: true })`.
- **Network drop mid-claim:** the mint may already have swapped the proofs. NutDrop calls `ops.receive.refresh(id)` (Coco recovers the executing operation) instead of starting a new receive, which would wrongly report "already claimed".
- **Double claim:** the mint returns error 11001 (Token Already Spent); NutDrop shows "This gift has already been claimed."

## Verification

| Layer | What | Where |
|---|---|---|
| Unit | amounts, fees, link encoding, sanitising, redaction, error mapping | `tests/*.test.ts` (`npm test`) |
| Live integration (Node) | two wallets: fee-covered gift, claim detection, double claim, reclaim, cancel, restore from seed | `tests/integration` (`npm run test:integration`) |
| On device (iOS + Android dev builds) | Coco + Expo SQLite + SecureStore on Hermes; two separate wallets | `src/core/cashu/self-test.ts` |
| On device, app flows (iOS + Android) | the app's own services: top up → create → share → claim → status → receive → take back | `src/core/dev/app-flow-test.ts` |

Run the on-device suites by starting Metro with `EXPO_PUBLIC_DEV_AUTORUN_SELFTEST=1` (Cashu check) or `=app` (app flows), or from Settings → Developer in a dev build.
