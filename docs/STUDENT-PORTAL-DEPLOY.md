# Nepsis Student Portal — deployment and verification

## Architecture

- The Student Portal is an optional tool in `my-nepsis.html`.
- It does not use or replace Nepsis/Supabase sign-in.
- For the 22 institutions supported by UniStudents, the browser sends the entered username and password only in a POST body to the Cloudflare Worker.
- The Worker validates the request, applies a per-IP rate limit, and forwards supported-institution requests to the Render-hosted UniStudents API using a private shared secret.
- The API forwards supported-institution credentials to the selected university system. The API logger is replaced with a no-op implementation.
- York University is not supported by the UniStudents API. Selecting York hides the username/password fields and shows a direct link to York's official Grade Report (YDML), which requires Passport York. No York credentials are collected or sent by Nepsis, and York grades are not imported into Nepsis.
- Credentials for supported UniStudents institutions are not written by the frontend to localStorage, sessionStorage, cookies, Supabase, or analytics. The form fields are cleared after every attempt. Results are kept only in the current page memory and are cleared when the user hides them or leaves/reloads the page.

## Deployed services

- Render API: `https://nepsis-unistudents-api.onrender.com`
- Cloudflare Worker: `https://nepsis-student-api-proxy.nepsis-corp.workers.dev`
- The Render service requires `X-Nepsis-Proxy-Secret` on every `/api/*` route. Requests without it receive HTTP 403.
- The Worker stores the matching secret as a Cloudflare secret. The value is not present in this repository.
- The Worker allows the production Nepsis origins: github.io, nepsis-site.pages.dev and workers.dev. It only accepts the institution identifiers supported by UniStudents.

## York University

York University is deliberately handled separately from the UniStudents credential proxy:

- The official SIS directory lists **Course List (YDML)** and **Grade Report (YDML)** as student applications requiring Passport York.
- The York option opens the official Grade Report URL in a new tab: `https://wrem.sis.yorku.ca/Apps/WebObjects/ydml.woa/wa/DirectAction/document?name=GradeReportv1%2F`.
- Nepsis does not request, receive, or transmit Passport York credentials for this option.
- The university's official page is the source of the destination. This is a safe handoff, not an API integration; grade data is not imported into Nepsis.

## Cloudflare rate limiting

The Worker uses a Cloudflare Rate Limiting binding named `STUDENT_PORTAL_LIMITER`:

- 20 valid-shaped login attempts per 60 seconds per source IP.
- Requests over the limit receive HTTP 429 and a `Retry-After: 60` header.
- Cloudflare's Workers Rate Limiting API is approximate and counters are local to each Cloudflare location; it is not a strict global quota. Multiple people behind the same public IP may share the allowance.
- The binding is configured in `cloudflare/student-api-proxy/wrangler.toml` and must be present in the deployed Worker. The health endpoint reports `configured: true` only when the upstream, shared secret, and limiter binding are all present.

## Verification

The following checks have been observed during setup:

- The Worker health endpoint returned `ok: true` and `configured: true` before the limiter binding was added. Recheck after deploying the updated Worker.
- Direct access to the Render API without the private secret was rejected with HTTP 403.
- A deliberately invalid test login sent through the Worker reached the Render API and returned HTTP 401. No real student credentials were used for this test.

Before inviting users, verify after the latest Worker deployment:

- `GET /health` from the Nepsis origin returns `ok: true` and `configured: true`.
- An `OPTIONS` preflight from the Nepsis origin succeeds.
- A malformed request is rejected without being forwarded.
- An invalid test login returns HTTP 401.
- A university timeout returns HTTP 408.
- Render application logs and Cloudflare logs do not contain usernames, passwords, request bodies, or returned student records.
- The UI displays only fields supported by the UniStudents response model (`student.info` and `student.grades`).
- Verify each institution's login route individually before describing all 22 as tested. The API README lists the institutions as supported, but this deployment has not verified each institution end-to-end.
- Test Greek and English, mobile layout, successful and failed logins, and result clearing with a test account that belongs to the tester. Never test with another person's credentials.

## Security and operational limitations

- The API is a third-party open-source project, not an official integration endorsed by the universities. Its parsers may stop working when university systems change.
- Some institutions may require CAPTCHA or additional authentication. This version does not bypass, solve, or automate those checks. For UOA (`uoa.gr`), the pinned UniStudents student jar marks the institution `captcha = "v3"` and `UOALogin.request` throws `CaptchaRequiredException` before any university request. A POST with any password, including a wrong one, is HTTP 400 `{captchaSystem:"v3", student:null}`. That response is not a rejected password. HTTP 401 is the rejected-password case, and only institutions whose login class actually attempts a sign-in can return it. The jar has no official university OAuth or grades API. UOA does not accept a student-supplied token. Image captcha fetches exist only for UPATRAS and TEIWEST, not for v3. reCAPTCHA v3 tokens are bound to the university page, so a widget on Nepsis cannot produce a legitimate one. The course list does not depend on this login. No Render deploy is required for the course-focus work.
- The shared secret protects the Render API from direct public use, but it does not identify individual Nepsis visitors. The per-IP rate limit is an approximate abuse-control measure, not a strict global limit.
- Render's free service spins down after 15 minutes without a request. The proxy cron in `cloudflare/student-api-proxy/wrangler.toml` (`*/10 * * * *`) GETs `{API_ORIGIN}/health` so one free instance stays awake. That ping is not a university login. Failures are ignored. The path is outside `/api/`, so the shared-secret filter does not apply. Until the Render image that includes `HealthController` is published, the live service answers `GET /health` with Spring's 404, and that response still counts as traffic.

## Deploy the proxy worker

Publishing the static site (`nepsis-site`) must never publish `nepsis-student-api-proxy`.
2026-12-16 incident: the proxy Workers Build production `root_directory` was
`/` instead of `cloudflare/student-api-proxy`, so every site merge deployed
the static site over the proxy (405, credentials never reached the registry).
Fixed in Cloudflare: production and preview root are both
`cloudflare/student-api-proxy`, path includes only
`cloudflare/student-api-proxy/*`. After every merge run
`node scripts/student-proxy-live-check.mjs` (health/OPTIONS for github.io,
pages.dev and workers.dev origins, fake IHU login must be 401, never 405). There is no workflow in this repository that runs `wrangler deploy` for the proxy. Deploy it by hand from the proxy directory, with a Cloudflare API token for the account that already owns the worker (`Account.Workers Scripts:Edit` is enough; do not put the token in the repo or in the command line if it would be logged).

```bash
cd cloudflare/student-api-proxy
npx wrangler@4 whoami
npx wrangler@4 deploy
```

`wrangler deploy` reads `wrangler.toml`, including the cron. Cron changes can take up to 15 minutes to propagate. The worker already expects the secrets and vars `API_ORIGIN` (`https://nepsis-unistudents-api.onrender.com`) and `API_PROXY_SECRET` (at least 32 characters). This document does not change them. Do not run `wrangler secret put` unless a secret is missing: that command deploys a new version immediately.

Verify from a machine that is not the browser. Replace nothing in the origin string.

```bash
curl -sS -D - -o /dev/null -X OPTIONS \
  -H 'Origin: https://nepsis-site.nepsis-corp.workers.dev' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type' \
  https://nepsis-student-api-proxy.nepsis-corp.workers.dev/api/student/uoa

curl -sS -D - -o /tmp/nepsis-student-body.txt -X POST \
  -H 'Origin: https://nepsis-site.nepsis-corp.workers.dev' \
  -H 'Content-Type: application/json' \
  --data '{"username":"warmup-check","password":"not-a-real-password"}' \
  -w '\nseconds: %{time_total}\n' \
  https://nepsis-student-api-proxy.nepsis-corp.workers.dev/api/student/uoa
```

OPTIONS should be HTTP 204 with `access-control-allow-origin: https://nepsis-site.nepsis-corp.workers.dev`. A wrong origin is HTTP 403 `origin_not_allowed`. The POST should not be 403 from the proxy. While the Render instance is warm, `time_total` is typically a few seconds for a rejected login. A first call above 40 seconds means the cron has not kept the instance awake yet. `GET https://nepsis-student-api-proxy.nepsis-corp.workers.dev/health` with the same Origin returns the worker's own configuration check and does not wake Render by itself.
- Do not claim all institutions have been tested. Test the specific institution before relying on its results.
