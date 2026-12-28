/* Nepsis i18n runtime.
   Languages: el, en, es, it, fr, de, pt.
   Static copy lives in data-el/data-en attributes; other languages come from
   assets/i18n/<lang>.json dictionaries keyed by the English string, with an
   el->en bridge (assets/i18n/el-en.json) so dynamic Greek UI strings rendered
   by page scripts are translated too. Missing keys fall back to English. */
(function () {
  "use strict";
  var LANGS = ["el", "en", "es", "it", "fr", "de", "pt"];
  var LABELS = { el: "Ελληνικά", en: "English", es: "Español", it: "Italiano", fr: "Français", de: "Deutsch", pt: "Português" };
  var LOCALES = { el: "el-GR", en: "en-GB", es: "es-ES", it: "it-IT", fr: "fr-FR", de: "de-DE", pt: "pt-PT" };
  var CHANGE = { el: "αλλαγή γλώσσας", en: "change language", es: "cambiar idioma", it: "cambia lingua", fr: "changer de langue", de: "Sprache ändern", pt: "mudar de idioma" };
  var KEY = "nepsis-lang";

  function supported(code) {
    if (!code) return null;
    var base = String(code).toLowerCase().split("-")[0];
    return LANGS.indexOf(base) >= 0 ? base : null;
  }
  function detect() {
    try {
      var q = supported(new URLSearchParams(location.search).get("lang"));
      if (q) return q;
      var stored = supported(localStorage.getItem(KEY));
      if (stored) return stored;
    } catch (e) {}
    var prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (var i = 0; i < prefs.length; i++) {
      var hit = supported(prefs[i]);
      if (hit) return hit;
    }
    return "en";
  }

  var lang = detect();
  try { localStorage.setItem(KEY, lang); } catch (e) {}
  document.documentElement.lang = lang;
  document.documentElement.setAttribute("data-i18n", lang);

  var dict = null;      // en -> translation
  var elEn = null;      // el -> en bridge
  var readyResolve;
  var ready = new Promise(function (res) { readyResolve = res; });

  /* One dictionary entry covers a sentence with any numbers in it: "Stage $1", "Every @1 of study" ($ is a number,
     @ a length of time). Dates take their month from the browser, and "a · b" is translated piece by piece. */
  var LENGTH = /(\d+)h (\d+)m\b|(\d+) (hours?|minutes?)\b/g;
  var MONTH = /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g;
  function template(en, find, sign, each) {
    var values = [];
    var key = en.replace(find, function (whole) { values.push(each ? lookup(whole) || whole : whole); return sign + values.length; });
    return values.length && dict[key] ? dict[key].replace(/[$@](\d)/g, function (_, n) { return values[n - 1]; }) : null;
  }
  function month(name) {
    var at = new Date(name.slice(0, 3) + " 1, 2026");
    return new Intl.DateTimeFormat(LOCALES[lang], { month: name.length > 3 ? "long" : "short" }).format(at);
  }
  function lookup(en) {
    if (dict[en]) return dict[en];
    if (!/[A-Za-z]{3}|\d/.test(en)) return null;
    var hit = template(en, /[+-]?\d+/g, "$") || template(en, LENGTH, "@", true);
    if (hit) return hit;
    if (en.search(MONTH) >= 0 && !/[A-Za-z]/.test(en.replace(MONTH, ""))) return en.replace(MONTH, month);
    if (en.indexOf(" · ") > 0) {
      var parts = en.split(" · ").map(function (part) { return lookup(part) || (/[A-Za-z]{3}/.test(part) ? null : part); });
      if (parts.indexOf(null) < 0) return parts.join(" · ");
    }
    return null;
  }
  function t(en) {
    if (lang === "en" || !dict) return en;
    if (lang === "el") {
      // Reverse lookup is only needed for strings authored in English in JS.
      return en;
    }
    return lookup(en) || en;
  }
  var PATTERNS = [
    [/^(\d+) από (\d+) συνήθειες ολοκληρωμένες σήμερα\.$/, "$1 of $2 habits completed today."],
    [/^Επίπεδο (\d+)$/, "Level $1"],
    [/^(\d+) \/ (\d+) λεπτά$/, "$1 / $2 minutes"],
    [/^(\d+) \/ (\d+) ημέρες$/, "$1 / $2 days"],
    [/^Στόχος: ολοκλήρωσε στάδιο (\d+) λεπτών ή περισσότερο σήμερα\.$/, "Goal: complete a stage of $1 minutes or more today."],
    [/^Στόχος: εξάσκηση σε (\d+) διαφορετικές ημέρες\.$/, "Goal: practise on $1 different days."],
    [/^Στόχος: εξασκήσου σε (\d+) διαφορετικές ημέρες αυτόν τον μήνα\.$/, "Goal: practise on $1 different days this month."],
    [/^Οι στόχοι προσαρμόζονται στο επίπεδό σου · Επίπεδο (\d+)$/, "Goals adapt to your level · Level $1"],
    [/^Σε σχέση με τις ίδιες ημέρες της προηγούμενης εβδομάδας: ([+-]?\d+) λεπτά · ίδιος χρόνος\.$/, "Compared with the same days last week: $1 minutes · same time."],
    [/^Σε σχέση με τις ίδιες ημέρες της προηγούμενης εβδομάδας: ([+-]?\d+) λεπτά\.$/, "Compared with the same days last week: $1 minutes."],
    [/^Σε σχέση με τις ίδιες ημέρες του προηγούμενου μήνα: ([+-]?\d+) λεπτά\.$/, "Compared with the same days last month: $1 minutes."]
  ];
  var MONTHS = { "Ιανουάριος":"January","Φεβρουάριος":"February","Μάρτιος":"March","Απρίλιος":"April","Μάιος":"May","Ιούνιος":"June","Ιούλιος":"July","Αύγουστος":"August","Σεπτέμβριος":"September","Οκτώβριος":"October","Νοέμβριος":"November","Δεκέμβριος":"December",
    "Ιαν":"Jan","Φεβ":"Feb","Μαρ":"Mar","Απρ":"Apr","Μαΐ":"May","Ιουν":"Jun","Ιουλ":"Jul","Αυγ":"Aug","Σεπ":"Sep","Οκτ":"Oct","Νοε":"Nov","Δεκ":"Dec" };
  function bridgeString(trimmed) {
    if (elEn && elEn[trimmed]) return elEn[trimmed];
    for (var i = 0; i < PATTERNS.length; i++) {
      if (PATTERNS[i][0].test(trimmed)) return trimmed.replace(PATTERNS[i][0], PATTERNS[i][1]);
    }
    var m = trimmed.match(/^(.+?) (\d{4})$/);
    if (m && MONTHS[m[1]]) return MONTHS[m[1]] + " " + m[2];
    m = trimmed.match(/^(\d+) (\S+) – (\d+) (\S+)$/);
    if (m && MONTHS[m[2]] && MONTHS[m[4]]) return m[1] + " " + MONTHS[m[2]] + " – " + m[3] + " " + MONTHS[m[4]];
    return null;
  }
  function translateString(s) {
    if (lang === "el" || !s) return s;
    var trimmed = s.trim();
    if (!trimmed) return s;
    var en = bridgeString(trimmed);
    if (lang === "en") return en ? s.replace(trimmed, en) : s;
    if (!dict) return s;
    var hit = lookup(trimmed) || (en && lookup(en)) || en;
    if (!hit) return s;
    return s.replace(trimmed, hit);
  }

  function basePath() {
    var script = document.querySelector('script[src*="assets/js/i18n.js"]');
    if (script) return script.getAttribute("src").replace(/assets\/js\/i18n\.js.*$/, "");
    return "";
  }

  function translateElement(el) {
    if (!el || el.nodeType !== 1) return;
    if (el.hasAttribute && el.hasAttribute("data-en")) {
      var en = el.getAttribute("data-en");
      var value = lang === "el" ? el.getAttribute("data-el") : (dict && dict[en]) || en;
      if (value != null && el.innerHTML !== value) el.innerHTML = value;
    }
    if (el.hasAttribute && el.hasAttribute("data-placeholder-en")) {
      var pen = el.getAttribute("data-placeholder-en");
      el.placeholder = lang === "el" ? el.getAttribute("data-placeholder-el") : (dict && dict[pen]) || pen;
    }
    if (el.hasAttribute && el.hasAttribute("data-aria-en")) {
      var aen = el.getAttribute("data-aria-en");
      el.setAttribute("aria-label", lang === "el" ? el.getAttribute("data-aria-el") : (dict && dict[aen]) || aen);
    }
    ["aria-label", "title", "placeholder"].forEach(function (attr) {
      if (el.hasAttribute && el.hasAttribute(attr) && !el.hasAttribute("data-aria-en")) {
        var cur = el.getAttribute(attr);
        var next = translateString(cur);
        if (next !== cur) el.setAttribute(attr, next);
      }
    });
  }

  var written = new WeakMap();
  function translateTree(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      var parent = root.parentElement;
      if (parent && /^(SCRIPT|STYLE|TEXTAREA)$/.test(parent.tagName)) return;
      // What this wrote itself is finished: "Mar" for Tuesday is not March.
      if (written.get(root) === root.nodeValue) return;
      var next = translateString(root.nodeValue);
      if (next !== root.nodeValue) { written.set(root, next); root.nodeValue = next; }
      return;
    }
    if (root.nodeType !== 1) return;
    translateElement(root);
    root.querySelectorAll("[data-en],[data-placeholder-en],[data-aria-en]").forEach(translateElement);
    if (lang !== "el") {
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      var nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach(function (n) { translateTree(n); });
      root.querySelectorAll("[aria-label],[title],[placeholder]").forEach(translateElement);
    }
  }

  function applyAll() {
    translateTree(document.body);
    var title = document.querySelector("title");
    if (title && title.hasAttribute("data-en")) {
      var en = title.getAttribute("data-en");
      document.title = lang === "el" ? title.getAttribute("data-el") : (dict && dict[en]) || en;
    }
    document.querySelectorAll('meta[name="description"],meta[property="og:description"],meta[name="twitter:description"]').forEach(function (m) {
      var cur = m.getAttribute("content");
      var next = translateString(cur);
      if (next !== cur) m.setAttribute("content", next);
    });
    var ogLocale = document.querySelector('meta[property="og:locale"]');
    if (ogLocale) ogLocale.setAttribute("content", LOCALES[lang].replace("-", "_"));
  }

  function setLang(next) {
    next = supported(next) || "en";
    try { localStorage.setItem(KEY, next); } catch (e) {}
    var url = new URL(location.href);
    url.searchParams.set("lang", next);
    url.hash = location.hash;
    location.href = url.toString();
  }

  function buildSelector() {
    // One language button only (the first group in the header); any other
    // legacy EL/EN groups (e.g. inside the old drawer) are removed so the
    // header never shows two language boxes. Tapping it opens our own
    // small dropdown under the button, native names — never native select.
    var groups = document.querySelectorAll(".home-nav__lang,.language-switch,.lang,.drawer-lang,.coach-lang");
    var host = null;
    groups.forEach(function (group) {
      if (!host && !group.closest("#drawer,.drawer")) host = group;
      else if (group !== host) group.remove();
    });
    if (!host) {
      var header = document.querySelector("header .top-actions,header .head-right,header .headright,header .controls,header .top-actions,header .site-header__actions,header .coach-controls,header .top-in,header .top,header");
      if (!header) return;
      host = document.createElement("div");
      host.className = "language-switch";
      header.appendChild(host);
    }
    if (host.querySelector(".nepsis-lang-btn")) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nepsis-lang-select nepsis-lang-btn";
    var code = lang === "el" ? "ΕΛ" : lang.toUpperCase(), name = code + ", " + LABELS[lang] + ", " + CHANGE[lang];
    btn.setAttribute("aria-label", name);
    btn.setAttribute("aria-haspopup", "menu");
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = "<span>" + code + '</span><span class="nepsis-lang-chev" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span>';
    host.innerHTML = "";
    host.appendChild(btn);

    var bg = document.createElement("div");
    bg.className = "nepsis-lang-bg";
    bg.hidden = true;
    var sheet = document.createElement("div");
    sheet.className = "nepsis-lang-sheet";
    sheet.setAttribute("role", "menu");
    sheet.setAttribute("aria-label", name);
    sheet.hidden = true;
    sheet.innerHTML = '<div class="nepsis-lang-list">' + LANGS.map(function (code) {
        return '<button type="button" class="nepsis-lang-option' + (code === lang ? " is-current" : "") +
          '" data-lang-option="' + code + '" lang="' + code + '"><span>' + LABELS[code] + "</span>" +
          (code === lang ? '<span class="nepsis-lang-check" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m4 12.5 5 5L20 6.5"/></svg></span>' : "") + "</button>";
      }).join("") + "</div>";
    document.body.append(bg, sheet);
    function positionSheet() {
      var r = btn.getBoundingClientRect();
      var w = Math.min(184, window.innerWidth - 16);
      sheet.style.width = w + "px";
      sheet.style.top = (r.bottom + 8) + "px";
      sheet.style.left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)) + "px";
    }
    function setOpen(open) {
      if (open) positionSheet();
      sheet.hidden = !open;
      bg.hidden = !open;
      requestAnimationFrame(function () {
        sheet.classList.toggle("open", open);
        bg.classList.toggle("open", open);
      });
      btn.setAttribute("aria-expanded", String(open));
      if (open) {
        var cur = sheet.querySelector(".is-current");
        if (cur) cur.focus();
      }
    }
    btn.addEventListener("click", function () { setOpen(sheet.hidden); });
    bg.addEventListener("click", function () { setOpen(false); });
    sheet.querySelectorAll("[data-lang-option]").forEach(function (opt) {
      opt.addEventListener("click", function () {
        setLang(opt.dataset.langOption);
      });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !sheet.hidden) { setOpen(false); btn.focus(); }
    });
    window.addEventListener("resize", function () { if (!sheet.hidden) positionSheet(); });
    window.addEventListener("scroll", function () { if (!sheet.hidden) positionSheet(); }, true);
  }

  // Intercept legacy EL/EN toggle clicks so they route through the same store.
  document.addEventListener("click", function (event) {
    var btn = event.target.closest && event.target.closest("[data-lang]");
    if (!btn || btn.tagName === "SELECT") return;
    var code = supported(btn.dataset.lang);
    if (!code) return;
    event.preventDefault();
    event.stopPropagation();
    if (code !== lang) setLang(code);
  }, true);

  function init() {
    buildSelector();
    // Authored el/en copy is applied at once; other languages refine it when their dictionary lands.
    applyAll();
    if (lang === "el") { readyResolve(lang); return; }
    var base = basePath();
    Promise.all([
      lang === "en" ? Promise.resolve({}) : fetch(base + "assets/i18n/" + lang + ".json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }),
      fetch(base + "assets/i18n/el-en.json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    ]).then(function (parts) {
      dict = parts[0] || {};
      elEn = parts[1] || {};
      applyAll();
      var observer = new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
          m.addedNodes.forEach(function (n) { translateTree(n); });
          if (m.type === "characterData") translateTree(m.target);
        });
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
      readyResolve(lang);
    });
  }

  window.NepsisI18n = {
    lang: lang,
    langs: LANGS.slice(),
    labels: LABELS,
    locale: LOCALES[lang],
    speechLang: LOCALES[lang],
    t: t,
    translate: translateString,
    setLang: setLang,
    ready: ready,
    apply: applyAll
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
