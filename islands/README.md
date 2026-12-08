# Nepsis React islands

Small React components mounted into the existing static pages. They enhance
the homepage and practice page; they do not own timer, auth, analytics or
progress state.

- `src/main.jsx` — homepage live widget strip (today's minutes, streak, next
  stage, read from the existing `nepsis-progress:*` localStorage records) and
  the practice stage panel (progress ring, odometer digits, animated duration
  tabs) that mirrors the existing stage cards and drives them through their
  existing buttons.
- `src/islands.css` — Tailwind v4 utilities only, `np:`-prefixed, no
  preflight, plus scoped `.np-island` component styles using the DESIGN.md
  tokens.

## Rebuild

```sh
npm install
npm run build:islands
```

This writes the committed static assets `assets/js/islands.js` and
`assets/css/islands.css`, so GitHub Pages / Cloudflare static hosting keeps
working with no CI build step. Commit the rebuilt assets together with any
source change. `node_modules/` is gitignored.
