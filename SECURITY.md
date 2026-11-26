# Security policy

NutDrop handles bearer ecash. Please report vulnerabilities privately rather than opening a public issue: use GitHub's **"Report a vulnerability"** (Security → Advisories) on this repository.

Include what you found, how to reproduce it, and the impact. For example: a token leaking into a URL path, log, email or analytics; a way to inflate a displayed gift amount; a claim reported as successful when it wasn't; unlocking a locked gift without the answer faster than guessing; spending a fundraiser donation without the organiser's key; reading a fundraiser inbox without the owner secret; or using the email endpoint to send arbitrary mail.

## Scope notes

- NutDrop is hackathon software. Use the default **test mint** and test amounts; don't put real value on it yet.
- A gift link is a bearer instrument by design: anyone holding it can claim it. That is documented behaviour, not a vulnerability. See [docs/security.md](docs/security.md).
- Offline guessing of a locked gift's answer by someone who has the link is a documented limit. Report it only if it is much cheaper than scrypt with the stored parameters allows.
- The API (`server/`, deployed on Vercel with Neon Postgres) is hackathon-grade: rate limits are per IP and per recipient, stored in Postgres.
- Issues in Coco, cashu-ts or a mint should also be reported upstream.
