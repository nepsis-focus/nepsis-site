/* Site dock: a macOS-style bar at the bottom of every page. Each tile opens one
   section of the site. The account tile opens the sign-in panel where the page has
   one, and otherwise goes to My Nepsis. Minimized account panels show as running. */
(() => {
  // Links are resolved from the site root (assets/js/ is two levels below it), so pages in sub-folders such as tips/ work too.
  const SITE_ROOT = new URL("../../", (document.currentScript && document.currentScript.src) || location.href);
  const APPS = [
    { key: "stages", href: "practice.html#stageGrid", icon: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>', tone: ["#FBE9CF", "#F0702A"] },
    { key: "progress", href: "practice.html#progress", icon: '<path d="M5 19V11M12 19V5M19 19v-8"/>', tone: ["#FBE9CF", "#F0702A"] },
    { key: "community", href: "community.html", icon: '<circle cx="9" cy="9" r="3"/><circle cx="16.5" cy="10" r="2.5"/><path d="M3.5 19c.8-3.1 2.7-4.7 5.5-4.7s4.7 1.6 5.5 4.7M14.2 15c2.8-.5 5.1.9 6 4"/>', tone: ["#FBE9CF", "#F0702A"] },
    { key: "account", account: true, icon: '<circle cx="12" cy="8" r="3.3"/><path d="M5.2 20c1.2-3.7 3.5-5.5 6.8-5.5s5.6 1.8 6.8 5.5"/>', tone: ["#FBE9CF", "#F0702A"] }
  ];
  const TXT = {
    el: { dock: "Κύρια πλοήγηση", stages: "Εστίαση", progress: "Πρόοδος", community: "Buddies", account: "Προφίλ" },
    en: { dock: "Main navigation", stages: "Focus", progress: "Progress", community: "Buddies", account: "Profile" }
  };
  const lang = () => (document.documentElement.lang === "en" ? "en" : "el");
  const here = (location.pathname.split("/").pop() || "index").replace(/\.html$/, "");
  const hasAccountPanel = () => !!(document.getElementById("accModal") || document.getElementById("accountModal"));
  const running = new Set();
  const tiles = new Map();

  const dock = document.createElement("nav");
  dock.id = "wcDock";
  dock.className = "wc-dock";\n  dock.setAttribute("role", "navigation");
  document.body.append(dock);
  document.body.classList.add("wc-has-dock");

  APPS.forEach(app => {
    const isButton = !!(app.account || app.subscribe);
    const el = document.createElement(isButton ? "button" : "a");
    if (isButton) el.type = "button";
    else {
      el.href = new URL(app.href, SITE_ROOT).href;
      const target = new URL(app.href, SITE_ROOT);
      const targetPage = (target.pathname.split("/").pop() || "index").replace(/\.html$/, "");
      const isProgressAnchor = app.key === "stages" && here === "practice" && location.hash === "#progress";
      const isFocusPage = app.key === "stages" && here === "practice" && location.hash !== "#progress";
      if (targetPage === here && !isProgressAnchor && (!target.hash || location.hash === target.hash || isFocusPage)) el.setAttribute("aria-current", "page");
    }
    el.className = "wc-app";
    el.dataset.key = app.key;
    el.style.setProperty("--tone-a", app.tone[0]);
    el.style.setProperty("--tone-b", app.tone[1]);
    el.innerHTML = '<span class="wc-tile"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + app.icon + '</svg></span><span class="wc-label"></span><i class="wc-run" aria-hidden="true"></i>';
    if (app.hidden) el.classList.add("is-hidden");
    if (app.subscribe) el.addEventListener("click", () => document.dispatchEvent(new CustomEvent("nepsis:open-subscribe")));
    if (app.account) {
      el.addEventListener("click", () => {
        if (hasAccountPanel()) document.dispatchEvent(new CustomEvent("nepsis:open-account"));
        else location.href = new URL("my-nepsis.html", SITE_ROOT).href;
      });
    }
    tiles.set(app.key, el);
    dock.append(el);
  });

  function applyLabels() {
    const t = TXT[lang()];
    dock.setAttribute("aria-label", t.dock);
    tiles.forEach((el, key) => { el.querySelector(".wc-label").textContent = t[key]; });
  }
  function setRunning(key, on) {
    if (on) running.add(key); else running.delete(key);
    const el = tiles.get(key);
    if (el) {
      el.classList.toggle("is-running", !!on);
      if (el.classList.contains("is-hidden") && on) el.classList.remove("is-hidden");
      if (el.dataset.key === "subscribe" && !on) el.classList.add("is-hidden");
    }
    dock.classList.toggle("has-running", running.size > 0);
  }
  applyLabels();
  new MutationObserver(applyLabels).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  // Magnify the tiles near the pointer, as the macOS dock does.
  dock.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    tiles.forEach(el => {
      const r = el.getBoundingClientRect();
      const d = Math.abs(event.clientX - (r.left + r.width / 2));
      el.style.setProperty("--scale", (1 + 0.5 * Math.max(0, 1 - d / 110)).toFixed(3));
    });
  });
  dock.addEventListener("pointerleave", () => tiles.forEach(el => el.style.setProperty("--scale", "1")));

  // Hide the dock while a menu, sheet or account panel is open, so it never sits on top of them.
  const COVER = ".acc-modal.open, .account.open, .sub-modal.open, #drawer.open, .drawer.open, .nepsis-dialog[open]";
  const syncCover = () => document.documentElement.classList.toggle("wc-covered", !!document.querySelector(COVER));
  new MutationObserver(syncCover).observe(document.body, { attributes: true, subtree: true, attributeFilter: ["class", "open"] });
  syncCover();


  // The compact four-item navigation remains visible on every page and device.
  document.documentElement.classList.remove("wc-dock-away");

  window.NepsisDock = { setRunning };
})();

