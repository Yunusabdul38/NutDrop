# User flows

## First run

1. **Welcome**: three short slides, then **Create my wallet** (or **I already have a wallet** to restore). A recovery phrase is generated and stored in SecureStore, and the trusted mint is added.
2. **Back up**: the 12 words and an "I wrote these words down" switch. It can be postponed; Home shows a reminder until it's done.
3. **Home**: balance in sats, **Send a gift**, **Add**, a scan button, recent gifts. A single *Test mode* tag shows while the test mint is in use.

## Send a gift

1. **Amount**: keypad, suggested amounts, live balance check.
2. **Design**: a carousel of seven cards: Birthday, Thank you, Celebration, Make them smile, Blessing, Support, Just because.
3. **Personalise**: recipient name, message (280 characters), and your name, or switch on **Send anonymously** (they see "A gift from someone"; your name never leaves the phone).
4. **Delivery**:
   - **Link**: share sheet, copy, or QR. Optionally **lock it**: a question and answer only they know.
   - **Email**: the recipient's address. They get a NutDrop email with the claim link. Optionally locked, with a hint.
   - **Giveaway**: a riddle plus its answer. Post the link or QR anywhere; the first correct answer wins.
5. **Preview**: exactly what the recipient will see.
6. **Confirm**: gift amount, fees from the SDK, total, mint; "you cover the fees so they get the full amount"; a bearer-link warning for open links. **Confirm** executes the Cashu send.
7. **Success**: adapts to the delivery: share or QR, "email sent", or "Your giveaway is ready" with the QR first.
8. **Gifts → a gift**: status (Ready to share / Waiting to be opened / Opened / Taken back / Status unavailable; giveaways show *Not claimed yet* or *Claimed · used up*), share again, check if it was opened, take it back.

## Open a gift (app installed)

1. Opens the link or scans the QR (phone camera with app links set up, or the in-app scanner).
2. **Envelope**: "Musa, something's waiting for you", with a wax seal. Tap to open; the flap lifts and the card slides out.
3. **Card**: amount, message, "From Yunus" (or "A gift from someone" when sent anonymously).
4. **Locked?** The hint and an answer field. The answer is checked on the phone (a few seconds, which is what keeps guessers out). Wrong answers shake; a correct one reveals the card.
5. **Claim**. If the mint is new, it is shown and must be approved first.
6. **Received +21 sats** ("Yunus's gift is now in your wallet"), with **Say thank you** and **Pass it on** (start a new gift with what you just received).
7. Failures: invalid link, "This gift has already been claimed" (what a giveaway's later solvers see), can't connect (try again resumes safely).

## Open a gift (no app, browser)

1. The same envelope and card in the mobile browser.
2. **Claim** offers **Open in NutDrop**, or **I have a Cashu wallet**: copy the token, with the mint shown and a "this token is cash" warning.

## Fundraisers

**Organiser**

1. **Fundraisers tab → Start a fundraiser**: title, story, optional goal, organiser name, design, with a live card preview.
2. **Organiser view**: Raised / Donors / In your wallet, **Share fundraiser** (share sheet, QR, copy link), supporters. Opening it collects new donations into the wallet automatically; **Collect donations** does it on demand.

**Donor**

1. Opens the shared link or scans the QR. The fundraiser is unlisted, so this is the only way in.
2. **Fundraiser page**: card with progress, story, supporters, **Donate**.
3. **Amount → note** (name or anonymous, message) **→ review** with real fees **→ Donate**. The donation is locked so only the organiser can collect it.
4. **Thank you**, with confetti. If delivery to the fundraiser fails, the donation is kept on the phone and can be re-delivered from the gift's detail screen. Nobody else can ever spend it.
5. **Fundraisers tab → You supported** lists every fundraiser you've given to.
