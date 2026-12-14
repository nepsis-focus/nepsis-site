# Nepsis site: χάρτης του repo

Στατικό site. Ανεβαίνει στο GitHub Pages (`nepsis-focus.github.io/nepsis-site`) και στο Cloudflare Workers (ζωντανός καθρέφτης). Το Netlify έχει αφαιρεθεί. Τα backend κομμάτια είναι στο Supabase και στο Cloudflare. Αυτό το αρχείο εξηγεί τι είναι κάθε κομμάτι. Όπου δεν το έχουμε ελέγξει ακόμα, το λέει ρητά.

## Σελίδες
- `index.html`: η αρχική.
- `practice.html`: Εστίαση (χρονόμετρο και στάδια).
- `coach.html`: AI Coach.
- `diary.html`: ιδιωτικό ημερολόγιο.
- `library.html`: βιβλιοθήκη.
- `community.html`, `community-rules.html`: κοινότητα και κανόνες της.
- `premium.html`, `premium-success.html`: Nepsis+ και σελίδα μετά την αγορά.
- `about.html`, `faq.html`, `how.html`: πληροφορίες για το Nepsis.
- `privacy.html`, `terms.html`: απόρρητο και όροι.
- `desktop.html`: χρονόμετρο για Windows.
- `my-nepsis.html`: το δικό μου Nepsis.
- `exams.html`: πλάνο εξετάσεων. `focus-rooms.html`: ήσυχα δωμάτια.
- `research.html`, `reset.html`: σελίδες έρευνας και επαναφοράς.
- `404.html`: σελίδα για άγνωστη διεύθυνση.
- Φάκελοι με τα ίδια ονόματα (`coach/`, `diary/` κ.λπ.): πιθανώς καθαρά URLs. Δεν το έχουμε επιβεβαιώσει.

## Κώδικας στο browser
- `assets/css/`: `theme.css` είναι τα κοινά tokens και το header. `site-dock.css` είναι το αριστερό μενού (τρεις γραμμές πάνω αριστερά, σε όλες τις σελίδες). `pages/*.css` είναι το στυλ ανά σελίδα.
- `assets/js/`: `site-dock.js` φτιάχνει το αριστερό μενού και κρύβει τα παλιά κουμπιά μενού. `pages/*.js` είναι το JS ανά σελίδα.
- `assets/js/analytics.js`: χρειάζεται έλεγχο. Ο κανόνας του project λέει ότι δεν στέλνουμε δεδομένα σε analytics.
- `assets/icons/`, `assets/brand/`: εικονίδια και λογότυπα.
- `sw.js`: service worker για offline cache. `manifest.json`: εγκατάσταση σαν εφαρμογή.
- `robots.txt`, `sitemap.xml`: για τις μηχανές αναζήτησης.

## Backend
- `supabase/`: Edge Functions (`ai-coach-chat`, `ai-study-coach`, `ai-study-coach-v2`, `focus-timer`). Κανόνας του project: τα κλειδιά API μπαίνουν μόνο στα secrets των functions.
- `cloudflare/student-api-proxy/`: Cloudflare Worker για το student portal. Το ελέγχει το `scripts/student-portal-regression.test.mjs`.
- `firestore.rules`, `assets/js/consistency-firebase.js`: υπολείμματα Firebase. Ο μετρητής συνέπειας έφυγε από την αρχική, οπότε δεν τα χρησιμοποιεί πια η αρχική.

## Φιλοξενία και deploy
- `wrangler.toml`, `.assetsignore`: Cloudflare Workers. Το ελέγχει το `scripts/trailing-slash.test.mjs`.
- `_redirects`: ένας κανόνας για το favicon. Το Cloudflare Workers τον διαβάζει και δίνει το `/favicon.ico` σε όσους περιηγητές το ζητούν μόνοι τους. Οι σελίδες έχουν και δικό τους link προς το SVG.
- `render.yaml`: περιγράφει την υπηρεσία `nepsis-unistudents-api` στο Render, που είναι ενεργή. Η υπηρεσία δεν δημιουργήθηκε από αυτό το αρχείο (δεν υπάρχει blueprint στο Render), οπότε το αρχείο είναι τεκμηρίωση και δεν ενεργοποιείται μόνο του.
- `_config.yml`: ρυθμίσεις Jekyll (δεν το έχουμε ελέγξει ακόμα).

## Δοκιμές και εργαλεία
- `scripts/`: `full-qa.mjs` (πλήρης έλεγχος) και τα tests `*.test.mjs`.
- `tests/`: επιπλέον δοκιμές. Δεν το έχουμε ελέγξει ακόμα.
- `.github/workflows/`: `nepsis-pr-checks.yml` (έλεγχοι στα PR), `desktop-windows.yml` και `desktop-release.yml` (χρονόμετρο Windows). Το `nepsis-watchdog.yml` δεν το έχουμε ελέγξει ακόμα.
- `vendor/unistudents-api`: git submodule, εξωτερικό repo.
- `docs/`: τεχνική τεκμηρίωση, π.χ. `STUDENT-PORTAL-DEPLOY.md`, `ai-study-coach-contract.md`.
- `DESIGN.md`: tokens σχεδίασης. `SECURITY.md`: πολιτική ασφάλειας.

## Σημειώσεις που μπορούν να φύγουν
- `plan.md`, `TODO.md`, `PROGRESS-CHART-INTEGRATION.md`, `ANALYTICS-STAGING.md`: παλιά σχέδια και σημειώσεις.
- `manus-routes.json`: δεν βρήκαμε αναφορά πουθενά.
- `tips.json`: μην το διαγράψεις. Το χρησιμοποιεί το `scripts/full-qa.mjs`.

## Σταδιακή μετάβαση σε React
- Τα React islands της αρχικής και της εστίασης βρίσκονται στο `islands/src/main.jsx`. Ο επιλογέας διάρκειας είναι React· ο υπάρχων timer engine παραμένει στο `assets/js/pages/practice-1.js`, ώστε να διατηρούνται η επαλήθευση συνεδριών και το Zen Mode.
- Το `islands/src/DiaryPage.jsx` αποδίδει τη διεπαφή του ημερολογίου. Το `assets/js/pages/diary-1.js` παραμένει ο controller για την υπάρχουσα κρυπτογράφηση AES-GCM/PBKDF2, τα τοπικά drafts και το κλείδωμα· δεν γίνεται συγχρονισμός ή αποστολή καταχωρίσεων.
- Το `islands/src/CoachPage.jsx` αποδίδει το AI Coach UI, ενώ το υπάρχον `assets/js/pages/coach.js` κρατά τη ροή ερωτήσεων, συγκατάθεσης και κλήσης της Supabase Edge Function. Δεν υπάρχει provider API key στο frontend.
- Το `islands/src/StaticPage.jsx` διαχειρίζεται το `main` των υπόλοιπων στατικών σελίδων ως React island. Οι υπάρχοντες page controllers επανφορτώνονται πάνω στο React markup όπου χρειάζεται, διατηρώντας τη λειτουργία της βιβλιοθήκης, των εξετάσεων, του My Nepsis και της παύσης.
- Το `vite.config.js` κάνει στατικό build στο `assets/js/islands.js`. Το build artifact παρακολουθείται στο Git, οπότε GitHub Pages και Cloudflare Workers συνεχίζουν να σερβίρουν το ίδιο root χωρίς νέο build βήμα στο deploy.
- Για αλλαγές στα React islands, εκτέλεσε `npm run build`. Οι σελίδες που δεν έχουν μεταφερθεί παραμένουν στατικό HTML/CSS/JS.
