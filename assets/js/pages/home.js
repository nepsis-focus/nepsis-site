/* Home: one tap on the dial starts the timer on practice; the sign-in panel; tomorrow's cue. */
const SB_URL = "https://emhukqvetlhjgadgskbl.supabase.co";
const SB_KEY = "sb_publishable_sdWqagLvXYQsmveUrmmw9g_neLoRMCl";
const homepageSupabase = window.supabase && window.supabase.createClient && window.NepsisGoogleAuth
  ? window.supabase.createClient(SB_URL, SB_KEY, window.NepsisGoogleAuth.clientOptions())
  : null;
window.nepsisSupabaseClient = homepageSupabase;

(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const greek = () => document.documentElement.lang === "el";
  const say = (el, en) => (greek() ? el : en);
  const translate = (en) => (window.NepsisI18n ? window.NepsisI18n.t(en) : en);
  const track = (name, props) => window.nepsisAnalytics?.track(name, props);

  /* ---- the dial: hovering or focusing previews the time, a tap starts it ---- */
  const arc = $("timeRingArc"), centre = $("timeRingCenter"), hint = $("timeRingHint");
  const showTime = (minutes) => {
    arc.style.strokeDashoffset = String(60 - minutes);
    centre.textContent = minutes ? minutes + "′" : "";
    hint.textContent = minutes ? say("πάτα και ξεκίνα", translate("tap to start")) : say(hint.dataset.el, translate(hint.dataset.en));
  };
  document.querySelectorAll(".time-choice").forEach((choice) => {
    const minutes = Number(choice.dataset.minutes);
    choice.addEventListener("pointerenter", () => showTime(minutes));
    choice.addEventListener("focus", () => showTime(minutes));
    choice.addEventListener("pointerleave", () => showTime(0));
    choice.addEventListener("blur", () => showTime(0));
    choice.addEventListener("click", (event) => {
      showTime(minutes);
      track("hero_cta_clicked", { section: "home", item_id: "phone_down" });
      track("duration_chosen", { section: "home", duration: minutes });
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      event.preventDefault();
      setTimeout(() => { location.href = choice.href; }, 260);
    });
  });

  /* ---- coming back: the next step kept at the end of a session, or the 10 minutes kept for today ----
     Only the record of whoever is signed in on this device is read, never another account's. */
  let activeUserId = null;
  const cue = $("homeCue"), cueText = cue.querySelector("span"), cueLink = cue.querySelector("a");
  function readJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (error) { return null; }
  }
  function renderCue() {
    const now = new Date();
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
    const last = readJson(activeUserId ? `nepsis-continue:user:${activeUserId}` : "nepsis-continue:guest");
    const step = last && last.nextStep ? String(last.nextStep).slice(0, 160) : "";
    const plan = readJson("nepsis-tomorrow-plan");
    const due = Boolean(plan && plan.date && plan.date <= today);
    cue.hidden = !step && !(plan && plan.date);
    if (cue.hidden) return;
    /* What people typed is shown as text, never as markup. */
    if (step) cueText.textContent = say("Το επόμενο βήμα σου: ", translate("Your next step:") + " ") + step;
    else if (due) cueText.textContent = say("Τα 10 λεπτά σου σε περιμένουν.", translate("Your 10 minutes are waiting."));
    else cueText.textContent = say("Έχεις κρατήσει 10 λεπτά για αύριο.", translate("You kept 10 minutes for tomorrow."));
    cueLink.textContent = say("Ξεκίνα 10 λεπτά", translate("Start 10 minutes"));
    cueLink.hidden = !step && !due;
  }
  function setActiveUser(session) {
    const next = session && session.user && session.user.id ? session.user.id : null;
    if (next === activeUserId) return;
    activeUserId = next;
    renderCue();
  }
  window.addEventListener("storage", renderCue);
  window.addEventListener("focus", renderCue);
  window.NepsisI18n?.ready.then(renderCue);
  renderCue();

  /* ---- sign-in panel ---- */
  const accountModal = $("accModal"), accountScrim = $("accScrim"), accountGoogle = $("accGoogle"), entry = $("accBtn");
  function setAccount(open) {
    accountModal.classList.toggle("open", open);
    accountModal.setAttribute("aria-hidden", String(!open));
    accountScrim.classList.toggle("open", open);
    accountScrim.setAttribute("aria-hidden", String(!open));
    if (open) accountGoogle.focus(); else if (accountModal.contains(document.activeElement)) entry.focus();
  }
  let signedIn = false;
  entry.addEventListener("click", () => { if (signedIn) location.href = "my-nepsis"; else setAccount(true); });
  $("accClose").addEventListener("click", () => setAccount(false));
  accountModal.addEventListener("click", (event) => { if (event.target === accountModal) setAccount(false); });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") setAccount(false); });

  const message = (text) => { $("accMsg").textContent = text || ""; };
  accountGoogle.addEventListener("click", () => {
    if (!homepageSupabase || !window.NepsisGoogleAuth) {
      message(say("Η σύνδεση δεν φόρτωσε. Έλεγξε το δίκτυο και ξαναδοκίμασε.", translate("Sign-in did not load. Check your connection and try again.")));
      return;
    }
    window.NepsisGoogleAuth.signIn({
      client: homepageSupabase,
      button: accountGoogle,
      lang: greek() ? "el" : "en",
      redirectTo: window.location.origin + window.location.pathname,
      onMessage: message,
      onError: () => message(say("Η σύνδεση δεν ολοκληρώθηκε. Δοκίμασε ξανά.", translate("Sign-in did not complete. Please try again.")))
    });
  });
  if (homepageSupabase) {
    window.NepsisGoogleAuth.watchPopupCompletion(homepageSupabase);
    homepageSupabase.auth.onAuthStateChange((event, session) => {
      /* A failed token refresh keeps the current identity; only a real sign-out returns to guest. */
      if (event === "SIGNED_OUT") setActiveUser(null);
      else if (session) setActiveUser(session);
      signedIn = Boolean(activeUserId);
      entry.dataset.el = signedIn ? "Προφίλ" : "Σύνδεση";
      entry.dataset.en = signedIn ? "Profile" : "Sign in";
      entry.textContent = say(entry.dataset.el, translate(entry.dataset.en));
      if (signedIn) setAccount(false);
    });
  }
})();
