#!/bin/sh
# Usage: sh build.sh <repo>/assets/js/vendor
set -e
for pair in "fsrs:NepsisFSRS:ts-fsrs 6.0.1, MIT, and srs-kit 1.0.1, BSD-3-Clause" "ics:NepsisCalendar:ics 3.14.1, ISC, and its parts, MIT"; do
  name=${pair%%:*}; rest=${pair#*:}; global=${rest%%:*}; note=${rest#*:}
  npx esbuild "$name-entry.js" --bundle --minify --format=iife --global-name="$global" --legal-comments=none \
    --banner:js="/* $note. Licences in LICENSES.txt, source in scripts/study. */" --outfile="$1/$name.min.js"
done
