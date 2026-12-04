# Remaining work after the Volt branches

Status of the design cleanup (branches volt-3, volt-4, volt-5).

## Done
- volt-3: homepage "hello" splash and unused homepage files removed.
- volt-4: mobile dock fits all 10 tiles without sideways scroll; light theme rules split out of nav-polish.css; highlighted headings use AA copper.
- volt-5: dark theme removed (dead CSS and JS overrides); 137 `!important` removed where the rendered output stayed identical.

## Not done

### 1. Shared header (6 variants)
Pages use different header markup and JS hooks:
- `index.html`: `.site-header`, `#accBtn`, `.home-nav__lang`
- most pages: `header.top`, `.logo`, `.head-right`, `.acc-btn` / `#accBtn`, `#menuBtn`
- `coach.html`: `.coach-header`, `#coachAccountStatus`, `[data-set-lang]`
- `my-nepsis`, `library`, `community`: `header > .wrap.top`, `#accountBtn` / `#communityAccountBtn`
- `focus-rooms.html`: `.fr-header`, `.fr-menu-button`

Plan: pick one markup (`.site-header`), keep every id and data attribute the JS reads, and make the JS handle the unified set. Requires:
- testing sign-in (Google via Supabase) on every page, which cannot be done offline;
- a sync check (script) that fails if the header markup differs between pages.

### 2. Remaining `!important` (193 occurrences)
- 39 rule blocks keep `!important` because removing it changes the rendered output (list in `docs/reverted-important.txt`).
- Plus reduced-motion and print rules, which should stay.
Plan: per block, raise selector specificity instead of `!important`, then re-check with the same computed-style comparison on 10 pages at 390px and 1280px. Hover, open-menu and focus states are not covered by that check and need manual review.

### 3. Load order
Each page loads CSS in a different order. Standardise to: `theme.css` → `components.css` → chrome (`nav-polish.css`, `site-dock.css`, `window-chrome.css`) → page CSS.
