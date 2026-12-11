(() => {
  const LANG_KEY = "nepsis-lang";
  const THEME_KEY = "nepsis-theme";

  const SUPPORTED = ["el", "en", "es", "it", "fr", "de", "pt"];
  function resolveLang() {
    try {
      const query = new URLSearchParams(location.search).get("lang");
      if (SUPPORTED.includes(query)) return query;
      const stored = localStorage.getItem(LANG_KEY);
      if (SUPPORTED.includes(stored)) return stored;
    } catch (_) {}
    const prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (const pref of prefs) {
      const base = String(pref || "").toLowerCase().split("-")[0];
      if (SUPPORTED.includes(base)) return base;
    }
    return "en";
  }

  function applyPageLanguage(lang) {
    const next = SUPPORTED.includes(lang) ? lang : "en";
    const ui = next === "el" ? "el" : "en";
    document.documentElement.lang = next;
    try { localStorage.setItem(LANG_KEY, next); } catch (_) {}
    document.querySelectorAll("[data-el][data-en]").forEach((el) => {
      const value = ui === "en" ? el.dataset.en : el.dataset.el;
      if (value == null) return;
      if (el.innerHTML !== value) el.innerHTML = value;
    });
    document.querySelectorAll("[data-placeholder-el][data-placeholder-en]").forEach((el) => {
      el.placeholder = ui === "en" ? el.dataset.placeholderEn : el.dataset.placeholderEl;
    });
    const title = document.querySelector("title");
    if (title && title.dataset.el && title.dataset.en) {
      document.title = ui === "en" ? title.dataset.en : title.dataset.el;
    }
    document.querySelectorAll("[data-lang]").forEach((button) => {
      button.classList.toggle("active", button.dataset.lang === next);
    });
    document.documentElement.setAttribute("data-i18n", next);
  }

  function currentLang() {
    return SUPPORTED.includes(document.documentElement.lang) ? document.documentElement.lang : "en";
  }

  function forceLightTheme() {
    document.documentElement.setAttribute("data-theme", "light");
    document.documentElement.style.colorScheme = "light";
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.setAttribute("content", "#ffffff");
    });
    // Site is light-only: drop any legacy dark/system preference and remove toggles.
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (stored && stored !== "light") localStorage.setItem(THEME_KEY, "light");
    } catch (_) {}
    document.querySelectorAll(".theme-toggle").forEach((button) => button.remove());
  }

  // Stored choice, then browser language. Same rule as the homepage boot script.
  document.querySelectorAll("[data-lang]").forEach((button) => {
    button.addEventListener("click", () => applyPageLanguage(button.dataset.lang));
  });
  applyPageLanguage(resolveLang());

  forceLightTheme();

  window.NepsisTheme = {
    getPreference: () => "light",
    setPreference: () => {
      forceLightTheme();
      return "light";
    },
    resolve: () => "light",
    currentLang
  };
})();
