# Cashu integration

NutDrop uses **[Coco](https://github.com/cashubtc/coco) 2.0.0** (`@cashu/coco-core`) for every Cashu operation, persisted with the official **Expo SQLite adapter** (`@cashu/coco-expo-sqlite`). The wallet runs entirely on the device; the optional API server never holds a spendable token.

All Coco calls live in `src/core/cashu/`. UI code never imports Coco directly.

## Wallet

| Concern | Implementation |
|---|---|
| Seed | 12-word BIP-39 mnemonic (`@scure/bip39`), 64-byte seed derived once and cached. Both stored in **SecureStore** (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`). `src/core/security/seed.ts` |
| Coco manager | `initializeCoco({ repo: SqliteRepositories, seedGetter, watchers })` in `coco-factory.ts`. The user's wallet is `coco.db`; NutDrop's own gift and fundraiser metadata is a separate `nutdrop.db`. |
| Fast start | The app's wallet starts with the proof-state and mint-operation watchers disabled (`watchers: { …: { disabled: true } }`), so opening doesn't wait on the mint; `enableProofStateWatcher()` / `enableMintOperationWatcher()` run in the background right after. |
| Mint | One trusted dev mint: `https://testnut.cashu.space` (fake Lightning, invoices auto-pay). Configurable via `EXPO_PUBLIC_DEFAULT_MINT_URL`. |
| Recovery | Coco runs send recovery during `initializeCoco`; NutDrop runs `ops.receive.recovery.run()` in the background and reconciles its gift rows against Coco's persisted operation state. Restore from phrase uses `wallet.restore(mintUrl)`. |
| Claim detection | Coco's proof-state watcher (NUT-07/NUT-17) moves a send to `finalized` when the mint reports the gift proofs spent. Opening Home, Gifts or a sent gift also asks the mint about waiting gifts (`ops.send.refresh`, throttled), which is how a giveaway shows as claimed. |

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
  ├─ wallet.encodeToken(token, { removeDleq: true })
  ├─ locked gift? encrypt the token's raw bytes (scrypt + AES-256-GCM)
  └─ row → `ready`, link built from the token (or ciphertext)
```

### Encoding for links and QR codes

Tokens are encoded **without DLEQ proofs** (`removeDleq: true`) and **without a memo**: the recipient swaps the proofs immediately, so offline DLEQ verification adds nothing, while it roughly doubles the token. The token is then placed in its own fragment segment instead of being base64-encoded again inside JSON. Measured on the live mint: an open gift link went from 1,512 to 733 characters and a locked one from 2,134 to 895, which makes the QR code far easier to scan. `tests/integration/link-size.test.ts` guards this.

### Code-locked gifts

Locking changes nothing on the Cashu side: the send is a normal fee-covered token. The token (its raw CBOR bytes for `cashuB`) is encrypted with AES-256-GCM, using a key from scrypt(normalised answer, random salt, N = 2^13, r = 8, p = 1). Only the ciphertext goes in the link and in `nutdrop.db`. The recipient's phone derives the key from their answer; a wrong answer fails GCM authentication. A giveaway is one token, so the mint guarantees a single winner: a second correct answer finds the proofs spent.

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

## Fundraiser donations (P2PK, NUT-11)

```
organiser:  keyring.generateKeyPair() → seed-derived pubkey (purpose p2pk), registered with the fundraiser
donor:      ops.send.prepare({ …, target: { type: 'p2pk', pubkey } }) → token locked to the organiser
            POST /donations (server checks: P2PK to that key, no extra keys, same mint, sat)
organiser:  GET /inbox → ops.receive.prepare/execute (Coco signs with the keyring key) → POST /inbox/ack
```

- The donor pays the organiser's claim fee too (same padding as gifts).
- A donor can't take a donation back and nobody else can spend it: only the organiser's key unlocks the proofs. Verified live in `tests/integration/fundraiser-p2pk.test.ts` (a "thief" wallet is rejected; the organiser nets the exact amount).
- If a donation was already redeemed (for example, the app closed before the acknowledgement), collecting again sees "already spent" and simply acknowledges it.
- Limitation: the organiser key and the owner secret live on the device that created the fundraiser. Restoring a wallet from its phrase does not yet restore fundraiser access.

## Verification

| Layer | What | Where |
|---|---|---|
| Unit | amounts, fees, link encoding (compact + legacy), locks, link parsing, email + fundraiser server rules, sanitising, redaction | `tests/*.test.ts` (`npm test`) |
| Live integration (Node) | two wallets: fee-covered gift, claim detection, double claim, reclaim, cancel, restore from seed; P2PK donations; link-size budget | `tests/integration` (`npm run test:integration`) |
| On device (iOS + Android dev builds) | Coco + Expo SQLite + SecureStore on Hermes; two separate wallets | `src/core/cashu/self-test.ts` |
| On device, app flows (iOS + Android) | the app's own services: top up → create → share → claim → status → receive → locked gift → giveaway → fundraiser donate and collect → take back | `src/core/dev/app-flow-test.ts` |

Run the on-device suites by starting Metro with `EXPO_PUBLIC_DEV_AUTORUN_SELFTEST=1` (Cashu check) or `=app` (app flows), or from Settings → Developer in a dev build. Fundraiser steps need the API server (`npm run server`).
