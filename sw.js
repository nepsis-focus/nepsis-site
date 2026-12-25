/* Nepsis v207: simple whole site, no bottom menu */
// Nepsis Service Worker — lightweight, update-friendly
// Version bump this string when you want to force cache refresh
const CACHE_VERSION = 'nepsis-v207';
const CACHE_NAME = `nepsis-static-${CACHE_VERSION}`;

// Paths are relative to this script so the same list works on GitHub Pages
// (/nepsis-site/) and on hosts that serve the site at /.
const ROOT = new URL('./', self.location);
const asset = (path) => new URL(path, ROOT).href;

// Core static assets to cache (adjust paths as needed)
const CORE_ASSETS = [
  asset('./'),
  asset('index.html'),
  asset('practice.html'),
  asset('contact.html'),
  asset('focus-rooms.html'),
  asset('community.html'),
  asset('community-rules.html'),
  asset('research.html'),
  asset('exams.html'),
  asset('assets/js/package-a.js'),
  asset('assets/js/brick-ritual.js'),
  asset('assets/css/mobile-first.css','assets/css/simple-v207.css','assets/js/simple-v207.js'),
  asset('assets/css/pages/faq-contact-daily.css'),
  asset('students.html'),
  asset('card.html'),
  asset('premium-success.html'),
  asset('404.html'),
  asset('tips/index.html'),
  asset('about/index.html'),
  asset('coach/index.html'),
  asset('community/index.html'),
  asset('desktop/index.html'),
  asset('diary/index.html'),
  asset('exams/index.html'),
  asset('faq/index.html'),
  asset('focus-rooms/index.html'),
  asset('how/index.html'),
  asset('library/index.html'),
  asset('my-nepsis/index.html'),
  asset('practice/index.html'),
  asset('premium/index.html'),
  asset('privacy/index.html'),
  asset('research/index.html'),
  asset('reset/index.html'),
  asset('break/index.html'),
  asset('terms/index.html'),
  asset('coach.html'),
  asset('diary.html'),
  asset('my-nepsis.html'),
  asset('about.html'),
  asset('how.html'),
  asset('faq.html'),
  asset('library.html'),
  asset('premium.html'),
  asset('desktop.html'),
  asset('privacy.html'),
  asset('terms.html'),
  asset('reset.html'),
  asset('break.html'),
  asset('more.html'),
  asset('assets/js/daily-card.js'),
  asset('assets/css/pages/break.css'),
  asset('assets/js/pages/break.js'),
  asset('manifest.json'),
  asset('icons/icon-192.png'),
  asset('assets/js/offline-sync-queue.js'),
  asset('assets/js/site-dock.js'),
  asset('assets/js/v11.js'),
  asset('assets/css/v11.css'),
  asset('assets/css/design-skills-preview.css'),
  asset('assets/js/pwa-install.js'),
  asset('assets/js/aria-lang.js'),
  asset('assets/js/site-preferences.js'),
  asset('assets/js/i18n.js'),
  asset('assets/css/i18n.css'),
  asset('assets/i18n/el-en.json'),
  asset('assets/i18n/es.json'),
  asset('assets/i18n/it.json'),
  asset('assets/i18n/fr.json'),
  asset('assets/i18n/de.json'),
  asset('assets/i18n/pt.json'),
  // Ambient soundscapes and the homepage completion chime are generated with Web Audio;
  // cache their code so these local sounds remain available without a network connection.
  asset('assets/js/ambient-sounds.js'),
  asset('assets/js/islands.js'),
  asset('assets/css/islands.css'),
  asset('assets/css/polish.css'),
  asset('assets/css/professional.css'),
  asset('assets/css/calm-sage.css'),
  asset('assets/js/site-config.js'),
  asset('assets/js/coach-config.js'),
  asset('assets/js/google-oauth.js'),
  asset('assets/js/coach-core.js'),
  asset('assets/js/pages/custom-stage.js'),
  asset('assets/js/pages/custom-reset.js'),
  asset('assets/js/pages/coach-timer-bridge.js'),
  asset('assets/css/tokens.css'),
  asset('assets/css/theme.css'),
  asset('assets/css/newsletter-form.css'),
  asset('assets/js/newsletter-form.js'),
  asset('assets/css/components.css'),
  asset('assets/css/site-dock.css'),
  asset('assets/css/pages/index.css'),
  asset('assets/css/pages/home-warm.css'),
  asset('assets/css/pwa-install.css'),
  asset('assets/css/pages/practice.css'),
  asset('assets/css/pages/library.css'),
  asset('assets/css/warm-pages.css'),
  asset('assets/js/warm-pages.js'),
  asset('assets/js/pages/library-1.js'),
  asset('assets/js/pages/diary-1.js'),
  asset('assets/js/pages/practice-1.js'),
  asset('assets/js/voice-intention.js'),
  asset('assets/css/voice-intention.css'),
  asset('assets/js/pages/study-support.js'),
  asset('assets/css/pages/study-support.css'),
  asset('assets/js/pages/my-nepsis-1.js'),
  asset('assets/js/course-focus.js'),
  asset('assets/css/student-portal.css'),
  asset('icons/icon-512.png'),
  asset('icons/icon-512-maskable.png'),
  asset('assets/brand/nepsis-mark.svg'),
  asset('assets/brand/nepsis-og.png'),
  asset('desktop/ui/fonts/nunito.woff2'),
  asset('desktop/ui/fonts/literata-greek-italic.woff2'),
  asset('desktop/ui/fonts/literata-latin-italic.woff2')
];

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

  // Google Fonts are cross-origin, so cache them explicitly when first fetched
  // online; subsequent offline visits can reuse the CSS and font responses.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        try {
          const response = await fetch(request);
          if (response && response.ok) await cache.put(request, response.clone());
          return response;
        } catch (_) {
          const cached = await cache.match(request);
          return cached || new Response('', { status: 503, statusText: 'Font unavailable offline' });
        }
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(new Request(request, { cache: 'no-store' }))
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match(asset('./'))))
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
        .catch(() => caches.match(request))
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

