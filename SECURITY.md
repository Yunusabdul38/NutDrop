# Security policy

NutDrop handles bearer ecash. Please report vulnerabilities privately rather than opening a public issue: use GitHub's **"Report a vulnerability"** (Security → Advisories) on this repository.

Include what you found, how to reproduce it, and the impact (for example: a token leaking into a URL path, log or analytics; a way to inflate a displayed gift amount; a claim reported as successful when it wasn't).

## Scope notes

- NutDrop is hackathon software. Use the default **test mint** and test amounts; don't put real value on it yet.
- A gift link is a bearer instrument by design: anyone holding it can claim it. That is documented behaviour, not a vulnerability. See [docs/security.md](docs/security.md).
- Issues in Coco, cashu-ts or a mint should also be reported upstream.
