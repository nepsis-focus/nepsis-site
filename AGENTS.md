# Nepsis site — standing rules for every change

These rules come from Αλέξανδρος (2026-12-12). They are enforced by
automated checks, not by memory: `scripts/guardrails-browser.test.mjs`
runs in CI on every pull request, as the first step of the browser-smoke
watchdog (`scripts/site-watchdog.mjs` invokes it — the GitHub App lacks
`workflows` permission to add a dedicated workflow step; move it there if
that permission is ever granted). **A red guardrail check blocks merge
until green.**

## The 4-check rule

For every site change, run four full checks — mobile (~390px) and desktop
separately, every page and function, not only the area changed:

1. **Pre-fix audit** — find everything broken before touching code.
2. **Post-fix audit** — everything again after the fix.
3. **Pre-live gate** — full audit + guardrails green; if not clean, it does
   not go live.
4. **Live audit** — after deploy, cache-busted/fresh profile, as a real
   user: open every page/function, scroll to the very bottom, open/close
   every modal/drawer/selector, tap every control. If this finds anything,
   fix it and repeat until the final full pass is clean. Αλέξανδρος must
   never be the one who finds regressions after live.

## Layout / interaction rules

- No horizontal overflow or sideways clipping on any page.
- No overlapping elements; modals/panels are opaque, one open at a time,
  correctly stacked, and never show page content through them.
- Everything clear and readable with enough contrast; no big empty gaps.
- Every control tappable: tap target ≥44px, never covered by the bottom
  pill, decorative layers, or backdrops.
- Modals scroll on iOS (`touch-action: pan-y`, `overscroll-behavior:
  contain`) with every action reachable; close buttons ≥44px.
- The bottom pill never covers footer/content (page bottom padding /
  footer padding accounts for it) and hides under true modals.
- Text fields are ≥16px so iOS Safari never focus-zooms the page sideways.
- Previous changes/features must never break in a later change. Change
  only what was asked; if something else genuinely must change, say so.
- Bump the service-worker cache version (`sw.js`) and asset `?v=` when
  CSS/JS changes, so phones cannot silently serve the old broken version.
  The footer shows the build marker (e.g. "Nepsis v85").

## Named regressions (2026-12-12 phone screenshots)

The guardrails include tests named after each bug Αλέξανδρος photographed:
voice dialog not tappable / stuck left / actions below the fold; Focus
sounds panel overlapping the Get-in-touch email form; sideways-clipped
Discord/community page; white low-contrast footer box; huge empty gap
above the footer; bottom pill covering social/footer buttons; Menu item
larger than the rest of the pill. If one fails, the failure message names
exactly what broke.

## Pre-publish audit + automations (2026-12-17)

Permanent gate inside the 4 checks: `scripts/pre-publish-audit.mjs`
(broken internal links/anchors, duplicate ids, sitemap targets, img
alt text incl. JS templates, EL/EN spelling heuristics, title/meta
description/lang) runs in the watchdog before the guardrails — red
blocks merge. External links only with `--external` (warnings, never
red CI from someone else's downtime). Daily numbers:
`scripts/daily-numbers-diff.mjs` (yesterday vs today + 2-3 actions,
unavailable is never 0). Signup→Notion flow and its approval steps:
`docs/automations-signup-analytics-audit.md` — no Brevo/Notion
setting, subscription or send without Αλέξανδρος' approval.
## Design polish checklist (2026-12-17)

Permanent checklist inside the 4 checks: `docs/design-polish-checklist.md`
(alignment lines, tinted shadows, eased gradients, buttons never wrap,
no text below 12px or thin, visible focus rings, no horizontal scroll,
full-screen heights in `svh`, urgency in words not colour alone, meta/OG
on every page, animation ≥24fps measured on mobile). The measurable part
is enforced by `scripts/polish-checklist.test.mjs`, run by the watchdog
with the guardrails — red blocks merge. The rest is checked on the
390px + 1440px screenshots of every preview.

## Context for copy (2026-12-27)

Before writing or changing any text for Nepsis (site, social, email, Whop),
read `docs/context/README.md` and the files it lists: business, audience,
voice, offer. This repo is public: nothing private goes in them.
