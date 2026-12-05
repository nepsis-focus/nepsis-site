(() => {
  const LANG_KEY = "nepsis-lang";
  const THEME_KEY = "nepsis-theme";

  function resolveLang() {
    try {
      const query = new URLSearchParams(location.search).get("lang");
      if (query === "en" || query === "el") return query;
      const stored = localStorage.getItem(LANG_KEY);
      if (stored === "en" || stored === "el") return stored;
    } catch (_) {}
    const browser = (navigator.languages && navigator.languages[0]) || navigator.language || "el";
    return /^el\b/i.test(browser) ? "el" : "en";
  }

  function applyPageLanguage(lang) {
    const next = lang === "en" ? "en" : "el";
    document.documentElement.lang = next;
    try { localStorage.setItem(LANG_KEY, next); } catch (_) {}
    document.querySelectorAll("[data-el][data-en]").forEach((el) => {
      const value = next === "en" ? el.dataset.en : el.dataset.el;
      if (value == null) return;
      if (el.innerHTML !== value) el.innerHTML = value;
    });
    document.querySelectorAll("[data-placeholder-el][data-placeholder-en]").forEach((el) => {
      el.placeholder = next === "en" ? el.dataset.placeholderEn : el.dataset.placeholderEl;
    });
    const title = document.querySelector("title");
    if (title && title.dataset.el && title.dataset.en) {
      document.title = next === "en" ? title.dataset.en : title.dataset.el;
    }
    document.querySelectorAll("[data-lang]").forEach((button) => {
      button.classList.toggle("active", button.dataset.lang === next);
    });
    document.documentElement.setAttribute("data-i18n", next);
  }

  function currentLang() {
    return document.documentElement.lang === "en" ? "en" : "el";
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
