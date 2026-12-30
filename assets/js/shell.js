/* Nepsis shell: everything the header, menu and footer need on every page.
   Markup comes from scripts/build-shell.mjs; page logic lives in assets/js/pages/. */
(() => {
  "use strict";
  if (window.NepsisDock) return;
  const ROOT = new URL("../../", document.currentScript?.src || location.href);
  const greek = () => document.documentElement.lang === "el";
  const say = (el, en) => (greek() ? el : en);
  const $ = (id) => document.getElementById(id);
  const store = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode */ } }
  };

  /* ---- offline support and the "add to home screen" prompt, after the page is usable ---- */
  addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    window.__nepsisDeferredInstallPrompt = event;
  });
  const loadScript = (path) => new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL(path, ROOT).href;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  addEventListener("load", () => loadScript("assets/js/pwa-install.js").catch(() => {}));

  /* ---- the light on the walls follows the hour, also in a tab that stayed open ---- */
  addEventListener("visibilitychange", () => { if (!document.hidden) window.nepsisLight?.(); });

  /* ---- menu ---- */
  const menu = $("siteMenu"), toggle = $("menuBtn"), scrim = $("menuScrim"), search = $("menuSearch");
  const isOpen = () => menu.classList.contains("open");
  function setMenu(open) {
    if (!menu || open === isOpen()) return;
    menu.classList.toggle("open", open);
    scrim.classList.toggle("open", open);
    document.documentElement.classList.toggle("menu-open", open);
    menu.inert = !open;
    menu.setAttribute("aria-hidden", String(!open));
    toggle.setAttribute("aria-expanded", String(open));
    if (open) menu.querySelector("[data-menu-close]").focus({ preventScroll: true });
    else toggle.focus({ preventScroll: true });
  }
  if (menu && toggle) {
    toggle.addEventListener("click", () => setMenu(!isOpen()));
    scrim.addEventListener("click", () => setMenu(false));
    /* One group open at a time: the whole menu fits on the screen of a phone. */
    menu.querySelectorAll(".menu__group>summary").forEach((summary) => summary.addEventListener("click", () => {
      if (!search.value.trim()) menu.querySelectorAll(".menu__group[open]").forEach((group) => { if (group !== summary.parentElement) group.open = false; });
    }));
    menu.addEventListener("click", (event) => {
      if (event.target.closest("a, [data-menu-close], [data-open-sounds]")) setMenu(false);
    });
    document.addEventListener("keydown", (event) => {
      if (!isOpen()) return;
      if (event.key === "Escape") setMenu(false);
      if (event.key !== "Tab") return;
      const stops = [...menu.querySelectorAll("a, button, input, summary")].filter((n) => n.checkVisibility());
      const edge = event.shiftKey ? stops[0] : stops.at(-1);
      if (document.activeElement === edge) {
        event.preventDefault();
        (event.shiftKey ? stops.at(-1) : stops[0]).focus();
      }
    });
  }

  /* Filter the menu while typing. People look for the same page by other names. */
  const ALSO = {
    stages: "timer pomodoro χρονομετρο σταδια εστιαση διαβασμα practice stages",
    reset: "παυση ηρεμια αναπνοη breath pause calm", break: "διαλειμμα παιχνιδια games break",
    community: "study room δωματιο μελετης co-working φιλοι ομαδες", today: "συνδεση προφιλ λογαριασμος στοχοι σερι sign in account profile goals streak",
    exams: "φοιτητες μαθηματα πανεπιστημιο students university", coach: "bot πλανο ημερας plan", premium: "συνδρομη τιμη βιβλια price books",
    library: "αρθρα articles", tips: "αρθρα articles", contact: "email βοηθεια help", zone: "ζωνη κινητο phone zone"
  };
  const plain = (value) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  search?.addEventListener("input", () => {
    const words = plain(search.value.trim()).split(/\s+/).filter(Boolean);
    let hits = 0;
    menu.querySelectorAll(".menu__group").forEach((group) => {
      let shown = 0;
      /* searching opens every group; an empty field puts them back as they were */
      if (words.length && !group.dataset.was) group.dataset.was = group.open ? "open" : "shut";
      if (group.dataset.was) group.open = words.length > 0 || group.dataset.was === "open";
      if (!words.length) delete group.dataset.was;
      group.querySelectorAll("a").forEach((a) => {
        const text = plain(a.textContent + " " + a.innerHTML + " " + (ALSO[a.dataset.key] || ""));
        a.hidden = !words.every((w) => text.includes(w));
        if (!a.hidden) shown++;
      });
      group.hidden = !shown;
      hits += shown;
    });
    $("menuEmpty").hidden = hits > 0;
  });
  search?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && search.value.trim()) menu.querySelector(".menu__group a:not([hidden])")?.click();
  });

  /* Timers mark their section as running, so the menu shows where one is still counting. */
  const running = new Set();
  window.NepsisDock = {
    setRunning(key, on) {
      if (on) running.add(key); else running.delete(key);
      menu?.querySelector(`[data-key="${key}"]`)?.classList.toggle("is-running", !!on);
      toggle?.classList.toggle("has-running", running.size > 0);
    }
  };

  /* ---- back: the previous Nepsis page if there is one, otherwise home ---- */
  document.querySelector("[data-back]")?.addEventListener("click", (event) => {
    if (!document.referrer.startsWith(location.origin) || history.length < 2) return;
    event.preventDefault();
    history.back();
  });

  /* ---- account link on pages without their own sign-in panel ---- */
  const accountLink = document.querySelector("[data-account-link]");
  if (accountLink) {
    let signedIn = false;
    try {
      signedIn = Object.keys(localStorage).some((key) => /^sb-.*-auth-token$/.test(key) && /access_token/.test(localStorage.getItem(key) || ""));
    } catch { /* storage blocked */ }
    if (signedIn) {
      accountLink.dataset.el = "Προφίλ";
      accountLink.dataset.en = "Profile";
      accountLink.textContent = say("Προφίλ", "Profile");
    }
  }

  /* ---- focus sounds: the player loads the first time someone asks for it ---- */
  document.addEventListener("click", async (event) => {
    if (!event.target.closest?.("[data-open-sounds]")) return;
    if (!$("nepsisAmbientToggle")) await loadScript("assets/js/ambient-sounds.js").catch(() => {});
    $("nepsisAmbientToggle")?.click();
    $("nepsisAmbientClose")?.focus({ preventScroll: true });
  });

  /* ---- on a phone the footer is five drawers, like the menu; without this script it stays open ---- */
  if (matchMedia("(max-width:759px)").matches) document.querySelectorAll(".site-foot__groups>section").forEach((section) => {
    const drawer = document.createElement("details"), summary = document.createElement("summary");
    drawer.className = "foot-drawer";
    drawer.name = "site-foot";
    summary.append(section.firstElementChild);
    drawer.append(summary, ...section.children);
    section.replaceWith(drawer);
  });

  /* ---- a link to something inside a closed section opens that section ---- */
  function openHash() {
    let target = null;
    try { target = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { return; }
    if (!target) return;
    let closed = false;
    for (let d = target.closest("details"); d; d = d.parentElement?.closest("details")) {
      if (!d.open) closed = d.open = true;
    }
    if (closed) requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
  }
  addEventListener("hashchange", openHash);
  openHash();
})();
