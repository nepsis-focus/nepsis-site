/* Nepsis V11 redesign shell: black bottom pill + menu sheet with every page,
   logo/language/profile on top, Get in touch, glass article folder,
   Analytics-9 chart from real local progress, profile tag only after login,
   music/coach discreetly inside the menu (no floating speaker/launcher).
   Existing page logic is not replaced; this only adds the approved shell. */
(function () {
  "use strict";
  if (window.__nepsisV11) return;
  window.__nepsisV11 = true;
  document.body.classList.add("v11");
  // Forced cache refresh (2026-12-15 dead-buttons report): devices stuck
  // on an old service worker kept serving pre-fix JS/CSS where taps died,
  // while preview (no old SW) worked. On every page: check for a SW
  // update, and reload exactly once when a new SW takes control, so old
  // devices unstick themselves without clearing site data manually.
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    var hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!hadController) return;
      try {
        if (sessionStorage.getItem("nepsis-sw-reloaded")) return;
        sessionStorage.setItem("nepsis-sw-reloaded", "1");
      } catch (_) {}
      window.location.reload();
    });
    navigator.serviceWorker.getRegistration().then(function (reg) {
      if (reg) reg.update().catch(function () {});
    }).catch(function () {});
  }
  // No-zoom rule (2026-12-13): block pinch/gesture zoom that shifts the
  // layout on mobile (iOS Safari ignores user-scalable=no). Single-finger
  // scrolling and tapping are untouched.
  ["gesturestart", "gesturechange", "gestureend"].forEach(function (type) {
    document.addEventListener(type, function (e) { e.preventDefault(); }, { passive: false });
  });
  document.addEventListener("touchmove", function (e) {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });

  var SITE_ROOT = new URL("../../", (document.currentScript && document.currentScript.src) || location.href);
  var lang = document.documentElement.lang || "el";
  var el = lang === "el";
  function t(greek, english) { return el ? greek : english; }
  function url(path) { return new URL(path, SITE_ROOT).href; }
  var page = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "") || "index";
  if (page === "") page = "index";

  /* ---- top: visible logo wordmark, language select, profile ---- */
  document.querySelectorAll("header .logo, header .wordmark, header .coach-brand").forEach(function (logo) {
    if (!logo.querySelector(".v11-wordmark") && !/NEPSIS/i.test(logo.textContent || "")) {
      var s = document.createElement("span");
      s.className = "v11-wordmark";
      s.textContent = "NEPSIS";
      logo.appendChild(s);
    }
  });
  // Language button + sheet are built by i18n.js (one box, native names).
  var header = document.querySelector("header");
  var visibleProfile = header && header.querySelector("#accBtn:not([hidden]),#accountBtn,.account-btn");
  if (header && !visibleProfile && !header.querySelector(".v11-profile")) {
    var actions = header.querySelector(".head-right,.headright,.controls,.top-actions,.site-header__actions,.coach-controls") || header;
    var acc = document.getElementById("accBtn");
    var prof = document.createElement(acc ? "button" : "a");
    prof.className = "v11-profile";
    if (acc) {
      prof.type = "button";
      prof.addEventListener("click", function () { acc.click(); });
    } else {
      prof.href = url("my-nepsis.html");
    }
    prof.textContent = t("Προφίλ", "Profile");
    actions.appendChild(prof);
  }

  /* Lucide icons (ISC) — one icon system site-wide, approved 2026-12-14. */
  var ICONS = {
    "book-open": '<path d="M12 5v16" /> <path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z" />',
    "calendar-days": '<path d="M8 2v3" /> <path d="M16 2v3" /> <rect x="3" y="3" width="18" height="18" rx="2" /> <path d="M3 9h18" /> <path d="M8 13h.01" /> <path d="M12 13h.01" /> <path d="M16 13h.01" /> <path d="M8 17h.01" /> <path d="M12 17h.01" /> <path d="M16 17h.01" />',
    "chart-column": '<path d="M3 3v16a2 2 0 0 0 2 2h16" /> <path d="M18 17V9" /> <path d="M13 17V5" /> <path d="M8 17v-3" />',
    "circle-help": '<circle cx="12" cy="12" r="10" /> <path d="M9 9.5a3 2.5 0 0 1 6 0c0 2-2 2-3 3.5" /> <path d="M12 17h.01" />',
    "crown": '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" /> <path d="M5 21h14" />',
    "file-text": '<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" /> <path d="M14 2v5a1 1 0 0 0 1 1h5" /> <path d="M10 9H8" /> <path d="M16 13H8" /> <path d="M16 17H8" />',
    "flask-conical": '<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2" /> <path d="M6.453 15h11.094" /> <path d="M8.5 2h7" />',
    "gamepad-2": '<line x1="6" x2="10" y1="11" y2="11" /> <line x1="8" x2="8" y1="9" y2="13" /> <line x1="15" x2="15.01" y1="12" y2="12" /> <line x1="18" x2="18.01" y1="10" y2="10" /> <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59l-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258q-.01-.075-.017-.151A4 4 0 0 0 17.32 5" />',
    "graduation-cap": '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" /> <path d="M22 10v6" /> <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />',
    "house": '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" /> <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />',
    "leaf": '<path d="M11 20a10 10 0 0 0 10-10 25.9 25.9 0 0 0-1.04-7.281 1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20" /> <path d="M2 21a5 5 0 0 1 2.911-4.544C7.613 15.212 8.351 15.24 11 13" />',
    "lock": '<rect width="18" height="11" x="3" y="11" rx="2" ry="2" /> <path d="M7 11V7a5 5 0 0 1 10 0v4" />',
    "mail": '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" /> <rect x="2" y="4" width="20" height="16" rx="2" />',
    "menu": '<path d="M4 5h16" /> <path d="M4 12h16" /> <path d="M4 19h16" />',
    "message-circle": '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" />',
    "mic": '<path d="M12 19v3" /> <path d="M19 10v2a7 7 0 0 1-14 0v-2" /> <rect x="9" y="2" width="6" height="13" rx="3" />',
    "monitor": '<rect width="20" height="14" x="2" y="3" rx="2" /> <line x1="8" x2="16" y1="21" y2="21" /> <line x1="12" x2="12" y1="17" y2="21" />',
    "music": '<path d="M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19" /> <circle cx="18" cy="16" r="3" /> <circle cx="6" cy="19" r="3" />',
    "qr-code": '<rect width="5" height="5" x="3" y="3" rx="1" /> <rect width="5" height="5" x="16" y="3" rx="1" /> <rect width="5" height="5" x="3" y="16" rx="1" /> <path d="M21 16h-3a2 2 0 0 0-2 2v3" /> <path d="M21 21v.01" /> <path d="M12 7v3a2 2 0 0 1-2 2H7" /> <path d="M3 12h.01" /> <path d="M12 3h.01" /> <path d="M12 16v.01" /> <path d="M16 12h1" /> <path d="M21 12v.01" /> <path d="M12 21v-1" />',
    "route": '<path d="M9 5h8.5a1 1 0 0 1 0 7h-11a1 1 0 0 0 0 7H15" /> <circle cx="18" cy="19" r="3" /> <circle cx="6" cy="5" r="3" />',
    "sparkles": '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z" /> <path d="M20 2v4" /> <path d="M22 4h-4" /> <circle cx="4" cy="20" r="2" />',
    "sun": '<circle cx="12" cy="12" r="4" /> <path d="M12 2v2" /> <path d="M12 20v2" /> <path d="m4.93 4.93 1.41 1.41" /> <path d="m17.66 17.66 1.41 1.41" /> <path d="M2 12h2" /> <path d="M20 12h2" /> <path d="m6.34 17.66-1.41 1.41" /> <path d="m19.07 4.93-1.41 1.41" />',
    "timer": '<line x1="10" x2="14" y1="2" y2="2" /> <line x1="12" x2="15" y1="14" y2="11" /> <circle cx="12" cy="14" r="8" />',
    "users": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /> <path d="M16 3.128a4 4 0 0 1 0 7.744" /> <path d="M22 21v-2a4 4 0 0 0-3-3.87" /> <circle cx="9" cy="7" r="4" />',
    "x": '<path d="M18 6 6 18" /> <path d="m6 6 12 12" />'
  };
  function icon(name, cls) {
    return '<svg class="' + (cls || "v11-ic") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";
  }
  /* ---- bottom pill + menu sheet (all pages) ---- */
  /* Αλέξανδρος 2026-12-16, Σενάριο Β ελαφρύ μάζεμα: καμία σελίδα δεν
     σβήνεται, καμία λειτουργία δεν χάνεται. Το μενού μαζεύεται σε 4
     καθαρές ενότητες αντί για 20 items ίδιου βάρους. Αρχική μένει στο
     κουτάκι πάνω αριστερά, Τι είναι στο footer. */
  var MENU_SECTIONS = [
    [t("Ξεκίνα", "Start"), [
      ["practice.html#stageGrid", "timer", t("Στάδια", "Stages"), t("Πρόθεση και συνεδρία", "Intention and session"), 1],
      ["focus-zone.html", "scan", "Focus Zone", t("Κινητό ανάποδα, credits", "Phone face down, credits")],
      ["coach.html", "mic", "Coach", t("Πες τι έχεις μπροστά σου", "Say what is in front of you")],
      ["reset.html", "leaf", t("Μικρή παύση", "Short pause"), t("Ανάσα και επιστροφή", "Breathe and return")],
      ["break.html", "gamepad-2", t("Το Διάλειμμα", "The Break"), t("10 μικρά παιχνίδια", "10 small games")]
    ]],
    [t("Πρόοδος", "Progress"), [
      ["my-nepsis.html", "chart-column", t("Πρόοδος", "Progress"), t("Charts και σερί", "Charts and streak")],
      ["diary.html", "calendar-days", t("Ημερολόγιο", "Diary"), t("Οι μέρες σου", "Your days")],
      ["card.html", "qr-code", "Card", t("QR και Google Wallet", "QR and Google Wallet")],
      ["students.html", "graduation-cap", t("Φοιτητές", "Students"), t("Τα μαθήματά σου", "Your courses")],
      ["exams.html", "file-text", t("Εξετάσεις", "Exams"), t("Πλάνο χωρίς πανικό", "A plan without panic")]
    ]],
    [t("Μάθε", "Learn"), [
      ["library.html", "book-open", t("Βιβλιοθήκη", "Library"), t("Άρθρα, διάβασε ήρεμα", "Articles, read calmly")],
      ["how.html", "route", t("Πώς δουλεύει", "How it works"), t("Στάδια και ρυθμός", "Stages and rhythm")],
      ["research.html", "flask-conical", t("Έρευνα", "Research"), t("Τι λέει η επιστήμη", "What the science says")],
      ["faq.html", "circle-help", "FAQ", t("Απαντήσεις γρήγορα", "Quick answers")],
      ["community.html", "users", t("Κοινότητα", "Community"), t("Discord, μαζί με άλλους", "Discord, together with others")]
    ]],
    ["Nepsis+", [
      ["premium.html", "crown", "Nepsis+", "€3.99 / €29.99", 1],
      ["desktop.html", "monitor", t("Χρονόμετρο Windows", "Windows timer"), t("Στη γραμμή εργασιών", "In the taskbar")],
      ["contact.html", "mail", t("Επικοινωνία", "Contact"), "Get in touch"]
    ]]
  ];
  var pill = document.createElement("nav");
  pill.className = "v11-pill";
  pill.setAttribute("aria-label", t("Κύρια πλοήγηση", "Main navigation"));
  // One sliding highlight behind the pill items. It moves to the tapped
  // item on pointerdown, so the pressed/active state is visible while the
  // finger is still down and while the next page is on its way — not only
  // after that page loads (Αλέξανδρος, 2026-12-14).
  var pillIndicator = document.createElement("span");
  pillIndicator.className = "v11-pill__indicator";
  pillIndicator.setAttribute("aria-hidden", "true");
  pill.appendChild(pillIndicator);
  var pillItems = [];
  [["index.html", t("Αρχική", "Home"), "index", "house"],
   ["practice.html#stageGrid", "Timer", "practice", "timer"],
   ["my-nepsis.html", t("Πρόοδος", "Progress"), "my-nepsis", "chart-column"],
   ["premium.html", "Nepsis+", "premium", "crown"]].forEach(function (item) {
    var a = document.createElement("a");
    a.href = url(item[0]);
    a.innerHTML = icon(item[3], "v11-pill-ic") + "<span>" + item[1] + "</span>";
    if (page === item[2]) a.setAttribute("aria-current", "page");
    pill.appendChild(a);
    pillItems.push(a);
  });
  var menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.id = "v11MenuBtn";
  menuBtn.innerHTML = '<span class="v11-menu-icon" aria-hidden="true">' + icon("menu", "v11-pill-ic") + '</span><span>' + t("Μενού", "Menu") + "</span>";
  menuBtn.setAttribute("aria-expanded", "false");
  menuBtn.setAttribute("aria-controls", "v11MenuSheet");
  pill.appendChild(menuBtn);
  pillItems.push(menuBtn);

  var currentPillItem = pill.querySelector('[aria-current="page"]');
  var activePillItem = currentPillItem;
  var pillNavigating = false;
  var pillReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  function movePillIndicator(item, instant) {
    activePillItem = item || null;
    pillItems.forEach(function (x) {
      x.classList.toggle("is-active-visual", x === activePillItem);
    });
    if (!item) { pillIndicator.classList.remove("is-visible"); return; }
    if (instant) pillIndicator.classList.add("no-transition");
    pillIndicator.style.width = item.offsetWidth + "px";
    pillIndicator.style.height = item.offsetHeight + "px";
    pillIndicator.style.transform =
      "translate(" + item.offsetLeft + "px," + item.offsetTop + "px)";
    pillIndicator.classList.add("is-visible");
    if (instant) {
      void pillIndicator.offsetWidth; // commit the jump before transitions return
      pillIndicator.classList.remove("no-transition");
    }
  }
  function pressPillItem(item) {
    pillItems.forEach(function (x) { x.classList.toggle("is-pressed", x === item); });
    pillIndicator.classList.add("is-pressed");
    movePillIndicator(item, false);
  }
  function releasePillPress() {
    pillItems.forEach(function (x) { x.classList.remove("is-pressed"); });
    pillIndicator.classList.remove("is-pressed");
  }
  function restorePillIndicator() {
    if (pillNavigating) return;
    releasePillPress();
    movePillIndicator(sheet.hidden ? currentPillItem : menuBtn, false);
  }
  pillItems.forEach(function (item) {
    item.addEventListener("pointerdown", function (e) {
      if (e.button !== undefined && e.button > 0) return;
      pressPillItem(item);
    });
    item.addEventListener("pointerup", releasePillPress);
    item.addEventListener("pointercancel", restorePillIndicator);
    item.addEventListener("pointerleave", function (e) {
      // Finger/mouse slid off before the tap completed: slide back.
      if (e.buttons) restorePillIndicator();
    });
    item.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") pressPillItem(item);
    });
    item.addEventListener("keyup", releasePillPress);
    item.addEventListener("blur", releasePillPress);
  });
  // Links: let the highlight visibly travel to the tapped item first,
  // then navigate. Modified clicks (new tab etc.) keep native behaviour.
  pillItems.slice(0, 4).forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0) return;
      if (a === currentPillItem) return; // already here: no artificial wait
      if (pillNavigating) { e.preventDefault(); return; }
      e.preventDefault();
      pillNavigating = true;
      // Navigation is scheduled FIRST and cannot be cancelled by the
      // press animation: if anything in the animation throws (half-loaded
      // or stale JS), the tap still goes where the user tapped. The flag
      // also self-resets so a stuck navigation never kills later taps.
      var go = function () { location.href = a.href; };
      if (pillReducedMotion.matches) go();
      else setTimeout(go, 320);
      setTimeout(function () { pillNavigating = false; }, 1500);
      try { pressPillItem(a); } catch (_) {}
    });
  });
  window.addEventListener("resize", function () {
    movePillIndicator(activePillItem, true);
  });
  window.addEventListener("orientationchange", function () {
    setTimeout(function () { movePillIndicator(activePillItem, true); }, 60);
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { movePillIndicator(activePillItem, true); });
  }

  var bg = document.createElement("div");
  bg.className = "v11-sheetbg";
  var sheet = document.createElement("div");
  sheet.className = "v11-sheet";
  sheet.id = "v11MenuSheet";
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-label", t("Μενού Nepsis", "Nepsis menu"));
  sheet.hidden = true;
  function menuItem(m) {
    return '<a class="v11-menuitem' + (m[4] ? " hot" : "") + '" href="' + url(m[0]) + '">' +
      '<span class="ic" aria-hidden="true">' + icon(m[1]) + "</span><strong>" + m[2] + "</strong>" +
      (m[3] ? "<small>" + m[3] + "</small>" : "") + "</a>";
  }
  /* Music + coach chat stay reachable, inside Ξεκίνα where they belong. */
  var startExtras =
    '<button type="button" class="v11-menuitem" id="v11Music"><span class="ic" aria-hidden="true">' + icon("music") + '</span><strong>' +
    t("Μουσική / ήχοι", "Music / sounds") + "</strong><small>" + t("Διακριτικά, από εδώ", "Discreetly, from here") + "</small></button>" +
    '<button type="button" class="v11-menuitem" id="v11CoachChat"><span class="ic" aria-hidden="true">' + icon("message-circle") + '</span><strong>AI Coach chat</strong><small>' +
    t("Ρώτα κάτι γρήγορα", "Ask something quickly") + "</small></button>";
  var sections = MENU_SECTIONS.map(function (section, i) {
    var items = section[1].map(menuItem).join("") + (i === 0 ? startExtras : "");
    var small = i === MENU_SECTIONS.length - 1
      ? '<div class="v11-menusmall">' +
        '<a href="' + url("privacy.html") + '">' + icon("lock", "v11-menusmall-ic") + t("Απόρρητο", "Privacy") + "</a>" +
        '<a href="' + url("terms.html") + '">' + icon("file-text", "v11-menusmall-ic") + t("Όροι χρήσης", "Terms") + "</a></div>"
      : "";
    return '<section class="v11-menusection" aria-label="' + section[0] + '">' +
      '<h4 class="v11-menusection__title">' + section[0] + "</h4>" +
      '<div class="v11-menugrid">' + items + "</div>" + small + "</section>";
  }).join("");
  sheet.innerHTML =
    '<div class="v11-sheet__head"><div><h3>' + t("Όλο το Nepsis", "All of Nepsis") + "</h3>" +
    '<p class="v11-sub">' + t("Τέσσερις ενότητες, όλα από ένα σημείο.", "Four sections, everything from one place.") + "</p></div>" +
    '<button type="button" class="v11-close" aria-label="' + t("Κλείσιμο", "Close") + '">✕</button></div>' +
    sections;
  document.body.append(bg, sheet, pill);
  movePillIndicator(currentPillItem, true);

  // Αλέξανδρος 2026-12-15: the fixed top-left bar must never cover page
  // content. Most pages already start below it; where the first heading/
  // text/control would sit underneath, reserve exactly the missing space
  // (no blanket gap on pages that are already correct).
  function reserveTopNavSpace() {
    if (window.scrollY > 4) return;
    var main = document.querySelector("main");
    if (!main) return;
    if (main.dataset.topNavReserve &&
        Math.abs(window.innerWidth - (+main.dataset.topNavWidth || 0)) > 40) {
      main.style.paddingTop = main.dataset.topNavBasePad || "";
      delete main.dataset.topNavReserve;
    }
    var nav = document.querySelector(".nepsis-top-nav");
    var navRect = nav ? nav.getBoundingClientRect() : null;
    var navBottom = navRect && navRect.height ? navRect.bottom : 132;
    var navRight = navRect && navRect.width ? navRect.right : (window.innerWidth <= 640 ? 292 : 630);
    var target = navBottom + 12;
    var minTop = Infinity;
    main.querySelectorAll("h1,h2,p,a,button,input,select,textarea,.eyebrow,[class*='eyebrow'],[class*='kicker']").forEach(function (el) {
      if (el.closest(".nepsis-top-nav,.v11-sheet")) return;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      var cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") return;
      if (!el.textContent.trim() && el.tagName !== "INPUT") return;
      if (r.left >= navRight || r.right <= 12) return;
      if (r.top < minTop) minTop = r.top;
    });
    if (minTop < target - 1) {
      var basePad = parseFloat(getComputedStyle(main).paddingTop) || 0;
      if (!main.dataset.topNavReserve) main.dataset.topNavBasePad = main.style.paddingTop || "";
      main.dataset.topNavReserve = "1";
      main.dataset.topNavWidth = String(window.innerWidth);
      main.style.paddingTop = (basePad + (target - minTop)) + "px";
    }
  }
  requestAnimationFrame(reserveTopNavSpace);
  window.addEventListener("load", reserveTopNavSpace);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(reserveTopNavSpace);
  [120, 300, 550, 900].forEach(function (ms) { setTimeout(reserveTopNavSpace, ms); });
  var reserveTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(reserveTimer);
    reserveTimer = setTimeout(reserveTopNavSpace, 150);
  });

  function setMenu(open) {
    sheet.hidden = !open;
    // Αλέξανδρος 2026-12-15: while the general menu is open the top-left
    // bar must not show or sit on top of it (mobile and desktop). It
    // returns as soon as the menu closes or a function/page is entered.
    document.body.classList.toggle("v11-menu-open", open);
    var topNav = document.querySelector(".nepsis-top-nav");
    if (topNav) {
      topNav.setAttribute("aria-hidden", String(open));
      if ("inert" in topNav) topNav.inert = open;
    }
    // Synchronous open: the sheet content is visible immediately, never an
    // empty shell waiting on an animation frame.
    sheet.classList.toggle("open", open);
    var menuIcon = menuBtn.querySelector('.v11-menu-icon');
    if (menuIcon) {
      menuIcon.innerHTML = icon(open ? "x" : "menu", "v11-pill-ic");
      menuIcon.classList.remove('v11-swap'); void menuIcon.offsetWidth; menuIcon.classList.add('v11-swap');
    }
    bg.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    movePillIndicator(open ? menuBtn : currentPillItem, false);
    if (open) { var f = sheet.querySelector(".v11-menuitem"); if (f) f.focus(); }
  }
  menuBtn.addEventListener("click", function () { setMenu(sheet.hidden); });
  bg.addEventListener("click", function () { setMenu(false); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-start]');
    if (!b) return;
    b.classList.remove('v11-swap'); void b.offsetWidth; b.classList.add('v11-swap');
  });
  sheet.querySelector(".v11-close").addEventListener("click", function () { setMenu(false); menuBtn.focus(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !sheet.hidden) setMenu(false);
  });
  // Music + coach live in the menu, not as floating buttons over content.
  function closeOtherPanels(except) {
    // One panel at a time: sounds, coach chat and language never overlap.
    if (except !== "sounds") {
      var sp = document.getElementById("nepsisAmbientPanel");
      if (sp && !sp.hidden) { var tg = document.getElementById("nepsisAmbientToggle"); if (tg) tg.click(); else sp.hidden = true; }
    }
    if (except !== "coach") {
      var cp = document.querySelector(".cc-panel");
      if (cp && !cp.hidden) cp.hidden = true;
    }
    document.querySelectorAll(".nepsis-lang-sheet.open,.nepsis-lang-bg.open")
      .forEach(function (n) { n.classList.remove("open"); });
  }
  sheet.querySelector("#v11Music").addEventListener("click", function () {
    setMenu(false);
    closeOtherPanels("sounds");
    var toggle = document.getElementById("nepsisAmbientToggle");
    if (toggle) toggle.click();
    else location.href = url("practice.html#stageGrid");
  });
  sheet.querySelector("#v11CoachChat").addEventListener("click", function () {
    setMenu(false);
    closeOtherPanels("coach");
    var launcher = document.getElementById("coachChatLauncher");
    if (launcher) launcher.click();
    else location.href = url("coach.html");
  });

  /* ---- Nepsis Bot widget (Αλέξανδρος, 2026-12-16) ----
     Small triple-knot icon bottom-right on every page, discreet.
     After ~3s a small bubble «Θες πλάνο για σήμερα;» shows ONCE and
     closes itself; tapping icon or bubble opens the Telegram bot
     (@nepsis_start_bot). Only the Bot here, no AI Coach choice.
     Remembered for 7 days so it never pops up annoyingly, and it
     hides under menu/modals/sheets and while a timer runs (zen). */
  var BOT_BUBBLE_KEY = "nepsis-bot-bubble-until";
  var botWrap = document.createElement("div");
  botWrap.className = "v11-bot";
  var botKnot =
    '<svg viewBox="0 0 256 256" aria-hidden="true" focusable="false">' +
    '<g fill="none" stroke-width="34">' +
    '<circle cx="128" cy="92" r="61" stroke="#CA5310"/>' +
    '<circle cx="86" cy="164" r="61" stroke="#BB4D00"/>' +
    '<circle cx="170" cy="164" r="61" stroke="#8F250C"/>' +
    "</g></svg>";
  var botBtn = document.createElement("a");
  botBtn.className = "v11-bot__btn";
  botBtn.href = "https://t.me/nepsis_start_bot";
  botBtn.target = "_blank";
  botBtn.rel = "noopener";
  botBtn.setAttribute("aria-label",
    t("Nepsis Bot στο Telegram — πλάνο για σήμερα",
      "Nepsis Bot on Telegram — a plan for today"));
  botBtn.innerHTML = botKnot;
  var botBubble = document.createElement("a");
  botBubble.className = "v11-bot__bubble";
  botBubble.href = "https://t.me/nepsis_start_bot";
  botBubble.target = "_blank";
  botBubble.rel = "noopener";
  botBubble.hidden = true;
  botBubble.textContent = t("Θες πλάνο για σήμερα;", "Want a plan for today?");
  var botClose = document.createElement("button");
  botClose.type = "button";
  botClose.className = "v11-bot__close";
  botClose.hidden = true;
  botClose.setAttribute("aria-label", t("Κλείσιμο", "Close"));
  botClose.innerHTML = icon("x", "v11-bot__close-ic");
  botWrap.append(botBubble, botClose, botBtn);
  document.body.appendChild(botWrap);

  function botRemember() {
    try {
      localStorage.setItem(BOT_BUBBLE_KEY,
        String(Date.now() + 7 * 24 * 60 * 60 * 1000));
    } catch (e) {}
  }
  function botBubbleDue() {
    try {
      return Date.now() > (+localStorage.getItem(BOT_BUBBLE_KEY) || 0);
    } catch (e) { return false; }
  }
  function botBlocked() {
    return document.body.classList.contains("v11-menu-open") ||
      document.body.classList.contains("zen-active") ||
      document.body.classList.contains("vi-open") ||
      document.body.classList.contains("v11-send-open") ||
      !!document.querySelector(
        ".acc-modal.open,.drawer.open,.nepsis-lang-sheet.open," +
        ".nepsis-dialog[open],.np-install-prompt.is-visible," +
        ".cc-panel:not([hidden]),#nepsisAmbientPanel:not([hidden])," +
        "#fzZen:not([hidden]),#customSessionOverlay:not([hidden])");
  }
  var botBubbleTimer = null;
  function botHideBubble() {
    clearTimeout(botBubbleTimer);
    botBubble.classList.remove("is-open");
    botBubble.hidden = true;
    botClose.hidden = true;
  }
  botClose.addEventListener("click", function () {
    botRemember();
    botHideBubble();
    botBtn.focus();
  });
  [botBtn, botBubble].forEach(function (node) {
    node.addEventListener("click", function () {
      botRemember();
      botHideBubble();
    });
  });
  if (botBubbleDue()) {
    setTimeout(function () {
      if (!botBubbleDue() || botBlocked() || document.hidden) return;
      botRemember(); // once per 7 days, even across page changes
      botBubble.hidden = false;
      botClose.hidden = false;
      requestAnimationFrame(function () {
        botBubble.classList.add("is-open");
      });
      botBubbleTimer = setTimeout(botHideBubble, 6500);
    }, 3000);
  }

  /* Anchor landing: stageGrid sits below the sticky header, not under it. */
  if (location.hash === "#stageGrid") {
    var land = function () {
      var target = document.getElementById("stageGrid");
      if (target) target.scrollIntoView({ block: "start" });
    };
    requestAnimationFrame(function () { setTimeout(land, 450); });
    window.addEventListener("load", function () { setTimeout(land, 450); });
  }

  /* ---- Get in touch (small, no arrow) in the footer ---- */
  var footer = document.querySelector("footer");
  if (footer && !footer.querySelector(".v11-touch")) {
    var touch = document.createElement("a");
    touch.className = "v11-touch";
    touch.href = url("contact.html");
    touch.innerHTML = '<span class="eyes" aria-hidden="true"><span class="eye"><span class="pupil"></span></span>' +
      '<span class="eye"><span class="pupil"></span></span></span>Get in touch';
    footer.appendChild(touch);
    var build = document.createElement("span");
    build.className = "v11-build";
    build.textContent = "Nepsis v132";
    footer.appendChild(build);
    footer.addEventListener("mousemove", function (e) {
      touch.querySelectorAll(".eye").forEach(function (eye) {
        var r = eye.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        var a = Math.atan2(dy, dx), d = Math.min(3, Math.hypot(dx, dy) / 24);
        eye.querySelector(".pupil").style.transform =
          "translate(" + Math.cos(a) * d + "px," + Math.sin(a) * d + "px)";
      });
    });
  }

  /* ---- home stickers (ours, with measure) ---- */
  if (page === "index") {
    var copy = document.querySelector(".wh-hero__copy");
    if (copy && !copy.querySelector(".v11-stickers")) {
      var st = document.createElement("div");
      st.className = "v11-stickers";
      st.setAttribute("aria-hidden", "true");
      [t("μία πρόθεση", "one intention"), t("ήρεμος ρυθμός", "a calm rhythm"),
       t("χωρίς scroll", "no scroll")].forEach(function (w) {
        var s = document.createElement("span");
        s.className = "v11-sticker"; s.textContent = w; st.appendChild(s);
      });
      copy.appendChild(st);
    }
  }

  /* ---- coach limit pill: free 5, Nepsis+ 50 (unchanged) ---- */
  if (page === "coach") {
    var hero = document.querySelector(".coach-hero .wp-head__copy, .coach-hero");
    if (hero && !document.querySelector(".v11-limitpill")) {
      var pillEl = document.createElement("span");
      pillEl.className = "v11-limitpill";
      pillEl.innerHTML = t("Δωρεάν <b>5 σχέδια / μήνα</b> · Nepsis+ <b>50 / μήνα</b>",
        "Free <b>5 plans / month</b> · Nepsis+ <b>50 / month</b>");
      hero.appendChild(pillEl);
    }
  }

  /* ---- library: one glass folder that opens the article drawer ---- */
  if (page === "library") {
    var cards = document.getElementById("cards");
    if (cards && !document.querySelector(".v11-folder")) {
      var folder = document.createElement("button");
      folder.type = "button";
      folder.className = "v11-folder";
      folder.setAttribute("aria-expanded", "false");
      folder.setAttribute("aria-controls", "cards");
      folder.innerHTML = '<span class="tab">' + t("Τα άρθρα μου", "My articles") + "</span>" +
        "<h2>" + t("Ένας φάκελος, όλα μέσα", "One folder, everything inside") + "</h2>" +
        "<p>" + t("Συγκέντρωση · Συνήθειες · Εξετάσεις — πάτα για να ανοίξει.",
          "Focus · Habits · Exams — tap to open.") + "</p>";
      cards.parentNode.insertBefore(folder, cards);
      folder.addEventListener("click", function () {
        var open = cards.classList.toggle("v11-open");
        folder.setAttribute("aria-expanded", String(open));
      });
      // Search/filtering should reveal results without an extra tap.
      var search = document.getElementById("search");
      if (search) search.addEventListener("input", function () {
        if (search.value.trim()) { cards.classList.add("v11-open"); folder.setAttribute("aria-expanded", "true"); }
      });
      document.querySelectorAll(".filter").forEach(function (f) {
        f.addEventListener("click", function () {
          cards.classList.add("v11-open"); folder.setAttribute("aria-expanded", "true");
        });
      });
      if (location.hash === "#cards") cards.classList.add("v11-open");
    }
  }

  /* ---- my-nepsis: Analytics-9 chart from real local progress + profile tag ---- */
  if (page === "my-nepsis") {
    var STAGES = el
      ? ["Πρόθεση", "Αρχή", "Ρυθμός", "Βάθος", "Συνέχεια"]
      : ["Intention", "Start", "Rhythm", "Depth", "Continuity"];
    function readDays() {
      var best = {};
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (!k || !/^nepsis-progress:(guest|user:.+)$/.test(k)) continue;
          var parsed = JSON.parse(localStorage.getItem(k) || "{}");
          var days = parsed.days || {};
          if (Object.keys(days).length >= Object.keys(best).length) best = days;
        }
      } catch (e) {}
      return best;
    }
    function stageFor(sessions) {
      if (sessions >= 40) return 5;
      if (sessions >= 25) return 4;
      if (sessions >= 12) return 3;
      if (sessions >= 4) return 2;
      return 1;
    }
    function renderAnalytics() {
      var host = document.querySelector("main .grid, main");
      if (!host || document.querySelector(".v11-analytics")) return;
      var days = readDays();
      var now = new Date();
      var months = [];
      for (var i = 5; i >= 0; i--) {
        var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        var prefix = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-";
        var sessions = 0;
        Object.keys(days).forEach(function (key) {
          if (key.indexOf(prefix) === 0) sessions += (days[key] || []).length;
        });
        months.push({ date: d, sessions: sessions, stage: stageFor(sessions) });
      }
      var max = Math.max.apply(null, months.map(function (m) { return m.sessions; }).concat([1]));
      var locale = (window.NepsisI18n && window.NepsisI18n.locale) || (el ? "el-GR" : "en-GB");
      var card = document.createElement("section");
      card.className = "v11-analytics card";
      card.setAttribute("aria-label", t("Συνεδρίες ανά μήνα", "Sessions per month"));
      card.innerHTML = "<h2>" + t("Συνεδρίες ανά μήνα", "Sessions per month") + "</h2>" +
        '<p class="hint">' + t("Μήνας πάνω από κάθε μπάρα, στάδιο από κάτω. Τίποτα μέσα στις μπάρες.",
          "Month above each bar, stage below it. Nothing inside the bars.") + "</p>" +
        '<div class="v11-bars">' + months.map(function (m, idx) {
          var mon = m.date.toLocaleDateString(locale, { month: "short" }).replace(".", "");
          var h = Math.max(6, Math.round(m.sessions / max * 170));
          return '<div class="v11-barcol' + (idx === months.length - 1 ? " now" : "") + '">' +
            '<div class="val">' + m.sessions + '</div><div class="mon">' + mon + "</div>" +
            '<div class="bar" style="height:' + h + 'px"></div>' +
            '<div class="stage"><span class="snum">' + m.stage + '</span>' +
            '<span class="sname">' + STAGES[m.stage - 1] + "</span></div></div>";
        }).join("") + "</div>";
      var anchor = document.querySelector("main .grid");
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(card, anchor.nextSibling);
      else host.appendChild(card);
    }
    renderAnalytics();

    // Profile tag: visible only after login (Supabase session in local storage
    // or the account button showing a signed-in state). Never before.
    function signedIn() {
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i) || "";
          if (/^sb-.*-auth-token$/.test(k)) {
            var v = JSON.parse(localStorage.getItem(k) || "null");
            if (v && (v.access_token || (v.currentSession && v.currentSession.access_token))) return true;
          }
        }
      } catch (e) {}
      var btn = document.getElementById("accountBtn");
      return !!(btn && /αποσύνδεση|sign out|logout/i.test(btn.textContent || ""));
    }
    function renderTag() {
      var panel = document.querySelector(".profile-top");
      if (!panel) return;
      var tag = document.querySelector(".v11-profiletag");
      if (!signedIn()) { if (tag) tag.hidden = true; return; }
      if (!tag) {
        tag = document.createElement("div");
        tag.className = "v11-profiletag";
        var nameEl = document.getElementById("profileDisplay");
        var name = (nameEl && nameEl.textContent.trim()) || "Nepsis member";
        var handle = "#nepsis-" + name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9\u0370-\u03ff-]/g, "");
        var strong = document.createElement("strong");
        strong.textContent = name;
        var handleEl = document.createElement("span");
        handleEl.className = "tag";
        handleEl.textContent = handle;
        var note = document.createElement("p");
        note.textContent = t("Το profile tag σου, τώρα που συνδέθηκες.", "Your profile tag, now that you are signed in.");
        tag.append(strong, document.createElement("br"), handleEl, note);
        panel.parentNode.insertBefore(tag, panel.nextSibling);
        tag.addEventListener("mousemove", function (e) {
          var r = tag.getBoundingClientRect();
          tag.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100) + "%");
          tag.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100) + "%");
        });
      }
      tag.hidden = false;
    }
    renderTag();
    setInterval(renderTag, 3000);
  }

  /* ---- contact form: reasons set the topic, mailto to our inbox ----
     Delegated on document, NOT bound to the form element: the React
     islands StaticPage re-render replaces <main> after this script runs,
     which silently dropped the form listener — submit fell through to a
     native GET reload and the message was lost (Αλέξανδρος, 2026-12-15).
     Delegation survives the re-render. */
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".v11-reason[data-topic]");
    if (!b) return;
    document.querySelectorAll(".v11-reason").forEach(function (x) { x.classList.remove("on"); });
    b.classList.add("on");
    var topic = document.getElementById("v11Topic");
    if (topic) topic.value = b.dataset.topic;
    var form = document.getElementById("v11ContactForm");
    if (form) form.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  document.addEventListener("submit", function (e) {
    if (!e.target || e.target.id !== "v11ContactForm") return;
    e.preventDefault();
    var name = document.getElementById("v11Name").value.trim();
    var email = document.getElementById("v11Email").value.trim();
    var topic = document.getElementById("v11Topic").value;
    var msg = document.getElementById("v11Msg").value.trim();
    var body = msg + "\n\n— " + name + " (" + email + ")";
    var subject = "[Nepsis] " + topic;
    var to = "nepsis.corp@gmail.com";
    var enc = encodeURIComponent;
    /* Chooser (Αλέξανδρος, 2026-12-15): visitor picks where to send —
       Gmail, Outlook, or the mail app on their device (iPhone Mail etc).
       Each opens compose there with to/subject/body ready; sending is
       completed there, nothing is sent from this page. */
    var links = [
      { id: "gmail", label: t("Gmail", "Gmail"),
        sub: t("Ανοίγει το Gmail έτοιμο", "Opens Gmail ready to send"),
        href: "https://mail.google.com/mail/?view=cm&fs=1&to=" + enc(to) +
          "&su=" + enc(subject) + "&body=" + enc(body), blank: true },
      { id: "outlook", label: t("Outlook", "Outlook"),
        sub: t("Ανοίγει το Outlook έτοιμο", "Opens Outlook ready to send"),
        href: "https://outlook.live.com/mail/0/deeplink/compose?to=" + enc(to) +
          "&subject=" + enc(subject) + "&body=" + enc(body), blank: true },
      { id: "app", label: t("Εφαρμογή email", "Email app"),
        sub: t("iPhone Mail ή ό,τι έχεις συνδέσει", "iPhone Mail or whatever you use"),
        href: "mailto:" + to + "?subject=" + enc(subject) + "&body=" + enc(body), blank: false }
    ];
    /* One button opens a sheet/window to choose where to send, like
       everywhere (Αλέξανδρος, 2026-12-15): bottom sheet on mobile,
       centred window on desktop. Appended to <body>, outside the
       islands re-rendered <main>. */
    var old = document.querySelector(".v11-send-overlay");
    if (old) old.remove();
    var status = document.getElementById("v11ContactStatus");
    if (status) status.hidden = true;
    var submitBtn = e.target.querySelector("button[type=submit]");
    var prevOverflow = document.body.style.overflow;
    var overlay = document.createElement("div");
    overlay.className = "v11-send-overlay";
    var sheet = document.createElement("div");
    sheet.className = "v11-send-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-labelledby", "v11SendTitle");
    var handle = document.createElement("span");
    handle.className = "v11-send-handle"; handle.setAttribute("aria-hidden", "true");
    sheet.appendChild(handle);
    var head = document.createElement("div"); head.className = "v11-send-head";
    var title = document.createElement("h2"); title.id = "v11SendTitle";
    title.textContent = t("Στείλε με", "Send with");
    var closeBtn = document.createElement("button");
    closeBtn.type = "button"; closeBtn.className = "v11-send-close";
    closeBtn.setAttribute("aria-label", t("Κλείσιμο", "Close"));
    closeBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    head.appendChild(title); head.appendChild(closeBtn); sheet.appendChild(head);
    var sub = document.createElement("p"); sub.className = "v11-send-sub";
    sub.textContent = t(
      "Το μήνυμά σου ανοίγει έτοιμο εκεί — πάτα «Αποστολή» εκεί για να φύγει.",
      "Your message opens ready there — press Send there to send it.");
    sheet.appendChild(sub);
    var icons = {
      gmail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
      outlook: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
      app: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
      copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
      chevron: '<path d="m9 18 6-6-6-6"/>'
    };
    function svg(paths, size) {
      return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size +
        '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
    }
    function row(icon, label, subText) {
      var tx = document.createElement("span"); tx.className = "v11-send-row-text";
      var strong = document.createElement("strong"); strong.textContent = label;
      var small = document.createElement("small"); small.textContent = subText;
      tx.appendChild(strong); tx.appendChild(small);
      var ic = document.createElement("span"); ic.className = "v11-send-row-icon";
      ic.innerHTML = svg(icons[icon], 22);
      var chev = document.createElement("span"); chev.className = "v11-send-row-chevron";
      chev.innerHTML = svg(icons.chevron, 20);
      return [ic, tx, chev];
    }
    links.forEach(function (l) {
      var a = document.createElement("a");
      a.href = l.href;
      a.className = "v11-contact-choice v11-contact-choice--" + l.id;
      a.dataset.choice = l.id;
      if (l.blank) { a.target = "_blank"; a.rel = "noopener"; }
      row(l.id, l.label, l.sub).forEach(function (n) { a.appendChild(n); });
      sheet.appendChild(a);
    });
    var copy = document.createElement("button");
    copy.type = "button";
    copy.className = "v11-contact-choice v11-contact-copy";
    row("copy", t("Αντιγραφή μηνύματος", "Copy message"),
        t("Επικόλλησέ το όπου θες", "Paste it anywhere"))
      .forEach(function (n) { copy.appendChild(n); });
    copy.addEventListener("click", function () {
      var done = function () {
        copy.querySelector("strong").textContent = t("Αντιγράφηκε", "Copied");
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(body).then(done).catch(function () {});
      }
    });
    sheet.appendChild(copy);
    var cancel = document.createElement("button");
    cancel.type = "button"; cancel.className = "v11-send-cancel";
    cancel.textContent = t("Ακύρωση", "Cancel");
    sheet.appendChild(cancel);
    overlay.appendChild(sheet);
    document.body.appendChild(overlay);
    document.body.style.overflow = "hidden";
    document.body.classList.add("v11-send-open");
    function closeSheet() {
      overlay.classList.add("is-closing");
      document.removeEventListener("keydown", onKey, true);
      setTimeout(function () {
        overlay.remove();
        document.body.style.overflow = prevOverflow;
        document.body.classList.remove("v11-send-open");
        if (submitBtn) submitBtn.focus();
      }, 180);
    }
    function onKey(ev) {
      if (ev.key === "Escape") { ev.preventDefault(); closeSheet(); return; }
      if (ev.key !== "Tab") return;
      var f = sheet.querySelectorAll("a[href], button:not([disabled])");
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
    closeBtn.addEventListener("click", closeSheet);
    cancel.addEventListener("click", closeSheet);
    overlay.addEventListener("click", function (ev) { if (ev.target === overlay) closeSheet(); });
    document.addEventListener("keydown", onKey, true);
    requestAnimationFrame(function () {
      overlay.classList.add("is-open");
      var firstChoice = sheet.querySelector("a[data-choice=gmail]");
      if (firstChoice) firstChoice.focus();
    });
  });
})();

/* Retention cue (Αλέξανδρος 2026-12-17): if yesterday's session booked a
   tomorrow 10', the home page greets the return with that one next step.
   No streak, no guilt if the day passed — the plan simply stays open. */
(function () {
  try {
    var raw = localStorage.getItem("nepsis-tomorrow-plan");
    if (!raw) return;
    var plan = JSON.parse(raw);
    var lead = document.querySelector(".wh-lead");
    var cta = document.querySelector(".wh-cta .wh-btn span");
    if (!lead || !cta || !plan.date) return;
    var now = new Date();
    var today = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
    var en = document.documentElement.lang === "en";
    if (plan.date <= today) {
      lead.textContent = en ? "Your 10 minutes are waiting. One first step." : "Τα 10′ σου σε περιμένουν. Ένα πρώτο βήμα.";
      cta.textContent = en ? "Start my 10 minutes" : "Ξεκίνα τα 10′ σου";
    } else {
      lead.textContent = en ? "Tomorrow after coffee: 10 minutes. Today, whatever you like." : "Αύριο μετά τον καφέ: 10′. Σήμερα, ό,τι θες.";
    }
  } catch (e) {}
})();
