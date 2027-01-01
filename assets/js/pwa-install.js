/* Nepsis PWA registration and mobile install guidance. */
(() => {
  "use strict";
  if (window.__nepsisPwaInitialized) return;
  window.__nepsisPwaInitialized = true;

  const script = document.currentScript;
  const siteRoot = new URL("../../", script && script.src ? script.src : location.href);
  const asset = (path) => new URL(path, siteRoot).href;

  // Keep the install metadata available on every page, including clean URLs.
  if (!document.querySelector('link[rel="manifest"]')) {
    const manifest = document.createElement("link");
    manifest.rel = "manifest";
    manifest.href = asset("manifest.json");
    document.head.appendChild(manifest);
  }
  if (!document.querySelector('meta[name="theme-color"]')) {
    const theme = document.createElement("meta");
    theme.name = "theme-color";
    theme.content = "#2B0D03";
    document.head.appendChild(theme);
  }
  if (!document.querySelector('link[rel="apple-touch-icon"]')) {
    const appleIcon = document.createElement("link");
    appleIcon.rel = "apple-touch-icon";
    appleIcon.href = asset("icons/apple-touch-icon.svg?v=3");
    document.head.appendChild(appleIcon);
  }
  if (!document.querySelector('meta[name="apple-mobile-web-app-capable"]')) {
    const capable = document.createElement("meta");
    capable.name = "apple-mobile-web-app-capable";
    capable.content = "yes";
    document.head.appendChild(capable);
  }
  if (!document.querySelector('meta[name="apple-mobile-web-app-title"]')) {
    const title = document.createElement("meta");
    title.name = "apple-mobile-web-app-title";
    title.content = "Nepsis";
    document.head.appendChild(title);
  }
  if (!document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')) {
    const statusBar = document.createElement("meta");
    statusBar.name = "apple-mobile-web-app-status-bar-style";
    statusBar.content = "default";
    document.head.appendChild(statusBar);
  }

  // Register at the project root (not the current nested route).
  // Home-screen apps can stay alive for days on mobile, so explicitly check
  // for a new service worker whenever the app returns to the foreground and
  // reload once when that update takes control. This makes site changes
  // appear without deleting/re-adding the home-screen icon.
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloadingForUpdate = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || reloadingForUpdate) return;
      reloadingForUpdate = true;
      // Never reload under someone who is typing or timing: wait until they look away.
      if (!navigator.userActivation?.hasBeenActive) return window.location.reload();
      document.addEventListener("visibilitychange", () => window.location.reload(), { once: true });
    });

    const registerServiceWorker = () => {
      navigator.serviceWorker.register(asset("sw.js"), {
        scope: siteRoot.pathname,
        updateViaCache: "none"
      }).then((registration) => {
        const checkForUpdate = () => registration.update().catch(() => {});
        const activateWaiting = () => {
          if (registration.waiting && navigator.serviceWorker.controller) {
            registration.waiting.postMessage({ type: "SKIP_WAITING" });
          }
        };
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed") activateWaiting();
          });
        });
        activateWaiting();
        checkForUpdate();
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") checkForUpdate();
        });
        window.addEventListener("pageshow", checkForUpdate);
        window.addEventListener("focus", checkForUpdate);
      }).catch((error) => console.warn("Nepsis offline support could not be enabled:", error));
    };
    if (document.readyState === "complete") registerServiceWorker();
    else window.addEventListener("load", registerServiceWorker, { once: true });
  }

  const ua = navigator.userAgent || "";
  const isIOS = /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid ||
    (window.matchMedia && window.matchMedia("(pointer: coarse) and (max-width: 820px)").matches);
  const isOtherMobile = isMobile && !isIOS && !isAndroid;
  const isStandalone = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    navigator.standalone === true;

  if (!isMobile || isStandalone()) return;

  const DISMISS_KEY = "nepsis-pwa-install-dismissed-until";
  const dismissed = () => {
    try { return Number(localStorage.getItem(DISMISS_KEY) || 0) > Date.now(); }
    catch (_) { return false; }
  };
  if (dismissed()) return;

  let deferredPrompt = window.__nepsisDeferredInstallPrompt || null;
  let banner = null;
  let steps = null;
  let installButton = null;
  let showTimer = 0;
  let langObserver = null;

  const copy = {
    el: {
      eyebrow: "Εφαρμογή Nepsis",
      message: "Πρόσθεσε το Nepsis στην αρχική οθόνη για να το ανοίγεις σαν εφαρμογή, χωρίς καρτέλες.",
      install: "Εγκατάσταση",
      guide: "Πώς γίνεται",
      ios: "Πάτησε Κοινοποίηση στο Safari και επίλεξε «Προσθήκη στην οθόνη Αφετηρίας».",
      android: "Άνοιξε το μενού του browser (⋮) και επίλεξε «Προσθήκη στην αρχική οθόνη» ή «Εγκατάσταση εφαρμογής».",
      other: "Άνοιξε το μενού του browser και επίλεξε «Προσθήκη στην αρχική οθόνη» ή «Εγκατάσταση».",
      close: "Κλείσιμο"
    },
    en: {
      eyebrow: "Nepsis app",
      message: "Add Nepsis to your Home Screen and open it like an app, without browser tabs.",
      install: "Install",
      guide: "How to add",
      ios: "In Safari, tap Share, then choose “Add to Home Screen”.",
      android: "Open your browser menu (⋮), then choose “Add to Home screen” or “Install app”.",
      other: "Open your browser menu and choose “Add to Home Screen” or “Install”.",
      close: "Dismiss"
    }
  };
  const strings = () => copy[document.documentElement.lang === "el" ? "el" : "en"];

  function hide() {
    if (!banner) return;
    const closingBanner = banner;
    closingBanner.classList.remove("is-visible");
    window.setTimeout(() => closingBanner.remove(), 260);
    banner = null;
    if (langObserver) langObserver.disconnect();
  }

  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now() + 14 * 24 * 60 * 60 * 1000)); } catch (_) {}
    hide();
  }

  function render() {
    if (!banner) return;
    const t = strings();
    banner.querySelector(".np-install-prompt__eyebrow").textContent = t.eyebrow;
    banner.querySelector(".np-install-prompt__text").textContent = t.message;
    banner.querySelector(".np-install-prompt__close").setAttribute("aria-label", t.close);
    installButton.textContent = deferredPrompt ? t.install : t.guide;
    installButton.hidden = !deferredPrompt && !isMobile;
    if (steps) {
      steps.textContent = isIOS ? t.ios : isAndroid ? t.android : t.other;
      steps.hidden = !steps.dataset.open;
    }
  }

  // A first visit belongs to the page. The offer is for people who came back or finished a stage.
  const SEEN_KEY = "nepsis-first-seen";
  let returning = false;
  try {
    const first = Number(localStorage.getItem(SEEN_KEY));
    if (!first) localStorage.setItem(SEEN_KEY, String(Date.now()));
    returning = (first && Date.now() - first > 30 * 60 * 1000) || Boolean(localStorage.getItem("nepsis-progress:guest"));
  } catch (_) {}

  function createBanner() {
    if (banner || !returning || isStandalone() || dismissed() || document.body.classList.contains("zen-active")) return;
    banner = document.createElement("aside");
    banner.className = "np-install-prompt";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", document.documentElement.lang !== "el" ? "Install Nepsis" : "Εγκατάσταση Nepsis");
    banner.innerHTML = '<span class="np-install-prompt__mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-4-4 4 4 4-4"/><path d="M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg></span><div class="np-install-prompt__copy"><span class="np-install-prompt__eyebrow"></span><p class="np-install-prompt__text"></p><p class="np-install-prompt__steps" hidden></p></div><div class="np-install-prompt__actions"><button class="np-install-prompt__install" type="button"></button><button class="np-install-prompt__close" type="button">×</button></div>';
    document.body.appendChild(banner);
    steps = banner.querySelector(".np-install-prompt__steps");
    installButton = banner.querySelector(".np-install-prompt__install");
    installButton.addEventListener("click", async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        deferredPrompt = null;
        if (choice && choice.outcome === "accepted") hide();
        else render();
        return;
      }
      steps.dataset.open = steps.dataset.open ? "" : "1";
      render();
    });
    banner.querySelector(".np-install-prompt__close").addEventListener("click", dismiss);
    render();
    requestAnimationFrame(() => banner && banner.classList.add("is-visible"));
    if (langObserver) langObserver.disconnect();
    langObserver = new MutationObserver(render);
    langObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    if (banner) render();
    else createBanner();
  });
  window.addEventListener("appinstalled", () => {
    try { localStorage.removeItem(DISMISS_KEY); } catch (_) {}
    hide();
  });

  // iOS uses Safari's Share menu; Android browsers may expose the native prompt
  // only after their installability checks have completed.
  showTimer = window.setTimeout(createBanner, isIOS ? 1800 : 4200);
})();
