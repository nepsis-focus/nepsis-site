/* Shared menu polish for every page: back-to-home arrow and a cleaner menu.
   Loaded from here because this script is already on every page. */
(() => {
  const me = document.currentScript;
  if (!me || document.getElementById("nepsisNavPolishJs") || document.querySelector('script[src*="nav-polish.js"]')) return;
  // Pages link nav-polish.css in <head> (id nepsisNavPolish) so it applies before first paint;
  // inject it here only for a page that does not.
  if (!document.getElementById("nepsisNavPolish")) {
    const css = document.createElement("link");
    css.id = "nepsisNavPolish";
    css.rel = "stylesheet";
    css.href = new URL("../css/nav-polish.css", me.src).href;
    document.head.append(css);
  }
  const js = document.createElement("script");
  js.id = "nepsisNavPolishJs";
  js.src = new URL("nav-polish.js", me.src).href;
  document.body.append(js);
})();

(() => {
  // Menu links are resolved from the site root so pages in sub-folders (tips/) do not 404.
  const SITE_ROOT = new URL("../../", (document.currentScript && document.currentScript.src) || location.href);
  const links = [
    ["index.html", "Αρχή", "Start"], ["practice.html", "Εξάσκηση", "Practice"],
    ["my-nepsis.html", "Εγώ", "Me"], ["more.html", "Περισσότερα", "More"]
  ];
  let drawer = document.getElementById("drawer");
  let button = document.getElementById("menuBtn");
  const hadNativeMenu = !!(drawer && button);

  // Shared fallback only for pages that do not already have a menu.
  if (!hadNativeMenu) {
    if (!drawer) {
      const host = document.querySelector(".top-actions, .controls, .headright, header") || document.body;
      button = document.createElement("button");
      button.type = "button";
      button.id = "menuBtn";
      button.className = "nepsis-menu-button";
      button.setAttribute("aria-label", "Open menu");
      button.setAttribute("aria-expanded", "false");
      button.textContent = "☰";
      host.append(button);
      drawer = document.createElement("nav");
      drawer.id = "drawer";
      drawer.className = "nepsis-site-drawer";
      drawer.setAttribute("aria-label", "Site navigation");
      drawer.setAttribute("aria-hidden", "true");
      document.body.append(drawer);
    }
  }

  if (drawer && drawer.classList.contains("nepsis-site-drawer") && !drawer.querySelector(".nepsis-drawer-close")) {
    const close = document.createElement("button");
    close.type = "button";
    close.className = "nepsis-drawer-close";
    close.setAttribute("aria-label", document.documentElement.lang === "en" ? "Close" : "Κλείσιμο");
    close.textContent = "✕";
    drawer.prepend(close);
  }

  function linkKey(href) {
    try {
      const url = new URL(href, "https://nepsis.local/");
      const path = (url.pathname.split("/").pop() || "index.html");
      let hash = url.hash || "";
      if (hash === "#top") hash = "";
      // The stages page and its grid anchor are the same destination.
      if (path === "practice.html" && (hash === "" || hash === "#stageGrid")) hash = "";
      return path + hash;
    } catch (_) {
      return String(href || "");
    }
  }

  function applyLang(code) {
    const lang = ["el","en","es","it","fr","de","pt"].includes(code) ? code : "en";
    const ui = lang === "el" ? "el" : "en";
    document.documentElement.lang = lang;
    try { localStorage.setItem("nepsis-lang", lang); } catch (_) {}
    document.querySelectorAll("[data-el][data-en]").forEach((el) => {
      const next = ui === "en" ? el.dataset.en : el.dataset.el;
      if (next != null) el.innerHTML = next;
    });
    document.querySelectorAll("[data-placeholder-el][data-placeholder-en]").forEach((el) => {
      el.placeholder = ui === "en" ? el.dataset.placeholderEn : el.dataset.placeholderEl;
    });
    document.querySelectorAll("[data-lang]").forEach((button) => {
      button.classList.toggle("active", button.dataset.lang === lang);
    });
    const close = drawer && drawer.querySelector(".close, .nepsis-drawer-close");
    if (close) close.setAttribute("aria-label", ui === "en" ? "Close" : "Κλείσιμο");
  }

  if (drawer) {
    // Main menu is exactly 4 paths everywhere (Αλέξανδρος 2026-12-17).
    // Everything else lives on more.html + footer; nothing is deleted.
    drawer.querySelectorAll(".drawer__group, details.menu-group, a[href]").forEach((n) => n.remove());
    for (const [href, el, en] of links) {
      const a = document.createElement("a");
      a.href = new URL(href, SITE_ROOT).href;
      a.className = "drawer-link";
      a.dataset.el = el;
      a.dataset.en = en;
      a.textContent = document.documentElement.lang === "en" ? en : el;
      drawer.append(a);
    }
  }

  function ensureDrawerLang(target) {
    if (!target || target.querySelector("[data-lang], .lang, .language-switch")) return;
    const group = document.createElement("div");
    group.className = "lang drawer-lang";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", "Language");
    const current = document.documentElement.lang === "el" ? "el" : "en";
    [["el", "ΕΛ"], ["en", "EN"]].forEach(([code, label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.lang = code;
      button.textContent = label;
      if (code === current) button.classList.add("active");
      group.append(button);
    });
    group.addEventListener("click", (event) => {
      const button = event.target.closest("[data-lang]");
      if (!button) return;
      const code = button.dataset.lang;
      const outside = [...document.querySelectorAll(`[data-lang="${code}"]`)].find((el) => el !== button && !el.closest("#drawer"));
      if (outside) outside.click();
      else applyLang(code);
      document.querySelectorAll("[data-lang]").forEach((el) => el.classList.toggle("active", el.dataset.lang === code));
    });
    target.append(group);
  }
  ensureDrawerLang(drawer);

  function ensureDrawerSignIn(target) {
    if (!target || target.querySelector("#drawerAccBtn, [data-drawer-signin]")) return;
    const acc = document.getElementById("accBtn") || document.getElementById("accountBtn") || document.getElementById("communityAccountBtn");
    const a = document.createElement("a");
    a.href = acc ? "#" : new URL("my-nepsis.html", SITE_ROOT).href;
    a.id = "drawerAccBtn";
    a.className = "menu-home drawer-signin";
    a.dataset.drawerSignin = "1";
    a.dataset.el = "Σύνδεση";
    a.dataset.en = "Sign in";
    a.textContent = document.documentElement.lang === "en" ? "Sign in" : "Σύνδεση";
    a.addEventListener("click", event => {
      event.preventDefault();
      const openDrawer = target.classList.contains("open");
      if (openDrawer) {
        target.classList.remove("open");
        const scrimEl = document.getElementById("scrim");
        if (scrimEl) scrimEl.classList.remove("open");
        if (button) {
          button.classList.remove("open");
          button.setAttribute("aria-expanded", "false");
        }
        target.setAttribute("aria-hidden", "true");
        target.inert = true;
      }
      if (acc) acc.click(); else location.href = a.href;
    });
    const anchor = target.querySelector("a, details");
    if (anchor) target.insertBefore(a, anchor);
    else target.append(a);
  }
  ensureDrawerSignIn(drawer);

  if (!button || !drawer) return;
  const pageOpensMenu = [...document.scripts].some((script) =>
    /(?:about-1|faq-1|how-1|index-1|my-nepsis-1|practice-1|coach-nav|tip-1)\.js/.test(script.src || "")
  );
  if (!hadNativeMenu || !pageOpensMenu) {
    drawer.inert = true;
    let scrim = document.getElementById("scrim");
    if (!scrim) {
      scrim = document.createElement("button");
      scrim.type = "button";
      scrim.className = "nepsis-menu-scrim";
      scrim.setAttribute("aria-label", "Close menu");
      document.body.append(scrim);
    }
    const setOpen = open => {
      drawer.classList.toggle("open", open);
      scrim.classList.toggle("open", open);
      drawer.setAttribute("aria-hidden", String(!open));
      drawer.inert = !open;
      button.classList.toggle("open", open);
      button.setAttribute("aria-expanded", String(open));
      if (open) (drawer.querySelector(".nepsis-drawer-close, .close") || drawer.querySelector("a"))?.focus();
      else button.focus();
    };
    button.addEventListener("click", () => setOpen(!drawer.classList.contains("open")));
    scrim.addEventListener("click", () => setOpen(false));
    drawer.addEventListener("click", event => {
      if (event.target.closest("a") || event.target.closest(".nepsis-drawer-close, .close")) setOpen(false);
    });
    document.addEventListener("keydown", event => { if (event.key === "Escape" && drawer.classList.contains("open")) setOpen(false); });
  }
})();

/* Discord link in the shared footer social row (next to Instagram/TikTok/YouTube). */
(() => {
  const row = document.querySelector(".footer-social");
  if (!row || row.querySelector('a[href*="discord.gg"]')) return;
  const a = document.createElement("a");
  a.href = "https://discord.gg/aqcTJFuMac";
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.setAttribute("aria-label", "Discord");
  a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5h16v11H9l-5 4V5Z"/><circle cx="9" cy="10.5" r="1" fill="currentColor" stroke="none"/><circle cx="15" cy="10.5" r="1" fill="currentColor" stroke="none"/></svg><span>Discord</span>';
  row.append(a);
})();

/* Footer: contact, Telegram, Whop on every page (nav simplification). */
(() => {
  const row = document.querySelector(".footer-social");
  const foot = row || document.querySelector("footer");
  if (!foot) return;
  const root = new URL("../../", (document.currentScript && document.currentScript.src) || location.href);
  const add = (href, label, external) => {
    if (foot.querySelector('a[href*="' + href.replace(/^https?:\/\//, "") + '"]')) return;
    const a = document.createElement("a");
    a.href = external ? href : new URL(href, root).href;
    if (external) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
    a.setAttribute("aria-label", label);
    a.innerHTML = "<span>" + label + "</span>";
    foot.append(a);
  };
  add("contact.html", document.documentElement.lang === "en" ? "Contact" : "Επικοινωνία", false);
  add("https://t.me/nepsis_start_bot", "Telegram", true);
  add("https://whop.com/nepsis-focus", "Whop", true);
})();
