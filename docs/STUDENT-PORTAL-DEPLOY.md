# Nepsis Student Portal — deployment and verification

## Architecture

- The Student Portal is an optional tool in `my-nepsis.html`.
- It does not use or replace Nepsis/Supabase sign-in.
- The browser sends the university username and password only in a POST body to the Cloudflare Worker.
- The Worker forwards the request to the Render-hosted UniStudents API using a private shared secret.
- The API forwards the credentials to the selected university system. The API logger is replaced with a no-op implementation.
- Credentials are not written by the frontend to localStorage, sessionStorage, cookies, Supabase, or analytics. The form fields are cleared after every attempt. Results are kept only in the current page memory and are cleared when the user hides them or leaves/reloads the page.

## Before deployment

The frontend is intentionally disabled. Keep `enabled: false` in `assets/js/student-portal-config.js` until every verification step below passes.

The `apiBaseUrl` is intentionally empty. Do not insert a guessed Worker hostname. Use the exact deployed Worker URL from Cloudflare.

## 1. Deploy the API on Render

1. Merge this pull request only after reviewing its code and successful CI checks.
2. In Render, create a new Web Service from `nepsis-focus/nepsis-site`, using the `main` branch after the merge.
3. Choose the Docker runtime and repository-root build context:
   - Dockerfile: `services/unistudents-api/Dockerfile`
   - Docker context: `.`
4. Confirm the `vendor/unistudents-api` Git submodule is checked out at the pinned commit.
5. In Render → Environment, add a secret variable named `API_PROXY_SECRET`. Generate a random value locally (at least 32 characters), for example:
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   Do not commit this value, paste it into GitHub, or send it in chat.
6. Deploy and wait for the service to become healthy. Copy its HTTPS origin only, for example `https://<service>.onrender.com`. Do not add a path or trailing slash.
7. Do not configure `GUEST_CREDENTIALS`; it is not needed for this portal.

The API requires the secret header on every `/api/*` route. Requests that do not include it receive HTTP 403. The Nepsis Docker build replaces the upstream external telemetry logger and removes stack-trace printing from the API wrapper.

## 2. Deploy the Cloudflare Worker

1. In Cloudflare → Workers & Pages, create a Worker named `nepsis-student-api-proxy`.
2. Deploy the code in `cloudflare/student-api-proxy/src/index.js` using `cloudflare/student-api-proxy/wrangler.toml`.
3. Add a plain-text Worker variable `API_ORIGIN` containing the Render HTTPS origin.
4. Add a Worker secret `API_PROXY_SECRET` with exactly the same locally generated value configured in Render. Use the Cloudflare secret controls or `wrangler secret put API_PROXY_SECRET`. Never place the secret in `wrangler.toml`.
5. Copy the exact Worker URL shown by Cloudflare. Do not assume a `workers.dev` hostname.
6. Add a Cloudflare rate-limiting rule for `/api/student/*`, scoped per source IP. A conservative starting point is 10 requests per 10 minutes; monitor false positives and adjust.

The Worker only allows the production Nepsis GitHub Pages origin, fixed student API routes, and the 22 institution identifiers listed in the UI. It validates request size and credential shape, does not log request bodies, disables caching, and forwards only the required fields.

## 3. Verify before enabling

Use a non-sensitive test account or ask the API maintainers for a test environment. Never test with another person's credentials.

- `GET https://<worker-host>/health` with `Origin: https://nepsis-focus.github.io` returns `ok: true` and `configured: true`.
- An `OPTIONS` preflight from the Nepsis origin succeeds.
- A direct POST to the Render API without `X-Nepsis-Proxy-Secret` returns 403.
- A malformed request is rejected without being forwarded.
- An invalid test login returns HTTP 401.
- A university timeout returns HTTP 408.
- The API does not send logs to `logs.unistudents.app`.
- Render application logs and Cloudflare logs do not contain usernames, passwords, request bodies, or returned student records.
- The UI displays only fields supported by the UniStudents response model (`student.info` and `student.grades`).
- Verify each institution's login route individually before describing all 22 as tested. The API README lists the institutions as supported, but this deployment has not yet verified each institution end-to-end.
- Verify that the actual Worker URL and CORS origin are correct.

## 4. Enable the frontend

Only after all checks pass:

1. Set `apiBaseUrl` in `assets/js/student-portal-config.js` to the exact HTTPS Worker URL.
2. Change `enabled` to `true`.
3. Deploy the static site through the normal approved GitHub Pages workflow.
4. Test Greek and English, mobile layout, successful and failed logins, and result clearing.

## Security and operational limitations

- The API is a third-party open-source project, not an official integration endorsed by the universities. Its parsers may stop working when university systems change.
- Some institutions may require CAPTCHA or additional authentication. This version does not bypass those checks.
- The shared secret protects the Render API from direct public use, but it does not identify individual Nepsis visitors. Cloudflare rate limiting is therefore required before enabling public access.
- Render's free service may spin down while idle, causing a cold start. A user may need to retry after the first request.
- No Render or Cloudflare service has been deployed by this repository change. Do not enable the frontend until deployment and privacy checks are complete.
