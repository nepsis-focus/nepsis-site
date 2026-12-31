  let currentLang = "el";
  const $ = (id) => document.getElementById(id);

  // ---------- language ----------
  // assets/js/i18n.js owns the authored copy; this renders what the script itself writes, in Greek or English.
  function renderAll() {
    currentLang = document.documentElement.lang;
    renderCalc(); renderStageLabels(); renderParkLabels(); renderParkReview(); renderProgress(); buildQuiz(); renderAcc(""); updateTabTitle();
    window.NepsisVoiceIntention?.onLanguageChange?.(currentLang === "el" ? "el" : "en");
  }

  // ---------- calculator (illustrative) ----------
  function renderCalc() {
    // The calculator is optional on some page layouts; without its inputs there is nothing to render.
    if (!$("calcMin")) return;
    const min = Number($("calcMin").value);
    const hours = min * 30 / 60;
    $("calcBox").textContent = String(min);
    $("calcOut").textContent = hours.toString().replace(".", ",");
    $("calcFormula").textContent = currentLang === "el"
      ? min + " λεπτά × 30 ημέρες ÷ 60 = " + hours.toString().replace(".", ",") + " ώρες"
      : min + " min × 30 days ÷ 60 = " + hours + " hours";
  }
  if ($("calcMin")) $("calcMin").addEventListener("input", renderCalc);

  // ---------- server-verified focus timers ----------
  const STANDARD_STAGE_MINUTES = [5, 10, 25, 45, 60];
  const DEFAULT_STAGES = [
    { min: 5,  el: "Ξεκίνημα", en: "Start",    d: "Ένα μικρό, εύκολο βήμα για να πάρεις μπρος.", de: "A small, easy step to get you started." },
    { min: 10, el: "Ζέσταμα",  en: "Warm-up",  d: "Μάθε να μένεις σε μία εργασία.", de: "Learn to stay with one task." },
    { min: 25, el: "Ρυθμός",   en: "Rhythm",   d: "Ένας πλήρης κύκλος συγκέντρωσης.", de: "One full cycle of focus." },
    { min: 45, el: "Βάθος",    en: "Depth",    d: "Χώρος για δύσκολη, απαιτητική δουλειά.", de: "Room for demanding, focused work." },
    { min: 60, el: "Ροή",      en: "Flow",     d: "Μία ολόκληρη ώρα χωρίς περισπασμούς.", de: "A full hour without distractions." }
  ];
  function isValidFocusMinutes(value) { return Number.isInteger(value) && value >= 5 && value <= 180; }
  // Someone who set up a plan and comes back to the page finds the plan, not the usual times.
  const OWN_PLAN_KEY = "nepsis-own-plan";
  (function returnToOwnPlan() {
    if (/[?&](custom|start|growthStart|coachStart|challenge|together)=/.test(window.location.search)) return;
    try {
      const plan = JSON.parse(localStorage.getItem(OWN_PLAN_KEY) || "null");
      const recent = plan && Date.now() - plan.at < 12 * 60 * 60 * 1000;
      if (recent && localStorage.getItem("nepsis-timer-session-custom:" + plan.minutes)) history.replaceState(null, "", "?" + plan.query + window.location.hash);
    } catch (e) {}
  })();
  const timerParams = new URLSearchParams(window.location.search);
  const customSessionMode = timerParams.get("custom") === "1";
  // The start command leaves the address once used. After a reload the block's length comes from the plan itself.
  const betweenBlocks = timerParams.has("customBreakUntil") || timerParams.has("customCompleted");
  const requestedCustomMinutes = Number(timerParams.get("coachStart") ||
    (customSessionMode && !betweenBlocks ? Math.min(Number(timerParams.get("customBlock")), Number(timerParams.get("customRemaining"))) : 0));
  const customMinutes = new Set();
  try {
    if (isValidFocusMinutes(requestedCustomMinutes) && (customSessionMode || STANDARD_STAGE_MINUTES.indexOf(requestedCustomMinutes) < 0)) customMinutes.add(requestedCustomMinutes);
  } catch (e) {}
  try {
    if (!customSessionMode) for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i), match = /^nepsis-timer-session-([0-9]+)$/.exec(key || "");
      if (!match) continue;
      const minutes = Number(match[1]);
      if (!isValidFocusMinutes(minutes) || STANDARD_STAGE_MINUTES.indexOf(minutes) >= 0) continue;
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (saved && typeof saved.token === "string" && /^[0-9a-f]{64}$/.test(saved.token) &&
          typeof saved.session_id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved.session_id)) customMinutes.add(minutes);
    }
  } catch (e) {}
  const baseStages = customSessionMode && isValidFocusMinutes(requestedCustomMinutes) ? [] : DEFAULT_STAGES;
  const STAGES = baseStages.concat(Array.from(customMinutes).sort(function (a, b) { return a - b; }).map(function (min) {
    const chosenTotal = customSessionMode ? Number(timerParams.get("customTotal")) : NaN;
    const totalNote = Number.isInteger(chosenTotal) && chosenTotal > min
      ? { d: "Σύνολο " + chosenTotal + "′ · πρώτο μπλοκ " + min + "′ με διαλείμματα.", de: "Total " + chosenTotal + " min · first block " + min + " min with breaks." }
      : { d: "Η διάρκεια που επέλεξες: " + min + "′.", de: "The duration you chose: " + min + " min." };
    return { min: min, el: "Δικός σου χρόνος", en: "Your timer", d: totalNote.d, de: totalNote.de, custom: true };
  }));
  const C = 2 * Math.PI * 66;
  const TIMER_STORAGE_PREFIX = "nepsis-timer-session-";
  const grid = $("stageGrid");
  const timers = {};
  if (grid && STAGES.some(function (stage) { return stage.custom; })) grid.classList.add("has-custom-stage");

  STAGES.forEach(function (s, i) {
    const card = document.createElement("div");
    card.className = s.custom ? "card stage stage-custom" : "card stage";
    card.id = "stage-" + s.min;
    card.innerHTML =
      '<span class="stage-folder-tab" aria-hidden="true"><i></i></span>' +
      '<div class="top"><span>' + (currentLang === "el" ? "Στάδιο " : "Stage ") + (i + 1) + '</span><span class="dot2"></span></div>' +
      '<h3 data-stage-name></h3>' +
      '<div class="desc" data-stage-desc></div>' +
      '<div class="ring clock"><svg viewBox="0 0 150 150"><circle class="track" cx="75" cy="75" r="66" fill="none" stroke-width="10"/>' +
      '<circle class="prog" cx="75" cy="75" r="66" fill="none" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="0"/></svg><span class="dial__knob"></span>' +
      '<div class="time clock__time" data-time>' + String(s.min).padStart(2, "0") + ':00</div></div>' +
      '<label class="focus-intention-field" data-intention-field><span data-intention-label></span>' +
        '<input type="text" maxlength="200" autocomplete="off" enterkeyhint="done" data-intention-input>' +
      '</label>' +
      '<p class="focus-intention-live" data-intention-live hidden></p>' +
      '<button type="button" class="btn btn-primary start" data-start></button>' +
      '<button type="button" class="btn btn-ghost stage-reset" data-reset hidden></button>' +
      '<p class="together-say" data-together aria-live="polite"></p>' +
      '<p class="thought-park-return" data-park-return aria-live="polite"></p>' +
      '<div class="thought-park">' +
        '<p class="thought-park-label" data-park-label></p>' +
        '<div class="thought-park-row">' +
          '<input type="text" class="thought-park-input" maxlength="200" autocomplete="off" enterkeyhint="done" data-park-input>' +
          '<button type="button" class="btn btn-ghost thought-park-save" data-park-save></button>' +
        '</div>' +
        '<p class="thought-park-privacy" data-park-privacy></p>' +
        '<p class="thought-park-ok" data-park-ok aria-live="polite"></p>' +
        '<div class="thought-park-next" data-park-next hidden>' +
          '<label class="thought-park-next-q" for="park-next-' + s.min + '" data-park-next-q></label>' +
          '<div class="thought-park-row">' +
            '<input type="text" id="park-next-' + s.min + '" class="thought-park-input" maxlength="160" autocomplete="off" enterkeyhint="go" data-park-next-input>' +
            '<button type="button" class="btn btn-ghost thought-park-save" data-park-next-go></button>' +
          '</div>' +
        '</div>' +
        '<p class="thought-park-anchor" data-park-anchor aria-live="polite"></p>' +
      '</div>' +
      '<details class="thought-park-review" data-park-review hidden>' +
        '<summary data-park-review-title></summary>' +
        '<p class="thought-park-privacy" data-park-review-privacy></p>' +
        '<ul class="thought-park-list" data-park-list></ul>' +
        '<button type="button" class="btn btn-ghost thought-park-clear" data-park-clear></button>' +
      '</details>' +
      '<div class="msg" data-msg aria-live="polite"></div>' +
      '<div class="after" data-after></div>';
    grid.appendChild(card);
    renderTime(card.querySelector("[data-time]"), fmt(s.min * 60));

    const state = {
      min: s.min,
      customSession: customSessionMode && s.custom === true,
      left: s.min * 60,
      total: s.min * 60,
      id: null,
      running: false,
      busy: false,
      verifying: false,
      sessionId: null,
      sessionToken: null,
      endAt: null,
      intention: "",
      startedAt: null,
      finishedAt: null,
      el: card
    };
    timers[s.min] = state;

    card.querySelector("[data-start]").addEventListener("click", function () {
      unlockStageAudio();
      if (state.busy) return;
      if (state.finishedAt) resetStage(state);
      else if (state.running) pause(state);
      else start(state);
      lastRanStage = s.min;
      renderParkReview();
    });
    card.querySelector("[data-reset]").addEventListener("click", function () {
      if (state.busy) return;
      // Like every other timer, a plan that is reset brings the choice of times back.
      resetStage(state).then(function () { if (state.customSession) window.location.href = "practice"; });
    });

    var parkInput = card.querySelector("[data-park-input]");
    var parkSave = card.querySelector("[data-park-save]");
    var parkOk = card.querySelector("[data-park-ok]");
    function keepThought() {
      var text = (parkInput.value || "").trim();
      if (!text) return;
      lastParkedId = saveParkedThought(text, s.min);
      parkInput.value = "";
      parkOk.textContent = currentLang === "el" ? "Το κράτησα." : "Saved. Back to now.";
      clearTimeout(parkOk._hide);
      parkOk._hide = setTimeout(function () { parkOk.textContent = ""; }, 2000);
      // One short question to return to the reading; no music choice, no extra guidance.
      nextBox.hidden = false;
      nextInput.value = "";
      nextInput.focus();
      renderParkReview();
    }
    var lastParkedId = null;
    var nextBox = card.querySelector("[data-park-next]");
    var nextInput = card.querySelector("[data-park-next-input]");
    var anchor = card.querySelector("[data-park-anchor]");
    function keepNextStep() {
      var next = (nextInput.value || "").trim().slice(0, 160);
      nextBox.hidden = true;
      nextInput.value = "";
      if (!next) return;
      anchor.dataset.next = next;
      if (lastParkedId) setParkedNext(lastParkedId, next);
      renderParkLabels();
      renderParkReview();
    }
    card.querySelector("[data-park-next-go]").addEventListener("click", keepNextStep);
    nextInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); keepNextStep(); }
      else if (e.key === "Escape") { nextBox.hidden = true; nextInput.value = ""; }
    });
    parkSave.addEventListener("click", keepThought);
    card.querySelector("[data-park-clear]").addEventListener("click", function () {
      var ask = currentLang === "el" ? "Να σβηστούν όλες οι σημειώσεις από αυτή τη συσκευή;" : "Delete all notes from this device?";
      if (!window.confirm(ask)) return;
      try { localStorage.removeItem(PARK_KEY); } catch (e) {}
      renderParkReview();
    });
    parkInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        keepThought();
      }
    });
  });

  // Intention typed in the dial builder rides into the custom session card
  // before the one-click handoff starts it.
  try {
    const pendingIntention = localStorage.getItem("nepsis-pending-intention");
    if (pendingIntention && customSessionMode) {
      const customCard = grid && grid.querySelector(".stage-custom [data-intention-input]");
      if (customCard) {
        customCard.value = pendingIntention.slice(0, 200);
        localStorage.removeItem("nepsis-pending-intention");
      }
    }
  } catch (e) {}
  var PARK_KEY = "nepsis-thought-park";
  // Kept notes show only on the card of the stage that ran (this visit),
  // or, before any stage runs, on the stage of the newest note.
  var lastRanStage = null;
  function loadParkedThoughts() {
    try {
      var list = JSON.parse(localStorage.getItem(PARK_KEY) || "[]");
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function saveParkedThought(text, stageMin) {
    var list = loadParkedThoughts();
    list.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      text: String(text).slice(0, 200),
      at: Date.now(),
      stage: stageMin
    });
    var id = list[list.length - 1].id;
    try { localStorage.setItem(PARK_KEY, JSON.stringify(list.slice(-50))); } catch (e) {}
    return id;
  }
  function setParkedNext(id, next) {
    var list = loadParkedThoughts();
    list.forEach(function (item) { if (item && item.id === id) item.next = String(next).slice(0, 160); });
    try { localStorage.setItem(PARK_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function renderParkLabels() {
    var label = currentLang === "el"
      ? "Αν πετάγεται κάτι, γράψε το και γύρνα στο τώρα."
      : "If something pops up, write it down and return to now.";
    var placeholder = currentLang === "el" ? "Σύντομη σημείωση" : "A short note";
    var save = currentLang === "el" ? "Κράτησέ το" : "Keep it";
    var privacy = currentLang === "el" ? "Μένει μόνο σε αυτή τη συσκευή." : "It stays only on this device.";
    var nextQ = currentLang === "el"
      ? "Ποιο είναι το αμέσως επόμενο μικρό κομμάτι που είχες να διαβάσεις;"
      : "What is the very next small piece you were about to read?";
    var nextPh = currentLang === "el" ? "π.χ. σελίδα 12" : "e.g. page 12";
    var nextGo = currentLang === "el" ? "Πάμε" : "Go";
    var nextLead = currentLang === "el" ? "Επόμενο: " : "Next: ";
    document.querySelectorAll(".thought-park").forEach(function (park) {
      park.querySelector("[data-park-label]").textContent = label;
      park.querySelector("[data-park-input]").setAttribute("placeholder", placeholder);
      park.querySelector("[data-park-input]").setAttribute("aria-label", label);
      park.querySelector("[data-park-save]").textContent = save;
      park.querySelector("[data-park-privacy]").textContent = privacy;
      park.querySelector("[data-park-next-q]").textContent = nextQ;
      park.querySelector("[data-park-next-input]").setAttribute("placeholder", nextPh);
      park.querySelector("[data-park-next-go]").textContent = nextGo;
      var anchor = park.querySelector("[data-park-anchor]");
      anchor.textContent = anchor.dataset.next ? nextLead + anchor.dataset.next : "";
    });
  }
  renderParkLabels();

  // After a stage, show the notes kept during practice, newest first.
  function renderParkReview() {
    var list = loadParkedThoughts().slice().reverse();
    var title = currentLang === "el" ? "Σημειώσεις που κράτησες (" + list.length + ")" : "Notes you kept (" + list.length + ")";
    var clear = currentLang === "el" ? "Σβήσ' τες όλες" : "Delete all";
    var privacy = currentLang === "el" ? "Μένει μόνο σε αυτή τη συσκευή." : "It stays only on this device.";
    var locale = currentLang === "el" ? "el-GR" : "en-GB";
    var showOn = lastRanStage !== null ? lastRanStage : (list.length && list[0].stage ? Number(list[0].stage) : null);
    document.querySelectorAll("[data-park-review]").forEach(function (box) {
      var card = box.closest(".stage");
      var cardMin = card && card.id ? Number(card.id.replace("stage-", "")) : null;
      box.hidden = list.length === 0 || cardMin !== showOn;
      box.querySelector("[data-park-review-title]").textContent = title;
      box.querySelector("[data-park-review-privacy]").textContent = privacy;
      box.querySelector("[data-park-clear]").textContent = clear;
      var ul = box.querySelector("[data-park-list]");
      ul.textContent = "";
      list.forEach(function (item) {
        var li = document.createElement("li");
        var when = document.createElement("span");
        when.className = "thought-park-when";
        try {
          when.textContent = new Date(item.at).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
        } catch (e) { when.textContent = ""; }
        li.appendChild(when);
        li.appendChild(document.createTextNode(" " + String(item.text || "")));
        if (item.next) {
          var nx = document.createElement("span");
          nx.className = "thought-park-next-item";
          nx.textContent = (currentLang === "el" ? "Επόμενο: " : "Next: ") + String(item.next);
          li.appendChild(nx);
        }
        ul.appendChild(li);
      });
    });
  }
  renderParkReview();

  var RETURN_AFTER_MS = 30000;
  var parkHiddenAt = 0;
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      parkHiddenAt = Date.now();
      return;
    }
    var away = parkHiddenAt ? Date.now() - parkHiddenAt : 0;
    parkHiddenAt = 0;
    if (away < RETURN_AFTER_MS) return;
    Object.keys(timers).forEach(function (min) {
      var st = timers[min];
      if (!st || !st.running) return;
      var el = st.el.querySelector("[data-park-return]");
      if (!el) return;
      el.textContent = currentLang === "el"
        ? "Καλώς ήρθες πίσω. Συνέχισε από εκεί που ήσουν."
        : "Welcome back. Continue from where you were.";
      clearTimeout(el._hide);
      el._hide = setTimeout(function () { el.textContent = ""; }, 6000);
    });
  });

  function fmt(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), ss = sec % 60;
    // Hours shown as hours (Alexandros 2026-12-22): 172:26 -> 2:52:26
    return h > 0
      ? h + ":" + String(m).padStart(2, "0") + ":" + String(ss).padStart(2, "0")
      : String(m).padStart(2, "0") + ":" + String(ss).padStart(2, "0");
  }

  // A digit that changes melts into the next one while both sink a little; nothing is cut off at an edge.
  // The old one is invisible by default, so it never stays behind where animations are off.
  // A visually-hidden copy keeps the exact time readable for screen readers and tests.
  function renderTime(el, text) {
    if (!el._digits || el._digits.length !== text.length) {
      el.innerHTML = '<span class="time-sr"></span>' + text.replace(/./g, function (ch) {
        return '<span class="' + (ch === ":" ? "digit-colon" : "digit") + '" aria-hidden="true"><span>' + ch + "</span></span>";
      });
      el._digits = Array.from(el.querySelectorAll(".digit,.digit-colon"));
    }
    el.querySelector(".time-sr").textContent = text;
    el.setAttribute("aria-label", text);
    text.split("").forEach(function (ch, i) {
      const digit = el._digits[i], old = digit.lastElementChild;
      if (old.textContent === ch) return;
      const next = old.cloneNode();
      next.textContent = ch;
      next.className = "digit-in";
      old.className = "digit-out";
      digit.replaceChildren(old, next);
    });
  }

  function draw(state) {
    const ring = state.el.querySelector(".prog");
    renderTime(state.el.querySelector("[data-time]"), fmt(state.left));
    ring.setAttribute("stroke-dashoffset", String(C * (1 - state.left / state.total)));
    window.NepsisKnob?.show(ring.closest(".ring"), state.left / 60);
    state.el.style.setProperty("--timer-progress", String(state.total ? (1 - state.left / state.total) : 0));
    if (pipState === state) renderPip();
  }

  function timerStorageKey(state) {
    return TIMER_STORAGE_PREFIX + (state.customSession ? "custom:" : "") + state.min;
  }

  function saveTimerCredentials(state) {
    try {
      if (state.sessionToken) {
        localStorage.setItem(timerStorageKey(state), JSON.stringify({
          session_id: state.sessionId,
          token: state.sessionToken,
          intention: state.intention || undefined
        }));
      }
    } catch (e) { /* the live timer still works if storage is unavailable */ }
  }

  function clearTimerCredentials(state) {
    try { localStorage.removeItem(timerStorageKey(state)); } catch (e) {}
    state.sessionId = null;
    state.sessionToken = null;
  }

  function timerCredentials(state) {
    if (state.sessionToken) {
      return { session_id: state.sessionId, token: state.sessionToken };
    }

    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(timerStorageKey(state)) || "null"); } catch (e) {}
    if (saved && typeof saved.token === "string" && /^[0-9a-f]{64}$/.test(saved.token)) {
      state.sessionToken = saved.token;
      state.sessionId = typeof saved.session_id === "string" ? saved.session_id : null;
    } else {
      if (!window.crypto || !window.crypto.getRandomValues) {
        throw new Error("secure_random_unavailable");
      }
      const bytes = new Uint8Array(32);
      window.crypto.getRandomValues(bytes);
      state.sessionToken = Array.from(bytes).map(function (b) {
        return b.toString(16).padStart(2, "0");
      }).join("");
      state.sessionId = null;
      saveTimerCredentials(state);
    }
    return { session_id: state.sessionId, token: state.sessionToken };
  }

  let focusSupabaseClientInstance = null;
  function focusSupabaseClient() {
    if (focusSupabaseClientInstance) return focusSupabaseClientInstance;
    if (!window.supabase || !window.supabase.createClient) return null;
    focusSupabaseClientInstance = window.supabase.createClient(
      "https://emhukqvetlhjgadgskbl.supabase.co",
      "sb_publishable_sdWqagLvXYQsmveUrmmw9g_neLoRMCl",
      window.NepsisGoogleAuth.clientOptions()
    );
    return focusSupabaseClientInstance;
  }

  async function claimVerifiedTimerSession(state, sessionId, token) {
    if (!sessionId || !token || state._focusClaimedSessionId === sessionId) return;
    const client = focusSupabaseClient();
    if (!client || !window.crypto || !window.crypto.subtle) return;
    try {
      const authResult = await client.auth.getSession();
      const signedInUser = authResult && authResult.data && authResult.data.session && authResult.data.session.user;
      if (!signedInUser || (authResult && authResult.error)) return;
      const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
      const tokenHash = Array.from(new Uint8Array(digest)).map(function (byte) {
        return byte.toString(16).padStart(2, "0");
      }).join("");
      const result = await client.rpc("nepsis_timer_claim", {
        p_session_id: sessionId,
        p_token_hash: tokenHash
      });
      if (!result.error && result.data === true) state._focusClaimedSessionId = sessionId;
    } catch (e) {
      // Session tracking is optional; the server-verified timer still works for guests.
    }
  }

  const TIMER_REQUEST_ATTEMPTS = 5;
  // Nobody waits longer than this for a timer to start: after it, the time runs on the device.
  const TIMER_START_WAIT_MS = 8000;
  async function timerRequest(action, state) {
    // Timer actions are token-bound and idempotent on the server, so a
    // transient connection drop can safely be retried with the same body.
    // A drop can also happen mid-response: fetch resolves but reading the
    // JSON body fails. That is transient too and must be retried, not
    // treated as a final error just because the status was 200.
    let result = null;
    let lastError = null;
    let credentials = null;
    let recoveredStaleSession = false;
    const deadline = action === "start" || action === "status" ? Date.now() + TIMER_START_WAIT_MS : Infinity;
    for (let attempt = 0; attempt < TIMER_REQUEST_ATTEMPTS; attempt++) {
      if (attempt > 0 && (navigator.onLine === false || Date.now() + 400 * attempt * attempt >= deadline)) break;
      if (attempt > 0) await new Promise(function (resolve) { setTimeout(resolve, 400 * attempt * attempt); });
      credentials = timerCredentials(state);
      const requestBody = JSON.stringify({
        action: action,
        stage_minutes: state.min,
        stage_type: state.customSession ? "custom" : "standard",
        session_id: credentials.session_id,
        token: credentials.token
      });
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(function () { controller.abort(); }, Math.max(1000, Math.min(10000, deadline - Date.now()))) : null;
      try {
        const response = await fetch(SB_URL + "/functions/v1/focus-timer", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": SB_KEY
          },
          body: requestBody,
          signal: controller ? controller.signal : undefined
        });
        result = null;
        let bodyReadFailed = false;
        try { result = await response.json(); } catch (e) { bodyReadFailed = true; }
        if (response.ok && result && result.ok === true) break;
        lastError = new Error(result && result.error ? result.error : "timer_request_failed");
        result = null;
        // A saved session can be stale (expired, deleted, or for another
        // stage). Retrying it forever can never succeed: drop it once and
        // start again with fresh credentials, still server-verified.
        if (action === "start" && !recoveredStaleSession && lastError.message === "invalid_session") {
          recoveredStaleSession = true;
          clearTimerCredentials(state);
          continue;
        }
        if (!(bodyReadFailed || response.status === 429 || response.status >= 500)) throw lastError;
      } catch (err) {
        if (err === lastError) throw err;
        lastError = err;
        result = null;
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }
    }
    if (!result) {
      // The server never answered. That is not the same as the server saying no.
      const unreachable = lastError || new Error("timer_request_failed");
      unreachable.unreachable = true;
      throw unreachable;
    }
    const sessionId = typeof result.session_id === "string"
      ? result.session_id
      : (state.sessionId || credentials.session_id);
    if (typeof result.session_id === "string") {
      state.sessionId = result.session_id;
      saveTimerCredentials(state);
    }
    if (typeof sessionId === "string") await claimVerifiedTimerSession(state, sessionId, credentials.token);
    return result;
  }

  function timerErrorText() {
    return currentLang === "el"
      ? "Δεν μπορέσαμε να συνδεθούμε με τον έλεγχο του χρονόμετρου. Έλεγξε το ίντερνετ και πάτησε ξανά."
      : "We could not reach timer verification. Check your internet connection and try again.";
  }

  // Without a connection the time still runs, on this device only. The server
  // never sees such a session, so it is not claimed as a verified one.
  // What is needed to go on after a reload. Same place as the server's timer, so there is only ever one.
  function saveOnDevice(state) {
    try {
      localStorage.setItem(timerStorageKey(state), JSON.stringify({
        device: true,
        end_at: state.running ? state.endAt : null,
        left: state.left,
        started_at: state.startedAt,
        intention: state.intention || undefined
      }));
    } catch (e) { /* the live timer still works if storage is unavailable */ }
  }

  const DEVICE_TIMER_KEPT_MS = 12 * 3600 * 1000;
  async function restoreOnDevice(state, saved) {
    const endAt = Number(saved.end_at) || 0;
    const left = endAt ? Math.ceil((endAt - Date.now()) / 1000) : Number(saved.left) || 0;
    // Forgotten since yesterday, or not a time this timer can have: start clean.
    if (left > state.total || (endAt ? Date.now() - endAt > DEVICE_TIMER_KEPT_MS : left <= 0)) {
      clearTimerCredentials(state);
      return;
    }
    state.onDevice = true;
    state.startedAt = typeof saved.started_at === "string" ? saved.started_at : new Date().toISOString();
    state.intention = String(saved.intention || "").slice(0, 200);
    if (left <= 0) {
      await pageReady;
      finishTimer(state);
      renderStageLabels();
      return;
    }
    state.left = left;
    if (endAt) runOnDevice(state);
    else {
      stopTimerLocally(state);
      draw(state);
    }
    renderStageLabels();
  }

  function runOnDevice(state) {
    clearTimerCredentials(state);
    state.onDevice = true;
    if (!state.startedAt) {
      state.startedAt = new Date().toISOString();
      state.intention = (state.el.querySelector("[data-intention-input]").value || "").trim().slice(0, 200);
      if (window.nepsisAnalytics) window.nepsisAnalytics.track("timer_started", { stage: state.min, duration: state.min });
    }
    state.running = true;
    document.body.classList.add("zen-active");
    state.endAt = Date.now() + state.left * 1000;
    syncStageVisual(state);
    updateTabTitle();
    startTicker(state);
    draw(state);
    saveOnDevice(state);
    state.el.querySelector("[data-msg]").textContent = currentLang === "el"
      ? "Χωρίς σύνδεση. Ο χρόνος μετράει κανονικά σε αυτή τη συσκευή."
      : "No connection. The time still runs on this device.";
  }

  function pauseOnDevice(state) {
    clearTimerCredentials(state);
    state.onDevice = true;
    state.left = Math.max(0, Math.ceil((state.endAt - Date.now()) / 1000));
    stopTimerLocally(state);
    draw(state);
    saveOnDevice(state);
    state.el.querySelector("[data-msg]").textContent = "";
  }

  // ---------- Live Focus Counter (Supabase Presence – no DB writes) ----------
  let presenceChannel = null;
  let presenceActive = false;

  function updateLiveFocusText(count) {
    const el = document.getElementById("liveFocusCount");
    if (!el) return;
    const isEl = currentLang === "el";
    if (count > 2) {
      el.textContent = isEl
        ? count + " άτομα εστιάζουν αυτή τη στιγμή"
        : count + " people are focusing right now";
    } else {
      el.textContent = isEl
        ? "Ξεκίνα το επόμενο στάδιο συγκέντρωσης"
        : "Start the next focus stage";
    }
  }

  function joinFocusPresence() {
    if (!sb || presenceActive) return;
    try {
      const key = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now() + Math.random());
      presenceChannel = sb.channel("nepsis-focus-presence", {
        config: { presence: { key: key } }
      });
      presenceChannel
        .on("presence", { event: "sync" }, function () {
          const state = presenceChannel.presenceState();
          const count = Object.keys(state).length;
          updateLiveFocusText(count);
        })
        .subscribe(function (status) {
          if (status === "SUBSCRIBED") {
            presenceChannel.track({ focusing: true, at: Date.now() });
            presenceActive = true;
          }
        });
    } catch (e) { /* silent – counter is optional */ }
  }

  function leaveFocusPresence() {
    if (presenceChannel && presenceActive) {
      try { presenceChannel.untrack(); } catch (e) {}
      presenceActive = false;
    }
  }

  function stopTimerLocally(state) {
    state.running = false;
    document.body.classList.remove("zen-active");
    leaveFocusPresence();
    stopTicker(state);
    state.endAt = null;
    syncStageVisual(state);
    updateTabTitle();
  }

  function revealRunningTimer(state) {
    var time = state.el.querySelector(".time");
    var ring = state.el.querySelector(".ring");
    var target = time || ring;
    if (!target || !target.scrollIntoView) return;
    try { target.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" }); } catch (e) {}
  }

  async function resetStage(state) {
    if (state.busy) return;
    state.busy = true;
    renderStageLabels();
    try {
      if (state.sessionToken) {
        try { await timerRequest("pause", state); } catch (e) {}
      }
    } finally {
      clearStage(state);
    }
  }

  let guardedTimer = null; // the timer that ran last: putting it back to the start also ends the phone-down part
  // One timer at a time: what was running before stops here and is never counted behind the new one.
  function dropOtherTimers(state) {
    Object.keys(timers).forEach(function (key) {
      const other = timers[key];
      if (other !== state && (other.sessionToken || other.startedAt)) clearStage(other);
    });
    try {
      Object.keys(localStorage).forEach(function (key) {
        if (key.indexOf(TIMER_STORAGE_PREFIX) === 0 && key !== timerStorageKey(state)) localStorage.removeItem(key);
      });
      if (!state.customSession) localStorage.removeItem(OWN_PLAN_KEY);
    } catch (e) {}
  }

  function clearStage(state) {
    stopTimerLocally(state);
    clearTimerCredentials(state);
    state.onDevice = false;
    state.left = state.total;
    state.busy = false;
    state.verifying = false;
    state.startedAt = null;
    state.finishedAt = null;
    state.intention = "";
    const intentionInput = state.el.querySelector("[data-intention-input]");
    if (intentionInput) intentionInput.value = "";
    const afterPanel = state.el.querySelector("[data-after]");
    if (afterPanel) afterPanel.innerHTML = "";
    state.el.classList.remove("is-complete", "is-running");
    draw(state);
    var msg = state.el.querySelector("[data-msg]");
    if (msg) msg.textContent = "";
    renderStageLabels();
    if (state === guardedTimer) tellTimer(state, true);
  }

  // Unlock audio on the Start tap (user gesture) so the finish chime can
  // actually play on iPhone an hour later (Alexandros 2026-12-22: timer
  // ended silently). Creating the context only at finish left it suspended.
  let stageAudioCtx = null;
  function unlockStageAudio() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      stageAudioCtx = stageAudioCtx || new Ctx();
      if (stageAudioCtx.state === "suspended") stageAudioCtx.resume();
    } catch (e) {}
  }
  function playStageChime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = stageAudioCtx || new Ctx();
      stageAudioCtx = ctx;
      if (ctx.state === "suspended") ctx.resume();
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
      master.connect(ctx.destination);
      [523.25, 659.25, 783.99].forEach(function (freq, i) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.5, now + 0.03 + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35 + i * 0.08);
        osc.connect(gain);
        gain.connect(master);
        osc.start(now + i * 0.06);
        osc.stop(now + 0.75);
      });
      /* keep the unlocked context alive for the break-end chime too */
    } catch (e) { /* audio may be blocked until a gesture; completion still shows toast */ }
  }
  function showStageDoneToast(min) {
    let toast = document.getElementById("stageDoneToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "stageDoneToast";
      toast.className = "welcome-back stage-done-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      toast.hidden = true;
      toast.innerHTML = '<svg class="stage-done-check" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><path d="M8 12.5l2.6 2.6L16 9.5"></path></svg><span data-toast-text></span>';
      document.body.appendChild(toast);
    }
    const label = toast.querySelector("[data-toast-text]");
    if (label) {
      label.textContent = currentLang === "el"
        ? "Ολοκλήρωσες το στάδιο των " + min + " λεπτών."
        : "You finished the " + min + "-minute stage.";
    }
    toast.hidden = false;
    requestAnimationFrame(function () { toast.classList.add("show"); });
    clearTimeout(showStageDoneToast._timer);
    showStageDoneToast._timer = setTimeout(function () {
      toast.classList.remove("show");
      setTimeout(function () { toast.hidden = true; }, 220);
    }, 4500);
  }

  // Completion return loop (Growth/Balfour, approved 2026-12-22): after a
  // finished stage, one gentle opt-in — same time tomorrow, no guilt, no
  // streak, nothing resets. Reminder is local: a banner here when due and,
  // if the visitor allowed notifications and Nepsis is open, a notification.
  // No push backend exists, so we never promise a closed-app push.
  const RETURN_KEY = "nepsis-return-reminder-v1";
  function readReturnReminder() {
    try {
      const r = JSON.parse(localStorage.getItem(RETURN_KEY) || "null");
      if (r && Number.isFinite(r.at) && Number.isInteger(r.min) && r.min >= 5 && r.min <= 180) return r;
    } catch (e) {}
    return null;
  }
  function clearReturnReminder() { try { localStorage.removeItem(RETURN_KEY); } catch (e) {} }
  function showReturnBanner(rem) {
    if (!grid || document.getElementById("returnBanner")) return;
    const isEl = currentLang === "el";
    const banner = document.createElement("section");
    banner.id = "returnBanner";
    banner.className = "return-banner";
    banner.setAttribute("role", "status");
    banner.innerHTML = "<div><strong>" + (isEl ? "Ήρθε η ώρα σου." : "Your time is here.") + "</strong><span>" +
      (isEl ? "Ίδιο πρώτο βήμα, " + rem.min + " λεπτά;" : "Same first step, " + rem.min + " minutes?") + "</span></div>" +
      '<div class="return-banner-actions"><button type="button" class="is-main" data-return-start>' +
      (isEl ? "Ξεκίνα " + rem.min + "′" : "Start " + rem.min + " min") + "</button>" +
      '<button type="button" class="is-quiet" data-return-dismiss>' + (isEl ? "Όχι τώρα" : "Not now") + "</button></div>";
    grid.parentNode.insertBefore(banner, grid);
    banner.querySelector("[data-return-dismiss]").addEventListener("click", function () {
      clearReturnReminder(); banner.remove();
    });
    banner.querySelector("[data-return-start]").addEventListener("click", function () {
      clearReturnReminder();
      if (window.nepsisAnalytics) window.nepsisAnalytics.track("return_start", { duration: rem.min, stage: rem.min });
      banner.remove();
      const card = document.getElementById("stage-" + rem.min);
      const btn = card && card.querySelector("[data-start]");
      if (btn) { card.scrollIntoView({ behavior: "smooth", block: "center" }); btn.click(); }
      else if (grid) grid.scrollIntoView({ behavior: "smooth" });
    });
  }
  let returnTimer = null;
  function scheduleReturnReminder() {
    clearTimeout(returnTimer);
    const rem = readReturnReminder();
    if (!rem) return;
    const delay = rem.at - Date.now();
    if (delay <= 0) {
      if (delay > -12 * 3600 * 1000) showReturnBanner(rem); else clearReturnReminder();
      return;
    }
    returnTimer = setTimeout(function () {
      const r = readReturnReminder();
      if (!r) return;
      showReturnBanner(r);
      try {
        if (document.hidden && "Notification" in window && Notification.permission === "granted") {
          new Notification("Nepsis", { body: currentLang === "el" ? "Ήρθε η ώρα σου. Ίδιο πρώτο βήμα, " + r.min + " λεπτά;" : "Your time is here. Same first step, " + r.min + " minutes?", icon: "assets/brand/nepsis-mark.svg" });
        }
      } catch (e) {}
    }, Math.min(delay, 2147483647));
  }
  async function optInReturnReminder(min) {
    const at = Date.now() + 24 * 3600 * 1000;
    let result = "in_site";
    try { localStorage.setItem(RETURN_KEY, JSON.stringify({ at: at, min: min })); } catch (e) {}
    if ("Notification" in window) {
      try {
        const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
        result = perm === "granted" ? "granted" : "denied";
        if (perm === "granted") { try { localStorage.setItem("nepsis-timer-notify", "1"); } catch (e) {} }
      } catch (e) { result = "denied"; }
    }
    if (window.nepsisAnalytics) window.nepsisAnalytics.track("completion_return_optin", { duration: min, stage: min, result: result });
    scheduleReturnReminder();
    return { at: at, result: result };
  }

  // Finish screen that STAYS until the user chooses (Alexandros 2026-12-22:
  // timer ended, no notification/break shown, next hour just restarted).
  // Break counts down here; when it ends we chime again and wait — a new
  // session only ever starts from the user's own tap.
  /* The break needs two files. If the connection dropped one, ask for it again;
     if it still does not come, the break counts down without a game. */
  window.nepsisBreak = (box, options) => {
    const here = () => window.NepsisGames && window.NepsisBreakTime;
    if (here()) return window.NepsisBreakTime.mount(box, options);
    let running = null, gone = false, timer = 0;
    const again = (name) => new Promise((done) => {
      const script = document.createElement("script");
      script.src = new URL("assets/js/" + name + ".js?again=" + Date.now(), document.baseURI).href;
      script.onload = script.onerror = done;
      document.head.append(script);
    });
    const plain = () => {
      const count = document.createElement("strong");
      count.className = "rest__count " + (options.countClass || "");
      count.dataset.breakCount = "";
      count.setAttribute("role", "timer");
      box.append(count);
      const tick = () => {
        const left = Math.max(0, Math.ceil((options.until - Date.now()) / 1000));
        count.textContent = String(Math.floor(left / 60)).padStart(2, "0") + ":" + String(left % 60).padStart(2, "0");
        if (left) return;
        clearInterval(timer);
        options.onTime(); options.onOver();
      };
      timer = setInterval(tick, 500); tick();
    };
    (async () => {
      if (!window.NepsisGames) await again("games");
      if (!window.NepsisBreakTime) await again("break-time");
      if (gone) return;
      if (here()) running = window.NepsisBreakTime.mount(box, options); else plain();
    })();
    return { stop() { gone = true; clearInterval(timer); if (running) running.stop(); } };
  };

  /* What was just earned next to what was already there. */
  function finishShelf(state) {
    const picture = (id, isNew) => '<img src="assets/things/' + id + '.webp" width="440" height="440" alt=""' + (isNew ? ' class="is-new"' : "") + '>';
    return '<div class="finish-shelf" aria-hidden="true">' + (state.shelf || []).map((id) => picture(id)).join("") + picture(state.newThing.id, true) + '</div>';
  }
  /* The new object is shown large, then flies to its place. The others feel it land. Without GSAP it is simply set down. */
  function landOnShelf(shelf) {
    const gsap = window.gsap, thing = shelf.querySelector(".is-new"), others = [...shelf.querySelectorAll("img:not(.is-new)")];
    if (!gsap || !window.NepsisMotion || window.NepsisMotion.still) return;
    shelf.classList.add("is-flying");
    const box = shelf.getBoundingClientRect(), own = thing.getBoundingClientRect();
    const middle = box.left + box.width / 2 - own.left - own.width / 2, grow = Math.min(2.3, box.height / own.height);
    gsap.timeline({ delay: 0.15, onComplete: () => shelf.classList.remove("is-flying") })
      .fromTo(thing, { x: middle, y: 0, scale: grow * 0.6, opacity: 0, rotation: -10, transformOrigin: "50% 92%" }, { scale: grow, opacity: 1, rotation: 0, duration: 0.55, ease: "back.out(1.7)" })
      .fromTo(others, { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.95)
      .to(thing, { x: 0, duration: 0.62, ease: "power1.inOut" }, "+=0.55")
      .to(thing, { scale: 1, duration: 0.62, ease: "power2.inOut" }, "<")
      .to(thing, { y: -46, rotation: 9, duration: 0.3, ease: "power2.out" }, "<")
      .to(thing, { y: 0, rotation: 0, duration: 0.32, ease: "power2.in" }, ">")
      .to(thing, { scaleY: 0.9, scaleX: 1.06, duration: 0.07, ease: "power1.out" })
      .to(thing, { scaleY: 1, scaleX: 1, duration: 0.5, ease: "elastic.out(1,.45)" })
      .to(others, { y: -7, duration: 0.1, stagger: { each: 0.04, from: "end" }, ease: "power2.out" }, "<-0.05")
      .to(others, { y: 0, duration: 0.42, stagger: { each: 0.04, from: "end" }, ease: "bounce.out" }, "<0.1");
  }
  function showTimerFinish(state) {
    const isEl = currentLang === "el";
    const breakMin = state.min >= 45 ? 10 : 5;
    let overlay = document.getElementById("timerFinishOverlay");
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "timerFinishOverlay";
      overlay.className = "timer-finish-overlay";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.setAttribute("aria-live", "polite");
      document.body.appendChild(overlay);
    }
    let breakTime = null;
    const close = () => { if (breakTime) breakTime.stop(); overlay.hidden = true; overlay.innerHTML = ""; };
    const render = (mode) => {
      const title = mode === "break" ? (isEl ? "Διάλειμμα." : "Break.")
        : mode === "ready" ? (isEl ? "Διάλειμμα τέλος." : "Break over.")
        : (isEl ? "Μπράβο, πρώτο βήμα έγινε." : "Well done — first step done.");
      const copy = mode === "break" ? (isEl ? "Πιες νερό, τεντώσου ή παίξε. Εμείς μετράμε." : "Drink water, stretch or play. We count.")
        : mode === "ready" ? (isEl ? "Όταν είσαι έτοιμος, ξεκίνα εσύ. Τίποτα δεν ξεκινά μόνο του." : "Start when you are ready. Nothing starts on its own.")
        : (isEl ? "Ολοκλήρωσες " + state.min + " λεπτά. Τώρα διάλειμμα — είναι μέρος του πλάνου." : window.NepsisI18n.t("You finished {n} minutes. Break now — it is part of the plan.").replace("{n}", state.min));
      // The lights went down for the session. They come back on when it is done.
      overlay.className = "timer-finish-overlay" + (mode === "done" ? " is-done on-paper" : "");
      overlay.innerHTML =
        '<div class="timer-finish-card">' + (mode === "done" && state.newThing ? finishShelf(state) : "") + '<h2>' + title + '</h2><p>' + copy + '</p>' +
        (mode === "done" && state.newThing ? '<p class="timer-finish-new"><b>' + (isEl ? "Καινούργιο στο ράφι σου" : "New on your shelf") + '</b> <span>' + (isEl ? state.newThing.el : state.newThing.en) + '</span> <a href="my-nepsis#shelf">' + (isEl ? "Δες το ράφι" : "See the shelf") + '</a></p>' : "") +
        (mode === "done" && !state.newThing && nextWinText() ? '<p class="timer-finish-new"><b>' + nextWinText() + '</b></p>' : "") +
        (mode === "done" && window.NepsisPhoneDown && window.NepsisPhoneDown.earned() ? '<p class="timer-finish-down">' + window.NepsisPhoneDown.earned() + '</p>' : "") +
        (mode === "break" ? '<div data-break-time></div>' : "") +
        '<div class="timer-finish-actions">' +
        (mode === "done" ? '<button type="button" class="is-main" data-finish-break>' + (isEl ? "Ξεκίνα διάλειμμα " + breakMin + "′" : "Start a " + breakMin + "-minute break") + '</button>' +
          '<button type="button" class="is-quiet" data-finish-more>' + (isEl ? "Συνεχίζω άλλα " + state.min + " λεπτά" : window.NepsisI18n.t("Keep going for {n} more minutes").replace("{n}", state.min)) + '</button>' : "") +
        (mode === "ready" ? '<button type="button" class="is-main" data-finish-new>' + (isEl ? "Νέα συνεδρία" : "New session") + '</button>' : "") +
        '<button type="button" class="is-quiet" data-finish-close>' + (mode === "break" ? (isEl ? "Παράλειψη διαλείμματος" : "Skip break") : (isEl ? "Τέλος για τώρα" : "Done for now")) + '</button>' +
        '</div>' +
        (mode === "done" ? '<div class="timer-return" data-return-block><p>' + (isEl ? "Αύριο ίδια ώρα;" : "Same time tomorrow?") + '</p><div class="timer-return-actions">' +
          '<button type="button" data-return-optin>' + (isEl ? "Ναι, θύμισέ μου" : "Yes, remind me") + '</button>' +
          '<button type="button" class="is-quiet" data-return-no>' + (isEl ? "Όχι, ευχαριστώ" : "No, thanks") + '</button></div></div>' : "") +
        '</div>';
      overlay.hidden = false;
      if (mode === "done" && state.newThing) landOnShelf(overlay.querySelector(".finish-shelf"));
      const breakBtn = overlay.querySelector("[data-finish-break]");
      if (breakBtn) breakBtn.addEventListener("click", () => {
        unlockStageAudio();
        render("break");
      });
      const moreBtn = overlay.querySelector("[data-finish-more]");
      if (moreBtn) moreBtn.addEventListener("click", async () => {
        unlockStageAudio();
        close();
        await resetStage(state);
        goToStage(state.min, true);
      });
      const restBox = overlay.querySelector("[data-break-time]");
      if (restBox) breakTime = window.nepsisBreak(restBox, {
        until: Date.now() + breakMin * 60000,
        countClass: "timer-finish-count",
        onTime: () => {
          playStageChime();
          try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
        },
        onOver: () => render("ready")
      });
      const newBtn = overlay.querySelector("[data-finish-new]");
      if (newBtn) newBtn.addEventListener("click", () => { close(); resetStage(state); });
      overlay.querySelector("[data-finish-close]").addEventListener("click", close);
      const returnBlock = overlay.querySelector("[data-return-block]");
      if (returnBlock) {
        returnBlock.querySelector("[data-return-no]").addEventListener("click", () => { returnBlock.remove(); });
        returnBlock.querySelector("[data-return-optin]").addEventListener("click", async () => {
          const r = await optInReturnReminder(state.min);
          const time = new Date(r.at).toLocaleTimeString(isEl ? "el-GR" : "en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
          returnBlock.innerHTML = "<p>" + (isEl ? "Έγινε. Αύριο στις " + time + ", χωρίς πίεση." : "Done. Tomorrow at " + time + ", no pressure.") + "</p>";
        });
      }
      const main = overlay.querySelector(".is-main");
      if (main) main.focus({ preventScroll: true });
    };
    render("done");
  }
  function finishTimer(state) {
    if (pipState === state) pipHoldFinished = true;
    stopTimerLocally(state);
    state.left = 0;
    state.busy = false;
    state.verifying = false;
    state.onDevice = false;
    state.finishedAt = new Date().toISOString();
    if (window.nepsisAnalytics) window.nepsisAnalytics.track("session_completed", { stage: state.min, duration: state.min });
    clearTimerCredentials(state);
    draw(state);
    const onShelf = window.NepsisJourney.earned(window.NepsisJourney.count(loadProgress().days));
    markStage(state.min);
    const nowOnShelf = window.NepsisJourney.earned(window.NepsisJourney.count(loadProgress().days)).filter(function (id) { return !onShelf.includes(id); });
    state.shelf = onShelf.slice(-3);
    state.newThing = window.NepsisJourney.THINGS.find(function (thing) { return thing.id === nowOnShelf[0]; });
    saveContinueRecord(state, "");
    window.dispatchEvent(new CustomEvent("nepsis:session-completed", { detail: { minutes: state.min, stage: state.customSession ? "custom" : "standard" } }));
    playStageChime();
    try { if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]); } catch (e) {}
    showStageDoneToast(state.min);
    notifyDone(state);
    // Custom plans get their own break/reflection overlay; standard stages
    // get the persistent finish+break screen. Never auto-restart.
    if (!state.customSession) showTimerFinish(state);
    showAfter(state);
    state.el.classList.add("is-complete");
    state.el.querySelector("[data-msg]").textContent = currentLang === "el"
      ? "Ολοκληρώθηκε."
      : "Session complete.";
    renderStageLabels();
  }

  async function start(state) {
    if (state.busy) return;
    state.busy = true;
    state.el.querySelector("[data-msg]").textContent = currentLang === "el"
      ? "Ένα λεπτό, συνδέεται το χρονόμετρο…"
      : "One moment, connecting the timer…";
    dropOtherTimers(state);
    if (state.onDevice && state.startedAt && state.left > 0) {
      runOnDevice(state);
      state.busy = false;
      renderStageLabels();
      return;
    }
    if (state.customSession && !state.startedAt && timerParams.has("coachStart") && !state.freshBlock) {
      // A block that starts from its link is new: what an abandoned plan of the same length left behind is not its time.
      state.freshBlock = true;
      clearTimerCredentials(state);
    }
    renderStageLabels();
    try {
      let result = await timerRequest("start", state);
      if (result.completed && state.customSession && !state.startedAt) {
        // A custom block start is always a NEW block (first block of a
        // plan, or next block after a break). A completed reply here can
        // only be a stale saved session of the same duration (e.g. 60')
        // from an earlier plan whose credentials were never cleared —
        // it must not instantly "complete" the new plan. Drop the stale
        // credentials and start fresh, still server-verified.
        clearTimerCredentials(state);
        result = await timerRequest("start", state);
      }
      if (result.completed) {
        finishTimer(state);
        return;
      }
      state.left = Math.max(0, Number(result.remaining_seconds) || 0);
      if (result.active !== true) {
        stopTimerLocally(state);
        draw(state);
        state.el.querySelector("[data-msg]").textContent = timerErrorText();
        return;
      }
      const isResume = !!state.startedAt;
      if (window.nepsisAnalytics) {
        if (!isResume) window.nepsisAnalytics.track("stage_selected", { stage: state.min, duration: state.min });
        window.nepsisAnalytics.track(isResume ? "timer_resumed" : "timer_started", { stage: state.min, duration: state.min });
      }
      state.running = true;
      if (state.customSession) {
        const plan = new URLSearchParams(window.location.search);
        plan.delete("coachStart");
        try { localStorage.setItem(OWN_PLAN_KEY, JSON.stringify({ minutes: state.min, query: plan.toString(), at: Date.now() })); } catch (e) {}
      }
      if (!state.startedAt) {
        state.startedAt = new Date().toISOString();
        state.intention = (state.el.querySelector("[data-intention-input]").value || "").trim().slice(0, 200);
        saveTimerCredentials(state);
      }
      document.body.classList.add("zen-active");
      joinFocusPresence();
      state.endAt = Date.now() + state.left * 1000;
      syncStageVisual(state);
      updateTabTitle();
      startTicker(state);
      draw(state);
      // Timer stays where it is: no scroll jump, no zen overlay. What to do now, unless the person already wrote it.
      state.el.querySelector("[data-msg]").textContent = state.intention ? ""
        : currentLang === "el" ? "Άσε το κινητό και κάνε ένα μικρό κομμάτι." : window.NepsisI18n.t("Put the phone down and do one small piece.");
      if (state.left === 0) {
        state.busy = false;
        await verifyTimerCompletion(state);
        return;
      }
    } catch (err) {
      if (err && err.unreachable && state.left > 0) {
        runOnDevice(state);
      } else {
        stopTimerLocally(state);
        state.el.querySelector("[data-msg]").textContent = timerErrorText();
        draw(state);
      }
    } finally {
      state.busy = false;
      renderStageLabels();
    }
  }

  async function pause(state) {
    if (!state.running || state.busy) return;
    state.busy = true;
    renderStageLabels();
    let verifyAfterPause = false;
    try {
      if (state.onDevice) {
        pauseOnDevice(state);
        state.busy = false;
        if (state.left === 0) finishTimer(state);
        return;
      }
      const result = await timerRequest("pause", state);
      if (result.completed) {
        finishTimer(state);
        return;
      }
      state.left = Math.max(0, Number(result.remaining_seconds) || 0);
      if (window.nepsisAnalytics) window.nepsisAnalytics.track("timer_paused", { stage: state.min, duration: state.min });
      stopTimerLocally(state);
      draw(state);
      verifyAfterPause = state.left === 0;
      state.el.querySelector("[data-msg]").textContent = "";
    } catch (err) {
      if (err && err.unreachable) {
        pauseOnDevice(state);
        verifyAfterPause = state.left === 0;
      } else state.el.querySelector("[data-msg]").textContent = timerErrorText();
    } finally {
      state.busy = false;
      renderStageLabels();
    }
    if (verifyAfterPause) await verifyTimerCompletion(state);
  }

  async function verifyTimerCompletion(state) {
    if (state.busy || state.verifying) return;
    state.busy = true;
    state.verifying = true;
    if (state.onDevice) {
      finishTimer(state);
      renderStageLabels();
      return;
    }
    try {
      const result = await timerRequest("complete", state);
      if (result.completed) {
        finishTimer(state);
        return;
      }
      state.left = Math.max(0, Number(result.remaining_seconds) || 0);
      state.running = result.active === true && state.left > 0;
      if (state.running) {
        state.endAt = Date.now() + state.left * 1000;
        startTicker(state);
      } else {
        stopTimerLocally(state);
      }
      draw(state);
      state.el.querySelector("[data-msg]").textContent = state.left > 0
        ? (currentLang === "el"
          ? "Ο server επιβεβαίωσε ότι απομένουν " + fmt(state.left) + ". Το χρονόμετρο συνεχίζεται."
          : "The server confirms " + fmt(state.left) + " remaining. The timer continues.")
        : timerErrorText();
    } catch (err) {
      if (err && err.unreachable) {
        // The whole time passed. Losing the connection at the end does not take it away.
        finishTimer(state);
        return;
      }
      stopTimerLocally(state);
      state.left = 0;
      draw(state);
      state.el.querySelector("[data-msg]").textContent = timerErrorText();
    } finally {
      state.busy = false;
      state.verifying = false;
      renderStageLabels();
    }
  }

  function pageTitle() {
    const el = document.querySelector("title");
    if (!el) return "Nepsis";
    return (currentLang !== "el" ? el.dataset.en : el.dataset.el) || el.textContent || "Nepsis";
  }
  // While the time runs only the timer shows. One button brings the rest of the page back, and pause does too.
  let restShown = false;
  // The clay timer never jumps: when the screen changes around it, it travels from where it was to where it stands now.
  function moveClock(change) {
    const clock = function () { return document.querySelector(".stage.is-selected .ring") || document.getElementById("timeChooser"); };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden;
    const was = clock(), from = was && was.getBoundingClientRect();
    if (was) was.getAnimations().forEach(function (one) { if (one.id === "clock-move") one.cancel(); });
    change();
    const now = clock(), to = now && now.getBoundingClientRect();
    if (still || !now.animate || !from || !from.width || !to.width) return;
    const x = from.left + from.width / 2 - to.left - to.width / 2, y = from.top + from.height / 2 - to.top - to.height / 2, size = from.width / to.width;
    if (Math.abs(x) + Math.abs(y) < 2 && Math.abs(size - 1) < 0.01) return;
    now.animate([{ transform: "translate(" + x + "px," + y + "px) scale(" + size + ")" }, { transform: "none" }],
      { duration: 620, easing: "cubic-bezier(.3,1.25,.45,1)", id: "clock-move" });
  }
  const restButton = document.getElementById("focusRest");
  function syncFocusScreen() {
    const running = Object.keys(timers).some(function (k) { return timers[k] && timers[k].running; });
    const alone = running && !restShown;
    if (alone !== document.documentElement.classList.contains("is-focusing")) moveClock(function () {
      if (alone) window.scrollTo(0, 0);
      document.documentElement.classList.toggle("is-focusing", alone);
    });
    restButton.hidden = !running;
    restButton.dataset.el = restShown ? "Μόνο το χρονόμετρο" : "Δείξε όλη τη σελίδα";
    restButton.dataset.en = restShown ? "Only the timer" : "Show the whole page";
    restButton.textContent = currentLang === "el" ? restButton.dataset.el : window.NepsisI18n.t(restButton.dataset.en);
  }
  restButton.addEventListener("click", function () { restShown = !restShown; syncFocusScreen(); });
  function syncStageVisual(state) {
    state.el.classList.toggle("is-running", !!state.running);
    if (state.running) state.el.classList.remove("is-complete");
    syncFocusScreen();
    if (state.running && pipState === state) pipHoldFinished = false;
    syncPipLauncher();
    tellTimer(state);
  }
  /* The phone-down part (phone-down.js) lives on what the timer says here. */
  function tellTimer(state, reset) {
    if (state.running) guardedTimer = state;
    window.dispatchEvent(new CustomEvent("nepsis:timer", { detail: { running: !!state.running, left: state.left, el: state.el, reset: !!reset } }));
  }
  function openTimer() { return Object.values(timers).find(function (one) { return one.running || (one.startedAt && !one.finishedAt); }); }
  window.NepsisTimer = {
    current: function () { const one = openTimer(); return one ? { running: !!one.running, left: one.left, el: one.el } : null; },
    start: function () { const one = openTimer(); if (one) start(one); else document.getElementById("practiceStart").click(); },
    pause: function () { const one = openTimer(); if (one) return pause(one); }
  };
  function updateTabTitle() {
    const calls = window.NepsisPhoneDown && window.NepsisPhoneDown.title();
    if (calls) { document.title = calls; return; }
    let running = null;
    Object.keys(timers).forEach(function (k) {
      if (timers[k] && timers[k].running) running = timers[k];
    });
    if (running && running.left > 0) {
      const focusWord = currentLang === "el" ? "Εστίαση" : "Focus";
      document.title = "(" + fmt(running.left) + ") Nepsis — " + focusWord;
    } else {
      document.title = pageTitle();
    }
  }
  function tickState(state) {
    if (!state.running || state.busy) return;
    state.left = Math.max(0, Math.ceil((state.endAt - Date.now()) / 1000));
    draw(state);
    updateTabTitle();
    if (state.left === 0) verifyTimerCompletion(state);
  }

  // Background tabs slow down normal timers, so the tick comes from a small
  // Web Worker when the browser allows it, with setInterval as the fallback.
  function startTicker(state) {
    stopTicker(state);
    const tick = function () { tickState(state); };
    if (window.Worker) {
      try {
        const worker = new Worker("assets/js/timer-worker.js");
        worker.onmessage = tick;
        worker.onerror = function () {
          worker.terminate();
          if (state.id && state.id.worker === worker) state.id = { interval: setInterval(tick, 250) };
        };
        state.id = { worker: worker };
        return;
      } catch (e) { /* fall back below */ }
    }
    state.id = { interval: setInterval(tick, 250) };
  }
  function stopTicker(state) {
    if (state.id) {
      if (state.id.worker) state.id.worker.terminate();
      if (state.id.interval) clearInterval(state.id.interval);
    }
    state.id = null;
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) return;
    Object.keys(timers).forEach(function (k) { if (timers[k].running) tickState(timers[k]); });
  });

  // Opt-in floating mini timer (Document Picture-in-Picture).
  // The window only mirrors the existing tick — it never starts a second clock —
  // and closing it leaves the page timer alone. The launcher is omitted entirely
  // where requestWindow is missing, so Safari and Firefox stay unchanged.
  var pipWindow = null;
  var pipState = null;
  var pipLauncher = null;
  var pipLauncherState = null;
  var pipHoldFinished = false;
  var pipFinishTimer = null;
  var pipFinishArmed = false;
  var pipOpening = false;

  function pipSupported() {
    try {
      return !!(window.documentPictureInPicture &&
        typeof window.documentPictureInPicture.requestWindow === "function");
    } catch (e) {
      return false;
    }
  }

  function livePipWindow() {
    try {
      var live = window.documentPictureInPicture && window.documentPictureInPicture.window;
      if (live && !live.closed) {
        pipWindow = live;
        return live;
      }
    } catch (e) {}
    if (pipWindow && !pipWindow.closed) return pipWindow;
    return null;
  }

  function stageNeedsLauncher(st) {
    if (!st || st.left <= 0 || st.el.classList.contains("is-complete")) return false;
    if (st.running) return true;
    // A paused session can reopen the window; a stage that never started cannot.
    return !!st.sessionId;
  }

  function initPipLauncher() {
    if (!pipSupported() || pipLauncher) return;
    pipLauncher = document.createElement("button");
    pipLauncher.type = "button";
    pipLauncher.className = "pip-timer-btn";
    pipLauncher.hidden = true;
    pipLauncher.setAttribute("aria-expanded", "false");
    pipLauncher.innerHTML =
      '<span class="pip-dot" aria-hidden="true"></span>' +
      '<span data-el="Μίνι χρονόμετρο" data-en="Mini timer">Μίνι χρονόμετρο</span>';
    pipLauncher.addEventListener("click", function () {
      if (pipLauncherState) openMiniTimer(pipLauncherState);
    });
    document.body.appendChild(pipLauncher);
  }

  // Study with a friend: the link only says when this timer ends, so both finish together. No server, no name.
  const TOGETHER_MIN = 5;
  const togetherBtn = document.createElement("button");
  togetherBtn.type = "button";
  togetherBtn.className = "together-btn";
  togetherBtn.hidden = true;
  togetherBtn.dataset.el = "Κάλεσε έναν φίλο"; togetherBtn.dataset.en = "Invite a friend";
  document.body.appendChild(togetherBtn);
  let togetherState = null;
  function clockTime(ms) { return new Date(ms).toLocaleTimeString(currentLang === "el" ? "el-GR" : "en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); }
  function syncTogether() {
    const state = Object.values(timers).find(function (t) { return t.running && t.endAt && t.left >= TOGETHER_MIN * 60 - 5; }) || null;
    if (state !== togetherState) {
      if (togetherState) togetherState.el.querySelector("[data-together]").replaceChildren();
      togetherState = state;
    }
    togetherBtn.hidden = !state;
    togetherBtn.textContent = currentLang === "el" ? togetherBtn.dataset.el : window.NepsisI18n.t(togetherBtn.dataset.en);
    const box = state && state.el.querySelector("[data-together]");
    if (box && box.previousElementSibling !== togetherBtn) box.before(togetherBtn);
  }
  togetherBtn.addEventListener("click", async function () {
    const state = togetherState;
    if (!state) return;
    const url = new URL("practice", document.baseURI);
    url.search = "?together=" + Math.round(state.endAt / 1000);
    const text = (currentLang === "el" ? "Διαβάζω τώρα ως τις {time}. Κάτσε μαζί μου." : window.NepsisI18n.t("I am studying now until {time}. Sit with me.")).replace("{time}", clockTime(state.endAt));
    if (navigator.share) {
      try { await navigator.share({ title: "Nepsis", text: text, url: url.href }); return; } catch (e) { if (e && e.name === "AbortError") return; }
    }
    const say = state.el.querySelector("[data-together]");
    try {
      await navigator.clipboard.writeText(text + " " + url.href);
      say.textContent = currentLang === "el" ? "Ο σύνδεσμος αντιγράφηκε. Στείλ’ τον στον φίλο σου." : window.NepsisI18n.t("Link copied. Send it to your friend.");
    } catch (e) {
      const link = document.createElement("a");
      link.href = link.textContent = url.href;
      say.replaceChildren(currentLang === "el" ? "Αντίγραψε αυτόν τον σύνδεσμο: " : window.NepsisI18n.t("Copy this link:") + " ", link);
    }
  });

  function syncPipLauncher() {
    syncTogether();
    if (!pipLauncher) return;
    var running = null;
    var paused = null;
    Object.keys(timers).forEach(function (k) {
      var st = timers[k];
      if (!stageNeedsLauncher(st)) return;
      if (st.running) running = st;
      else paused = st;
    });
    pipLauncherState = running || paused;
    if (!pipLauncherState) {
      pipLauncher.hidden = true;
    } else {
      var ring = pipLauncherState.el.querySelector(".ring");
      if (ring && pipLauncher.previousElementSibling !== ring) {
        ring.insertAdjacentElement("afterend", pipLauncher);
      }
      pipLauncher.hidden = false;
    }
    pipLauncher.setAttribute("aria-expanded", livePipWindow() ? "true" : "false");
    if (pipState) renderPip();
  }

  function pipCopy() {
    var say = function (el, en) {
      return currentLang === "el" ? el : (window.NepsisI18n ? window.NepsisI18n.t(en) : en);
    };
    return {
      pause: say("Παύση", "Pause"),
      resume: say("Συνέχεια", "Resume"),
      close: say("Κλείσιμο", "Close"),
      checking: say("Έλεγχος…", "Checking…"),
      paused: say("Σε παύση", "Paused"),
      done: say("Ολοκληρώθηκε.", "Session complete."),
      shelf: say("Καινούργιο στο ράφι σου", "New on your shelf")
    };
  }

  function pipIsFinished(state) {
    if (!state || state.running) return false;
    if (pipHoldFinished && pipState === state) return true;
    return state.left === 0 && state.el.classList.contains("is-complete");
  }

  // The window wears the site's own stylesheet, so the clock, the wall and the button are the same ones.
  function copyPipStyles(doc) {
    if (doc.head.querySelector("link[data-pip-timer]")) return;
    var site = document.querySelector('link[rel="stylesheet"][href*="nepsis.css"]').href;
    [site, site.replace("nepsis.css", "mini-timer.css")].forEach(function (href) {
      var link = doc.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      link.setAttribute("data-pip-timer", "");
      doc.head.appendChild(link);
    });
  }

  function onPipAction() {
    var state = pipState;
    if (!state) return;
    if (pipIsFinished(state)) {
      var win = livePipWindow();
      if (win) {
        try { win.close(); } catch (e) {}
      }
      return;
    }
    if (state.busy) return;
    if (state.running) pause(state);
    else if (state.left > 0) start(state);
  }

  function armPipFinishClose() {
    if (pipFinishArmed) return;
    pipFinishArmed = true;
    clearTimeout(pipFinishTimer);
    pipFinishTimer = setTimeout(function () {
      pipFinishTimer = null;
      if (pipState && pipIsFinished(pipState)) {
        var open = livePipWindow();
        if (open) {
          try { open.close(); } catch (e) {}
        }
      }
    }, 8000);
  }

  function renderPip() {
    var win = livePipWindow();
    if (!win || !pipState) return;
    pipWindow = win;
    var state = pipState;
    if (state.running) {
      pipHoldFinished = false;
      pipFinishArmed = false;
      clearTimeout(pipFinishTimer);
      pipFinishTimer = null;
    }
    var root = win.document.querySelector(".pip-timer");
    if (!root) return;
    var finished = pipIsFinished(state);
    var copy = pipCopy();
    var page = win.document.documentElement;
    page.lang = document.documentElement.lang;
    page.dataset.light = document.documentElement.dataset.light || "day";
    var paused = !finished && !state.running && !state.busy;
    var part = function (name) { return root.querySelector(name); };
    var write = function (node, words) { if (node.textContent !== words) node.textContent = words; };
    root.classList.toggle("is-finished", finished);
    root.classList.toggle("is-paused", paused);
    renderTime(part(".clock__time"), fmt(finished ? 0 : state.left));
    part(".prog").setAttribute("stroke-dashoffset", String(finished || !state.total ? C : C * (1 - state.left / state.total)));
    if (window.NepsisKnob) window.NepsisKnob.show(part(".clock"), finished ? 0 : state.left / 60);
    // At the end the new object of the shelf takes the place of the clock.
    var thing = finished ? state.newThing : null;
    var picture = part(".mini__thing");
    picture.hidden = !thing;
    if (thing) picture.src = new URL("assets/things/" + thing.id + ".webp", document.baseURI).href;
    part(".clock").hidden = !!thing;
    write(part(".mini__stage"), finished ? copy.done : paused ? copy.paused : state.el.querySelector("[data-stage-name]").textContent);
    write(part(".mini__what"), thing ? copy.shelf : finished ? "" : state.intention || "");
    var action = part(".mini__action");
    write(action, finished ? copy.close : state.busy ? copy.checking : state.running ? copy.pause : copy.resume);
    action.disabled = !finished && (state.busy || (!state.running && state.left <= 0));
    if (finished) armPipFinishClose();
  }

  function buildPipDocument(win) {
    var doc = win.document;
    doc.documentElement.lang = currentLang;
    if (!doc.head.querySelector("meta[name='viewport']")) {
      var meta = doc.createElement("meta");
      meta.setAttribute("name", "viewport");
      meta.setAttribute("content", "width=device-width, initial-scale=1");
      doc.head.appendChild(meta);
    }
    copyPipStyles(doc);
    doc.title = "Nepsis";
    doc.body.textContent = "";
    var root = doc.createElement("div");
    root.className = "pip-timer mini";
    root.innerHTML =
      '<div class="mini__shelf">' +
        '<div class="clock"><svg viewBox="0 0 150 150" aria-hidden="true"><circle class="prog" cx="75" cy="75" r="66" stroke-linecap="round" stroke-dasharray="' + C + '"/></svg>' +
        '<span class="dial__knob"></span><div class="clock__time" role="timer"></div></div>' +
        '<img class="mini__thing" alt="" hidden>' +
      '</div>' +
      '<div class="mini__side"><p class="mini__stage" aria-live="polite"></p><p class="mini__what"></p>' +
      '<button type="button" class="btn mini__action"></button></div>';
    doc.body.appendChild(root);
    root.querySelector(".mini__action").addEventListener("click", onPipAction);
  }

  function releasePipWindow() {
    pipWindow = null;
    pipState = null;
    pipHoldFinished = false;
    pipFinishArmed = false;
    clearTimeout(pipFinishTimer);
    pipFinishTimer = null;
    syncPipLauncher();
  }

  function bindPipWindow(win, state) {
    pipWindow = win;
    pipState = state;
    if (state.running) pipHoldFinished = false;
    buildPipDocument(win);
    renderPip();
    syncPipLauncher();
    win.addEventListener("pagehide", function () {
      if (pipWindow === win) releasePipWindow();
    });
  }

  function openMiniTimer(state) {
    if (!state || !pipSupported() || pipOpening) return;
    var existing = livePipWindow();
    if (existing) {
      pipWindow = existing;
      pipState = state;
      if (state.running) pipHoldFinished = false;
      if (!existing.document.querySelector(".pip-timer")) buildPipDocument(existing);
      renderPip();
      try { existing.focus(); } catch (e) {}
      syncPipLauncher();
      return;
    }
    // requestWindow consumes the click's user activation and must stay in this turn.
    pipOpening = true;
    var requested = state;
    documentPictureInPicture.requestWindow({ width: 400, height: 230 }).then(function (win) {
      pipOpening = false;
      bindPipWindow(win, requested);
    }).catch(function () {
      pipOpening = false;
    });
  }

  initPipLauncher();

  // Completion notification, only after the visitor turns it on with a click.
  var NOTIFY_KEY = "nepsis-timer-notify";
  function notifyEnabled() {
    if (!NOTIFY_KEY) return false;
    try { return "Notification" in window && Notification.permission === "granted" && localStorage.getItem(NOTIFY_KEY) === "1"; } catch (e) { return false; }
  }
  function notifyDone(state) {
    if (!notifyEnabled() || !document.hidden) return;
    try {
      new Notification("Nepsis", {
        body: currentLang === "el" ? "Ολοκλήρωσες το στάδιο των " + state.min + " λεπτών." : "You finished the " + state.min + "-minute stage.",
        icon: "assets/brand/nepsis-mark.svg"
      });
    } catch (e) { /* some mobile browsers only allow notifications from a service worker */ }
  }
  var notifyRow = document.createElement("div");
  notifyRow.className = "notify-row";
  var notifyBtn = document.createElement("button");
  notifyBtn.type = "button";
  notifyBtn.className = "notify-btn";
  var notifyBlocked = document.createElement("p");
  notifyBlocked.className = "notify-blocked";
  notifyBlocked.hidden = true;
  notifyBlocked.setAttribute("aria-live", "polite");
  notifyBlocked.setAttribute("data-el", "Οι ειδοποιήσεις μπλοκαρίστηκαν από τον περιηγητή. Μπορείς να τις επιτρέψεις από τις ρυθμίσεις της σελίδας και να ξαναπατήσεις το κουμπί.");
  notifyBlocked.setAttribute("data-en", "Notifications were blocked by the browser. You can allow them in the page settings and press the button again.");
  notifyRow.appendChild(notifyBtn);
  notifyRow.appendChild(notifyBlocked);
  if ("Notification" in window) grid.insertAdjacentElement("afterend", notifyRow);
  var notifyBlockedFlag = false;
  function notificationsBlocked() {
    try { if ("Notification" in window && Notification.permission === "denied") return true; } catch (e) {}
    return notifyBlockedFlag;
  }
  function renderNotifyBtn() {
    // renderStageLabels can run before this block has executed.
    if (!notifyBtn || !("Notification" in window)) return;
    const on = notifyEnabled();
    const blocked = notificationsBlocked();
    notifyBtn.setAttribute("aria-pressed", on ? "true" : "false");
    notifyBtn.textContent = on
      ? (currentLang === "el" ? "🔔 Κλείσε τις ειδοποιήσεις" : "🔔 Turn off notifications")
      : (currentLang === "el" ? "Ειδοποίησέ με όταν τελειώνει ένα στάδιο" : "Notify me when a stage ends");
    if (notifyBlocked) {
      const copy = notifyBlocked.getAttribute(currentLang !== "el" ? "data-en" : "data-el");
      notifyBlocked.textContent = copy;
      notifyBlocked.hidden = !blocked;
    }
  }
  notifyBtn.addEventListener("click", function () {
    if (notifyEnabled()) {
      notifyBlockedFlag = false;
      try { localStorage.removeItem(NOTIFY_KEY); } catch (e) {}
      renderNotifyBtn();
      return;
    }
    var before = "default";
    try { before = Notification.permission; } catch (e) {}
    if (before === "denied") {
      notifyBlockedFlag = true;
      renderNotifyBtn();
      return;
    }
    var started = Date.now();
    Promise.resolve(Notification.requestPermission()).then(function (perm) {
      if (perm === "granted") {
        notifyBlockedFlag = false;
        try { localStorage.setItem(NOTIFY_KEY, "1"); } catch (e) {}
      } else if (perm === "denied" || (perm !== "granted" && (Date.now() - started) < 300)) {
        notifyBlockedFlag = true;
      }
      renderNotifyBtn();
    }).catch(function () {
      notifyBlockedFlag = true;
      renderNotifyBtn();
    });
  });
  renderNotifyBtn();
  scheduleReturnReminder();

  function renderStageLabels() {
    renderNotifyBtn();
    STAGES.forEach(function (s, i) {
      const st = timers[s.min];
      if (!st) return;
      const card = st.el;
      card.querySelector("[data-stage-name]").textContent = currentLang === "el" ? s.el + " · " + s.min + " λεπτά" : s.en + " · " + s.min + " min";
      card.querySelector("[data-stage-desc]").textContent = currentLang === "el" ? s.d : s.de;
      var intentionField = card.querySelector("[data-intention-field]");
      var intentionInput = card.querySelector("[data-intention-input]");
      var intentionLabel = card.querySelector("[data-intention-label]");
      var intentionLive = card.querySelector("[data-intention-live]");
      if (intentionLabel) intentionLabel.textContent = currentLang === "el" ? "Ποιο είναι το ένα πράγμα που θα κάνεις τώρα;" : "What is the one thing you will do now?";
      if (intentionInput) intentionInput.placeholder = currentLang === "el" ? "Προαιρετικά · μία σύντομη πρόθεση" : "Optional · one short intention";
      if (intentionField) intentionField.hidden = !!(st.startedAt || st.finishedAt);
      if (intentionLive) {
        intentionLive.textContent = st.intention || "";
        intentionLive.hidden = !st.startedAt || !st.intention;
      }
      card.querySelector("[data-start]").disabled = st.busy;
      var pauseIc = '<span class="timer-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg></span>';
      var playIc = '<span class="timer-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></span>';
      card.querySelector("[data-start]").innerHTML = st.busy
        ? (currentLang === "el" ? "Συνδέεται…" : "Connecting…")
        : st.running
          ? pauseIc + (currentLang === "el" ? "Παύση" : "Pause")
          : st.finishedAt
            ? (currentLang === "el" ? "Νέα συνεδρία" : "New session")
            : st.startedAt
              ? playIc + (currentLang === "el" ? "Συνέχεια" : "Resume")
              : playIc + (currentLang === "el" ? "Έναρξη" : "Start");
      var resetBtn = card.querySelector("[data-reset]");
      if (resetBtn) {
        resetBtn.hidden = !(st.running || (st.startedAt && !st.finishedAt));
        resetBtn.textContent = currentLang === "el" ? "Επαναφορά" : "Reset";
      }
      card.classList.toggle("is-selected", !!(s.custom || st.running || st.startedAt || st.finishedAt || st.busy));
      card.querySelector(".top span").textContent = s.custom
        ? (currentLang === "el" ? "Δικός σου χρόνος" : "Your timer")
        : (currentLang === "el" ? "Στάδιο " : "Stage ") + (i + 1);
    });
    syncPipLauncher();
  }

  let timersRestored = Promise.resolve();
  // A session that ended while away is announced only when every script of the page is there to hear it.
  const pageReady = new Promise(function (resolve) { document.addEventListener("DOMContentLoaded", resolve, { once: true }); });
  async function restoreTimers() {
    await Promise.all(STAGES.map(async function (stage) {
      const state = timers[stage.min];
      // Arrival with coachStart is a NEW custom block (plan start or next
      // block after a break), not a reload: never restore/finish a saved
      // same-duration session here, or a stale completed 60' instantly
      // "completes" the new plan. The handoff Start creates/resumes the
      // server session; a plain reload (no coachStart) still restores.
      if (state.customSession && timerParams.has("coachStart")) return;
      // Someone who just chose another time does not see the old one first, only whether it had finished.
      const replaced = !!timers[Number(timerParams.get("growthStart"))] && stage.min !== Number(timerParams.get("growthStart"));
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(timerStorageKey(state)) || "null"); } catch (e) {}
      if (saved && saved.device === true) {
        if (replaced) clearTimerCredentials(state); else await restoreOnDevice(state, saved);
        return;
      }
      if (!saved || typeof saved.token !== "string" || !/^[0-9a-f]{64}$/.test(saved.token) ||
          typeof saved.session_id !== "string") return;

      state.sessionToken = saved.token;
      state.sessionId = saved.session_id;
      state.intention = String(saved.intention || "").slice(0, 200);
      state.busy = !replaced;
      renderStageLabels();
      try {
        const result = await timerRequest("status", state);
        if (state.sessionToken !== saved.token) return; // another timer was started meanwhile
        if (result.completed) {
          await pageReady;
          finishTimer(state);
          return;
        }
        if (replaced) return;
        state.left = Math.max(0, Number(result.remaining_seconds) || 0);
        state.running = result.active === true && state.left > 0;
        // Paused counts as started too: it says "continue" and can be reset.
        if (state.running || state.left < state.total) state.startedAt = new Date(Date.now() - Math.max(0, state.total - state.left) * 1000).toISOString();
        if (state.running) {
          document.body.classList.add("zen-active");
          joinFocusPresence();
          state.endAt = Date.now() + state.left * 1000;
          startTicker(state);
          // Timer stays where it is: no scroll jump, no zen overlay.
        } else {
          stopTimerLocally(state);
        }
        syncStageVisual(state);
        updateTabTitle();
        draw(state);
      } catch (err) {
        state.el.querySelector("[data-msg]").textContent = timerErrorText();
      } finally {
        state.busy = false;
        renderStageLabels();
      }
    }));
  }

  // ---------- progress on this device (no account) ----------
  const PROGRESS_KEY = "nepsis-progress:guest";
  function progressStorageKey() { return sbUser && sbUser.id ? PROGRESS_KEY + ":user:" + sbUser.id : PROGRESS_KEY; }
  const FACTS = {
    5:  { el: "Η Gloria Mark (UC Irvine) βρήκε ότι ο μέσος χρόνος σε μία οθόνη πριν την αλλαγή έπεσε από περίπου 2,5 λεπτά το 2004 σε περίπου 47 δευτερόλεπτα γύρω στο 2020.",
          en: "Gloria Mark (UC Irvine) found that the average time people spend on one screen before switching fell from about 2.5 minutes in 2004 to about 47 seconds around 2020.",
          src: '<a href="https://www.universityofcalifornia.edu/news/cant-pay-attention-youre-not-alone" target="_blank" rel="noopener noreferrer">Gloria Mark · University of California</a>' },
    10: { el: "Σε παλιότερη έρευνα του Florida State University, όσοι έπαιρναν ειδοποιήσεις έκαναν περισσότερα λάθη σε δύσκολο έργο προσοχής, ακόμα και χωρίς να αγγίξουν το κινητό.",
          en: "In an older Florida State University study, people who received notifications made more errors on a demanding attention task, even without touching their phone.",
          src: '<a href="https://pubmed.ncbi.nlm.nih.gov/26121498/" target="_blank" rel="noopener noreferrer">Stothart, Mitchum & Yehnert · 2015 · PubMed</a>' },
    25: { el: "Μελέτη του 2026 στο Computers in Human Behavior (180 φοιτητές) εκτίμησε ότι μία ειδοποίηση μπορεί να επιβραδύνει την επεξεργασία πληροφοριών για περίπου 7 δευτερόλεπτα. Είναι μέση τιμή ενός πειράματος, όχι καθολικός κανόνας.",
          en: "A 2026 study in Computers in Human Behavior (180 students) estimated that one notification can slow information processing by about 7 seconds. This is an average from one experiment, not a universal rule.",
          src: '<a href="https://doi.org/10.1016/j.chb.2026.108926" target="_blank" rel="noopener noreferrer">Fournier et al. · Computers in Human Behavior · 2026</a>' },
    45: { el: "Μελέτη με 221 προπτυχιακούς φοιτητές του University of British Columbia, σε δύο περιόδους μίας εβδομάδας, βρήκε ότι ανέφεραν περισσότερη απροσεξία όταν είχαν ενεργές ειδοποιήσεις και το κινητό κοντά τους.",
          en: "A study of 221 University of British Columbia undergraduates across two one-week periods found that they reported more inattention when notifications were on and their phones were nearby.",
          src: '<a href="https://doi.org/10.1145/2858036.2858359" target="_blank" rel="noopener noreferrer">Kushlev, Proulx & Dunn · CHI 2016</a>' },
    60: { el: "Στην ίδια μελέτη, όταν οι ειδοποιήσεις ήταν απενεργοποιημένες και τα κινητά μακριά, οι φοιτητές ανέφεραν λιγότερη απροσεξία σε σύγκριση με την εβδομάδα των ειδοποιήσεων.",
          en: "In the same study, participants reported less inattention when notifications were off and their phones were kept away, compared with the notification week.",
          src: "University of British Columbia" }
  };
  const DISTRACTIONS = [
    ["notification", "Ειδοποίηση", "Notification"],
    ["phone", "Κινητό", "Phone"],
    ["thought", "Σκέψη", "Thought"],
    ["tired", "Κούραση", "Tiredness"],
    ["none", "Τίποτα", "Nothing"]
  ];
  function fmtKey(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function loadProgress() { try { return JSON.parse(localStorage.getItem(progressStorageKey())) || { days: {}, distractions: {} }; } catch (e) { return { days: {}, distractions: {} }; } }
  function storeProgress(p) { try { localStorage.setItem(progressStorageKey(), JSON.stringify(p)); } catch (e) {} }
  function saveProgress(p) { storeProgress(p); sbPush(p); }
  function markStage(min) {
    if (document.documentElement.dataset.courseFocus === "1") return;
    const p = loadProgress(), k = fmtKey(new Date());
    p.days[k] = p.days[k] || [];
    if (!p.days[k].includes(min)) p.days[k].push(min);
    saveProgress(p);
    renderProgress();
  }
  function currentStreak(p) {
    const d = new Date();
    const cardDates = (window.NepsisDailyCard ? window.NepsisDailyCard.doneDates() : []);
    const has = function (k) { return (p.days[k] && p.days[k].length > 0) || cardDates.includes(k); };
    if (!has(fmtKey(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (has(fmtKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function totalDays(p) { return Object.keys(p.days).filter(function (k) { return p.days[k].length > 0; }).length; }
  function distractionLine(p) {
    const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 6);
    const from = fmtKey(cutoff), counts = {};
    Object.keys(p.distractions || {}).forEach(function (k) {
      if (k >= from) p.distractions[k].forEach(function (w) { counts[w] = (counts[w] || 0) + 1; });
    });
    const words = Object.keys(counts).filter(function (w) { return w !== "none"; });
    const isEl = currentLang === "el";
    if (!words.length) return isEl ? "Αυτή την εβδομάδα δεν έχεις σημειώσει ακόμα τι σε αποσπά." : "You have not noted what distracts you this week yet.";
    words.sort(function (a, b) { return counts[b] - counts[a]; });
    const top = DISTRACTIONS.filter(function (d) { return d[0] === words[0]; })[0];
    return (isEl ? "Η συχνότερη αποσπαστική σου σκέψη αυτή την εβδομάδα: " + top[1] : "Your most frequent distraction this week: " + top[2]) + ".";
  }
  function renderProgress() {
    renderNextWin();
    const el = $("progress");
    if (!el) return;
    const p = loadProgress(), today = p.days[fmtKey(new Date())] || [];
    const isEl = currentLang === "el";
    const streak = currentStreak(p), total = totalDays(p);
    const streakLabel = isEl ? "Μέρες σερί" : "Day streak";
    const totalLabel = isEl ? "Ημέρες με προσπάθεια" : "Active days";
    const todayLine = today.length > 0
      ? (isEl ? "Σήμερα ολοκλήρωσες τουλάχιστον ένα στάδιο. Μπράβο!" : "You completed at least one stage today. Well done!")
      : (isEl ? "Κάθε μικρή προσπάθεια μετράει. Ξεκίνα σήμερα όποτε θέλεις." : "Every small effort counts. Start whenever you are ready.");
    const badges = [5, 10, 25, 45, 60].map(function (m, i) {
      const done = today.includes(m);
      return '<span class="badge2' + (done ? ' done' : '') + '">' + (done ? "✓ " : "") + (i + 1) + " · " + m + (isEl ? " λ." : " min") + '</span>';
    }).join("");
    const deviceLine = sbUser
      ? (isEl ? "Η πρόοδός σου αποθηκεύεται στη συσκευή και συγχρονίζεται στον λογαριασμό σου." : "Your progress is saved on this device and synced to your account.")
      : (isEl ? "Μένει σε αυτή τη συσκευή μέχρι να συνδεθείς." : "It stays on this device until you sign in.");
    el.innerHTML =
      '<div class="streak">' + (isEl ? "Η προσπάθειά σου μέχρι σήμερα" : "Your progress so far") + '</div>' +
      '<div class="progress-overview">' +
        '<div class="progress-stat"><span>' + streakLabel + '</span><strong>' + streak + '</strong></div>' +
        '<div class="progress-stat"><span>' + totalLabel + '</span><strong>' + total + '</strong></div>' +
      '</div>' +
      '<div>' + todayLine + '</div>' +
      '<details class="progress-section">' +
        '<summary>' + (isEl ? "Η πρόοδός μου ανά στάδιο" : "My progress by stage") + '</summary>' +
        '<div class="section-content"><div class="badges">' + badges + '</div><div class="dayline">' + dayBars(today) + '</div></div>' +
      '</details>' +
      '<details class="progress-section" id="achievements">' +
        '<summary>' + (isEl ? "Τα παράσημα και τα επιτεύγματά μου" : "My medals and achievements") + '</summary>' +
        '<div class="section-content"><div class="medals">' + medalsHtml(p, streak, total) + '</div></div>' +
      '</details>' +
      '<div class="progress-section">' +
        '<button type="button" class="btn btn-primary" id="shareBtn">' + (isEl ? "Μοιράσου το σερί μου" : "Share my streak") + '</button>' +
        '<div class="sub" style="margin-top:12px">' + distractionLine(p) + '</div>' +
        (sbUser ? '<div class="sub" id="syncMsg" style="font-size:.85rem">' + syncMsg + '</div>' : '') +
        '<div class="sub" style="font-size:.85rem">' + deviceLine + '</div>' +
      '</div>';
    const shareEl = el.querySelector('#shareBtn');
    if (shareEl) shareEl.addEventListener('click', shareStreak);
    renderCalendar();
  }
  function openFocusDiary(state, reflection, status, button) {
    const isEl = currentLang === "el";
    const payload = {
      timestamp: state.startedAt || state.finishedAt || new Date().toISOString(),
      completedAt: state.finishedAt || new Date().toISOString(),
      durationMinutes: state.min,
      intention: String(state.intention || "").slice(0, 200),
      reflection: String(reflection || "").slice(0, 1200)
    };
    const diaryUrl = new URL("diary#focus-session", window.location.href);
    const diaryWindow = window.open(diaryUrl.href, "_blank");
    if (!diaryWindow) {
      status.textContent = isEl
        ? "Το πρόγραμμα περιήγησης μπλόκαρε τη νέα καρτέλα. Επίτρεψε τα αναδυόμενα παράθυρα και δοκίμασε ξανά."
        : "Your browser blocked the new tab. Allow pop-ups and try again.";
      return;
    }
    button.disabled = true;
    status.textContent = isEl
      ? "Άνοιξε ή δημιούργησε το ημερολόγιό σου και ξεκλείδωσέ το για ασφαλή αποθήκευση…"
      : "Open or set up your diary, then unlock it to save securely…";
    let sent = false;
    let finished = false;
    const origin = window.location.origin;
    const cleanup = function () {
      window.removeEventListener("message", onMessage);
      clearTimeout(timeout);
    };
    const onMessage = function (event) {
      if (event.origin !== origin || event.source !== diaryWindow || !event.data) return;
      if (event.data.type === "nepsis-diary-ready" && !sent) {
        sent = true;
        diaryWindow.postMessage({ type: "nepsis-focus-entry", requestId: "focus-" + Date.now() + "-" + state.min, payload: payload }, origin);
      } else if (event.data.type === "nepsis-diary-saved") {
        finished = true;
        cleanup();
        status.textContent = isEl ? "Η συνεδρία αποθηκεύτηκε με ασφάλεια στο ημερολόγιό σου." : "Your session was securely saved to your diary.";
        button.textContent = isEl ? "Αποθηκεύτηκε" : "Saved";
      } else if (event.data.type === "nepsis-diary-save-error") {
        cleanup();
        button.disabled = false;
        status.textContent = isEl ? "Δεν αποθηκεύτηκε. Έλεγξε ότι το ημερολόγιο είναι ξεκλείδωτο και δοκίμασε ξανά." : "It was not saved. Check that the diary is unlocked and try again.";
      }
    };
    window.addEventListener("message", onMessage);
    const timeout = setTimeout(function () {
      if (finished) return;
      cleanup();
      button.disabled = false;
      status.textContent = isEl
        ? "Δεν ολοκληρώθηκε η σύνδεση. Άφησε ανοιχτό το ημερολόγιο και δοκίμασε ξανά."
        : "The diary connection did not finish. Keep the diary tab open and try again.";
    }, 180000);
  }

  // P1 «Σήμερα / Συνέχισε»: the last finished session and the user's own next step,
  // kept only on this device under the active identity (guest or signed-in account),
  // so the homepage card never shows another account's note on a shared device.
  function continueStorageKey() {
    return (typeof sbUser !== "undefined" && sbUser && sbUser.id)
      ? "nepsis-continue:user:" + sbUser.id
      : "nepsis-continue:guest";
  }
  function saveContinueRecord(state, nextStep) {
    if (document.documentElement.dataset.courseFocus === "1") return;
    try {
      localStorage.setItem(continueStorageKey(), JSON.stringify({
        minutes: state.min,
        at: state.finishedAt || new Date().toISOString(),
        intention: String(state.intention || "").slice(0, 200),
        nextStep: String(nextStep || "").trim().slice(0, 160)
      }));
    } catch (e) {}
  }
  function showAfter(state) {
    const box = state.el.querySelector("[data-after]");
    const f = FACTS[state.min];
    const isEl = currentLang === "el";
    const factBlock = f
      ? '<div class="fact"><div style="font-weight:800">' + (isEl ? "Γνώση" : "Did you know") + '</div>' +
        '<div style="margin-top:6px">' + (isEl ? f.el : f.en) + '</div>' +
        '<div class="src">' + (isEl ? "Πηγή: " : "Source: ") + f.src + '</div></div>'
      : '<div class="fact"><div style="font-weight:800">' + (isEl ? "Ο χρόνος που διάλεξες" : "Your chosen focus") + '</div>' +
        '<div style="margin-top:6px">' + (isEl ? "Ολοκλήρωσες " + state.min + " λεπτά συγκέντρωσης στον δικό σου ρυθμό." : "You completed " + state.min + " minutes of focus at your own pace.") + '</div></div>';
    box.innerHTML =
      '<section class="next-step-prompt" data-next-step-prompt>' +
        '<label for="next-step-' + state.min + '">' + (isEl ? "Ποιο είναι το επόμενο βήμα;" : "What is your next step?") + '</label>' +
        '<p>' + (isEl ? "Γράψε το σε 10 δευτερόλεπτα. Θα το δεις στην αρχική όταν επιστρέψεις." : "Write it in 10 seconds. You will see it on the homepage when you return.") + '</p>' +
        '<div class="next-step-row">' +
          '<input type="text" id="next-step-' + state.min + '" data-next-step-input maxlength="160" autocomplete="off" enterkeyhint="done" placeholder="' + (isEl ? "π.χ. Ασκήσεις 3–5, σελίδα 42" : "e.g. Exercises 3–5, page 42") + '">' +
          '<button type="button" class="btn btn-primary" data-next-step-save>' + (isEl ? "Κράτησέ το" : "Keep it") + '</button>' +
          '<button type="button" class="btn btn-ghost" data-next-step-skip>' + (isEl ? "Παράλειψη" : "Skip") + '</button>' +
        '</div>' +
        '<p class="next-step-status" data-next-step-status role="status" aria-live="polite"></p>' +
      '</section>' +
      '<details class="fold after-more"><summary>' + (isEl ? "Ημερολόγιο, κάρτα και σημείωση" : "Diary, card and note") + '</summary>' +
      '<section class="focus-diary-prompt" data-focus-diary-prompt>' +
        '<div class="focus-diary-copy"><span class="focus-diary-kicker">' + (isEl ? "Η συνεδρία σου" : "Your session") + '</span><strong>' + (isEl ? "Αποθήκευση στο ημερολόγιο" : "Save to diary") + '</strong>' +
        '<p>' + (isEl ? "Κράτησε τον στόχο και μια σύντομη σκέψη από αυτή τη συνεδρία στο ιδιωτικό σου ημερολόγιο." : "Keep your intention and a short reflection from this session in your private diary.") + '</p></div>' +
        '<label for="focus-diary-reflection-' + state.min + '">' + (isEl ? "Πώς πήγε;" : "How did it go?") + '</label>' +
        '<textarea id="focus-diary-reflection-' + state.min + '" data-diary-reflection maxlength="1200" rows="3" placeholder="' + (isEl ? "Μια σύντομη ανασκόπηση (προαιρετικά)…" : "A quick reflection (optional)…") + '"></textarea>' +
        '<button type="button" class="btn btn-primary focus-diary-save" data-save-diary><span aria-hidden="true">↗</span>' + (isEl ? "Αποθήκευση στο ημερολόγιο" : "Save to diary") + '</button>' +
        '<p class="focus-diary-status" data-diary-status role="status" aria-live="polite"></p>' +
      '</section>' +
      '<div style="font-weight:800;margin-top:14px">' + (isEl ? "Τι σε απέσπασε;" : "What distracted you?") + '</div>' +
      '<div class="chips">' + DISTRACTIONS.map(function (d) {
        return '<button type="button" data-word="' + d[0] + '">' + (isEl ? d[1] : d[2]) + '</button>';
      }).join("") + '</div><div class="saved" data-saved></div>' + finishShareHtml(state.min) + factBlock + '</details>';
    const nextPrompt = box.querySelector("[data-next-step-prompt]");
    if (nextPrompt) {
      const nextInput = nextPrompt.querySelector("[data-next-step-input]");
      const nextSave = nextPrompt.querySelector("[data-next-step-save]");
      const keepNext = function () {
        const next = (nextInput.value || "").trim().slice(0, 160);
        if (!next) { nextInput.focus(); return; }
        saveContinueRecord(state, next);
        nextInput.disabled = true;
        nextSave.disabled = true;
        nextPrompt.querySelector("[data-next-step-status]").textContent = isEl
          ? "Το κράτησα. Θα το δεις στην αρχική."
          : "Kept. You will see it on the homepage.";
      };
      nextSave.addEventListener("click", keepNext);
      nextInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); keepNext(); }
      });
      nextPrompt.querySelector("[data-next-step-skip]").addEventListener("click", function () {
        nextPrompt.hidden = true;
      });
    }
    const diaryButton = box.querySelector("[data-save-diary]");
    if (diaryButton) diaryButton.addEventListener("click", function () {
      const reflection = (box.querySelector("[data-diary-reflection]").value || "").trim().slice(0, 1200);
      openFocusDiary(state, reflection, box.querySelector("[data-diary-status]"), diaryButton);
    });
    box.querySelectorAll("[data-word]").forEach(function (b) {
      b.addEventListener("click", function () {
        const p = loadProgress(), k = fmtKey(new Date());
        p.distractions = p.distractions || {};
        p.distractions[k] = p.distractions[k] || [];
        p.distractions[k].push(b.dataset.word);
        saveProgress(p);
        box.querySelector("[data-saved]").textContent = isEl ? "Αποθηκεύτηκε για σήμερα." : "Saved for today.";
        renderProgress();
      });
    });
    bindFinishShare(box, state.min);
  }

  // ---------- calm share card + “Challenge a friend” after a finished stage ----------
  // The card shows stage length + optional streak; no name or email.
  const CHALLENGE_MIN = 5;
  function bi(tag, cls, el, en, extra) {
    return '<' + tag + (cls ? ' class="' + cls + '"' : '') + (extra || '') + ' data-el="' + el + '" data-en="' + en + '">' +
      (currentLang !== "el" ? en : el) + '</' + tag + '>';
  }
  function challengeUrl() {
    const url = new URL("practice", window.location.href);
    url.search = "?challenge=" + CHALLENGE_MIN;
    url.hash = "stage-" + CHALLENGE_MIN;
    return url.href;
  }
  // One drawing for all three share images: the Nepsis dial, a big number and at most two lines.
  function drawCard(height, number, label, lines) {
    const c = document.createElement("canvas");
    c.width = 1080; c.height = height;
    const x = c.getContext("2d"), cy = height / 2 - 60, r = 330;
    const font = function (weight, size) { return weight + " " + size + "px \"M PLUS Rounded 1c\", system-ui, sans-serif"; };
    x.fillStyle = "#2B0D03"; x.fillRect(0, 0, 1080, height);
    x.strokeStyle = "#FBBA72"; x.lineWidth = 6;
    for (let i = 0; i < 60; i++) {
      const a = i / 60 * Math.PI * 2 - Math.PI / 2;
      x.globalAlpha = i < Math.min(60, number) ? 1 : 0.3;
      x.beginPath();
      x.moveTo(540 + Math.cos(a) * r, cy + Math.sin(a) * r);
      x.lineTo(540 + Math.cos(a) * (r + 34), cy + Math.sin(a) * (r + 34));
      x.stroke();
    }
    x.globalAlpha = 1; x.textAlign = "center";
    x.fillStyle = "#FFF3E2"; x.font = font(700, 250); x.fillText(String(number), 540, cy + 62);
    x.font = font(600, 44); x.fillText(label, 540, cy + 140);
    lines.filter(Boolean).forEach(function (line, i) {
      x.fillStyle = i ? "#F0C49A" : "#FBBA72"; x.font = font(600, i ? 38 : 46);
      x.fillText(line, 540, cy + r + 110 + i * 60, 960);
    });
    x.fillStyle = "#FFF3E2"; x.font = font(700, 36); x.fillText("nepsis.dev", 540, height - (height > 1200 ? 140 : 40));
    return c;
  }
  function streakLine(streak) {
    if (!streak) return "";
    return currentLang === "el" ? (streak === 1 ? "1 μέρα σερί" : streak + " μέρες σερί") : streak + " day streak";
  }
  function drawStoryCard(min) {
    const isEl = currentLang === "el";
    return drawCard(1920, min, isEl ? "λεπτά συγκέντρωσης" : "minutes of focus",
      [streakLine(currentStreak(loadProgress())), isEl ? "Κάθε λεπτό μετράει." : "Every minute counts."]);
  }
  function drawFinishCard(min) {
    const isEl = currentLang === "el";
    return drawCard(1080, min, isEl ? "λεπτά συγκέντρωσης" : "minutes of focus", [streakLine(currentStreak(loadProgress()))]);
  }
  function finishShareHtml(min) {
    let src = "";
    try { src = drawFinishCard(min).toDataURL("image/png"); } catch (e) {}
    return '<div class="finish-share">' +
      (src ? '<img class="finish-card" src="' + src + '" alt="' + (currentLang !== "el" ? "Nepsis card: " + min + " minutes of focus" : "Κάρτα Nepsis: " + min + " λεπτά συγκέντρωσης") + '" width="540" height="540">' : '') +
      bi("p", "finish-line", "Ωραία. Αν θέλεις, μοιράσου την κάρτα ή κάλεσε έναν φίλο για πέντε λεπτά.", "Nice. If you like, share the card or invite a friend to five minutes.") +
      '<div class="finish-actions">' +
        bi("button", "btn btn-primary", "Μοιράσου τη νίκη σου (Story)", "Share your win (Story)", ' type="button" data-share-story') +
        bi("button", "btn btn-ghost", "Μοιράσου την κάρτα", "Share the card", ' type="button" data-share-card') +
        bi("button", "btn btn-primary", "Πρόκληση σε φίλο", "Challenge a friend", ' type="button" data-challenge') +
      '</div>' +
      '<p class="finish-status" data-share-status aria-live="polite"></p>' +
    '</div>';
  }
  function setShareStatus(box, el, en, link) {
    const st = box.querySelector("[data-share-status]");
    if (!st) return;
    st.innerHTML = "";
    const span = document.createElement("span");
    span.dataset.el = el; span.dataset.en = en;
    span.textContent = currentLang !== "el" ? en : el;
    st.appendChild(span);
    if (link) {
      const a = document.createElement("a");
      a.href = link; a.textContent = link; a.className = "finish-link";
      st.appendChild(document.createTextNode(" "));
      st.appendChild(a);
    }
  }
  function bindFinishShare(box, min) {
    const storyBtn = box.querySelector("[data-share-story]");
    const cardBtn = box.querySelector("[data-share-card]");
    const challengeBtn = box.querySelector("[data-challenge]");
    if (storyBtn) storyBtn.addEventListener("click", function () {
      drawStoryCard(min).toBlob(async function (blob) {
        if (!blob) return;
        const file = new File([blob], "nepsis-story.png", { type: "image/png" });
        const text = currentLang === "el"
          ? "Μόλις ολοκλήρωσα " + min + " λεπτά συγκέντρωσης στο Nepsis."
          : "I just completed " + min + " minutes of focus on Nepsis.";
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: "Nepsis", text: text }); return; } catch (e) { /* cancelled */ }
        }
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "nepsis-story.png";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setShareStatus(box, "Η Story κατέβηκε στη συσκευή σου.", "The Story was saved to your device.");
      }, "image/png");
    });
    if (cardBtn) cardBtn.addEventListener("click", function () {
      drawFinishCard(min).toBlob(async function (blob) {
        if (!blob) return;
        const file = new File([blob], "nepsis-" + min + "-min.png", { type: "image/png" });
        const text = currentLang === "el" ? "Μόλις έκανα " + min + " λεπτά συγκέντρωσης στο Nepsis." : "I just did " + min + " minutes of focus on Nepsis.";
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: "Nepsis", text: text }); return; } catch (e) { if (e && e.name === "AbortError") return; }
        }
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = file.name;
        document.body.appendChild(a); a.click(); a.remove();
        setShareStatus(box, "Η κάρτα κατέβηκε στη συσκευή σου.", "The card was saved to your device.");
      }, "image/png");
    });
    if (challengeBtn) challengeBtn.addEventListener("click", async function () {
      const url = challengeUrl();
      const text = currentLang === "el"
        ? "Σε προκαλώ σε πέντε λεπτά ήρεμης συγκέντρωσης στο Nepsis."
        : "I challenge you to five calm minutes of focus on Nepsis.";
      if (navigator.share) {
        try { await navigator.share({ title: "Nepsis", text: text, url: url }); return; } catch (e) { if (e && e.name === "AbortError") return; }
      }
      try {
        await navigator.clipboard.writeText(text + " " + url);
        setShareStatus(box, "Ο σύνδεσμος αντιγράφηκε. Στείλ’ τον σε όποιον θέλεις.", "Link copied. Send it to anyone you like.");
      } catch (e) {
        setShareStatus(box, "Αντίγραψε αυτόν τον σύνδεσμο:", "Copy this link:", url);
      }
    });
  }


  // ---------- calendar (uses the same progress data) ----------
  let calMonth = new Date(); calMonth.setDate(1);
  function renderCalendar() {
    const el = $("calendar");
    if (!el) return;
    const isEl = currentLang === "el";
    const p = loadProgress();
    const y = calMonth.getFullYear(), m = calMonth.getMonth();
    const offset = (new Date(y, m, 1).getDay() + 6) % 7;      // week starts on Monday
    const days = new Date(y, m + 1, 0).getDate();
    const names = isEl ? ["Δευ", "Τρι", "Τετ", "Πεμ", "Παρ", "Σαβ", "Κυρ"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const title = new Date(y, m, 1).toLocaleDateString(isEl ? "el-GR" : "en-GB", { month: "long", year: "numeric" });
    const today = fmtKey(new Date());
    let cells = names.map(function (n) { return '<div class="dow">' + n + '</div>'; }).join("");
    for (let i = 0; i < offset; i++) cells += '<div></div>';
    for (let d = 1; d <= days; d++) {
      const k = y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
      const list = p.days[k] || [];
      const maxMin = list.length ? Math.max.apply(null, list) : 0;
      const lvl = maxMin >= 60 ? 4 : maxMin >= 45 ? 3 : maxMin >= 25 ? 2 : maxMin >= 5 ? 1 : 0;
      cells += '<div class="day lvl' + lvl + (k === today ? ' today' : '') + '" title="' + k + '">' + d + '</div>';
    }
    el.innerHTML =
      '<h3>' + (isEl ? "Το ημερολόγιο συγκέντρωσής μου" : "My focus calendar") + '</h3>' +
      '<div class="cal-head"><button type="button" class="nav" data-prev aria-label="' + (isEl ? "Προηγούμενος μήνας" : "Previous month") + '">‹</button><strong>' + title + '</strong><button type="button" class="nav" data-next aria-label="' + (isEl ? "Επόμενος μήνας" : "Next month") + '">›</button></div>' +
      '<div class="cal-grid">' + cells + '</div>' +
      '<div class="sub" style="margin-top:10px">' + (isEl
        ? "Κάθε μέρα που ολοκλήρωσες στάδιο έχει χρώμα. Πιο φωτεινό σημαίνει μεγαλύτερο στάδιο."
        : "Each day you completed a stage is coloured. Brighter means a longer stage.") + '</div>';
    el.querySelector("[data-prev]").addEventListener("click", function () { calMonth = new Date(y, m - 1, 1); renderCalendar(); });
    el.querySelector("[data-next]").addEventListener("click", function () { calMonth = new Date(y, m + 1, 1); renderCalendar(); });
  }

  // ---------- quiz: suggests a starting stage ----------
  const QUIZ = [
    { q: ["Πόσο συχνά ελέγχεις το κινητό σου;", "How often do you check your phone?"],
      o: [["Συνέχεια", "All the time", 0], ["Κάποιες φορές", "Sometimes", 1], ["Σπάνια", "Rarely", 2]] },
    { q: ["Πόσο διαρκεί η προσοχή σου σε μία εργασία;", "How long does your focus last on one task?"],
      o: [["Λιγότερο από 5 λεπτά", "Less than 5 minutes", 0], ["5 έως 15 λεπτά", "5 to 15 minutes", 1], ["Πάνω από 15 λεπτά", "More than 15 minutes", 2]] },
    { q: ["Έχεις κάνει ποτέ μία ώρα χωρίς διακοπή;", "Have you ever done one hour without interruption?"],
      o: [["Όχι ακόμα", "Not yet", 0], ["Μερικές φορές", "Sometimes", 1], ["Ναι, συχνά", "Yes, often", 2]] }
  ];
  let quizAns = [];
  let quizCompletionTracked = false;
  function buildQuiz() {
    const el = $("quiz");
    if (!el) return;
    const L = currentLang === "el" ? 0 : 1;
    let html = '<h2>' + (L === 0 ? "Ποιο στάδιο να ξεκινήσεις;" : "Which stage should you start with?") + '</h2>';
    QUIZ.forEach(function (item, qi) {
      html += '<div class="qbox"><div class="qtext">' + (qi + 1) + '. ' + item.q[L] + '</div><div class="chips">' +
        item.o.map(function (o, oi) {
          return '<button type="button" data-q="' + qi + '" data-o="' + oi + '"' + (quizAns[qi] === oi ? ' class="sel"' : '') + '>' + o[L] + '</button>';
        }).join("") + '</div></div>';
    });
    if (quizAns.length === QUIZ.length && quizAns.every(function (v) { return v !== undefined; })) {
      const score = quizAns.reduce(function (a, oi, qi) { return a + QUIZ[qi].o[oi][2]; }, 0);
      const min = score <= 1 ? 5 : score === 2 ? 10 : score === 3 ? 25 : score === 4 ? 45 : 60;
      html += '<div class="fact"><strong>' +
        (L === 0 ? "Σου προτείνω το στάδιο των " + min + " λεπτών." : "I suggest the " + min + "-minute stage.") + '</strong> ' +
        '<button type="button" class="btn btn-primary" data-goto="' + min + '">' +
        (L === 0 ? "Πήγαινε στο στάδιο" : "Go to stage") + '</button></div>';
    }
    el.innerHTML = html;
    el.querySelectorAll("[data-o]").forEach(function (b) {
      b.addEventListener("click", function () {
        const isFirstAnswer = quizAns.every(function (value) { return value === undefined; });
        quizAns[Number(b.dataset.q)] = Number(b.dataset.o);
        if (window.nepsisAnalytics) {
          if (isFirstAnswer) window.nepsisAnalytics.track("quiz_started", { section: "practice_quiz" });
          if (!quizCompletionTracked && quizAns.length === QUIZ.length && quizAns.every(function (value) { return value !== undefined; })) {
            quizCompletionTracked = true;
            const score = quizAns.reduce(function (sum, answer, index) { return sum + QUIZ[index].o[answer][2]; }, 0);
            const recommendedStage = score <= 1 ? 5 : score === 2 ? 10 : score === 3 ? 25 : score === 4 ? 45 : 60;
            window.nepsisAnalytics.track("quiz_completed", { stage: recommendedStage, section: "practice_quiz" });
          }
        }
        buildQuiz();
      });
    });
    const go = el.querySelector("[data-goto]");
    if (go) go.addEventListener("click", function () {
      goToStage(Number(go.dataset.goto), false);
    });
  }


  // ---------- subscribe panel (opens inside the site) ----------
  function setSub(open) {
    $("subModal").classList.toggle("open", open);
    $("subScrim").classList.toggle("open", open);
  }
  // The practice page primary button now scrolls directly to the stages.
  $("subClose").addEventListener("click", function () { setSub(false); });
  $("subScrim").addEventListener("click", function () { setSub(false); });
  $("subModal").addEventListener("click", function (e) { if (e.target === $("subModal")) setSub(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    setSub(false);
    setAcc(false);
  });
  // exams.html links here so the existing Brevo form opens. The hash does not start a timer.
  function openNewsletterFromHash() {
    if (location.hash === "#newsletter") setSub(true);
  }
  openNewsletterFromHash();
  window.addEventListener("hashchange", openNewsletterFromHash);

  // ---------- account (Supabase: email link, no password) ----------
  const SB_URL = "https://emhukqvetlhjgadgskbl.supabase.co";
  const SB_KEY = "sb_publishable_sdWqagLvXYQsmveUrmmw9g_neLoRMCl";
  const sb = (window.supabase && window.supabase.createClient) ? window.supabase.createClient(SB_URL, SB_KEY, window.NepsisGoogleAuth.clientOptions()) : null;
  if (sb && window.NepsisGoogleAuth) window.NepsisGoogleAuth.watchPopupCompletion(sb);
  let sbUser = null;
  let authGeneration = 0;
  function isCurrentAuth(expectedUser, expectedGeneration) {
    return !!expectedUser && !!sbUser &&
      sbUser.id === expectedUser.id && authGeneration === expectedGeneration;
  }

  function mergeProgress(a, b) {
    const out = { days: {}, distractions: {} };
    [a, b].forEach(function (src) {
      Object.keys(src.days || {}).forEach(function (k) {
        out.days[k] = Array.from(new Set([].concat(out.days[k] || [], src.days[k])));
      });
    });
    [a, b].forEach(function (src) {
      Object.keys(src.distractions || {}).forEach(function (k) {
        const cur = out.distractions[k] || [];
        out.distractions[k] = src.distractions[k].length > cur.length ? src.distractions[k] : cur;
      });
    });
    return out;
  }
  // Every pending write is keyed by account and has a stable client_id for safe retries.
  let syncMsg = "", syncRetries = 0, syncTimer = null, syncReady = false;
  function setSync(msg) { syncMsg = msg; const el = document.getElementById("syncMsg"); if (el) el.textContent = msg; }
  function enqueueProgress(p, targetUser) {
    if (!targetUser || !window.NepsisOfflineQueue) return null;
    return window.NepsisOfflineQueue.enqueue(targetUser.id, { type: "progress", data: p, updated_at: new Date().toISOString() });
  }
  async function flushProgressQueue(expectedUser, expectedGeneration) {
    const targetUser = expectedUser || sbUser;
    const generation = expectedGeneration === undefined ? authGeneration : expectedGeneration;
    if (!window.NepsisOfflineQueue || !sb || !syncReady || !isCurrentAuth(targetUser, generation)) return { sent: 0, blocked: true, error: null };
    return window.NepsisOfflineQueue.flush(targetUser.id, ["progress"], async function (item) {
      if (!isCurrentAuth(targetUser, generation) || !syncReady) return false;
      const res = await sb.from("progress").upsert({ user_id: targetUser.id, data: item.data, updated_at: item.updated_at }, { onConflict: "user_id" });
      if (!isCurrentAuth(targetUser, generation)) return false;
      if (res.error) throw res.error;
      return true;
    }, function () { return isCurrentAuth(targetUser, generation) && syncReady; });
  }
  function scheduleProgressRetry(targetUser, generation) {
    if (syncRetries >= 3) return;
    syncRetries++;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      if (isCurrentAuth(targetUser, generation)) sbPull(targetUser, generation);
    }, Math.min(15000 * syncRetries, 45000));
  }
  async function sbPush(p, expectedUser, expectedGeneration) {
    const targetUser = expectedUser || sbUser;
    const generation = expectedGeneration === undefined ? authGeneration : expectedGeneration;
    if (!sb || !isCurrentAuth(targetUser, generation)) return;
    const queued = enqueueProgress(p, targetUser);
    if (!queued) {
      setSync(currentLang === "el" ? "Η πρόοδος μένει στη συσκευή· δεν ήταν δυνατή η δημιουργία ουράς συγχρονισμού." : "Progress stays on this device; the sync queue could not be saved.");
      return;
    }
    if (!syncReady || (typeof navigator !== "undefined" && navigator.onLine === false)) {
      setSync(currentLang === "el" ? "Η πρόοδος αποθηκεύτηκε στη συσκευή και θα συγχρονιστεί μόλις συνδεθείς." : "Progress is saved on this device and will sync when you reconnect.");
      return;
    }
    setSync(currentLang === "el" ? "Αποθήκευση στον λογαριασμό…" : "Saving to your account…");
    try {
      const result = await flushProgressQueue(targetUser, generation);
      if (!isCurrentAuth(targetUser, generation)) return;
      if (result.error) throw result.error;
      if (window.NepsisOfflineQueue.has(targetUser.id, queued.client_id)) throw new Error("Progress sync is still pending");
      syncRetries = 0;
      setSync(currentLang === "el" ? "Αποθηκεύτηκε στον λογαριασμό σου." : "Saved to your account.");
    } catch (err) {
      if (!isCurrentAuth(targetUser, generation)) return;
      setSync(currentLang === "el" ? "Δεν αποθηκεύτηκε ακόμη στον λογαριασμό. Η πρόοδος μένει στη συσκευή." : "Not saved to your account yet. Progress stays on this device.");
      scheduleProgressRetry(targetUser, generation);
    }
  }
  async function sbPull(expectedUser, expectedGeneration) {
    const targetUser = expectedUser || sbUser;
    const generation = expectedGeneration === undefined ? authGeneration : expectedGeneration;
    if (!sb || !isCurrentAuth(targetUser, generation)) return;
    syncReady = false;
    clearTimeout(syncTimer);
    if (syncRetries === 0) enqueueProgress(loadProgress(), targetUser);
    try {
      const res = await sb.from("progress").select("data").eq("user_id", targetUser.id).maybeSingle();
      if (!isCurrentAuth(targetUser, generation)) return;
      if (res.error) throw res.error;
      const remote = res.data && res.data.data ? res.data.data : { days: {}, distractions: {} };
      const merged = mergeProgress(loadProgress(), remote);
      if (!isCurrentAuth(targetUser, generation)) return;
      storeProgress(merged);
      syncReady = true;
      await sbPush(merged, targetUser, generation);
      if (!isCurrentAuth(targetUser, generation)) return;
      renderProgress();
    } catch (err) {
      if (!isCurrentAuth(targetUser, generation)) return;
      syncReady = false;
      clearTimeout(syncTimer);
      setSync(currentLang === "el"
        ? "Δεν ήταν δυνατή η ανάγνωση της αποθηκευμένης προόδου. Δεν αντικαταστάθηκαν τα δεδομένα σου. Η πρόοδός σου παραμένει σε αυτή τη συσκευή."
        : "Could not read saved progress. Your data was not overwritten. Progress remains on this device.");
      scheduleProgressRetry(targetUser, generation);
      renderProgress();
    }
  }
  function renderAcc(msg) {
    const isEl = currentLang === "el";
    $("accBtn").textContent = sbUser ? (isEl ? "Προφίλ" : "Profile") : (isEl ? "Σύνδεση" : "Sign in");
    $("accEyebrow").textContent = isEl ? "Λογαριασμός" : "Account";
    $("accTitle").textContent = sbUser ? (isEl ? "Είσαι συνδεδεμένος" : "You are signed in") : (isEl ? "Σύνδεση" : "Sign in");
    $("accText").textContent = sbUser
      ? (isEl ? "Η πρόοδός σου αποθηκεύεται στον λογαριασμό σου και φαίνεται σε όλες τις συσκευές." : "Your progress is saved to your account and shows on all your devices.")
      : (isEl ? "Συνδέσου με Google και η πρόοδός σου συγχρονίζεται στις συσκευές σου." : "Sign in with Google. Your progress will sync across your devices.");
    $("accLogged").hidden = !sbUser;
    $("accForm").hidden = !!sbUser;
    $("accWho").textContent = sbUser ? sbUser.email : "";
    $("accOut").textContent = isEl ? "Αποσύνδεση" : "Sign out";
    const googleBtn = $("accGoogle");
    const googleLabel = $("accGoogleLabel");
    if (googleLabel && (!googleBtn || googleBtn.dataset.oauthBusy !== "1")) {
      googleLabel.textContent = window.NepsisGoogleAuth
        ? window.NepsisGoogleAuth.idleLabel(currentLang)
        : (isEl ? "Συνέχεια με Google" : "Continue with Google");
    }
    $("accMsg").textContent = msg || "";
  }
  function setAcc(open) {
    $("accModal").classList.toggle("open", open);
    $("accScrim").classList.toggle("open", open);
    if (open) renderAcc("");
  }
  $("accBtn").addEventListener("click", function (event) {
    if (sb || window.NepsisGoogleAuth || sbUser || !($("accBtn").tagName === "A" && $("accBtn").getAttribute("href"))) {
      event.preventDefault();
      setAcc(true);
    }
  });
  $("accClose").addEventListener("click", function () { setAcc(false); });
  $("accScrim").addEventListener("click", function () { setAcc(false); });
  $("accModal").addEventListener("click", function (e) { if (e.target === $("accModal")) setAcc(false); });
  $("accGoogle").addEventListener("click", async function () {
    if (!sb) {
      const link = $("accBtn");
      if (link && link.getAttribute("href")) { location.assign(link.getAttribute("href")); return; }
      renderAcc(currentLang === "el" ? "Η σύνδεση δεν φορτώθηκε. Ανανέωσε τη σελίδα." : "Sign-in did not load. Refresh the page.");
      return;
    }
    const failMsg = currentLang === "el"
      ? "Δεν ήταν δυνατή η σύνδεση με Google. Δοκίμασε ξανά."
      : "Google sign-in could not start. Please try again.";
    if (!window.NepsisGoogleAuth) {
      renderAcc(failMsg);
      return;
    }
    await window.NepsisGoogleAuth.signIn({
      client: sb,
      button: $("accGoogle"),
      lang: currentLang,
      onMessage: function (text) { renderAcc(text); },
      onError: function () { renderAcc(failMsg); }
    });
  });
  $("accOut").addEventListener("click", async function () {
    try {
      if (sb) {
        const result = await sb.auth.signOut({ scope: "local" });
        if (result.error) throw result.error;
      }
      authGeneration++;
      sbUser = null;
      syncReady = false;
      clearTimeout(syncTimer);
      syncRetries = 0;
      renderProgress();
      renderAcc(currentLang === "el" ? "Αποσυνδέθηκες. Η πρόοδος μένει στη συσκευή." : "You are signed out. Progress stays on this device.");
    } catch (error) {
      renderAcc(currentLang === "el" ? "Δεν ολοκληρώθηκε η αποσύνδεση. Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά." : "Sign-out did not complete. Check your connection and try again.");
    }
  });
  if (sb) {
    sb.auth.onAuthStateChange(function (event, session) {
      const nextUser = session ? session.user : null;
      const identityChanged = (sbUser ? sbUser.id : null) !== (nextUser ? nextUser.id : null);
      if (identityChanged || event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "INITIAL_SESSION") {
        authGeneration++;
        syncReady = false;
        clearTimeout(syncTimer);
        syncRetries = 0;
      }
      const generation = authGeneration;
      sbUser = nextUser;
      if (identityChanged) { setSync(""); renderProgress(); }
      renderAcc("");
      if (sbUser && (event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED")) {
        const activeUser = sbUser;
        sbPull(activeUser, generation);
      } else if (!sbUser && (event === "SIGNED_OUT" || event === "INITIAL_SESSION")) {
        setSync("");
        renderProgress();
      }
    });
    window.addEventListener("online", function () {
      const activeUser = sbUser, generation = authGeneration;
      if (!activeUser) return;
      sb.auth.getSession().then(function (result) {
        if (result.error || !result.data || !result.data.session || result.data.session.user.id !== activeUser.id || !isCurrentAuth(activeUser, generation)) return;
        sbPull(activeUser, generation);
      }).catch(function () {});
    });
  }

  // ---------- share card: a square image with only the streak (no name, no email) ----------
  function drawShareCard(p) {
    const isEl = currentLang === "el", streak = currentStreak(p);
    const label = isEl ? (streak === 1 ? "μέρα σερί" : "μέρες σερί") : (streak === 1 ? "day in a row" : "days in a row");
    const today = (p.days[fmtKey(new Date())] || []).length > 0;
    return drawCard(1080, streak, label, [today
      ? (isEl ? "Σήμερα ολοκλήρωσα ένα στάδιο" : "Today I completed a stage")
      : (isEl ? "Κάθε μέρα μετράει" : "Every day counts")]);
  }
  function shareStreak() {
    const p = loadProgress();
    const canvas = drawShareCard(p);
    canvas.toBlob(async function (blob) {
      const file = new File([blob], "nepsis-streak.png", { type: "image/png" });
      const text = currentLang === "el"
        ? "Το σερί μου στο Nepsis\n\nΔοκίμασέ το κι εσύ:\nhttps://nepsis.dev/"
        : "My streak on Nepsis\n\nTry it yourself:\nhttps://nepsis.dev/";
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: "Nepsis", text: text }); return; } catch (e) { /* cancelled */ }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "nepsis-streak.png";
      document.body.appendChild(a); a.click(); a.remove();
    }, "image/png");
  }

  // ---------- motion: smooth scroll (Lenis) and entrance animations (GSAP) ----------
  // Turned off for people who ask their device to reduce motion.
  const REDUCE = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!REDUCE && window.Lenis) {
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    if (window.gsap && window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      (function loop(t) { lenis.raf(t); requestAnimationFrame(loop); })(0);
    }
  }
  if (!REDUCE && window.gsap && window.ScrollTrigger) {
    gsap.from(".badge, .hero h1, .hero .lead, .hero .btns", {
      y: 30, opacity: 0, duration: 0.9, stagger: 0.12, ease: "power3.out", clearProps: "transform,opacity"
    });
    gsap.utils.toArray(".card:not(.stage)").forEach(function (el) {
      gsap.from(el, {
        y: 40, opacity: 0, duration: 0.8, ease: "power2.out", clearProps: "transform,opacity",
        scrollTrigger: { trigger: el, start: "top 88%", once: true }
      });
    });
  }

  // ---------- medals, day bars, music and 3D tilt ----------
  function medalsHtml(p, streak, total) {
    const isEl = currentLang === "el";
    const everyMin = function (m) { return Object.keys(p.days).some(function (k) { return p.days[k].includes(m); }); };
    const dayHas = function (k, m) { return p.days[k] && p.days[k].includes(m); };
    const allFive = Object.keys(p.days).some(function (k) { return [5, 10, 25, 45, 60].every(function (m) { return p.days[k].includes(m); }); });
    const list = [
      { ok: total >= 1,   icon: "✦",  el: "Πρώτο βήμα",       en: "First step" },
      { ok: streak >= 3,  icon: "🔥", el: "3 μέρες σερί",     en: "3-day streak" },
      { ok: total >= 7,   icon: "🌱", el: "7 μέρες μέσα",     en: "7 days in" },
      { ok: streak >= 7,  icon: "🏅", el: "Εβδομάδα σερί",    en: "Week streak" },
      { ok: total >= 14,  icon: "🚀", el: "14 μέρες",         en: "14 days" },
      { ok: streak >= 14, icon: "💥", el: "Δεκαπενθήμερο σερί", en: "Two-week streak" },
      { ok: total >= 30,  icon: "👑", el: "30 μέρες",         en: "30 days" },
      { ok: everyMin(25), icon: "◎",  el: "Το 25λεπτο",       en: "The 25-min" },
      { ok: everyMin(45), icon: "📘", el: "Το 45λεπτο",       en: "The 45-min" },
      { ok: everyMin(60), icon: "☀",  el: "Μία ολόκληρη ώρα", en: "A full hour" },
      { ok: allFive,      icon: "🎯", el: "Και τα πέντε",     en: "All five" }
    ];
    return list.map(function (m) {
      return '<div class="medal-wrap"><div class="medal' + (m.ok ? '' : ' locked') + '" aria-hidden="true">' + (m.ok ? m.icon : '') + '</div>' +
        '<div class="medal-label">' + (isEl ? m.el : m.en) + '</div>' +
        '<div class="sub">' + (m.ok ? (isEl ? "Ξεκλειδώθηκε" : "Unlocked") : (isEl ? "Κλειδωμένο" : "Locked")) + '</div></div>';
    }).join("");
  }
  function dayBars(today) {
    const isEl = currentLang === "el";
    if (!today.length) return '<div class="sub">' + (isEl ? "Σήμερα ακόμα δεν έχεις ολοκληρώσει στάδιο." : "No stage completed yet today.") + '</div>';
    return [5, 10, 25, 45, 60].filter(function (m) { return today.includes(m); }).map(function (m) {
      return '<div class="dayrow"><span>' + m + (isEl ? " λεπτά" : " min") + '</span><div class="daybar"><i style="width:' + (m / 60 * 100) + '%"></i></div></div>';
    }).join("");
  }

  const MUSIC = [
    ["2nAoTMLXOfhOwq8BziSopv"],
    ["0bf0PLg5I856ySoVv7HCIR"],
    ["7wHb7vPGyj1BKBhAnZS73T"]
  ];
  let currentMusicIdx = null;
  let currentAmbientIdx = null;
  function playMusic(i) {
    currentMusicIdx = i;
    const id = MUSIC[i][0];
    $("musicFrame").innerHTML =
      '<iframe title="Spotify playlist" style="border-radius:20px" src="https://open.spotify.com/embed/playlist/' + id +
      '?utm_source=generator" width="100%" height="352" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>' +
      '<p style="margin-top:10px"><a href="https://open.spotify.com/playlist/' + id + '" target="_blank" rel="noopener" style="color:var(--ember);font-weight:800">' +
      (currentLang === "el" ? "Άνοιγμα στο Spotify" : "Open in Spotify") + '</a></p>';
    markMusicPick(String(i));
  }
  function markMusicPick(value) {
    document.querySelectorAll("#musicPicks button").forEach(function (b) {
      const on = b.dataset.idx === value;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  function stopAllSound() {
    currentMusicIdx = null;
    currentAmbientIdx = null;
    $("musicFrame").innerHTML = "";
    $("ambientFrame").innerHTML = '<p class="ambient-hint" data-el="Επίλεξε μία από τις λίστες για να φορτώσει εδώ." data-en="Choose a playlist and it will appear here.">' +
      (currentLang !== "el" ? "Choose a playlist and it will appear here." : "Επίλεξε μία από τις λίστες για να φορτώσει εδώ.") + '</p>';
    document.querySelectorAll("#ambientPicks button").forEach(function (b) { b.classList.remove("active"); });
    markMusicPick("none");
  }
  const AMBIENT_PLAYLISTS = [
    { id: "37i9dQZF1DXbcPC6Vvqudd", label: "Βροχή / Rain" },
    { id: "37i9dQZF1DWV90ZWj21ygB", label: "Θάλασσα / Ocean" },
    { id: "37i9dQZF1DX4PP3DA4J0N8", label: "Φύση / Nature" }
  ];
  function playAmbientPlaylist(i) {
    const playlist = AMBIENT_PLAYLISTS[i];
    if (!playlist) return;
    currentAmbientIdx = i;
    const id = playlist.id;
    $("ambientFrame").innerHTML =
      '<iframe title="Spotify ambient playlist" style="border-radius:16px" src="https://open.spotify.com/embed/playlist/' + id +
      '?utm_source=generator" width="100%" height="232" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>' +
      '<p style="margin-top:8px"><a href="https://open.spotify.com/playlist/' + id + '" target="_blank" rel="noopener" style="color:var(--ember);font-weight:800">' +
      (currentLang === "el" ? "Άνοιγμα στο Spotify" : "Open in Spotify") + '</a></p>';
    document.querySelectorAll("#ambientPicks button").forEach(function (b, j) {
      b.classList.toggle("active", j === i);
    });
    const none = document.querySelector('#musicPicks button[data-idx="none"]');
    if (none && currentMusicIdx === null) { none.classList.remove("active"); none.setAttribute("aria-pressed", "false"); }
  }
  document.querySelectorAll("#musicPicks button").forEach(function (b) {
    b.addEventListener("click", function () {
      if (b.dataset.idx === "none") stopAllSound();
      else playMusic(Number(b.dataset.idx));
    });
  });
  document.querySelectorAll("#ambientPicks button").forEach(function (b) {
    b.addEventListener("click", function () { playAmbientPlaylist(Number(b.dataset.ambient)); });
  });
  // No sound starts on its own: the visitor chooses music or ambient sound, or keeps “No sound”.

  // 3D tilt for cards that the pointer is over (only on devices with a mouse or pen)
  let tiltEl = null;
  document.addEventListener("pointermove", function (e) {
    if (!window.matchMedia || !window.matchMedia("(pointer: fine)").matches) return;
    const c = e.target.closest ? e.target.closest(".card") : null;
    if (tiltEl && tiltEl !== c) tiltEl.style.transform = "";
    tiltEl = c;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    c.style.transform = "perspective(1000px) rotateY(" + (x * 8) + "deg) rotateX(" + (-y * 8) + "deg) translateY(-4px)";
  });
  document.addEventListener("pointerleave", function () { if (tiltEl) { tiltEl.style.transform = ""; tiltEl = null; } });
  // ---------- gentle return: idle nudge after ~10 quiet minutes, soft welcome back after a tab switch ----------
  // No counters, no scores: only an invitation to return to the work.
  const IDLE_MS = 10 * 60 * 1000;
  const WELCOME_AFTER_MS = 30 * 1000;
  let idleTimer = null, hiddenAt = null, welcomeTimer = null;
  function anyStageRunning() {
    return Object.keys(timers).some(function (k) { return timers[k] && timers[k].running; });
  }
  function nudgeOpen() { return !$("focusNudge").hidden; }
  function showNudge() {
    if (document.hidden || anyStageRunning() || nudgeOpen()) { armIdle(); return; }
    $("focusNudgeScrim").hidden = false;
    $("focusNudge").hidden = false;
    requestAnimationFrame(function () { document.body.classList.add("nudge-visible"); });
    $("nudgeStart").focus({ preventScroll: true });
  }
  function hideNudge() {
    document.body.classList.remove("nudge-visible");
    $("focusNudge").hidden = true;
    $("focusNudgeScrim").hidden = true;
    armIdle();
  }
  function armIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(showNudge, IDLE_MS);
  }
  function onActivity() { if (!nudgeOpen()) armIdle(); }
  ["pointerdown", "keydown", "scroll", "touchstart", "wheel"].forEach(function (ev) {
    window.addEventListener(ev, onActivity, { passive: true });
  });
  let lastMove = 0;
  window.addEventListener("pointermove", function () {
    const now = Date.now();
    if (now - lastMove > 5000) { lastMove = now; onActivity(); }
  }, { passive: true });
  function goToStage(min, startNow) {
    const st = timers[min];
    if (!st) return;
    const begins = startNow && !st.running && !st.busy;
    moveClock(function () { st.el.classList.add("is-selected"); });
    // Start first: the timer that ran before leaves the page, and only then is the place to look at known.
    if (begins) start(st);
    var ring = st.el.querySelector(".time") || st.el.querySelector(".ring") || st.el;
    ring.scrollIntoView({ behavior: REDUCE ? "auto" : "smooth", block: "center" });
    st.el.classList.add("is-invited");
    setTimeout(function () { st.el.classList.remove("is-invited"); }, 6000);
    if (!begins) st.el.querySelector("[data-start]").focus({ preventScroll: true });
  }
  $("nudgeStart").addEventListener("click", function () { hideNudge(); goToStage(CHALLENGE_MIN, false); });
  $("nudgeClose").addEventListener("click", hideNudge);
  $("focusNudgeScrim").addEventListener("click", hideNudge);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && nudgeOpen()) hideNudge(); });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { hiddenAt = Date.now(); clearTimeout(idleTimer); return; }
    const away = hiddenAt ? Date.now() - hiddenAt : 0;
    hiddenAt = null;
    armIdle();
    // One welcome-back only: a running stage shows its own in-card message (thought parking),
    // so this toast is for when no stage is running.
    if (away >= WELCOME_AFTER_MS && !nudgeOpen() && !anyStageRunning()) {
      const w = $("welcomeBack");
      w.hidden = false;
      requestAnimationFrame(function () { w.classList.add("show"); });
      clearTimeout(welcomeTimer);
      welcomeTimer = setTimeout(function () {
        w.classList.remove("show");
        setTimeout(function () { w.hidden = true; }, 600);
      }, 6000);
    }
  });

  // A friend is studying right now: practice?together=<when their timer ends, in seconds>
  function handleTogetherLink(ends) {
    const left = () => Math.round((ends - Date.now()) / 60000);
    if (!Number.isFinite(ends) || left() > 180) return;
    const invite = $("challengeInvite"), title = invite.querySelector("strong"), line = invite.querySelector(".invite-copy span"), button = $("inviteStart");
    const say = (node, el, en, n) => { node.removeAttribute("data-el"); node.removeAttribute("data-en"); node.textContent = (currentLang === "el" ? el : window.NepsisI18n.t(en)).replace("{time}", clockTime(ends)).replace("{n}", n); };
    const draw = () => {
      if (left() >= TOGETHER_MIN) {
        say(title, "Ένας φίλος διαβάζει τώρα, ως τις {time}.", "A friend is studying now, until {time}.");
        say(line, "Κάτσε κι εσύ και τελειώνετε μαζί.", "Sit down too and you finish together.");
        say(button, "Ξεκίνα {n} λεπτά", "Start {n} minutes", left());
      } else {
        say(title, "Ο φίλος σου τελείωσε ή τελειώνει τώρα.", "Your friend has finished or is finishing now.");
        say(line, "Ξεκίνα τη δική σου ώρα και κάλεσέ τον εσύ.", "Start your own time and invite them yourself.");
        say(button, "Ξεκίνα 10 λεπτά", "Start 10 minutes");
      }
    };
    draw();
    if (currentLang !== "el") window.NepsisI18n.ready.then(draw);
    setInterval(draw, 15000);
    invite.hidden = false;
    button.addEventListener("click", function () {
      const n = left();
      window.location.href = n >= TOGETHER_MIN ? "practice?coachStart=" + n : "practice?growthStart=10#stage-10";
    });
    setTimeout(function () { button.focus({ preventScroll: true }); invite.scrollIntoView({ behavior: "auto", block: "center" }); }, 350);
  }
  // A friend's “Challenge a friend” link: practice.html?challenge=5#stage-5
  function handleChallengeLink() {
    let params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { return; }
    if (params.has("together")) { handleTogetherLink(Number(params.get("together")) * 1000); return; }
    if (params.get("challenge") !== String(CHALLENGE_MIN)) return;
    const invite = $("challengeInvite");
    invite.hidden = false;
    $("inviteStart").addEventListener("click", function () {
      invite.hidden = true;
      goToStage(CHALLENGE_MIN, true);
    });
    setTimeout(function () {
      invite.scrollIntoView({ behavior: "auto", block: "center" });
      $("inviteStart").focus({ preventScroll: true });
    }, 350);
  }

  // SEO/article deep link: practice.html?start=25#stage-25 selects that
  // stage and focuses its start button. It never auto-starts: the person
  // still puts the phone away first, then presses start themselves.
  function handleStartLink() {
    let params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { return; }
    const growthMin = Number(params.get("growthStart"));
    if (timers[growthMin]) {
      // Two-tap start: the duration tap on Home/Practice starts the timer
      // immediately — no second Start, no questions first.
      // First what was running before: if it ended meanwhile, its finish is shown and nothing starts behind it.
      Promise.all([timersRestored, new Promise(function (done) { setTimeout(done, 350); })]).then(function () {
        const ended = Object.keys(timers).some(function (key) { return timers[key].finishedAt; });
        // What a first visitor wrote in the three steps on Home becomes the intention of this session.
        try {
          const firstStep = sessionStorage.getItem("nepsis-first-step");
          sessionStorage.removeItem("nepsis-first-step");
          if (firstStep && !ended) timers[growthMin].el.querySelector("[data-intention-input]").value = firstStep;
        } catch (e) {}
        goToStage(ended ? NaN : growthMin, true);
      });
      return;
    }
    const min = Number(params.get("start"));
    if (!timers[min]) return;
    setTimeout(function () { goToStage(min, false); }, 350);
  }

  // ---------- voice intention bridge ----------
  // The voice-intention flow (assets/js/voice-intention.js) starts the
  // existing stage timers through here; it never runs a second timer.
  window.NepsisVoiceIntentionBridge = {
    getLang: function () { return currentLang; },
    stageState: function (minutes) {
      var st = timers[minutes];
      if (!st) return null;
      return { running: !!st.running, started: !!st.startedAt, busy: !!st.busy, finished: !!st.finishedAt };
    },
    startWithIntention: async function (minutes, text) {
      var st = timers[minutes];
      if (!st) return { ok: false, reason: "missing" };
      var otherRunning = Object.keys(timers).some(function (k) { return timers[k] !== st && timers[k].running; });
      if (otherRunning) return { ok: false, reason: "other-running" };
      if (st.running || (st.startedAt && !st.finishedAt)) return { ok: false, reason: "already-started" };
      if (st.busy) return { ok: false, reason: "busy" };
      if (st.finishedAt) await resetStage(st);
      var input = st.el.querySelector("[data-intention-input]");
      if (input) {
        input.value = String(text || "").trim().slice(0, 200);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
      // The voice flow already collected the intention, so the generic
      // study-prep dialog would only ask the same question again.
      st._studySupportReady = true;
      try { localStorage.setItem("nepsis-study-goal", String(text || "").trim().slice(0, 120)); } catch (e) {}
      lastRanStage = minutes;
      renderParkReview();
      try { st.el.scrollIntoView({ block: "center", behavior: REDUCE ? "auto" : "smooth" }); } catch (e) {}
      start(st);
      return { ok: true };
    }
  };

  if (document.getElementById("timeChooser")) window.NepsisTimeDial(document.getElementById("timeChooser"), document.getElementById("practiceStart"));
  document.querySelectorAll(".growth-quick__choice[data-minutes], .growth-start").forEach(function (choice) {
    choice.addEventListener("click", function (event) {
      const min = Number(choice.dataset.minutes);
      if (!timers[min]) return;
      event.preventDefault();
      if (window.nepsisAnalytics) window.nepsisAnalytics.track("duration_chosen", { section: "practice", duration: min });
      goToStage(min, true);
    });
  });

  /* What the next session brings closer: the first object, or how far the next goal is. */
  function nextWinText() {
    const shelf = window.NepsisJourney.shelf(sbUser && sbUser.id ? "user:" + sbUser.id : "guest"), isEl = currentLang === "el", t = window.NepsisI18n.t;
    if (!shelf.mine.length) return isEl ? "Τελείωσε μία συνεδρία και κερδίζεις το πρώτο αντικείμενο για το ράφι σου." : t("Finish one session and win the first object for your shelf.");
    if (!shelf.next) return "";
    return (isEl ? "Επόμενο στο ράφι σου: " + shelf.next.el : t("Next on your shelf:") + " " + t(shelf.next.en)) + " (" + shelf.at + "/" + shelf.next.need + ")";
  }
  function renderNextWin() {
    const line = document.getElementById("nextWin");
    if (!line) return;
    line.textContent = nextWinText();
    line.hidden = !line.textContent;
  }
  window.NepsisI18n.ready.then(renderNextWin);
  new MutationObserver(renderNextWin).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  // ---------- start ----------
  renderCalc(); renderStageLabels();
  renderAll();
  if (document.body.classList.contains("practice-page")) { restoreTimers(); handleChallengeLink(); handleStartLink(); armIdle(); }
