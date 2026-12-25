/* Nepsis left menu. One menu on every page: the three lines at the top left open it.
   It replaces the old bottom dock and the per-page menu drawers.
   window.NepsisDock.setRunning(key, on) still works, so timers can mark a section as running. */
(() => {
  // Resolve shared assets from the site root so clean URLs and GitHub Pages work.
  const SITE_ROOT = new URL("../../", (document.currentScript && document.currentScript.src) || location.href);

  // Load the PWA layer from this shared entry point, so all Nepsis sections
  // receive the same install prompt and offline registration without per-page code.
  if (!window.__nepsisPwaLoaderStarted) {
    window.__nepsisPwaLoaderStarted = true;
    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      window.__nepsisDeferredInstallPrompt = event;
    });
    const pwaScript = document.createElement("script");
    pwaScript.src = new URL("assets/js/pwa-install.js", SITE_ROOT).href;
    pwaScript.async = true;
    document.head.appendChild(pwaScript);
  }
  if (window.NepsisDock) return;

  const ROOT_PATH = SITE_ROOT.pathname;
  const pageOf = (url) => {
    const rel = url.pathname.startsWith(ROOT_PATH) ? url.pathname.slice(ROOT_PATH.length) : url.pathname.replace(/^\/+/, "");
    return rel.replace(/\/$/, "").replace(/\.html$/, "") || "index";
  };
  const here = pageOf(new URL(location.href));
  const lang = () => (document.documentElement.lang === "el" ? "el" : "en");
  const pick = (def) => def[lang()];

  const ICON = {
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
    bars: '<path d="M5 19V11M12 19V5M19 19v-8"/>',
    people: '<circle cx="9" cy="9" r="3"/><circle cx="16.5" cy="10" r="2.5"/><path d="M3.5 19c.8-3.1 2.7-4.7 5.5-4.7s4.7 1.6 5.5 4.7M14.2 15c2.8-.5 5.1.9 6 4"/>',
    cap: '<path d="m2 9 10-5 10 5-10 5-10-5Z"/><path d="M6 11v5c3.5 3 8.5 3 12 0v-5M22 9v6"/>',
    person: '<circle cx="12" cy="8" r="3.3"/><path d="M5.2 20c1.2-3.7 3.5-5.5 6.8-5.5s5.6 1.8 6.8 5.5"/>',
    chat: '<path d="M4 5h16v11H9l-5 4V5Z"/>',
    book: '<path d="M6 3h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2V3Z"/><path d="M6 17a2 2 0 0 1 2-2h11"/>',
    stack: '<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 6l4 1-3.5 13-4-1z"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    door: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 9h6M9 13h6"/>',
    pause: '<circle cx="12" cy="12" r="8"/><path d="M10 9v6M14 9v6"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    info: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/>',
    steps: '<path d="M5 6h4M5 12h4M5 18h4M12 6h7M12 12h7M12 18h7"/>',
    question: '<path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/>'
  };

  const SECTIONS = [
    { id: "main", title: { el: "Κύρια", en: "Main" }, hint: { el: "Τα βασικά, πρώτα", en: "The basics, first" }, items: [
      { key: "stages", el: "Εστίαση", en: "Focus", href: "practice#stageGrid", icon: ICON.clock },
      { key: "progress", el: "Πρόοδος", en: "Progress", href: "practice#progress", icon: ICON.bars },
      { key: "community", el: "Discord", en: "Discord", href: "community", icon: ICON.people },
      { key: "student", el: "Φοιτητές", en: "Students", href: "students", icon: ICON.cap },
      { key: "account", el: "Προφίλ", en: "Profile", account: true, icon: ICON.person }
    ] },
    { id: "tools", title: { el: "Εργαλεία", en: "Tools" }, hint: { el: "Ό,τι σε βοηθάει κάθε μέρα", en: "What helps you every day" }, fold: true, items: [
      { key: "bot", el: "Nepsis Bot", en: "Nepsis Bot", href: "https://t.me/nepsis_start_bot", icon: ICON.chat },
      { key: "diary", el: "Ημερολόγιο", en: "Diary", href: "diary", icon: ICON.book },
      { key: "library", el: "Βιβλιοθήκη γνώσης", en: "Library", href: "library", icon: ICON.stack },
      { key: "exams", el: "Πλάνο εξετάσεων", en: "Exam planner", href: "exams", icon: ICON.calendar },
      { key: "reset", el: "Μικρή παύση", en: "Short pause", href: "reset", icon: ICON.pause },
      { key: "break", el: "Το Διάλειμμα · 10 παιχνίδια", en: "The Break · 10 games", href: "break", icon: ICON.spark },
      { key: "desktop", el: "Χρονόμετρο για Windows", en: "Windows timer", href: "desktop", icon: ICON.monitor }
    ] },
    { id: "learn", title: { el: "Μάθε", en: "Learn" }, hint: { el: "Τι είναι και πώς δουλεύει", en: "What it is and how it works" }, fold: true, items: [
      { key: "about", el: "Τι είναι το Nepsis", en: "What is Nepsis", href: "about", icon: ICON.info },
      { key: "how", el: "Πώς δουλεύει", en: "How it works", href: "how", icon: ICON.steps },
      { key: "faq", el: "Συχνές ερωτήσεις", en: "FAQ", href: "faq", icon: ICON.question },
      { key: "premium", el: "Nepsis+", en: "Nepsis+", href: "premium", icon: ICON.spark }
    ] }
  ];
  const FOOT = [
    { el: "Απόρρητο", en: "Privacy", href: "privacy" },
    { el: "Όροι χρήσης", en: "Terms", href: "terms" }
  ];
  const UI = {
    open: { el: "Άνοιγμα μενού", en: "Open menu" },
    close: { el: "Κλείσιμο μενού", en: "Close menu" },
    menu: { el: "Κύρια πλοήγηση", en: "Main navigation" },
    search: { el: "Αναζήτηση στο Nepsis…", en: "Search Nepsis…" },
    searchLabel: { el: "Αναζήτηση στο site", en: "Search the site" },
    noResults: { el: "Δεν βρέθηκε κάτι", en: "Nothing found" }
  };
  // Extra search entries for things people look for by other names (Greek + English).
  const SEARCH_EXTRA = [
    { el: "Study Room · Discord", en: "Study Room · Discord", href: "community", words: "study room study rooms co-working coworking pomodoro δωματιο μελετης κοινοτητα discord" },
    { el: "Χρονόμετρο · Στάδια", en: "Timer · Stages", href: "practice#stageGrid", words: "timer chronometro χρονόμετρο σταδια εστιαση focus practice" },
    { el: "Παιχνίδια διαλείμματος", en: "Break games", href: "break", words: "games παιχνιδια διαλειμμα break" },
    { el: "Σύνδεση · Προφίλ", en: "Sign in · Profile", href: "my-nepsis", words: "sign in login συνδεση προφιλ λογαριασμος account" }
  ];

  const running = new Set();
  const links = new Map();
  const items = new Map();
  const bindings = [];
  let menuOpen = false;

  const el = (tag, cls) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  };
  // Text that follows the page language. Attributes are set with attr.
  const bind = (node, def, attr) => {
    bindings.push({ node, def, attr });
    if (attr) node.setAttribute(attr, pick(def));
    else node.textContent = pick(def);
    return node;
  };

  const isCurrent = (item) => {
    if (!item.href) return false;
    const target = new URL(item.href, SITE_ROOT);
    if (pageOf(target) !== here) return false;
    if (item.key === "stages") return location.hash !== "#progress";
    if (item.key === "progress") return location.hash === "#progress";
    return !target.hash || location.hash === target.hash;
  };

  const panel = el("nav", "np-side");
  panel.id = "wcDock"; // kept so existing browser tests that look for #wcDock still find the links
  panel.setAttribute("aria-hidden", "true");
  panel.toggleAttribute("inert", true);

  const scrim = el("div", "np-side-scrim");
  scrim.setAttribute("aria-hidden", "true");

  const toggle = el("button", "np-menu-toggle");
  toggle.type = "button";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", "wcDock");
  toggle.append(el("span"), el("span"), el("span"));

  // Home house (Αλέξανδρος 2026-12-24): always on top, next to the menu
  // lines, on every page — one tap straight back to Αρχική.
  const homeBtn = el("a", "np-home-toggle");
  homeBtn.href = new URL("./", SITE_ROOT).href;
  homeBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7"/><path d="M5 9v11a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9"/></svg>';
  bind(homeBtn, { el: "Αρχική", en: "Home" }, "aria-label");

  const setOpen = (open) => {
    const wasOpen = menuOpen;
    menuOpen = open;
    panel.classList.toggle("open", open);
    document.body.classList.toggle("np-menu-open", open);
    document.body.classList.toggle("v11-menu-open", open);
    scrim.classList.toggle("open", open);
    panel.setAttribute("aria-hidden", String(!open));
    panel.toggleAttribute("inert", !open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", pick(open ? UI.close : UI.open));
    if (open) panel.querySelector("a.np-link, button.np-link")?.focus();
    else if (wasOpen) toggle.focus();
  };

  const openAccount = () => {
    setOpen(false);
    // Use the page's own account trigger so its auth state, focus handling and sign-in UI stay consistent.
    const trigger = document.getElementById("accBtn") || document.getElementById("accountBtn");
    if (trigger) {
      trigger.click();
      return;
    }
    if (document.getElementById("accModal") || document.getElementById("accountModal")) {
      document.dispatchEvent(new CustomEvent("nepsis:open-account"));
      return;
    }
    location.href = new URL("my-nepsis", SITE_ROOT).href;
  };

  const makeLink = (item) => {
    const link = el(item.account ? "button" : "a", "wc-app np-link");
    if (item.account) {
      link.type = "button";
      link.addEventListener("click", openAccount);
    } else {
      link.href = new URL(item.href, SITE_ROOT).href;
    }
    link.dataset.key = item.key;
    const tile = el("span", "wc-tile");
    tile.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + item.icon + "</svg>";
    const run = el("i", "wc-run");
    run.setAttribute("aria-hidden", "true");
    link.append(tile, bind(el("span", "wc-label"), item), run);
    links.set(item.key, link);
    items.set(item.key, item);
    return link;
  };

  // Header: the menu lines sit just before the wordmark, so they never cover it.
  const brand = el("a", "np-side__brand");
  brand.href = new URL("./", SITE_ROOT).href;
  brand.append(el("span", "np-side__mark"), document.createTextNode("Nepsis"));

  const closeBtn = el("button", "np-side__close");
  closeBtn.type = "button";
  closeBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  closeBtn.addEventListener("click", () => setOpen(false));
  bind(closeBtn, UI.close, "aria-label");

  const top = el("div", "np-side__top");
  top.append(brand, closeBtn);

  // Small search bar inside the menu: type e.g. "study room", tap a result to go there.
  const searchWrap = el("div", "np-side__search");
  const searchInput = el("input", "np-side__search-input");
  searchInput.type = "search";
  searchInput.autocomplete = "off";
  bind(searchInput, UI.search, "placeholder");
  bind(searchInput, UI.searchLabel, "aria-label");
  const searchResults = el("div", "np-side__search-results");
  searchResults.hidden = true;
  searchWrap.append(searchInput, searchResults);

  const foldText = (value) => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const searchIndex = [];
  SECTIONS.forEach((section) => section.items.forEach((item) => {
    if (item.href) searchIndex.push({ el: item.el, en: item.en, href: item.href, words: item.el + " " + item.en + " " + item.key });
  }));
  SEARCH_EXTRA.forEach((item) => searchIndex.push(item));

  const renderSearch = () => {
    const query = foldText(searchInput.value.trim());
    searchResults.replaceChildren();
    if (!query) { searchResults.hidden = true; return; }
    const terms = query.split(/\s+/);
    const matches = searchIndex.filter((item) => {
      const haystack = foldText(item.el + " " + item.en + " " + item.words);
      return terms.every((term) => haystack.includes(term));
    }).slice(0, 6);
    if (!matches.length) {
      const empty = bind(el("p", "np-side__search-empty"), UI.noResults);
      searchResults.append(empty);
    } else {
      matches.forEach((item) => {
        const a = el("a", "np-side__search-result");
        a.href = new URL(item.href, SITE_ROOT).href;
        bind(a, item);
        searchResults.append(a);
      });
    }
    searchResults.hidden = false;
  };
  searchInput.addEventListener("input", renderSearch);
  searchInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      const first = searchResults.querySelector("a");
      if (first) location.href = first.href;
    }
  });

  const body = el("div", "np-side__body");
  const folds = [];
  SECTIONS.forEach((section) => {
    const wrap = el("div", "np-side__section");
    const list = el("div", "np-side__list");
    list.id = "np-side-" + section.id;
    // Mobile menu v2 (Αλέξανδρος 2026-12-23): clear categories on mobile
    // only — title + count + one plain line, everything open, no fold hunt.
    // Desktop keeps the original folded menu (count/hint hidden there).
    const head = el("div", "np-side__head");
    const count = el("span", "np-side__count");
    count.textContent = String(section.items.length);
    count.setAttribute("aria-hidden", "true");
    const hint = bind(el("p", "np-side__hint"), section.hint);
    if (section.fold) {
      const fold = el("button", "np-side__fold");
      fold.type = "button";
      bind(fold, section.title);
      fold.setAttribute("aria-controls", list.id);
      const expanded = section.items.some(isCurrent);
      fold.setAttribute("aria-expanded", String(expanded));
      list.hidden = !expanded;
      fold.addEventListener("click", () => {
        if (window.matchMedia("(max-width: 640px)").matches) return;
        const next = fold.getAttribute("aria-expanded") !== "true";
        fold.setAttribute("aria-expanded", String(next));
        list.hidden = !next;
      });
      folds.push({ fold, list, expanded });
      head.append(fold, count, hint);
    } else {
      head.append(bind(el("p", "np-side__title"), section.title), count, hint);
    }
    wrap.append(head);
    section.items.forEach((item) => list.append(makeLink(item)));
    wrap.append(list);
    body.append(wrap);
  });
  const mobileMenu = window.matchMedia("(max-width: 640px)");
  const syncFolds = () => folds.forEach(({ fold, list, expanded }) => {
    const open = mobileMenu.matches ? true : expanded;
    fold.setAttribute("aria-expanded", String(open));
    list.hidden = !open;
  });
  syncFolds();
  if (mobileMenu.addEventListener) mobileMenu.addEventListener("change", syncFolds);

  const foot = el("div", "np-side__foot");
  FOOT.forEach((item) => {
    const a = el("a");
    a.href = new URL(item.href, SITE_ROOT).href;
    foot.append(bind(a, item));
  });

  panel.append(top, searchWrap, body, foot);
  document.body.append(scrim, panel);

  // Toggle lives on body (v194): inside the header its fixed position
  // broke under transformed ancestors and taps hit the header instead.
  toggle.classList.add("np-menu-toggle--fixed");
  document.body.append(toggle, homeBtn);
  document.documentElement.classList.add("np-side-ready");

  function syncCurrent() {
    items.forEach((item, key) => {
      const link = links.get(key);
      if (!link) return;
      if (isCurrent(item)) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  function applyLabels() {
    bindings.forEach(({ node, def, attr }) => {
      if (attr) node.setAttribute(attr, pick(def));
      else node.textContent = pick(def);
    });
    toggle.setAttribute("aria-label", pick(menuOpen ? UI.close : UI.open));
    panel.setAttribute("aria-label", pick(UI.menu));
  }

  function setRunning(key, on) {
    if (on) running.add(key); else running.delete(key);
    const link = links.get(key);
    if (link) link.classList.toggle("is-running", !!on);
    toggle.classList.toggle("has-running", running.size > 0);
  }

  toggle.addEventListener("click", () => setOpen(!menuOpen));
  scrim.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuOpen) setOpen(false);
  });
  syncCurrent();
  window.addEventListener("hashchange", syncCurrent);
  window.addEventListener("popstate", syncCurrent);
  new MutationObserver(applyLabels).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  applyLabels();
  window.NepsisDock = { setRunning };
})();
