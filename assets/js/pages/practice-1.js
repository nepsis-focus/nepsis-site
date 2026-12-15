  let currentLang = "el";
  const $ = (id) => document.getElementById(id);

  // ---------- language ----------
  function setLang(l) {
    // UI strings are authored el/en; other languages render English source
    // strings and assets/js/i18n.js translates them via dictionary.
    currentLang = (window.NepsisI18n && window.NepsisI18n.lang) || l;
    var uiLang = currentLang === "el" ? "el" : "en";
    document.documentElement.lang = currentLang;
    l = uiLang;
    document.querySelectorAll("[data-el]").forEach(function (el) {
      const v = el.dataset[l] || el.dataset.el;
      if (el.tagName === "H1" || el.classList.contains("hero-h1")) el.innerHTML = v; else el.textContent = v;
    });
    document.querySelectorAll(".lang button").forEach(function (b) { b.classList.toggle("active", b.dataset.lang === l); });
    renderCalc(); renderStageLabels(); renderParkLabels(); renderParkReview(); renderProgress(); buildQuiz(); if (currentMusicIdx !== null) playMusic(currentMusicIdx); if (currentAmbientIdx !== null) playAmbientPlaylist(currentAmbientIdx); renderAcc(""); updateTabTitle();
    if (window.NepsisVoiceIntention && window.NepsisVoiceIntention.onLanguageChange) window.NepsisVoiceIntention.onLanguageChange(l);
  }
  document.querySelectorAll(".lang button").forEach(function (b) {
    b.addEventListener("click", function () { setLang(b.dataset.lang); });
  });
  // hero heading contains markup, so set it as HTML
  document.querySelectorAll("h1[data-el]").forEach(function (h) { h.innerHTML = h.dataset.el; });

  // ---------- menu ----------
  function setMenu(open) {
    $("drawer").classList.toggle("open", open);
    $("scrim").classList.toggle("open", open);
    $("menuBtn").classList.toggle("open", open);
    $("menuBtn").setAttribute("aria-expanded", open ? "true" : "false");
  }
  $("menuBtn").addEventListener("click", function () { setMenu(!$("drawer").classList.contains("open")); });
  $("closeBtn").addEventListener("click", function () { setMenu(false); });
  $("scrim").addEventListener("click", function () { setMenu(false); });
  $("drawer").querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });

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
  const timerParams = new URLSearchParams(window.location.search);
  const customSessionMode = timerParams.get("custom") === "1";
  const requestedCustomMinutes = Number(timerParams.get("coachStart"));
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
      '<div class="top"><span>' + (currentLang === "el" ? "ΣΤΑΔΙΟ " : "STAGE ") + (i + 1) + '</span><span class="dot2"></span></div>' +
      '<h3 data-stage-name></h3>' +
      '<div class="desc" data-stage-desc></div>' +
      '<div class="ring"><svg viewBox="0 0 150 150"><circle class="track" cx="75" cy="75" r="66" fill="none" stroke-width="10"/>' +
      '<circle class="prog" cx="75" cy="75" r="66" fill="none" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="0"/></svg>' +
      '<div class="time" data-time>' + String(s.min).padStart(2, "0") + ':00</div></div>' +
      '<label class="focus-intention-field" data-intention-field><span data-intention-label></span>' +
        '<input type="text" maxlength="200" autocomplete="off" enterkeyhint="done" data-intention-input>' +
      '</label>' +
      '<p class="focus-intention-live" data-intention-live hidden></p>' +
      '<button type="button" class="btn btn-primary start" data-start></button>' +
      '<button type="button" class="btn btn-ghost stage-reset" data-reset hidden></button>' +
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
    renderTime(card.querySelector("[data-time]"), String(s.min).padStart(2, "0") + ":00");

    const state = {
      min: s.min,
      customSession: customSessionMode && s.custom === true,
      left: s.min * 60,
      total: s.min * 60,
      id: null,
      running: false,
      busy: false,
      verifying: false,
      gen: 0,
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
      if (state.busy) return;
      if (state.finishedAt) resetStage(state);
      else if (state.running) pause(state);
      else start(state);
      lastRanStage = s.min;
      renderParkReview();
    });
    card.querySelector("[data-reset]").addEventListener("click", function () {
      // End session always works, even while a timer request is in flight
      // (1280 EL QA: stuck on «Έλεγχος…», End did nothing from pause).
      // While a first Start is still «Έλεγχος…» the same button is «Ακύρωση»
      // and cancels it (2026-12-15 18:00 QA: End was hidden then).
      if (state.finishedAt || !(state.running || state.startedAt || state.busy)) return;
      var hadSession = !!(state.running || state.startedAt);
      resetStage(state, { force: true, ended: hadSession }).then(function () { keepTimerInView(state); });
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
    return String(Math.floor(sec / 60)).padStart(2, "0") + ":" + String(sec % 60).padStart(2, "0");
  }

  // Smooth rolling (odometer) digits inside the original circular timer.
  // Only the digit strips move (transform); the ring itself never moves,
  // so there is no jitter. A visually-hidden copy keeps the exact time
  // readable for screen readers and tests.
  function renderTime(el, text) {
    if (!el._odo) {
      el.textContent = "";
      const sr = document.createElement("span");
      sr.className = "time-sr";
      el.appendChild(sr);
      el._odo = { sr: sr, strips: [] };
      text.split("").forEach(function (ch) {
        if (ch === ":") {
          const colon = document.createElement("span");
          colon.className = "odo-colon";
          colon.setAttribute("aria-hidden", "true");
          colon.textContent = ":";
          el.appendChild(colon);
          el._odo.strips.push(null);
          return;
        }
        const digit = document.createElement("span");
        digit.className = "odo-digit";
        digit.setAttribute("aria-hidden", "true");
        const strip = document.createElement("span");
        strip.className = "odo-strip";
        for (let d = 0; d <= 9; d++) {
          const cell = document.createElement("span");
          cell.textContent = String(d);
          strip.appendChild(cell);
        }
        digit.appendChild(strip);
        el.appendChild(digit);
        el._odo.strips.push(strip);
      });
    }
    el._odo.sr.textContent = text;
    el.setAttribute("aria-label", text);
    text.split("").forEach(function (ch, i) {
      const strip = el._odo.strips[i];
      if (strip) strip.style.transform = "translateY(-" + (Number(ch) * 1.12) + "em)";
    });
  }

  function draw(state) {
    const ring = state.el.querySelector(".prog");
    renderTime(state.el.querySelector("[data-time]"), fmt(state.left));
    ring.setAttribute("stroke-dashoffset", String(C * (1 - state.left / state.total)));
    state.el.style.setProperty("--timer-progress", String(state.total ? (1 - state.left / state.total) : 0));
    if (pipState === state) renderPip();
  }

  function timerStorageKey(state) {
    return TIMER_STORAGE_PREFIX + (state.customSession ? "custom:" : "") + state.min;
  }

  function saveTimerCredentials(state) {
    try {
      if (state.sessionToken) {
        var saved = { session_id: state.sessionId, token: state.sessionToken };
        // Layout hint only (never trusted): lets a reload draw the running or
        // paused card at once; the server status still decides afterwards.
        if (state.sessionId && state.running && state.endAt) saved.view = { running: true, endAt: state.endAt, startedAt: state.startedAt };
        else if (state.sessionId && state.startedAt && !state.running && !state.finishedAt) saved.view = { running: false, left: state.left, startedAt: state.startedAt };
        localStorage.setItem(timerStorageKey(state), JSON.stringify(saved));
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
  // Whole request (all retries) gives up after this, so «Έλεγχος…» never
  // hangs (1280 EL QA: still checking after 8s+ on a slow server).
  const TIMER_REQUEST_DEADLINE_MS = 20000;
  // Every reset bumps state.gen; a request started before it is superseded
  // and must not touch the card, credentials or storage afterwards.
  function supersededError() { var e = new Error("superseded"); e.superseded = true; return e; }
  async function timerRequest(action, state) {
    const gen = state.gen;
    // Timer actions are token-bound and idempotent on the server, so a
    // transient connection drop can safely be retried with the same body.
    // A drop can also happen mid-response: fetch resolves but reading the
    // JSON body fails. That is transient too and must be retried, not
    // treated as a final error just because the status was 200.
    let result = null;
    let lastError = null;
    let credentials = null;
    let recoveredStaleSession = false;
    const deadline = Date.now() + TIMER_REQUEST_DEADLINE_MS;
    for (let attempt = 0; attempt < TIMER_REQUEST_ATTEMPTS; attempt++) {
      if (attempt > 0) {
        const wait = 400 * attempt * attempt;
        if (Date.now() + wait + 1500 > deadline) break;
        await new Promise(function (resolve) { setTimeout(resolve, wait); });
      }
      if (state.gen !== gen) throw supersededError();
      credentials = timerCredentials(state);
      const requestBody = JSON.stringify({
        action: action,
        stage_minutes: state.min,
        stage_type: state.customSession ? "custom" : "standard",
        session_id: credentials.session_id,
        token: credentials.token
      });
      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(function () { controller.abort(); }, Math.max(1500, Math.min(10000, deadline - Date.now()))) : null;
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
        if (err === lastError || (err && err.superseded)) throw err;
        lastError = err;
        result = null;
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }
    }
    if (state.gen !== gen) {
      // Cancelled while the server was still answering: if it did start a
      // session, pause it quietly with the credentials of this request.
      if (action === "start" && result && typeof result.session_id === "string" && credentials && credentials.token) {
        try {
          fetch(SB_URL + "/functions/v1/focus-timer", {
            method: "POST",
            headers: { "Content-Type": "application/json", "apikey": SB_KEY },
            body: JSON.stringify({
              action: "pause",
              stage_minutes: state.min,
              stage_type: state.customSession ? "custom" : "standard",
              session_id: result.session_id,
              token: credentials.token
            }),
            keepalive: true
          }).catch(function () {});
        } catch (e) {}
      }
      throw supersededError();
    }
    if (!result) throw lastError || new Error("timer_request_failed");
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

  // After Start/Resume the card shrinks (intention field, description and
  // picker hide) and browser scroll anchoring left the time and Pause under
  // the fixed header on phones (~250px off, 2026-12-15 QA). Keep the time,
  // Pause and End session between the fixed top bar and the bottom dock.
  function fixedInsets() {
    var top = 0, bottom = 0, H = window.innerHeight, W = window.innerWidth;
    document.querySelectorAll("body *").forEach(function (node) {
      var cs = getComputedStyle(node);
      if (cs.position !== "fixed" && cs.position !== "sticky") return;
      if (cs.display === "none" || cs.visibility === "hidden") return;
      var r = node.getBoundingClientRect();
      if (r.width < Math.min(W * 0.4, 240) || r.height <= 0 || r.height > H * 0.3) return;
      // Top bar; floating bottom dock (sits a little above the edge).
      if (r.top <= 24 && r.bottom < H * 0.3 && r.bottom > top) top = r.bottom;
      if (r.top > H * 0.6 && r.bottom >= H - 48 && H - r.top > bottom) bottom = H - r.top;
    });
    return { top: top, bottom: bottom };
  }
  var tivPadCount = 0, tivPadOrig = null, tivPadding = 0;
  function keepTimerInView(state) {
    var card = state && state.el;
    if (!card) return;
    var run = function () {
      var time = card.querySelector(".ring") || card.querySelector(".time");
      var reset = card.querySelector("[data-reset]");
      var startBtn = card.querySelector("[data-start]");
      var last = reset && !reset.hidden && reset.offsetHeight ? reset : startBtn;
      if (!time || !last) return;
      // A short note under the button (e.g. «Η συνεδρία τελείωσε…») should be
      // seen without scrolling (iPhone QA), if it sits close below.
      var note = card.querySelector("[data-msg]");
      if (note && note.textContent && note.offsetHeight) {
        var nb = note.getBoundingClientRect(), lb = last.getBoundingClientRect();
        if (nb.top >= lb.bottom - 2 && nb.top - lb.bottom < 160) last = note;
      }
      var ins = fixedInsets();
      var topLimit = ins.top + 8;
      var bottomLimit = window.innerHeight - ins.bottom - 8;
      var t = time.getBoundingClientRect().top;
      var b = last.getBoundingClientRect().bottom;
      if (t >= topLimit && b <= bottomLimit) return;
      // Prefer showing the time; centre the block in the free area if it fits.
      var free = bottomLimit - topLimit, block = b - t;
      var delta = block <= free ? t - (topLimit + (free - block) / 2) : t - topLimit;
      // After «Τέλος συνεδρίας» on very small screens (320x640) the note and
      // Start matter more than the top of the ring: keep the note's end visible.
      if (block > free && last === note && !card.classList.contains("is-running")) delta = b - bottomLimit;
      var target = Math.max(0, window.scrollY + delta);
      // While late content is still arriving the page can be too short to
      // scroll that far on the first frames: pad the bottom until we stop.
      var maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (target > maxScroll + 1) {
        if (tivPadCount === 0 || !tivPadding) {
          if (tivPadOrig === null) tivPadOrig = document.body.style.paddingBottom;
        }
        tivPadding = (tivPadding || 0) + Math.ceil(target - maxScroll);
        document.body.style.paddingBottom = "calc(" + (tivPadOrig || "0px") + " + " + tivPadding + "px)";
        if (!padOwned) { padOwned = true; tivPadCount++; }
      }
      window.scrollTo({ top: target, behavior: "instant" }); // html has scroll-behavior:smooth; this must not animate
    };
    var padOwned = false;
    // The card keeps settling for a moment (picker hides, mini-timer chip,
    // End session appears), so check again a few times.
    // On iPhone the page could sit under the dock for ~2s after a reload
    // while late content settled, so also follow layout changes for 3.5s.
    // Any touch, wheel or key from the user stops it: never fight a scroll.
    var stopped = false;
    var stop = function () {
      stopped = true;
      ["touchstart", "wheel", "keydown"].forEach(function (ev) { window.removeEventListener(ev, stop, true); });
      if (ro) ro.disconnect();
      if (mo) mo.disconnect();
      if (padOwned) {
        padOwned = false;
        tivPadCount = Math.max(0, tivPadCount - 1);
        if (tivPadCount === 0) { document.body.style.paddingBottom = tivPadOrig || ""; tivPadOrig = null; tivPadding = 0; }
      }
    };
    var guarded = function () { if (!stopped) run(); };
    ["touchstart", "wheel", "keydown"].forEach(function (ev) { window.addEventListener(ev, stop, { capture: true, passive: true }); });
    var ro = null, roQueued = false, mo = null, moQueued = false;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(function () {
        if (roQueued || stopped) return;
        roQueued = true;
        requestAnimationFrame(function () { roQueued = false; guarded(); });
      });
      ro.observe(document.body);
    }
    // The bottom dock is added by a deferred script a moment after load and
    // does not resize the body, so also follow new body children.
    if (typeof MutationObserver !== "undefined") {
      mo = new MutationObserver(function () {
        if (moQueued || stopped) return;
        moQueued = true;
        requestAnimationFrame(function () { moQueued = false; guarded(); });
      });
      mo.observe(document.body, { childList: true });
    }
    guarded();
    requestAnimationFrame(function () { requestAnimationFrame(guarded); });
    [150, 350, 800, 1500, 2500].forEach(function (ms) { setTimeout(guarded, ms); });
    setTimeout(stop, 3500);
  }

  function revealRunningTimer(state) {
    var time = state.el.querySelector(".time");
    var ring = state.el.querySelector(".ring");
    var target = time || ring;
    if (!target || !target.scrollIntoView) return;
    try { target.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" }); } catch (e) {}
  }

  // Tell the server the abandoned session is paused. Fire-and-forget with
  // the old credentials only: never saves anything and never blocks the UI.
  function releaseServerSession(state) {
    // A pending Start has a token but no session yet: nothing to pause (the
    // server would answer 400). A late start answer is cleaned up in timerRequest.
    if (!state.sessionToken || typeof state.sessionId !== "string" || !state.sessionId) return;
    try {
      fetch(SB_URL + "/functions/v1/focus-timer", {
        method: "POST",
        headers: { "Content-Type": "application/json", "apikey": SB_KEY },
        body: JSON.stringify({
          action: "pause",
          stage_minutes: state.min,
          stage_type: state.customSession ? "custom" : "standard",
          session_id: state.sessionId,
          token: state.sessionToken
        }),
        keepalive: true
      }).catch(function () {});
    } catch (e) {}
  }

  async function resetStage(state, opts) {
    if (state.busy && !(opts && opts.force)) return;
    // Supersede any in-flight start/pause/status/verify request.
    state.gen = (state.gen || 0) + 1;
    {
      releaseServerSession(state);
      stopTimerLocally(state);
      clearTimerCredentials(state);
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
      // A calm note after «Τέλος συνεδρίας», never a failure message.
      if (msg) msg.textContent = opts && opts.ended
        ? (currentLang === "el" ? "Η συνεδρία τελείωσε. Ξεκίνα ξανά όποτε θέλεις." : "Session ended. Start again whenever you like.")
        : "";
      renderStageLabels();
    }
  }

  function playStageChime() {
    try {
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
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
      setTimeout(function () { try { ctx.close(); } catch (e) {} }, 900);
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
  function finishTimer(state) {
    if (pipState === state) pipHoldFinished = true;
    stopTimerLocally(state);
    state.left = 0;
    state.busy = false;
    state.verifying = false;
    state.finishedAt = new Date().toISOString();
    if (window.nepsisAnalytics) window.nepsisAnalytics.track("session_completed", { stage: state.min, duration: state.min });
    clearTimerCredentials(state);
    draw(state);
    markStage(state.min);
    saveContinueRecord(state, "");
    window.dispatchEvent(new CustomEvent("nepsis:session-completed", { detail: { minutes: state.min, stage: state.customSession ? "custom" : "standard" } }));
    playStageChime();
    showStageDoneToast(state.min);
    notifyDone(state);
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
      ? "Έλεγχος χρονόμετρου…"
      : "Checking timer…";
    renderStageLabels();
    const gen = state.gen;
    // Time, «Έλεγχος…», «Ακύρωση» and the note must be on screen between the
    // header and the dock on every Start, also the second one (iPhone QA).
    keepTimerInView(state);
    const slowHint = setTimeout(function () {
      if (state.gen !== gen || !state.busy) return;
      state.el.querySelector("[data-msg]").textContent = currentLang === "el"
        ? "Ο έλεγχος αργεί λίγο. Περίμενε ή πάτησε «" + (state.startedAt ? "Τέλος συνεδρίας" : "Ακύρωση") + "»."
        : "The check is taking a little longer. Wait, or tap “" + (state.startedAt ? "End session" : "Cancel") + "”.";
      keepTimerInView(state);
    }, 4000);
    try {
      const result = await timerRequest("start", state);
      clearTimeout(slowHint);
      if (state.gen !== gen) return;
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
      if (!state.startedAt) {
        state.startedAt = new Date().toISOString();
        state.intention = (state.el.querySelector("[data-intention-input]").value || "").trim().slice(0, 200);
      }
      document.body.classList.add("zen-active");
      joinFocusPresence();
      state.endAt = Date.now() + state.left * 1000;
      syncStageVisual(state);
      updateTabTitle();
      startTicker(state);
      draw(state);
      saveTimerCredentials(state);
      // No zen overlay; only keep the time + Pause on screen (see keepTimerInView).
      state.el.querySelector("[data-msg]").textContent = "";
      if (state.left === 0) {
        state.busy = false;
        await verifyTimerCompletion(state);
        return;
      }
    } catch (err) {
      if (state.gen !== gen) return;
      stopTimerLocally(state);
      state.el.querySelector("[data-msg]").textContent = timerErrorText();
      draw(state);
    } finally {
      clearTimeout(slowHint);
      if (state.gen === gen) state.busy = false;
      renderStageLabels();
      if (state.running) keepTimerInView(state);
    }
  }

  async function pause(state) {
    if (!state.running || state.busy) return;
    state.busy = true;
    renderStageLabels();
    let verifyAfterPause = false;
    const gen = state.gen;
    try {
      const result = await timerRequest("pause", state);
      if (state.gen !== gen) return;
      if (result.completed) {
        finishTimer(state);
        return;
      }
      state.left = Math.max(0, Number(result.remaining_seconds) || 0);
      if (window.nepsisAnalytics) window.nepsisAnalytics.track("timer_paused", { stage: state.min, duration: state.min });
      stopTimerLocally(state);
      draw(state);
      saveTimerCredentials(state);
      verifyAfterPause = state.left === 0;
      state.el.querySelector("[data-msg]").textContent = "";
    } catch (err) {
      if (state.gen !== gen) return;
      state.el.querySelector("[data-msg]").textContent = timerErrorText();
    } finally {
      if (state.gen === gen) state.busy = false;
      renderStageLabels();
      keepTimerInView(state);
    }
    if (verifyAfterPause) await verifyTimerCompletion(state);
  }

  async function verifyTimerCompletion(state) {
    if (state.busy || state.verifying) return;
    state.busy = true;
    state.verifying = true;
    const gen = state.gen;
    try {
      const result = await timerRequest("complete", state);
      if (state.gen !== gen) return;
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
      if (state.gen !== gen) return;
      stopTimerLocally(state);
      state.left = 0;
      draw(state);
      state.el.querySelector("[data-msg]").textContent = timerErrorText();
    } finally {
      if (state.gen === gen) { state.busy = false; state.verifying = false; }
      renderStageLabels();
    }
  }

  function pageTitle() {
    const el = document.querySelector("title");
    if (!el) return "Nepsis";
    return (currentLang === "en" ? el.dataset.en : el.dataset.el) || el.textContent || "Nepsis";
  }
  function syncStageVisual(state) {
    state.el.classList.toggle("is-running", !!state.running);
    if (state.running) state.el.classList.remove("is-complete");
    if (state.running && pipState === state) pipHoldFinished = false;
    syncPipLauncher();
  }
  function updateTabTitle() {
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
  var pipThemeObserver = null;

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

  function syncPipLauncher() {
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
    var el = currentLang === "el";
    return {
      pause: el ? "Παύση" : "Pause",
      resume: el ? "Συνέχεια" : "Resume",
      close: el ? "Κλείσιμο" : "Close",
      checking: el ? "Έλεγχος…" : "Checking…",
      done: el ? "Ολοκληρώθηκε." : "Session complete."
    };
  }

  function pipIsFinished(state) {
    if (!state || state.running) return false;
    if (pipHoldFinished && pipState === state) return true;
    return state.left === 0 && state.el.classList.contains("is-complete");
  }

  function pipTimerCss() {
    return [
      ":root { color-scheme: light; --bg: #FFF8EE; --fg: #3A2418; --muted: #7A5F50; --orange: #F0702A; --border: #EEDCC8; --card: #FFFDF8; }",
      "* { box-sizing: border-box; }",
      "html, body { margin: 0; height: 100%; }",
      "body { min-height: 100%; font-family: \"Nunito\", system-ui, -apple-system, \"Segoe UI\", sans-serif; background: var(--bg); color: var(--fg); }",
      ".pip-timer { min-height: 100%; padding: 16px 16px 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; text-align: center; }",
      ".pip-top { display: flex; align-items: center; justify-content: center; gap: 8px; max-width: 100%; }",
      ".pip-dot { width: 14px; height: 14px; border-radius: 50%; flex: 0 0 auto; background: radial-gradient(circle at 35% 30%, #FFE58A 0%, #F7B232 35%, #F0702A 70%, #D8392B 100%); box-shadow: 0 0 0 4px rgba(240,112,42,.16); }",
      ".pip-stage { margin: 0; font-size: .95rem; font-weight: 800; letter-spacing: -.02em; overflow-wrap: anywhere; }",
      ".pip-time { margin: 0; max-width: 100%; overflow: hidden; white-space: nowrap; font-size: clamp(2.4rem, 18vw, 3.4rem); font-weight: 900; letter-spacing: -.05em; font-variant-numeric: tabular-nums; line-height: 1; }",
      ".pip-done { margin: 0; font-weight: 800; color: var(--orange); }",
      ".pip-done[hidden] { display: none; }",
      ".pip-action { margin-top: 4px; max-width: 100%; border: 0; border-radius: 999px; background: var(--orange); color: #fff; font: inherit; font-weight: 800; font-size: .92rem; padding: 8px 18px; cursor: pointer; }",
      ".pip-action:disabled { opacity: .6; cursor: progress; }",
      ".pip-action:focus-visible { outline: 3px solid rgba(240,112,42,.45); outline-offset: 2px; }"
    ].join("\n");
  }

  function applyPipTheme() {
    var win = livePipWindow();
    if (!win) return;
    win.document.documentElement.setAttribute("data-theme", "light");
    win.document.documentElement.style.colorScheme = "light";
  }

  function watchPipTheme() {
    if (pipThemeObserver) return;
    pipThemeObserver = new MutationObserver(applyPipTheme);
    pipThemeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }

  function copyPipStyles(doc) {
    if (!doc.head.querySelector("style[data-pip-timer]")) {
      var style = doc.createElement("style");
      style.setAttribute("data-pip-timer", "");
      style.textContent = pipTimerCss();
      doc.head.appendChild(style);
    }
    if (!doc.head.querySelector("link[data-pip-font]")) {
      document.querySelectorAll('link[rel="stylesheet"]').forEach(function (link) {
        if (!link.href || link.href.indexOf("fonts.googleapis.com") === -1) return;
        var copy = doc.createElement("link");
        copy.rel = "stylesheet";
        copy.href = link.href;
        copy.setAttribute("data-pip-font", "");
        doc.head.appendChild(copy);
      });
    }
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
    win.document.documentElement.lang = currentLang;
    root.querySelector(".pip-stage").textContent = state.el.querySelector("[data-stage-name]").textContent;
    root.querySelector(".pip-time").textContent = finished ? fmt(0) : fmt(state.left);
    var done = root.querySelector(".pip-done");
    done.hidden = !finished;
    done.textContent = copy.done;
    root.classList.toggle("is-finished", finished);
    var action = root.querySelector(".pip-action");
    if (finished) {
      action.textContent = copy.close;
      action.disabled = false;
      armPipFinishClose();
    } else if (state.busy) {
      action.textContent = copy.checking;
      action.disabled = true;
    } else if (state.running) {
      action.textContent = copy.pause;
      action.disabled = false;
    } else {
      action.textContent = copy.resume;
      action.disabled = state.left <= 0;
    }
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
    root.className = "pip-timer";
    root.innerHTML =
      '<div class="pip-top"><span class="pip-dot" aria-hidden="true"></span><p class="pip-stage"></p></div>' +
      '<p class="pip-time"></p>' +
      '<p class="pip-done" hidden></p>' +
      '<button type="button" class="pip-action"></button>';
    doc.body.appendChild(root);
    root.querySelector(".pip-action").addEventListener("click", onPipAction);
    applyPipTheme();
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
    watchPipTheme();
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
    documentPictureInPicture.requestWindow({ width: 360, height: 240 }).then(function (win) {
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
  notifyBtn.className = "btn btn-ghost notify-btn";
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
    // renderStageLabels can run (via setLang) before this block has executed.
    if (!notifyBtn || !("Notification" in window)) return;
    const on = notifyEnabled();
    const blocked = notificationsBlocked();
    notifyBtn.setAttribute("aria-pressed", on ? "true" : "false");
    notifyBtn.textContent = on
      ? (currentLang === "el" ? "🔔 Κλείσε τις ειδοποιήσεις" : "🔔 Turn off notifications")
      : (currentLang === "el" ? "Ειδοποίησέ με όταν τελειώνει ένα στάδιο" : "Notify me when a stage ends");
    if (notifyBlocked) {
      const copy = notifyBlocked.getAttribute(currentLang === "en" ? "data-en" : "data-el");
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
      if (intentionLabel) intentionLabel.textContent = currentLang === "el" ? "Ποιο είναι το ΕΝΑ πράγμα που θα κάνεις τώρα;" : "What is the ONE thing you will do now?";
      if (intentionInput) intentionInput.placeholder = currentLang === "el" ? "Προαιρετικά · μία σύντομη πρόθεση" : "Optional · one short intention";
      // Also hidden while the first Start is «Έλεγχος…», so time + button +
      // Ακύρωση + note fit between header and dock on small phones.
      if (intentionField) intentionField.hidden = !!st.startedAt || (st.busy && !st.running);
      if (intentionLive) {
        intentionLive.textContent = st.intention || "";
        intentionLive.hidden = !st.startedAt || !st.intention;
      }
      card.querySelector("[data-start]").disabled = st.busy;
      card.querySelector("[data-start]").textContent = st.busy
        ? (currentLang === "el" ? "Έλεγχος…" : "Checking…")
        : st.running
          ? (currentLang === "el" ? "❚❚ Παύση" : "❚❚ Pause")
          : st.finishedAt
            ? (currentLang === "el" ? "Νέα συνεδρία" : "New session")
            : st.startedAt
              ? (currentLang === "el" ? "▷ Συνέχεια" : "▷ Resume")
              : (currentLang === "el" ? "▷ Έναρξη" : "▷ Start");
      // Quiet "End session": visible while running or paused, never a failure.
      var resetBtn = card.querySelector("[data-reset]");
      if (resetBtn) {
        resetBtn.hidden = !(st.running || st.busy || (st.startedAt && !st.finishedAt));
        resetBtn.textContent = (st.busy && !st.running && !st.startedAt)
          ? (currentLang === "el" ? "Ακύρωση" : "Cancel")
          : (currentLang === "el" ? "Τέλος συνεδρίας" : "End session");
      }
      card.querySelector(".top span").textContent = s.custom
        ? (currentLang === "el" ? "ΔΙΚΟΣ ΣΟΥ ΧΡΟΝΟΣ" : "YOUR TIMER")
        : (currentLang === "el" ? "ΣΤΑΔΙΟ " : "STAGE ") + (i + 1);
    });
    syncPipLauncher();
  }

  async function restoreTimers() {
    await Promise.all(STAGES.map(async function (stage) {
      const state = timers[stage.min];
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(timerStorageKey(state)) || "null"); } catch (e) {}
      if (!saved || typeof saved.token !== "string" || !/^[0-9a-f]{64}$/.test(saved.token) ||
          typeof saved.session_id !== "string") return;

      state.sessionToken = saved.token;
      state.sessionId = saved.session_id;
      // Draw the running/paused card from the saved layout hint at once, so
      // time + Pause/Resume + End session are in place from the first frames
      // (iPhone QA: Pause under the dock for ~2s). The server status below
      // still decides; a contradicting answer corrects the card.
      var hint = saved.view && typeof saved.view === "object" ? saved.view : null;
      var optimistic = false;
      if (hint && hint.running === true && Number(hint.endAt) > Date.now() + 1000 && Number(hint.endAt) < Date.now() + state.total * 1000 + 60000) {
        state.startedAt = typeof hint.startedAt === "string" ? hint.startedAt : new Date().toISOString();
        state.endAt = Number(hint.endAt);
        state.left = Math.max(1, Math.ceil((state.endAt - Date.now()) / 1000));
        state.running = true;
        document.body.classList.add("zen-active");
        syncStageVisual(state);
        startTicker(state);
        draw(state);
        optimistic = true;
      } else if (hint && hint.running === false && Number(hint.left) > 0 && Number(hint.left) <= state.total) {
        state.startedAt = typeof hint.startedAt === "string" ? hint.startedAt : new Date().toISOString();
        state.left = Number(hint.left);
        stopTimerLocally(state);
        draw(state);
        optimistic = true;
      }
      state.busy = !optimistic;
      renderStageLabels();
      keepTimerInView(state);
      const gen = state.gen;
      try {
        const result = await timerRequest("status", state);
        if (state.gen !== gen) return;
        if (result.completed) {
          finishTimer(state);
          return;
        }
        state.left = Math.max(0, Number(result.remaining_seconds) || 0);
        state.running = result.active === true && state.left > 0;
        if (state.running) {
          if (!state.startedAt) state.startedAt = new Date(Date.now() - Math.max(0, state.total - state.left) * 1000).toISOString();
          document.body.classList.add("zen-active");
          joinFocusPresence();
          state.endAt = Date.now() + state.left * 1000;
          // Mark the card running (is-running) like start() does; without it
          // the restored card stayed non-interactive after a reload.
          syncStageVisual(state);
          updateTabTitle();
          startTicker(state);
        } else {
          // A paused session restored on return keeps "Resume" + "End session".
          if (!state.startedAt && state.left > 0 && state.left < state.total) {
            state.startedAt = new Date(Date.now() - (state.total - state.left) * 1000).toISOString();
          }
          stopTimerLocally(state);
        }
        draw(state);
      } catch (err) {
        if (state.gen !== gen) return;
        if (optimistic) {
          // The saved hint could not be confirmed: back to the plain card.
          stopTimerLocally(state);
          state.startedAt = null;
          state.left = state.total;
          state.el.classList.remove("is-running");
          draw(state);
        }
        state.el.querySelector("[data-msg]").textContent = timerErrorText();
      } finally {
        if (state.gen === gen) state.busy = false;
        renderStageLabels();
        // After a reload the running/paused card must show time + Pause/Resume
        // + End session between the top bar and the dock (320px QA: Pause at
        // y=677 of 640).
        if (state.gen === gen && (state.running || (state.startedAt && !state.finishedAt))) keepTimerInView(state);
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
    const has = function (k) { return p.days[k] && p.days[k].length > 0; };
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
        '<summary>' + (isEl ? "Η πρόοδός μου στα πέντε στάδια" : "My progress across the five stages") + '</summary>' +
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
    const diaryUrl = new URL("diary.html#focus-session", window.location.href);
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
      finishShareHtml(state.min) + factBlock +
      '<section class="focus-diary-prompt" data-focus-diary-prompt>' +
        '<div class="focus-diary-copy"><span class="focus-diary-kicker">' + (isEl ? "Η ΣΥΝΕΔΡΙΑ ΣΟΥ" : "YOUR SESSION") + '</span><strong>' + (isEl ? "Αποθήκευση στο ημερολόγιο" : "Save to diary") + '</strong>' +
        '<p>' + (isEl ? "Κράτησε τον στόχο και μια σύντομη σκέψη από αυτή τη συνεδρία στο ιδιωτικό σου ημερολόγιο." : "Keep your intention and a short reflection from this session in your private diary.") + '</p></div>' +
        '<label for="focus-diary-reflection-' + state.min + '">' + (isEl ? "Πώς πήγε;" : "How did it go?") + '</label>' +
        '<textarea id="focus-diary-reflection-' + state.min + '" data-diary-reflection maxlength="1200" rows="3" placeholder="' + (isEl ? "Μια σύντομη ανασκόπηση (προαιρετικά)…" : "A quick reflection (optional)…") + '"></textarea>' +
        '<button type="button" class="btn btn-primary focus-diary-save" data-save-diary><span aria-hidden="true">↗</span>' + (isEl ? "Αποθήκευση στο ημερολόγιο" : "Save to diary") + '</button>' +
        '<p class="focus-diary-status" data-diary-status role="status" aria-live="polite"></p>' +
      '</section>' +
      '<div style="font-weight:800;margin-top:14px">' + (isEl ? "Τι σε απέσπασε;" : "What distracted you?") + '</div>' +
      '<div class="chips">' + DISTRACTIONS.map(function (d) {
        return '<button type="button" data-word="' + d[0] + '">' + (isEl ? d[1] : d[2]) + '</button>';
      }).join("") + '</div><div class="saved" data-saved></div>';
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
      (currentLang === "en" ? en : el) + '</' + tag + '>';
  }
  function challengeUrl() {
    const url = new URL("practice.html", window.location.href);
    url.search = "?challenge=" + CHALLENGE_MIN;
    url.hash = "stage-" + CHALLENGE_MIN;
    return url.href;
  }
  function drawStoryCard(min) {
    const c = document.createElement("canvas");
    c.width = 1080; c.height = 1920;
    const ctx = c.getContext("2d");
    const isEl = currentLang === "el";
    const p = loadProgress();
    const streak = currentStreak(p);

    // Dark minimal background
    ctx.fillStyle = "#0C0C0F";
    ctx.fillRect(0, 0, 1080, 1920);

    // Subtle warm glow
    const glow = ctx.createRadialGradient(540, 760, 60, 540, 760, 780);
    glow.addColorStop(0, "rgba(240,112,42,0.22)");
    glow.addColorStop(1, "rgba(240,112,42,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1080, 1920);

    // Top brand
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.font = "700 38px Nunito, system-ui, sans-serif";
    ctx.fillText("NEPSIS", 540, 280);

    // Big minutes
    ctx.font = "900 180px Nunito, system-ui, sans-serif";
    ctx.fillText(String(min), 540, 720);

    ctx.font = "700 48px Nunito, system-ui, sans-serif";
    ctx.fillStyle = "#EDEDEF";
    const minutesLine = isEl ? "λεπτά πραγματικής συγκέντρωσης" : "minutes of real focus";
    ctx.fillText(minutesLine, 540, 820);

    // Streak (only if > 0)
    let nextY = 980;
    if (streak > 0) {
      ctx.font = "800 52px Nunito, system-ui, sans-serif";
      ctx.fillStyle = "#F0702A";
      const streakText = isEl
        ? (streak === 1 ? "1 μέρα σερί" : streak + " μέρες σερί")
        : (streak === 1 ? "1 day streak" : streak + " day streak");
      ctx.fillText(streakText, 540, nextY);
      nextY += 100;
    }

    // Encouragement phrase
    const phrasesEl = [
      "Μπράβο. Κράτησες την προσοχή σου.",
      "Κάθε λεπτό μετράει.",
      "Η συγκέντρωση χτίζεται έτσι."
    ];
    const phrasesEn = [
      "Well done. You held your attention.",
      "Every minute counts.",
      "Focus is built like this."
    ];
    const phrase = (isEl ? phrasesEl : phrasesEn)[Math.floor(Math.random() * 3)];
    ctx.font = "600 42px Nunito, system-ui, sans-serif";
    ctx.fillStyle = "#FFFFFF";
    // Simple wrap for longer phrases
    const maxWidth = 860;
    const words = phrase.split(" ");
    let line = "";
    const lines = [];
    for (let i = 0; i < words.length; i++) {
      const test = line + words[i] + " ";
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line.trim());
        line = words[i] + " ";
      } else {
        line = test;
      }
    }
    lines.push(line.trim());
    lines.forEach(function (ln, idx) {
      ctx.fillText(ln, 540, nextY + idx * 56);
    });

    // Bottom URL
    ctx.font = "500 30px Nunito, system-ui, sans-serif";
    ctx.fillStyle = "#8A8A8E";
    ctx.fillText("nepsis-focus.github.io/nepsis-site", 540, 1780);

    return c;
  }

  function drawFinishCard(min) {
    const c = document.createElement("canvas");
    c.width = 1080; c.height = 1080;
    const x = c.getContext("2d");
    const isEl = currentLang === "el";
    const streak = currentStreak(loadProgress());
    x.fillStyle = "#FFF8EE"; x.fillRect(0, 0, 1080, 1080);
    const glow = x.createRadialGradient(540, 430, 30, 540, 430, 520);
    glow.addColorStop(0, "rgba(240,138,36,0.16)"); glow.addColorStop(1, "rgba(240,138,36,0)");
    x.fillStyle = glow; x.fillRect(0, 0, 1080, 1080);
    x.beginPath(); x.arc(540, 400, 150, 0, Math.PI * 2);
    x.strokeStyle = "rgba(240,138,36,0.22)"; x.lineWidth = 6; x.stroke();
    x.beginPath(); x.arc(540, 400, 64, 0, Math.PI * 2); x.fillStyle = "#F08A24"; x.fill();
    x.textAlign = "center"; x.fillStyle = "#3A2418";
    x.font = "900 64px Nunito, sans-serif";
    x.fillText("Nepsis", 540, 170);
    x.font = "800 66px Nunito, sans-serif";
    x.fillText(isEl ? min + " λεπτά συγκέντρωσης" : min + " minutes of focus", 540, 640);
    if (streak > 0) {
      x.font = "800 48px Nunito, sans-serif"; x.fillStyle = "#F0702A";
      x.fillText(isEl ? (streak === 1 ? "1 μέρα σερί" : streak + " μέρες σερί") : (streak === 1 ? "1 day streak" : streak + " day streak"), 540, 720);
    }
    x.font = "600 42px Nunito, sans-serif"; x.fillStyle = "#7A5F50";
    x.fillText(isEl ? "Ένα μικρό βήμα, με ηρεμία." : "One small step, calmly.", 540, streak > 0 ? 800 : 740);
    const pillG = x.createLinearGradient(240, 880, 840, 1000);
    pillG.addColorStop(0, "#F7D15A"); pillG.addColorStop(0.55, "#F0702A"); pillG.addColorStop(1, "#D8392B");
    x.fillStyle = pillG; roundRect(x, 240, 880, 600, 110, 55); x.fill();
    x.fillStyle = "#FFFFFF"; x.font = "800 44px Nunito, sans-serif";
    x.fillText("nepsis-focus.github.io", 540, 928);
    x.fillText("/nepsis-site", 540, 978);
    return c;
  }
  function finishShareHtml(min) {
    let src = "";
    try { src = drawFinishCard(min).toDataURL("image/png"); } catch (e) {}
    return '<div class="finish-share">' +
      (src ? '<img class="finish-card" src="' + src + '" alt="' + (currentLang === "en" ? "Nepsis card: " + min + " minutes of focus" : "Κάρτα Nepsis: " + min + " λεπτά συγκέντρωσης") + '" width="540" height="540">' : '') +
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
    span.textContent = currentLang === "en" ? en : el;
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
      '<div style="font-weight:800;font-size:1.15rem;margin-bottom:12px">' + (isEl ? "Το ημερολόγιο συγκέντρωσής μου" : "My focus calendar") + '</div>' +
      '<div class="cal-head"><button type="button" class="nav" data-prev aria-label="' + (isEl ? "Προηγούμενος μήνας" : "Previous month") + '">‹</button><strong>' + title + '</strong><button type="button" class="nav" data-next aria-label="' + (isEl ? "Επόμενος μήνας" : "Next month") + '">›</button></div>' +
      '<div class="cal-grid">' + cells + '</div>' +
      '<div class="sub" style="margin-top:10px">' + (isEl
        ? "Κάθε μέρα που ολοκλήρωσες στάδιο έχει χρώμα. Πιο σκούρο σημαίνει μεγαλύτερο στάδιο."
        : "Each day you completed a stage is coloured. Darker means a longer stage.") + '</div>';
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
    let html = '<span class="eyebrow">' + (L === 0 ? "Κουίζ" : "Quiz") + '</span>' +
      '<h2>' + (L === 0 ? "Ποιο στάδιο να ξεκινήσεις;" : "Which stage should you start with?") + '</h2>';
    QUIZ.forEach(function (item, qi) {
      html += '<div class="qbox"><div class="qtext">' + (qi + 1) + '. ' + item.q[L] + '</div><div class="chips">' +
        item.o.map(function (o, oi) {
          return '<button type="button" data-q="' + qi + '" data-o="' + oi + '"' + (quizAns[qi] === oi ? ' class="sel"' : '') + '>' + o[L] + '</button>';
        }).join("") + '</div></div>';
    });
    if (quizAns.length === QUIZ.length && quizAns.every(function (v) { return v !== undefined; })) {
      const score = quizAns.reduce(function (a, oi, qi) { return a + QUIZ[qi].o[oi][2]; }, 0);
      const min = score <= 1 ? 5 : score === 2 ? 10 : score === 3 ? 25 : score === 4 ? 45 : 60;
      html += '<div class="fact" style="margin-top:16px"><strong>' +
        (L === 0 ? "Σου προτείνω το στάδιο των " + min + " λεπτών." : "I suggest the " + min + "-minute stage.") + '</strong> ' +
        '<button type="button" class="btn btn-primary" data-goto="' + min + '" style="margin-left:8px;padding:10px 16px">' +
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
      const idx = [5, 10, 25, 45, 60].indexOf(Number(go.dataset.goto));
      const card = document.querySelectorAll("#stageGrid .stage")[idx];
      if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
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
    setMenu(false);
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
    $("accBtn").textContent = sbUser ? (isEl ? "Λογαριασμός" : "Account") : (isEl ? "Σύνδεση" : "Sign in");
    $("accEyebrow").textContent = isEl ? "Λογαριασμός" : "Account";
    $("accTitle").textContent = sbUser ? (isEl ? "Είσαι συνδεδεμένος" : "You are signed in") : (isEl ? "Σύνδεση" : "Sign in");
    $("accText").textContent = sbUser
      ? (isEl ? "Η πρόοδός σου αποθηκεύεται στον λογαριασμό σου και φαίνεται σε όλες τις συσκευές." : "Your progress is saved to your account and shows on all your devices.")
      : (isEl ? "Συνδέσου με Google ή με σύνδεσμο που θα σταλεί στο email σου. Η πρόοδός σου θα συγχρονίζεται στις συσκευές σου." : "Sign in with Google or a link sent to your email. Your progress will sync across your devices.");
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
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawShareCard(p) {
    const c = document.createElement("canvas");
    c.width = 1080; c.height = 1080;
    const x = c.getContext("2d");
    const isEl = currentLang === "el";
    x.fillStyle = "#FFF8EE"; x.fillRect(0, 0, 1080, 1080);
    const glow = x.createRadialGradient(540, 380, 40, 540, 380, 620);
    glow.addColorStop(0, "rgba(247,209,90,0.7)"); glow.addColorStop(1, "rgba(247,209,90,0)");
    x.fillStyle = glow; x.fillRect(0, 0, 1080, 1080);
    const dotG = x.createLinearGradient(436, 176, 504, 244);
    dotG.addColorStop(0, "#F7D15A"); dotG.addColorStop(0.55, "#F0702A"); dotG.addColorStop(1, "#D8392B");
    x.beginPath(); x.arc(470, 210, 34, 0, Math.PI * 2); x.fillStyle = dotG; x.fill();
    x.fillStyle = "#3A2418"; x.font = "900 84px Nunito, sans-serif"; x.textAlign = "left";
    x.fillText("Nepsis", 524, 226);
    const streak = currentStreak(p);
    x.textAlign = "center"; x.fillStyle = "#3A2418";
    x.font = "900 260px Nunito, sans-serif";
    x.fillText(String(streak), 540, 560);
    x.font = "800 60px Nunito, sans-serif";
    x.fillText(isEl ? (streak === 1 ? "μέρα σερί" : "μέρες σερί") : (streak === 1 ? "day in a row" : "days in a row"), 540, 650);
    const today = p.days[fmtKey(new Date())] || [];
    const line = today.length > 0
      ? (isEl ? "Σήμερα ολοκλήρωσα ένα στάδιο" : "Today I completed a stage")
      : (isEl ? "Κάθε μέρα μετράει" : "Every day counts");
    x.font = "600 44px Nunito, sans-serif"; x.fillStyle = "#7A5F50";
    x.fillText(line, 540, 730);
    const pillG = x.createLinearGradient(240, 845, 840, 965);
    pillG.addColorStop(0, "#F7D15A"); pillG.addColorStop(0.55, "#F0702A"); pillG.addColorStop(1, "#D8392B");
    x.fillStyle = pillG; roundRect(x, 240, 845, 600, 120, 60); x.fill();
    x.fillStyle = "#FFFFFF"; x.font = "800 54px Nunito, sans-serif";
    x.fillText("nepsis-focus.github.io", 540, 895);
    x.fillText("/nepsis-site", 540, 955);
    return c;
  }
  function shareStreak() {
    const p = loadProgress();
    const canvas = drawShareCard(p);
    canvas.toBlob(async function (blob) {
      const file = new File([blob], "nepsis-streak.png", { type: "image/png" });
      const text = currentLang === "el"
        ? "Το σερί μου στο Nepsis\n\nΔοκίμασέ το κι εσύ:\nhttps://nepsis-focus.github.io/nepsis-site/"
        : "My streak on Nepsis\n\nTry it yourself:\nhttps://nepsis-focus.github.io/nepsis-site/";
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
      return '<div class="medal-wrap"><div class="medal' + (m.ok ? '' : ' locked') + '">' + (m.ok ? m.icon : '🔒') + '</div>' +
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
      (currentLang === "en" ? "Choose a playlist and it will appear here." : "Επίλεξε μία από τις λίστες για να φορτώσει εδώ.") + '</p>';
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
    var ring = st.el.querySelector(".time") || st.el.querySelector(".ring") || st.el;
    ring.scrollIntoView({ behavior: REDUCE ? "auto" : "smooth", block: "center" });
    st.el.classList.add("is-invited");
    setTimeout(function () { st.el.classList.remove("is-invited"); }, 6000);
    if (startNow && !st.running && !st.busy) start(st);
    else st.el.querySelector("[data-start]").focus({ preventScroll: true });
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

  // A friend's “Challenge a friend” link: practice.html?challenge=5#stage-5
  function handleChallengeLink() {
    let params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { return; }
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
      // Select the card in the stage picker so the timer is the visible one.
      document.querySelectorAll("#stagePicker .stage-picker__button").forEach(function (b) {
        if (b.textContent.trim() === minutes + "′") b.click();
      });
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

  // ---------- start ----------
  renderCalc(); renderStageLabels();
  try { setLang(localStorage.getItem("nepsis-lang") || "el"); } catch (e) { setLang("el"); }
  if (document.body.classList.contains("practice-page")) { restoreTimers(); handleChallengeLink(); armIdle(); }
