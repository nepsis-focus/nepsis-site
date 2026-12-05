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
- The Worker allows the production Nepsis origin and the current Cloudflare Pages preview origin. It only accepts the institution identifiers supported by UniStudents.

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
- Some institutions may require CAPTCHA or additional authentication. This version does not bypass those checks.
- The shared secret protects the Render API from direct public use, but it does not identify individual Nepsis visitors. The per-IP rate limit is an approximate abuse-control measure, not a strict global limit.
- Render's free service may spin down while idle, causing a cold start. A user may need to retry after the first request.
- Do not claim all institutions have been tested. Test the specific institution before relying on its results.
