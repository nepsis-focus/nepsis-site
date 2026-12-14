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

  /* ---- bottom pill + menu sheet (all pages) ---- */
  var MENU = [
    ["index.html", "🏠", t("Αρχική", "Home"), t("Ξεκίνα από εδώ", "Start here"), 1],
    ["practice.html#stageGrid", "⏱️", "Timer / Practice", t("Πρόθεση και συνεδρία", "Intention and session")],
    ["coach.html", "🎙️", "Coach", t("Πες τι έχεις μπροστά σου", "Say what is in front of you")],
    ["my-nepsis.html", "📈", t("Πρόοδος", "Progress"), t("Charts και σερί", "Charts and streak")],
    ["diary.html", "🗓️", t("Ημερολόγιο", "Diary"), t("Οι μέρες σου", "Your days")],
    ["library.html", "📖", t("Βιβλιοθήκη / Άρθρα", "Library / Articles"), t("Διάβασε ήρεμα", "Read calmly")],
    ["exams.html", "📚", t("Εξετάσεις", "Exams"), t("Πλάνο χωρίς πανικό", "A plan without panic")],
    ["community.html", "💬", t("Κοινότητα / Discord", "Community / Discord"), t("Μαζί με άλλους", "Together with others")],
    ["reset.html", "🌿", t("Μικρή παύση", "Short pause"), t("Ανάσα και επιστροφή", "Breathe and return")],
    ["break.html", "🎮", t("Το Διάλειμμα", "The Break"), t("10 μικρά παιχνίδια", "10 small games")],
    ["desktop.html", "🖥️", t("Χρονόμετρο Windows", "Windows timer"), t("Στη γραμμή εργασιών", "In the taskbar")],
    ["about.html", "☀️", t("Τι είναι το Nepsis", "What is Nepsis"), t("Η ιδέα πίσω από αυτό", "The idea behind it")],
    ["how.html", "🪜", t("Πώς δουλεύει", "How it works"), t("Στάδια και ρυθμός", "Stages and rhythm")],
    ["faq.html", "❓", t("Συχνές ερωτήσεις", "FAQ"), t("Απαντήσεις γρήγορα", "Quick answers")],
    ["research.html", "🔎", t("Έρευνα", "Research"), t("Τι λέει η επιστήμη", "What the science says")],
    ["premium.html", "✨", "Nepsis+", "€3.99 / €29.99", 1],
    ["my-nepsis.html#studentPortal", "🎓", t("Φοιτητές", "Students"), t("Ο χώρος σου", "Your space")],
    ["contact.html", "✉️", t("Επικοινωνία", "Contact"), "Get in touch"],
    ["privacy.html", "🔒", t("Απόρρητο", "Privacy"), ""],
    ["terms.html", "📄", t("Όροι χρήσης", "Terms"), ""]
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
  [["index.html", t("Αρχική", "Home"), "index"],
   ["practice.html#stageGrid", "Timer", "practice"],
   ["my-nepsis.html", t("Πρόοδος", "Progress"), "my-nepsis"],
   ["premium.html", "Nepsis+", "premium"]].forEach(function (item) {
    var a = document.createElement("a");
    a.href = url(item[0]);
    a.textContent = item[1];
    if (page === item[2]) a.setAttribute("aria-current", "page");
    pill.appendChild(a);
    pillItems.push(a);
  });
  var menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.id = "v11MenuBtn";
  menuBtn.innerHTML = '<span class="v11-menu-icon" aria-hidden="true">☰</span> ' + t("Μενού", "Menu");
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
      e.preventDefault();
      if (pillNavigating) return;
      pillNavigating = true;
      pressPillItem(a);
      var go = function () { location.href = a.href; };
      if (pillReducedMotion.matches) go();
      else setTimeout(go, 320);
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
  var grid = MENU.map(function (m) {
    return '<a class="v11-menuitem' + (m[4] ? " hot" : "") + '" href="' + url(m[0]) + '">' +
      '<span class="ic" aria-hidden="true">' + m[1] + "</span><strong>" + m[2] + "</strong>" +
      (m[3] ? "<small>" + m[3] + "</small>" : "") + "</a>";
  }).join("");
  sheet.innerHTML =
    '<div class="v11-sheet__head"><div><h3>' + t("Όλο το Nepsis", "All of Nepsis") + "</h3>" +
    '<p class="v11-sub">' + t("Όλες οι σελίδες, από ένα σημείο.", "Every page, from one place.") + "</p></div>" +
    '<button type="button" class="v11-close" aria-label="' + t("Κλείσιμο", "Close") + '">✕</button></div>' +
    '<div class="v11-menugrid">' + grid +
    '<button type="button" class="v11-menuitem" id="v11Music"><span class="ic" aria-hidden="true">🎵</span><strong>' +
    t("Μουσική / ήχοι", "Music / sounds") + "</strong><small>" + t("Διακριτικά, από εδώ", "Discreetly, from here") + "</small></button>" +
    '<button type="button" class="v11-menuitem" id="v11CoachChat"><span class="ic" aria-hidden="true">💬</span><strong>AI Coach chat</strong><small>' +
    t("Ρώτα κάτι γρήγορα", "Ask something quickly") + "</small></button></div>";
  document.body.append(bg, sheet, pill);
  movePillIndicator(currentPillItem, true);

  function setMenu(open) {
    sheet.hidden = !open;
    // Synchronous open: the sheet content is visible immediately, never an
    // empty shell waiting on an animation frame.
    sheet.classList.toggle("open", open);
    var menuIcon = menuBtn.querySelector('.v11-menu-icon');
    if (menuIcon) {
      menuIcon.textContent = open ? '✕' : '☰';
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
    build.textContent = "Nepsis v89";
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
        tag.innerHTML = "<strong>" + name + '</strong><br><span class="tag">' + handle + "</span>" +
          "<p>" + t("Το profile tag σου, τώρα που συνδέθηκες.", "Your profile tag, now that you are signed in.") + "</p>";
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

  /* ---- contact form: reasons set the topic, mailto to our inbox ---- */
  var form = document.getElementById("v11ContactForm");
  if (form) {
    document.querySelectorAll(".v11-reason[data-topic]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll(".v11-reason").forEach(function (x) { x.classList.remove("on"); });
        b.classList.add("on");
        var topic = document.getElementById("v11Topic");
        if (topic) topic.value = b.dataset.topic;
        form.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("v11Name").value.trim();
      var email = document.getElementById("v11Email").value.trim();
      var topic = document.getElementById("v11Topic").value;
      var msg = document.getElementById("v11Msg").value.trim();
      location.href = "mailto:nepsis.corp@gmail.com?subject=" +
        encodeURIComponent("[Nepsis] " + topic) + "&body=" +
        encodeURIComponent(msg + "\n\n— " + name + " (" + email + ")");
    });
  }
})();
