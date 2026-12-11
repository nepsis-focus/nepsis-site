const SB_URL = "https://emhukqvetlhjgadgskbl.supabase.co";
const SB_KEY = "sb_publishable_sdWqagLvXYQsmveUrmmw9g_neLoRMCl";
const homepageSupabase = window.supabase && window.supabase.createClient && window.NepsisGoogleAuth
  ? window.supabase.createClient(SB_URL, SB_KEY, window.NepsisGoogleAuth.clientOptions())
  : null;
window.nepsisSupabaseClient = homepageSupabase;

(() => {
  "use strict";
  const root = document.documentElement;
  const drawer = document.getElementById("drawer");
  const menu = document.getElementById("menuBtn");
  const close = document.getElementById("closeBtn");
  const scrim = document.getElementById("scrim");
  const accountModal = document.getElementById("accModal");
  const accountScrim = document.getElementById("accScrim");
  const accountGoogle = document.getElementById("accGoogle");
  const accountClose = document.getElementById("accClose");
  const accountEntries = document.querySelectorAll("#drawerAccBtn, #accBtn");
  const LANG_KEY = "nepsis-lang";
  const PROGRESS_KEY = "nepsis-progress:guest";
  // The identity whose progress is shown: null is the guest record on this device, otherwise the
  // signed-in account. Set only from this device's Supabase session, never from another record.
  let activeUserId = null;
  const circumference = 2 * Math.PI * 108;
  let currentLang = ["el","en","es","it","fr","de","pt"].includes(root.lang) ? root.lang : "en";

  function setMenu(open) {
    if (!drawer || !menu) return;
    drawer.classList.toggle("open", open);
    document.body.classList.toggle("menu-open", open);
    scrim.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
    drawer.setAttribute("aria-hidden", String(!open));
    if (open) (close || drawer.querySelector("a"))?.focus();
  }
  menu?.addEventListener("click", () => {
    setAccount(false);
    setMenu(!drawer.classList.contains("open"));
  });
  document.addEventListener("nepsis:open-account", () => setAccount(true));
  close?.addEventListener("click", () => setMenu(false));
  scrim?.addEventListener("click", () => setMenu(false));
  drawer?.addEventListener("click", (event) => { if (event.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") setMenu(false); });
  function setAccount(open) {
    accountModal?.classList.toggle("open", open);
    accountModal?.setAttribute("aria-hidden", String(!open));
    accountScrim?.classList.toggle("open", open);
    accountScrim?.setAttribute("aria-hidden", String(!open));
    if (open) accountGoogle?.focus();
  }
  accountEntries.forEach((entry) => entry.addEventListener("click", (event) => { event.preventDefault(); setMenu(false); setAccount(true); }));
  accountClose?.addEventListener("click", () => setAccount(false));
  accountScrim?.addEventListener("click", () => setAccount(false));
  document.querySelectorAll("[data-header-signin]").forEach((el) => el.addEventListener("click", (event) => { event.preventDefault(); setAccount(true); }));
  accountModal?.addEventListener("click", (event) => { if (event.target === accountModal) setAccount(false); });
  accountGoogle?.addEventListener("click", () => {
    if (!homepageSupabase || !window.NepsisGoogleAuth) return;
    window.NepsisGoogleAuth.signIn({
      client: homepageSupabase,
      button: accountGoogle,
      lang: currentLang,
      redirectTo: window.location.origin + window.location.pathname,
      onMessage: (message) => { const node = document.getElementById("accMsg"); if (node) node.textContent = message || ""; },
      onError: () => { const node = document.getElementById("accMsg"); if (node) node.textContent = currentLang === "el" ? "Η σύνδεση δεν ολοκληρώθηκε. Δοκίμασε ξανά." : "Sign-in did not complete. Please try again."; }
    });
  });
  if (homepageSupabase && window.NepsisGoogleAuth) window.NepsisGoogleAuth.watchPopupCompletion(homepageSupabase);

  function applyLanguage(lang) {
    currentLang = ["el","en","es","it","fr","de","pt"].includes(lang) ? lang : "en";
    root.lang = currentLang;
    const uiLang = currentLang === "el" ? "el" : "en";
    try { localStorage.setItem(LANG_KEY, currentLang); } catch (error) {}
    document.querySelectorAll("[data-el]").forEach((node) => {
      const value = node.dataset[uiLang] || node.dataset.el;
      if (value == null) return;
      const rich = node.tagName === "H1" || node.tagName === "H2" || node.tagName === "H3" || node.tagName === "P";
      // Rewriting identical markup still moves the first screen, so leave it alone.
      if (rich) { if (node.innerHTML !== value) node.innerHTML = value; }
      else if (node.textContent !== value) node.textContent = value;
    });
    document.querySelectorAll("[data-lang]").forEach((button) => button.classList.toggle("active", button.dataset.lang === currentLang));
    root.setAttribute("data-i18n", currentLang);
    updateProgress();
  }
  document.querySelectorAll("[data-lang]").forEach((button) => button.addEventListener("click", () => applyLanguage(button.dataset.lang)));

  function dateKey(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  }
  function progressKey() {
    return activeUserId ? `nepsis-progress:user:${activeUserId}` : PROGRESS_KEY;
  }
  // Reads only the active identity's record. Records of other accounts or of the guest on this
  // device are never combined with it, so a shared device cannot show someone else's minutes.
  function readProgress() {
    try {
      const parsed = JSON.parse(localStorage.getItem(progressKey()) || "null");
      return parsed && parsed.days ? [parsed] : [];
    } catch (error) {
      return [];
    }
  }
  function continueKey() {
    return activeUserId ? `nepsis-continue:user:${activeUserId}` : "nepsis-continue:guest";
  }
  // The continue card reads only the active identity's record (same scoping as progress),
  // falling back to that identity's progress days for people who practised before this card.
  function lastSession() {
    try {
      const saved = JSON.parse(localStorage.getItem(continueKey()) || "null");
      if (saved && Number(saved.minutes) > 0 && saved.at) {
        return {
          minutes: Math.min(600, Math.round(Number(saved.minutes))),
          at: new Date(saved.at),
          intention: String(saved.intention || "").slice(0, 200),
          nextStep: String(saved.nextStep || "").slice(0, 160)
        };
      }
    } catch (error) {}
    const record = readProgress()[0];
    if (!record || !record.days) return null;
    const today = dateKey(new Date());
    const days = Object.keys(record.days).filter((day) => day <= today && Array.isArray(record.days[day]) && record.days[day].length).sort();
    if (!days.length) return null;
    const day = days[days.length - 1];
    const minutes = record.days[day].reduce((sum, value) => sum + (Number(value) || 0), 0);
    if (!minutes) return null;
    return { minutes, at: new Date(day + "T12:00:00"), intention: "", nextStep: "" };
  }
  function renderContinue() {
    const card = document.getElementById("continueToday");
    if (!card) return;
    const last = lastSession();
    if (!last || isNaN(last.at)) { card.hidden = true; return; }
    const el = currentLang === "el";
    let when = "";
    try { when = last.at.toLocaleDateString(el ? "el-GR" : "en-GB", { day: "numeric", month: "short" }); } catch (error) {}
    const lastNode = document.getElementById("continueLast");
    if (lastNode) {
      lastNode.textContent = (el
        ? "Τελευταία συνεδρία: " + last.minutes + " λεπτά"
        : "Last session: " + last.minutes + " minutes")
        + (when ? " · " + when : "")
        + (last.intention ? " · «" + last.intention + "»" : "");
    }
    const nextNode = document.getElementById("continueNext");
    if (nextNode) {
      nextNode.hidden = !last.nextStep;
      nextNode.textContent = last.nextStep ? (el ? "Επόμενο βήμα: " : "Next step: ") + last.nextStep : "";
    }
    card.hidden = false;
  }
  function todayMinutes() {
    const today = dateKey(new Date());
    const record = readProgress()[0];
    const day = record ? record.days[today] : null;
    return Array.isArray(day) ? day.reduce((sum, value) => sum + (Number(value) || 0), 0) : 0;
  }
  function setActiveUser(session) {
    const nextId = session && session.user && session.user.id ? session.user.id : null;
    if (nextId === activeUserId) return;
    activeUserId = nextId;
    updateProgress();
  }
  // Sign-out or an account switch changes the identity at once. A failed token refresh (no
  // SIGNED_OUT event) keeps the current identity and never clears or merges anything.
  if (homepageSupabase && homepageSupabase.auth && typeof homepageSupabase.auth.onAuthStateChange === "function") {
    homepageSupabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") setActiveUser(null);
      else if (session) setActiveUser(session);
    });
  }
  function updateProgress() {
    const minutes = todayMinutes();
    const ring = document.getElementById("todayRing");
    const today = document.getElementById("todayMinutes");
    const summary = document.getElementById("progressMinutes");
    const copy = document.getElementById("progressCopy");
    const progress = Math.min(minutes / 60, 1);
    if (today) today.textContent = String(minutes);
    if (summary) summary.textContent = String(minutes);
    if (ring) ring.style.strokeDashoffset = String(circumference * (1 - progress));
    if (copy) copy.innerHTML = currentLang === "el" ? (minutes ? "Σήμερα επέστρεψες στη συγκέντρωση." : "Κάθε μικρή προσπάθεια μετράει.") : (minutes ? "You returned to focus today." : "Every small effort counts.");
    renderContinue();
    const orbit = document.querySelector(".focus-orbit");
    if (orbit) orbit.setAttribute("aria-label", (orbit.dataset[`aria${currentLang === "el" ? "El" : "En"}`] || "").replace("{minutes}", minutes));
    if (minutes === 0 && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) orbit?.classList.add("is-idle");
  }
  window.addEventListener("storage", updateProgress);
  window.addEventListener("focus", updateProgress);
  updateProgress();

  const mobileCta = document.getElementById("mobileCta");
  const hero = document.querySelector(".hero");
  const footer = document.querySelector("footer");
  if (mobileCta && hero && "IntersectionObserver" in window) {
    let heroVisible = true;
    let footerVisible = false;
    const syncMobileCta = () => {
      mobileCta.classList.toggle("is-visible", !heroVisible && !footerVisible);
    };
    const heroObserver = new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      syncMobileCta();
    }, { threshold: 0.05 });
    heroObserver.observe(hero);
    if (footer) {
      const footerObserver = new IntersectionObserver(([entry]) => {
        footerVisible = entry.isIntersecting;
        syncMobileCta();
      }, { threshold: 0.01 });
      footerObserver.observe(footer);
    }
  }
  try { applyLanguage(localStorage.getItem(LANG_KEY) || "el"); } catch (error) { applyLanguage("el"); }
})();
