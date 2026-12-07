# Nepsis analytics

## Current behavior

- PostHog is the only website analytics provider. Umami has been removed, and the custom Supabase `site_telemetry` sender is no longer used by browser code. The `site_telemetry` table and its migration are unchanged.
- The consent manager (`assets/js/analytics.js`) is loaded on all pages.
- Production hosts are defined in `assets/js/site-config.js`: `nepsis-focus.github.io` and the Cloudflare Workers host `nepsis-site.nepsis-corp.workers.dev`. Every other hostname, including Cloudflare preview URLs and local development, is not production and never loads an analytics provider.
- Production PostHog is behind `POSTHOG_PRODUCTION_ENABLED`, which is `false`. While it is `false`, PostHog does not load on any host, and the consent prompt and the "analytics settings" link are not shown, so no page asks for consent to send events that are not sent.
- When enabled, PostHog loads only on production hosts, only after the visitor chooses "Allow". "Reject" prevents loading. The settings link lets the visitor change the choice later.
- Session recording and replay are disabled. Autocapture and automatic pageview capture are disabled; page views are sent explicitly with a page-name value only.
- Account identity is not sent to analytics. `setIdentity` and `clearIdentity` are no-ops.
- Analytics never sends diary text, email, account IDs, profile values, search text, quiz answers or other free-text values.
- Netlify is no longer used for the site. The Supabase Edge Functions still list Netlify preview origins in their CORS allowlists; those lists are not changed here because changing them needs an Edge Function deploy.

## Event schema

Allowed names: `page_view`, `stage_selected`, `timer_started`, `timer_paused`, `timer_resumed`, `session_completed`, `quiz_started`, `quiz_completed`, `calendar_opened`, `login_started`, `library_searched`, `library_saved`, `whop_upsell_clicked`.

Allowed properties: `stage`, `duration`, `result`, `section`, and `item_id`. Values are restricted to finite non-negative numbers, booleans, or short alphanumeric identifiers. Search terms, diary text, profile values, email, account identifiers and quiz answers must never be passed.

## Enabling PostHog on production (separate approval required)

Do not enable this as part of other work. The owner must approve it first.

1. Use the public `phc_` project key for the production PostHog project in `POSTHOG_PROJECT_TOKEN`. Never put a personal API key or a secret key in browser code or the repository.
2. Keep `POSTHOG_API_HOST` at `https://eu.i.posthog.com` for the EU project.
3. Review the provider's retention settings and the privacy notice (`privacy.html`, section 4) so they match the actual behavior.
4. Set `POSTHOG_PRODUCTION_ENABLED` to `true` in its own reviewed change.
5. Check on the production host in a clean browser profile: no request to PostHog before consent; "Reject" means nothing loads; "Allow" sends only the approved events; no search text, diary content, email, account ID or profile fields appear in the payloads; session recording and autocapture stay disabled.

Preview URLs never load PostHog by design, so the consent flow can only be tested on a production host after this change is approved.
