# Nepsis Student Portal — deployment notes

## Components

- Frontend: `my-nepsis.html` + `assets/js/student-portal.js`.
- API: pinned Git submodule at `vendor/unistudents-api` (UniStudents API, commit `c7e7aeebc1f2d3f453c00bbc5c746b100842527d`).
- Render: Docker service defined in `render.yaml`.
- Cloudflare: Worker proxy in `cloudflare/student-api-proxy`.

## Security changes in the Nepsis Docker build

The upstream UniStudents API logger sends usernames, user-agent metadata, exception messages and stack traces to `logs.unistudents.app`. The Nepsis Docker build replaces that logger with a no-op implementation and removes exception stack-trace printing from the student service. The build also replaces the upstream wildcard CORS configuration with an allowlist for the Nepsis origins and disables credentialed CORS.

All API routes require a 256-bit-or-stronger shared secret header between Cloudflare and Render. Student credentials are sent only in the POST request body. They are not written to localStorage, sessionStorage, cookies, analytics, or the Nepsis/Supabase account. The frontend clears both fields after every attempt. The Worker does not log request bodies and forwards only the fixed student endpoint for an allowlisted institution.

## Render setup

1. Connect the `nepsis-focus/nepsis-site` GitHub repository to Render.
2. Select branch `feature/student-portal-unistudents`.
3. Create the web service from the repository's `render.yaml` Blueprint, or manually choose Docker with:
   - Dockerfile: `services/unistudents-api/Dockerfile`
   - Docker context: repository root
   - Region: Frankfurt
   - Plan: Free for initial verification (may spin down when idle).
4. Confirm Render checked out the `vendor/unistudents-api` submodule. Render supports Git submodules when `.gitmodules` is present at the repository root.
5. Wait for a successful build and copy the service's HTTPS origin, e.g. `https://<service>.onrender.com`. Do not add a trailing path.

## Cloudflare Worker setup

1. In Cloudflare Workers & Pages, create a Worker named `nepsis-student-api-proxy`.
2. Upload/deploy `cloudflare/student-api-proxy/src/index.js` and use `wrangler.toml` as its configuration.
3. Add a plain-text Worker variable named `API_ORIGIN` with the Render HTTPS origin. It is an origin only, not a path.
4. The Worker URL is expected to be `https://nepsis-student-api-proxy.nepsis-corp.workers.dev` based on the existing Nepsis Workers subdomain. Verify the actual URL in Cloudflare before enabling the frontend.
5. Add a Cloudflare rate-limiting rule for `/api/student/*` (per source IP). Start conservatively, e.g. 10 requests per 10 minutes, and review false positives before production use.

## Enable the frontend only after deployment checks

After the Render API and Cloudflare Worker are both live, verify:

- `GET https://<worker-host>/health` with the request header `Origin: https://nepsis-focus.github.io` returns `configured: true`.
- A direct request to the Render API without `X-Nepsis-Proxy-Secret` returns 403; the Worker adds this header server-side.
- An OPTIONS preflight from `https://nepsis-focus.github.io` succeeds.
- An invalid test login returns a clean 401 and no credentials appear in Render logs.
- The API does not emit calls to `logs.unistudents.app`.
- No request body or student information appears in Cloudflare logs or analytics.

Then set `enabled: true` in `assets/js/student-portal-config.js` and confirm `apiBaseUrl` matches the verified Worker URL.

## Important limitations

- The UniStudents API README lists 22 supported Greek institutions. The UI's short institution identifiers follow the API's domain-style routing convention; confirm each institution's actual login route with a non-sensitive test before announcing full support.
- Some institutions may require CAPTCHA or an additional authentication step. The current UI reports that case and does not attempt to bypass it.
- Academic data is sensitive. Do not enable the portal until the deployment checks above pass and the privacy policy has been updated to describe the separate UniStudents processing path.
- No live deployment is performed by this repository change. Render and Cloudflare services must be created in their respective dashboards.
