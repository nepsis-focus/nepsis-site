# Checks of every change

They run by themselves on each pull request that touches the site (`.github/workflows/site-checks.yml`). Nothing here is part of the site.

| File | Tool | What it does | Can it stop a change? |
|---|---|---|---|
| `axe.mjs` | [axe-core](https://github.com/dequelabs/axe-core) (MPL-2.0) | accessibility of 12 pages at 375 and 1280 | yes, with one finding |
| `lighthouse.mjs` | [lighthouse](https://github.com/GoogleChrome/lighthouse) (Apache-2.0) | accessibility and SEO of 3 pages as a phone, speed for information | yes, under 95 and 90 |
| `compare.mjs` | [pixelmatch](https://github.com/mapbox/pixelmatch) (ISC) | pictures before and after, and which pages look different | no |

The results are in the summary of the run, the pictures in its file "pictures".

By hand, from this folder, after `npm ci`:

    node axe.mjs ../..
    node lighthouse.mjs ../..                       # this copy
    node lighthouse.mjs ../.. https://nepsis.dev    # the live site, the only speed number that counts
    node compare.mjs <folder before> ../.. pictures
