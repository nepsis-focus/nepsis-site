# Security Policy

Nepsis (https://nepsis.dev) is a focus site run by one person. Reports
about the security of the site and its backend are taken seriously and
prioritised by real impact: account/data exposure first, then abuse of
paid features, then everything else.

## Reporting a vulnerability — privately

Do **not** open a public GitHub issue, discussion or social post for a
vulnerability.

Email **nepsis.corp@gmail.com** with the subject `Security report`,
including:

- What you found and where (page or endpoint — no real user data).
- Steps to reproduce, using only your own test account and test data.
- The impact you believe it has.

Please do not access, modify or delete other people's data, do not run
denial-of-service, spam or credential-stuffing tests, and do not publish
details before we have had a reasonable chance to fix the issue. Good-faith
research that follows these rules will not be treated as hostile.

## What to expect

- Acknowledgement aimed within 3 working days.
- A note when a fix is live, or an explanation if the report is out of
  scope.
- There is no bug-bounty programme and no payment is promised.

## Scope

In scope:

- The Nepsis website at nepsis.dev (and its redirecting old hosts).
- Its Supabase project: auth, database/RLS, storage, Edge Functions.
- Its Cloudflare Workers and the Telegram bot integration.
- The Nepsis desktop timer in `desktop/`.

Out of scope:

- Third-party services themselves (Whop, Discord, Google, Cloudflare,
  Supabase platform, Brevo, PostHog, Sentry) — report those to the vendor,
  but tell us if Nepsis data is exposed through them.
- Social engineering, physical access to a user's device, and findings
  that require a victim to paste code into their own browser console.
- Legacy code that is no longer reachable from the site UI (old AI-coach
  and student-portal functions) unless you can show a live, reachable
  impact — reachable impact is always in scope.

## Supported versions

Only the currently deployed version of the site is supported. There are
no maintained older releases.

## How the repo protects itself

- Secret scanning runs in CI (`scripts/secret-scan.mjs` via the watchdog);
  push protection is enabled on GitHub. API keys live only in server-side
  secrets (Supabase / Cloudflare / GitHub Actions), never in the frontend.
- Dependabot watches npm, GitHub Actions and Cargo weekly.
- Workflows run with least-privilege `permissions:` and never on
  `pull_request_target`.
- External CDN scripts are version-pinned with SRI hashes; security
  headers are served from `_headers` (CSP currently Report-Only, with an
  enforce plan in `docs/security/csp-enforce-plan.md`).
