# Nepsis analytics

## Current behavior

- PostHog is the only website analytics provider. Umami has been removed, and the custom Supabase `site_telemetry` sender is no longer used by browser code. The `site_telemetry` table and its migration are unchanged.
- The consent manager (`assets/js/analytics.js`) is loaded on all pages.
- Production hosts are defined in `assets/js/site-config.js`: `nepsis-focus.github.io` and the Cloudflare Workers host `nepsis-site.nepsis-corp.workers.dev`. Every other hostname, including Cloudflare preview URLs and local development, is not production and never loads an analytics provider.
- Production PostHog is enabled by `POSTHOG_PRODUCTION_ENABLED = true` for the two production hosts listed above. It loads only after the visitor chooses "Allow". "Reject" prevents loading. The settings link lets the visitor change the choice later.
- Other hosts, including preview URLs and local development, never load PostHog.
- Session recording and replay are disabled. Autocapture and automatic pageview capture are disabled; the site sends PostHog's `$pageview` event explicitly with a sanitized URL containing only the origin and pathname (no query string or fragment), plus a separate `page_view` event with the page name.
- Account identity is not sent to analytics. `setIdentity` and `clearIdentity` are no-ops.
- Analytics never sends diary text, email, account IDs, profile values, search text, quiz answers or other free-text values.
- Netlify is no longer used for the site. The Supabase Edge Functions still list Netlify preview origins in their CORS allowlists; those lists are not changed here because changing them needs an Edge Function deploy.

## Event schema

Allowed names: `page_view`, `stage_selected`, `timer_started`, `timer_paused`, `timer_resumed`, `session_completed`, `quiz_started`, `quiz_completed`, `calendar_opened`, `login_started`, `library_searched`, `library_saved`, `whop_upsell_clicked`.

Allowed properties: `stage`, `duration`, `result`, `section`, and `item_id`. Values are restricted to finite non-negative numbers, booleans, or short alphanumeric identifiers. Search terms, diary text, profile values, email, account identifiers and quiz answers must never be passed.

## Production activation and verification

- Production activation is enabled in the reviewed change that accompanies this document.
- Keep `POSTHOG_API_HOST` at `https://eu.i.posthog.com` for the EU project and use only the public `phc_` project key. Never put a personal API key or secret key in browser code or the repository.
- On a clean browser profile, verify that no request is sent before consent; "Reject" prevents loading; "Allow" sends the permitted events; and no search text, diary content, email, account ID or profile fields appear in payloads.
- Session recording/replay, autocapture and automatic pageview capture remain disabled.
- Preview URLs and local development do not load PostHog. Validate the consent flow on the production hostname after the PR is merged and deployed.


## Event coverage note

The event allowlist is a privacy boundary, not a guarantee that every listed event is currently emitted. Page views, sign-in starts, Whop upsell clicks, library searches and saved items are wired. The practice page also emits stage selection, timer start/pause/resume/completion, and quiz start/completion events. Calendar-open tracking is wired from the practice progress links. Quiz answers and search terms are never sent; quiz completion sends only the recommended stage.
