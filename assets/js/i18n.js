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

  function t(en) {
    if (lang === "en" || !dict) return en;
    if (lang === "el") {
      // Reverse lookup is only needed for strings authored in English in JS.
      return en;
    }
    return dict[en] || en;
  }
  function translateString(s) {
    if (!dict || lang === "el" || lang === "en" || !s) return s;
    var trimmed = s.trim();
    if (!trimmed) return s;
    var hit = dict[trimmed];
    if (!hit && elEn && elEn[trimmed]) hit = dict[elEn[trimmed]];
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

  function translateTree(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      var parent = root.parentElement;
      if (parent && /^(SCRIPT|STYLE|TEXTAREA)$/.test(parent.tagName)) return;
      var next = translateString(root.nodeValue);
      if (next !== root.nodeValue) root.nodeValue = next;
      return;
    }
    if (root.nodeType !== 1) return;
    translateElement(root);
    root.querySelectorAll("[data-en],[data-placeholder-en],[data-aria-en]").forEach(translateElement);
    if (lang !== "el" && lang !== "en") {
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
    var groups = document.querySelectorAll(".home-nav__lang,.language-switch,.lang,.drawer-lang");
    var made = false;
    groups.forEach(function (group) {
      if (group.querySelector(".nepsis-lang-select")) { made = true; return; }
      var select = document.createElement("select");
      select.className = "nepsis-lang-select";
      select.setAttribute("aria-label", "Language");
      LANGS.forEach(function (code) {
        var opt = document.createElement("option");
        opt.value = code;
        opt.textContent = LABELS[code];
        if (code === lang) opt.selected = true;
        select.appendChild(opt);
      });
      select.addEventListener("change", function () { setLang(select.value); });
      group.innerHTML = "";
      group.appendChild(select);
      made = true;
    });
    if (!made) {
      var header = document.querySelector(".site-header__actions,header .actions,header");
      if (header) {
        var wrap = document.createElement("div");
        wrap.className = "language-switch";
        header.appendChild(wrap);
        buildSelector();
      }
    }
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
    if (lang === "el" || lang === "en") { readyResolve(lang); return; }
    var base = basePath();
    Promise.all([
      fetch(base + "assets/i18n/" + lang + ".json").then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }),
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
