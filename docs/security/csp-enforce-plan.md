# CSP: from Report-Only to enforce — audit and plan (2026-12-15)

## State today

- `_headers` (Cloudflare Pages) serves `Content-Security-Policy-Report-Only`
  since v116 (PR #294), plus enforced `nosniff`, `Referrer-Policy` and
  `Permissions-Policy`. This change adds `upgrade-insecure-requests` to the
  policy so it is enforce-ready, and SRI hashes on every CDN script.
- **2026-12-26:** `upgrade-insecure-requests` was taken out of the
  report-only policy. Browsers ignore it there and log a console error on
  every page, which kept the live watchdog red from 2026-12-18. **Put it
  back when the policy is enforced**; `scripts/security-package.test.mjs`
  checks both cases.
- **No violation data exists**: the policy has no `report-uri`/`report-to`,
  so browsers have been discarding report-only violations since v116.
  Enforcing today would be blind — that is why this change does **not**
  enforce yet.

## Audit (2026-12-15, main v116)

- 60 HTML files, **106 inline `<script>` blocks** in 59 files, 0 inline
  event handlers, 7 `<style>` blocks, 31 inline `style=` attributes.
  => `script-src`/`style-src` still need `'unsafe-inline'`; removing it
  requires externalising or hash-pinning the inline blocks (separate job).
- External scripts: only pinned jsDelivr files (gsap 3.12.5,
  ScrollTrigger 3.12.5, lenis 1.1.9, supabase-js 2.45.4), now all with
  `integrity` + `crossorigin`. Hashes computed from the npm tarballs;
  supabase loads `dist/umd/supabase.js` (exact tarball file) instead of
  jsDelivr's auto-minified build, whose hash is not reproducible.
- Dynamic scripts: PostHog (`eu-assets.i.posthog.com`, consent-gated),
  Firebase modules from `www.gstatic.com` in `consistency-firebase.js`
  (currently not loaded by any page — orphaned, keep origins until the
  file is wired or deleted).
- Connect targets in code: Supabase project (https+wss), PostHog EU,
  Sentry ingest (manual envelope fetch, consent-gated), student API
  proxy worker, Firebase auth/firestore endpoints. All are in
  `connect-src`. No external images, no external media, one Brevo form
  action (`*.sibforms.com`), Spotify is the only allowed frame origin
  (no iframe in current HTML).
- No `eval`/`new Function` in site JS; one `document.write` in 404.html
  (inline, covered by `'unsafe-inline'`).
- Enforce simulation (local Chromium, policy served as enforcing,
  25 pages × mobile+desktop): initially 1 violation — 404.html linked
  a placeholder `data:text/css,` stylesheet, blocked by `style-src`.
  Fixed to the real `assets/css/nav-polish.css`; re-run: **0 CSP
  violations, 0 page errors, 0 horizontal overflow**. External origins
  (CDN, fonts, PostHog) cannot load in the local sandbox, so their
  live behaviour still needs the report-collector step below.

## What enforce would break if flipped today (unknowns)

1. Anything only exercised by real users: Google sign-in return flow,
   PostHog session features, Sentry envelope, student portal proxy,
   Brevo form submit — none has produced violation data to check.
2. `frame-ancestors 'none'` blocks embedding the site anywhere
   (intended). The one exception is `/embed/panellinies`, the countdown for
   school pages: `_headers` takes the policy off it. Keep that when enforcing.
3. Firebase auth iframe (`nepsis-d6371.firebaseapp.com`) is **not** in
   `frame-src`; if the consistency module is ever wired up, add it then.

## Steps to enforce (no spending)

1. Add a report collector: a free Cloudflare Worker route (or the
   existing student-api-proxy worker with a `/csp-report` path) that
   logs `report-uri` POSTs, then add `report-uri <url>` to the
   report-only policy. Needs Alexandros' OK for the worker change.
2. Collect 1–2 weeks of real traffic, including a Google sign-in, a
   coach session, a student-portal login and a newsletter signup.
3. Fix any legitimate origins the reports show; re-audit this file.
4. Flip `Content-Security-Policy-Report-Only` to
   `Content-Security-Policy` in `_headers` (one-line change, cache bump,
   4 checks, preview + approval before merge).
5. Later hardening: externalise/hash the 106 inline scripts and drop
   `'unsafe-inline'` from `script-src`; then the same for styles.
