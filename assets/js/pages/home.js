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

  /* ---- the dial: turn the knob to choose, or press a time to start it at once ---- */
  const startLink = $("heroStart");
  const { studs } = window.NepsisTimeDial($("timeChooser"), startLink);
  [startLink, ...studs].forEach((choice) => choice.addEventListener("click", (event) => {
    const minutes = Number(choice.dataset.minutes);
    track("hero_cta_clicked", { section: "home", item_id: "phone_down" });
    track("duration_chosen", { section: "home", duration: minutes });
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || choice === startLink) return;
    event.preventDefault();
    setTimeout(() => { location.href = choice.href; }, 380);   // long enough to see the knob arrive
  }));

  /* ---- the national exams: how many days are left. When the last one is over the band goes away. ---- */
  const band = $("examBand"), examDays = window.NepsisExamDays, dates = band && examDays ? band.dataset.dates.split(" ") : [];
  function showExams() {
    if (!dates.length) return;
    const date = examDays.next(dates);
    band.hidden = !date;
    if (!date) return;
    $("examLine").textContent = examDays.line(dates);
    examDays.cubes($("examCubes"), examDays.digits(date));
  }
  showExams();
  window.NepsisI18n?.ready.then(showExams);
  new MutationObserver(showExams).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  /* ---- one thing leads to the next: a clay ball rolls along the shelf and each object feels it pass ---- */
  const chain = document.querySelector(".chain"), motion = window.NepsisMotion;
  motion?.load().then((gsap) => {
    if (gsap && chain) motion.whenSeen(chain, () => rollAlong(gsap), 0.7);
  });
  function rollAlong(gsap) {
    const ball = document.createElement("li"), things = [...chain.querySelectorAll(".thing")];
    ball.className = "chain__ball";
    ball.setAttribute("aria-hidden", "true");
    chain.prepend(ball);
    const box = chain.getBoundingClientRect(), size = ball.offsetWidth;
    const spots = things.map((thing) => { const own = thing.getBoundingClientRect(); return { thing, at: own.left - box.left + own.width / 2, half: own.width * 0.36 }; });
    const stop = spots[2].at - spots[2].half - size * 0.9, start = -box.left - size;
    let next = 0;
    const face = () => {
      const x = Number(gsap.getProperty(ball, "x"));
      ball.style.backgroundPositionX = ((Math.round((x - start) / (Math.PI * size) * 16) % 16 + 16) % 16) / 15 * 100 + "%";
      while (next < 2 && x + size > spots[next].at - spots[next].half) rock(spots[next++].thing, 5);
    };
    function rock(thing, by) {
      gsap.set(thing, { transition: "none", transformOrigin: "50% 88%" });
      gsap.timeline({ onComplete: () => gsap.set(thing, { clearProps: "transform,transition,transformOrigin" }) })
        .to(thing, { rotation: by, y: -4, duration: 0.16, ease: "power2.out" })
        .to(thing, { rotation: 0, y: 0, duration: 1.1, ease: "elastic.out(1,.32)" });
    }
    gsap.timeline()
      .fromTo(ball, { x: start }, { x: stop, duration: 2.1, ease: "power1.out", onUpdate: face })
      .add(() => rock(spots[2].thing, 7))
      .to(ball, { x: stop - size * 0.55, duration: 0.7, ease: "power2.out", onUpdate: face });
  }

  /* ---- coming back: the next step kept at the end of a session, or the 10 minutes kept for today ----
     Only the record of whoever is signed in on this device is read, never another account's. */
  let activeUserId = null;
  /* What you win: a first visit sees three goals. Then it is the person's own shelf and what comes next. */
  function renderWin() {
    const { mine, next, at } = window.NepsisJourney.shelf(activeUserId ? "user:" + activeUserId : "guest");
    if (!mine.length && !$("win").dataset.own) return;
    $("win").dataset.own = "1";
    const put = (id, text) => { const one = $(id); delete one.dataset.el; delete one.dataset.en; one.textContent = text; };
    put("winTitle", say(`Το ράφι σου: ${mine.length} από 9`, translate("Your shelf: {n} of 9").replace("{n}", mine.length)));
    put("winNote", next ? say(`Επόμενο: ${next.el}`, translate("Next:") + " " + translate(next.en)) + (next.need > 1 ? ` (${at}/${next.need})` : "")
      : say("Κάθε στόχος που πιάνεις αφήνει κάτι εδώ.", translate("Every goal you reach leaves something here.")));
    put("winGo", say("Δες το ράφι", translate("See the shelf")));
    $("winGo").href = "my-nepsis#shelf";
    const shown = next ? [...mine.slice(-2), next] : mine.slice(-3);
    for (const thing of window.NepsisJourney.THINGS) if (shown.length < 3 && !shown.includes(thing) && !mine.includes(thing)) shown.push(thing);
    $("winShelf").replaceChildren(...shown.map((thing) => {
      const item = document.createElement("li"), box = document.createElement("div"), picture = document.createElement("span"), image = document.createElement("img"), name = document.createElement("span");
      box.className = "spot" + (mine.includes(thing) ? "" : " is-empty");
      picture.className = "thing";
      image.src = `assets/things/${thing.id}.webp`; image.width = image.height = 440; image.alt = "";
      name.className = "spot__name"; name.textContent = say(thing.el, translate(thing.en));
      picture.append(image); box.append(picture, name); item.append(box);
      return item;
    }));
  }
  const cue = $("homeCue"), cueText = cue.querySelector("span"), cueLink = cue.querySelector("a");
  function readJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (error) { return null; }
  }
  /* Nothing was ever finished on this device. */
  function firstVisit() {
    try {
      if (localStorage.getItem("nepsis-first-session-done")) return false;
      return !Object.keys(localStorage).some((key) => key.startsWith("nepsis-progress:") && window.NepsisJourney.count(readJson(key)?.days).sessions);
    } catch (error) { return false; }
  }
  function renderCue() {
    renderWin();
    const now = new Date();
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
    const last = readJson(activeUserId ? `nepsis-continue:user:${activeUserId}` : "nepsis-continue:guest");
    const step = last && last.nextStep ? String(last.nextStep).slice(0, 160) : "";
    const plan = readJson("nepsis-tomorrow-plan");
    const due = Boolean(plan && plan.date && plan.date <= today);
    cue.hidden = !step && !(plan && plan.date);
    $("firstVisit").hidden = !cue.hidden || !firstVisit();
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

  /* ---- the first visit: three small steps to the first session. Only for whoever asks for them. ---- */
  const guide = $("firstSteps"), steps = [...guide.querySelectorAll("[data-step]")], what = $("firstWhat");
  let at = 0;
  function showStep(index) {
    at = index;
    steps.forEach((one, i) => { one.hidden = i !== at; });
    $("firstCount").textContent = say(`Βήμα ${at + 1} από 3`, translate("Step {n} of 3").replace("{n}", at + 1));
    const minutes = guide.querySelector("[name=firstMinutes]:checked").value, go = $("firstStart");
    go.href = `practice?growthStart=${minutes}#stage-${minutes}`;
    go.textContent = say(`Ξεκίνα ${minutes} λεπτά`, translate("Start {n} minutes").replace("{n}", minutes));
    (at === 0 ? what : at === 1 ? guide.querySelector("[name=firstMinutes]:checked") : go).focus({ preventScroll: true });
  }
  $("firstOpen").addEventListener("click", () => { guide.showModal(); showStep(0); });
  $("firstClose").addEventListener("click", () => guide.close());
  guide.addEventListener("click", (event) => { if (event.target === guide) guide.close(); });
  guide.querySelectorAll("form").forEach((form) => form.addEventListener("submit", (event) => { event.preventDefault(); showStep(at + 1); }));
  guide.querySelectorAll("[data-first-back]").forEach((back) => back.addEventListener("click", () => showStep(at - 1)));
  $("firstStart").addEventListener("click", () => {
    try { sessionStorage.setItem("nepsis-first-step", what.value.trim().slice(0, 120)); } catch (error) { /* the timer starts without it */ }
  });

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
