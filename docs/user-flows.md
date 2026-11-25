# User flows

## Sender

1. **Welcome**: "Create my wallet". A recovery phrase is generated and stored in SecureStore; the trusted mint is added.
2. **Back up**: 12 words, "I wrote these words down" switch. Can be postponed; Home shows a reminder until done.
3. **Home**: balance in sats, **Send a Gift**, "+ Add sats", recent activity.
4. **Amount**: big numeric input, suggested amounts (500 … 10,000), balance shown; validation for whole, positive, affordable amounts.
5. **Design**: Birthday, Thank You, Celebration, Surprise, with a live card preview.
6. **Personalise**: recipient name, message (280 characters, emoji OK, suggestion button), sender name.
7. **Preview**: exactly what the recipient will see.
8. **Confirm**: gift amount, fees (from the SDK), total; mint; "you cover all the fees so they get the full amount"; a bearer-link warning. **Confirm and create gift** executes the Cashu send.
9. **Success**: "Your gift is ready!" with **Share gift** (system share sheet), **Show QR code** and **Copy link**.
10. **My Gifts → a gift**: status (Ready to share / Waiting to be opened / Claimed / Taken back / Status unavailable), share again, check if it was opened, take it back.

## Recipient (app installed)

1. Opens `https://nutdrop.app/gift/<id>#…` (or `nutdrop://gift/<id>#…`).
2. **Closed gift**: "Musa, you have a gift!", a wiggling gift box. Tap to open.
3. **Reveal**: the card with amount, message and "From Yunus". **Claim gift**.
4. If the mint is new: the mint is shown and the recipient must approve it.
5. **Claiming…**, then **YOU GOT THE GIFT! +21 sats**, with "View my balance" and "Send a thank you".
6. Failures: invalid link, already claimed, can't connect (the gift has not been confirmed; try again resumes safely), provider unavailable.

## Recipient (no app, browser)

1. Same closed gift → reveal in the mobile browser.
2. **Claim gift** offers **Open in NutDrop** or **I have a Cashu wallet**: copy the token, with the mint shown and a "this token is cash" warning.
