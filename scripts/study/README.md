# The study helpers of the exam planner

Two open source libraries, bundled into our own files. Nothing is asked from another server and nothing leaves the browser.

| File on the site | Library | Loaded |
|---|---|---|
| `assets/js/vendor/fsrs.min.js` | [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) 6.0.1 (MIT) with srs-kit 1.0.1 (BSD-3-Clause) | when there is a topic to review |
| `assets/js/vendor/ics.min.js` | [ics](https://github.com/adamgibbons/ics) 3.14.1 (ISC) with yup, nanoid, runes2, property-expr, tiny-case, toposort (MIT) | only after a tap on "Add to calendar" |

To build them again, in a copy of this folder:

    npm i ts-fsrs@6.0.1 ics@3.14.1 esbuild@0.28.2
    sh build.sh <repo>/assets/js/vendor

The licences are in `assets/js/vendor/LICENSES.txt`. The rules around the numbers (never after the exam, old plans keep their place) are in `assets/js/pages/exams-1.js`,
tested by `scripts/smart-review.test.mjs`.
