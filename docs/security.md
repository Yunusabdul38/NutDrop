# Security model

## A gift link is cash

A Cashu token is a **bearer instrument**: whoever holds it can claim it. NutDrop does not pretend otherwise.

- The gift link is `https://<host>/gift/<id>#<payload>`. The token lives only in the **fragment** (after `#`). Browsers never send the fragment to servers, so it doesn't reach server logs, proxies or analytics that record request URLs.
- The path and query never contain the token. Tests assert this.
- The share message contains the link, never a bare token.
- The confirm and success screens warn: *"Anyone with this link can claim the gift. Share it privately."*
- **Not protected:** a forwarded link can be claimed by whoever opens it first. Recipient-bound gifts (P2PK, NUT-11) are on the roadmap.

## Untrusted link metadata

The card text (names, message, theme) and the amount hint in a link are **unauthenticated**:

- Text is sanitised: control and bidi-override characters stripped, length capped by code points, rendered as plain text (no HTML).
- The amount shown before claiming is `min(hint, token value)`, so a tampered link can only make the number *smaller*. The real amount comes from the token's proofs.
- An unknown theme falls back to `surprise`.

## Keys and storage

| Data | Where |
|---|---|
| Recovery phrase, 64-byte seed | SecureStore (iOS Keychain / Android Keystore), `WHEN_UNLOCKED_THIS_DEVICE_ONLY` |
| Proofs, operations | Coco's SQLite DB (`coco.db`), managed by the SDK |
| Gift metadata (names, message, status) | `nutdrop.db`, non-secret, **no tokens** (`tokenReference` is a Coco operation id) |

- Never AsyncStorage for secrets.
- The recovery phrase is shown only on the backup screen, held in component state, never in a store or log.
- All logging goes through `log` in `secret-redaction.ts`, which strips `cashuA…`/`cashuB…` tokens, gift fragments and long hex secrets.

## Mint trust

Ecash is a claim on the mint that issued it. NutDrop:

- uses one configured mint and displays it in Settings and on the confirm screen;
- never trusts a gift's mint automatically. The recipient sees the mint URL and must approve it;
- labels the test mint clearly ("test sats, no real value").

## Honest status

- Success is shown only when Coco reports the operation `finalized`, never because a button was tapped.
- If the mint can't be reached, the status is **"Status unavailable"**, not "Unclaimed".
- A gift row is written as `preparing` *before* the send executes and reconciled against Coco on next launch, so an app kill can't leave a phantom or lost gift.

## Restoring a wallet and unclaimed gifts

Gift tokens are derived from the wallet's seed (NUT-13). Restoring from the recovery phrase (NUT-09) therefore finds **every proof the mint still considers unspent, including gifts nobody has claimed yet**. They reappear in the restored balance (verified in `tests/integration`). Spending them is effectively taking those gifts back: the recipient's link stops working. The Restore screen says this up front.

## Web

The web build is a **preview-only** claim page in this milestone: it shows the gift and offers "Open in NutDrop" or "copy the token into another Cashu wallet" (with a bearer-token warning). It has no wallet, because browsers have no Keychain equivalent. Browser-native claiming is a later milestone.
