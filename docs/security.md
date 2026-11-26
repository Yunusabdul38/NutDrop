# Security model

## A gift link is cash

A Cashu token is a **bearer instrument**: whoever holds it can claim it. NutDrop does not pretend otherwise.

- The gift link is `https://<host>/gift/<id>#<payload>`. The token lives only in the **fragment** (after `#`). Browsers never send the fragment to servers, so it doesn't reach server logs, proxies or analytics that record request URLs.
- The path and query never contain the token, and the token appears nowhere in a share message except inside the link's fragment. Tests assert both.
- The confirm and success screens warn: *"Anyone with this link can claim the gift. Share it privately."*
- **Not protected:** a forwarded open link can be claimed by whoever opens it first. Use a lock, or wait for recipient-bound gifts (P2PK to the recipient) on the roadmap.

## Code-locked gifts

A locked link holds **no token**, only ciphertext: AES-256-GCM with a key from scrypt(normalised answer, 16-byte random salt, N = 2^13, r = 8, p = 1). The answer is never stored or sent; it is checked on the recipient's phone, and a wrong answer fails GCM authentication.

- **Honest limit:** anyone holding the link can try guesses offline, as fast as their hardware allows. scrypt only slows each guess (seconds on a phone, much less on a GPU). Strength therefore depends on the answer. The app requires at least 4 characters (6 for giveaways) and warns about short numeric codes and short giveaway answers.
- **Giveaways:** one token, so the mint guarantees a single winner. Everyone who knows the answer can decrypt it; the first to claim wins and the rest see "already claimed". The sender learns that it was claimed, never who claimed it: NutDrop collects no claimant identity.
- The salt, scrypt cost and hint are in the link so the format can change without breaking old links.

## Email delivery

`POST /api/gift-email` sends NutDrop's own fixed template through Resend.

- Callers can't choose the subject, sender or HTML, so the endpoint can't be used as a general spam relay.
- It only accepts gift links on `EXPO_PUBLIC_SITE_URL` that carry a payload fragment. Names and message are HTML-escaped.
- Rate limits per IP and per recipient. The server never logs the link, the message or the address.
- **Trust note:** an emailed open gift passes through the server and the recipient's mail provider. That's the same bearer link the sender would otherwise paste into a chat, so lock the gift if that matters.
- `RESEND_API_KEY` is server-only (no `EXPO_PUBLIC_` prefix), so it is never bundled into the app.

## Fundraisers

- Donations are Cashu tokens **P2PK-locked (NUT-11) to the organiser's seed-derived key**. The server holds them in a mailbox but can't spend them, and neither can anyone who steals them. The server rejects donations that aren't locked to that key, that add other keys, or that come from another mint.
- Owner actions (read the inbox, acknowledge) require a secret generated on the organiser's phone; the server stores only its SHA-256 and compares in constant time. Acknowledged tokens are deleted from the server.
- The public view shows totals and recent supporters (name or "Anonymous", message, amount), never tokens or hashes.
- Fundraisers are **unlisted**: there is no list or search endpoint, and IDs are random (72 bits), so only people given the link or QR can find one.
- Limits: the server can see donation amounts and supporter names, and it could withhold donations (it can't steal them). Fundraiser access is tied to the organiser's device and isn't restored with the recovery phrase yet.

## Untrusted link metadata

The card text (names, message, theme) and the amount hint in a link are **unauthenticated**:

- Text is sanitised: control and bidi-override characters stripped, length capped by code points, rendered as plain text (no HTML).
- The amount shown before claiming is `min(hint, token value)`, so a tampered link can only make the number *smaller*. The real amount comes from the token's proofs.
- An unknown theme falls back to `surprise`.

## Keys and storage

| Data | Where |
|---|---|
| Recovery phrase, 64-byte seed | SecureStore (iOS Keychain / Android Keystore), `WHEN_UNLOCKED_THIS_DEVICE_ONLY` |
| Fundraiser owner secrets | SecureStore, one per fundraiser |
| P2PK keys (fundraisers) | Coco's keyring, derived from the seed |
| Proofs, operations | Coco's SQLite DB (`coco.db`), managed by the SDK |
| Gift metadata (names, message, status, recipient email, lock ciphertext) | `nutdrop.db`, **no tokens** (`tokenReference` is a Coco operation id; locks are ciphertext only) |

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

## Links, QR codes and the scanner

- Every link and QR code points at one origin, `EXPO_PUBLIC_SITE_URL` (`https://nutdrop.vercel.app` for the hosted app), which must be a domain you control. A fork should set its own before sharing real links.
- Verified app links (`assetlinks.json`, `apple-app-site-association`) are generated from your own team ID and signing fingerprint, so only your app build opens those links directly. The hosted site lists the EAS signing key, never React Native's public debug key: an app signed with a public key could otherwise intercept gift links.
- The in-app scanner only acts on links for that origin or the `nutdrop://` scheme; any other QR code is ignored. A scanned gift link reaches the claim screen in memory, never through route params, storage or logs.

## Web

The web build is a **preview and hand-off** page for gifts and fundraisers in this milestone. It shows the gift and offers "Open in NutDrop" or "copy the token into another Cashu wallet" (with a bearer-token warning). It has no wallet, because browsers have no Keychain equivalent. Browser-native claiming is a later milestone.
