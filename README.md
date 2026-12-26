# Nepsis

**Live site: https://nepsis.dev**

Nepsis helps you put your phone down and start — even when you don't feel
like it. A focus site (Greek + English) built around one small first step:
phone down, first step, 5–60 minutes. Free core; Nepsis+ is the paid layer
(Whop).

This repository is the site itself: plain HTML, CSS and JS,
plus its Supabase backend code, Cloudflare configuration, a Windows desktop
timer, and the automated checks that guard every change.

## How it is served

- Canonical domain: **nepsis.dev** (Cloudflare). Old hosts
  (`nepsis-focus.github.io/nepsis-site`, `nepsis-site.pages.dev`,
  `nepsis-site.nepsis-corp.workers.dev`, `www.nepsis.dev`) redirect there,
  preserving path/query/hash.
- No build step at deploy time and nothing to install. The parts every page shares (head,
  header, menu, footer, scripts) are written into the pages by
  `node scripts/build-shell.mjs`; run it after changing that file.
- `_headers` carries the security headers (CSP is Report-Only for now; see
  `docs/security/csp-enforce-plan.md`). `.assetsignore` keeps repo-only
  files (docs, scripts, backend code, secret patterns) out of the
  Cloudflare asset upload.

## Map of the repo

- `*.html` — pages: home (`index.html`), practice/timer (`practice.html`),
  exams plan (`exams.html`), break games (`break.html`), library, diary,
  community, premium (Nepsis+), FAQ/how/about/research, privacy/terms,
  desktop timer download, Focus Zone, card (Google Wallet), and more.
  Clean-URL stub folders (`coach/`, `exams/`, …) exist for hosts without
  rewrite rules.
- `assets/css/nepsis.css` — the design system, one file for every page.
  `assets/css/pages/` — the few rules only one page needs.
- `assets/js/` — shared scripts; `assets/js/pages/` — one controller per page.
- `assets/things/` — the objects and materials (our own renders, sources in
  `scripts/things/`). `assets/i18n/` — the five extra languages.
- `supabase/` — Edge Functions and migrations. Secrets live only in
  Supabase function secrets, never in this repo or the frontend. Some
  functions are legacy: old AI-coach and student-portal code is no longer
  reachable from the site UI (AI Coach was removed in favour of the
  Telegram bot; UniStudents was removed — exams are manual now, Google
  sign-in only).
- `cloudflare/` — Worker code/configuration.
- `desktop/` — Tauri Windows timer.
- `scripts/` — guardrails and audits that run in CI on every PR (every
  function on phone and computer, browser guardrails, consent, contrast,
  pre-publish audit, secret scan, security package). A red check blocks merge.
- `.github/workflows/` — PR checks, the site watchdog, desktop builds.
  `.github/dependabot.yml` — weekly npm / GitHub Actions / Cargo updates.
- `docs/` — technical notes, including `docs/security/`.
- `AGENTS.md` — standing change rules (4 checks, mobile + desktop,
  previous changes never break). `DESIGN.md` — the design system.
  `SECURITY.md` — how to report a vulnerability.

## Privacy in one paragraph

Analytics (PostHog EU) and error reporting (Sentry) run only with consent,
so their numbers are a floor, not total traffic. The diary is encrypted
locally (AES-GCM/PBKDF2) and is not synced. Sign-in is Google only.

## Changes

Nepsis is built by one person with AI assistance. Changes follow
`AGENTS.md`: preview + approval before merge for visual work, four full
checks (before, after, pre-live gate, live), mobile and desktop
separately, and nothing ships with a red check.

## Security

Please do not open a public issue for a vulnerability. See
[SECURITY.md](SECURITY.md) for private reporting.

## License

No open-source license is granted for this repository. The code is public
to read; all rights are reserved by the owner unless stated otherwise in a
specific file (third-party components keep their own licenses).
