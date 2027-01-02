/* Nepsis v235: one name for My space everywhere, 2027 in the footer, two missing translations */ /* was v234: logo B breathing on home + improved logo F install icon */
// Nepsis Service Worker — lightweight, update-friendly
// Version bump this string when you want to force cache refresh
const CACHE_VERSION = 'nepsis-v235';
const CACHE_NAME = `nepsis-static-${CACHE_VERSION}`;

// Paths are relative to this script so the same list works on GitHub Pages
// (/nepsis-site/) and on hosts that serve the site at /.
const ROOT = new URL('./', self.location);
const asset = (path) => new URL(path, ROOT).href;

const FONTS = [
  'zen-maru-black-greek', 'zen-maru-black-latin', 'mplus-rounded-medium-greek', 'mplus-rounded-medium-latin', 'mplus-rounded-bold-greek', 'mplus-rounded-bold-latin'
];
const JS = [
  'analytics', 'book-popup', 'break-time', 'coach-config', 'coach-core', 'course-focus', 'daily-card', 'dialogs', 'exam-days', 'games',
  'google-oauth', 'i18n', 'journey', 'microinteractions', 'motion', 'newsletter-form', 'offline-sync-queue', 'phone-down', 'phone-link', 'pages/break',
  'pages/coach-timer-bridge', 'pages/custom-reset', 'pages/custom-stage', 'pages/dial', 'pages/diary-1',
  'pages/exam-plan', 'pages/exams-1', 'pages/focus-zone', 'pages/focus-zone-core', 'pages/home',
  'pages/library-1', 'pages/panellinies', 'pages/me-shelf', 'pages/my-nepsis-1', 'pages/practice-1', 'pages/reflection', 'pages/reset-1',
  'pages/study-support', 'pages/today', 'qrcode', 'shell', 'site-config', 'smart-review', 'supabase.min', 'things', 'vendor/InertiaPlugin.min', 'vendor/fsrs.min', 'vendor/gsap.min', 'vendor/ics.min', 'voice-intention'
];
const THINGS = [
  'abacus', 'ball-roll', 'blocks', 'books', 'bowl', 'count', 'count-faces', 'cubes', 'dial', 'dial-knob', 'dial-stud', 'felt', 'hourglass', 'lens', 'mugs',
  'notebook', 'pad', 'paper', 'phone', 'plane', 'plank', 'plaster', 'premium', 'timer'
];
// What the installed app needs to open without a connection: the pages people use offline and what
// they are made of. Everything else is kept the first time it is opened.
const CORE_ASSETS = [
  './', 'practice', 'focus-zone', 'reset', 'break', 'library', 'exams', 'panellinies', 'my-nepsis', 'diary', 'tips/', 'more', '404', 'offline',
  'manifest.json', 'icons/icon-192.svg', 'icons/icon-512.svg', 'icons/apple-touch-icon.svg', 'assets/brand/nepsis-mark.svg',
  'assets/css/nepsis.css', 'assets/css/mini-timer.css',
  ...['home', 'games', 'practice', 'focus-zone', 'reset', 'break', 'library', 'exams', 'panellinies', 'me', 'diary', 'article'].map((name) => `assets/css/pages/${name}.css`),
  ...FONTS.map((name) => `assets/fonts/${name}.woff2`),
  ...JS.map((name) => `assets/js/${name}.js`),
  ...THINGS.map((name) => `assets/things/${name}.webp`),
  ...['el-en', 'es', 'it', 'fr', 'de', 'pt'].map((name) => `assets/i18n/${name}.json`)
].map(asset);

// Install: cache core assets, then skip waiting so new SW activates quickly
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // Cache each asset independently: one optional/missing file must not
      // prevent the rest of the offline shell from being installed.
      .then((cache) => Promise.all(CORE_ASSETS.map((url) =>
        cache.add(new Request(url, { cache: 'reload' })).catch((err) => {
          console.warn('SW skipped an unavailable optional asset:', url, err);
        })
      )))
      .then(() => self.skipWaiting())
  );
});

// Activate: clean old caches and claim clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('nepsis-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// Allow an open home-screen app to activate a waiting update immediately.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

// Fetch: network-first for HTML (so updates appear immediately),
// cache-first for static assets, fallback to cache if offline
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(new Request(request, { cache: 'no-store' }))
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
          return response;
        })
        // Not opened before: say so at the same address, so trying again opens the page that was asked for.
        .catch(() => caches.match(request, { ignoreSearch: true }).then((cached) => cached || caches.match(asset('offline'))))
    );
    return;
  }

  // Refresh app code on each visit; use cache only when offline.
  if (/\.(?:js|css)$/i.test(url.pathname)) {
    event.respondWith(
      fetch(new Request(request, { cache: 'reload' }))
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match(request, { ignoreSearch: true }))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
        }
        return response;
      }).catch(() => cached);
    })
  );
});

