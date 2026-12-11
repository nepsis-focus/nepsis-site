/* Voice intention prototype.
   Flow: question -> speak (browser speech recognition, free) or type ->
   editable transcript -> choose duration -> existing Nepsis stage timer.
   No audio is stored by Nepsis and no paid service is called. */
(function () {
  "use strict";

  var entry = document.getElementById("voiceIntentionEntry");
  var modal = document.getElementById("voiceIntentionModal");
  if (!entry || !modal) return;

  var card = modal.querySelector(".vi-card");
  var closeBtn = document.getElementById("voiceIntentionClose");
  var speakBtn = document.getElementById("voiceIntentionSpeak");
  var stopBtn = document.getElementById("voiceIntentionStop");
  var clearBtn = document.getElementById("voiceIntentionClear");
  var startBtn = document.getElementById("voiceIntentionStart");
  var textEl = document.getElementById("voiceIntentionText");
  var statusEl = document.getElementById("voiceIntentionStatus");
  var countEl = document.getElementById("voiceIntentionCount");
  var durationBtns = Array.prototype.slice.call(modal.querySelectorAll("[data-voice-duration]"));
  var aiBtn = document.getElementById("voiceIntentionAi");
  var aiResult = document.getElementById("voiceIntentionAiResult");

  var STRINGS = {
    el: {
      close: "Κλείσιμο",
      ready: "Πάτα «Μίλα» ή γράψε την πρόθεσή σου.",
      listening: "Σε ακούω… μίλα ήρεμα.",
      stopped: "Ωραία. Διόρθωσε το κείμενο αν θες και διάλεξε διάρκεια.",
      unsupported: "Η φωνητική αναγνώριση δεν είναι διαθέσιμη σε αυτόν τον browser. Γράψε την πρόθεσή σου εδώ.",
      denied: "Δεν δόθηκε άδεια μικροφώνου. Μπορείς να γράψεις την πρόθεσή σου.",
      noSpeech: "Δεν άκουσα κάτι. Δοκίμασε ξανά ή γράψε το.",
      error: "Η αναγνώριση σταμάτησε. Μπορείς να δοκιμάσεις ξανά ή να γράψεις.",
      empty: "Πες ή γράψε πρώτα μία πρόθεση.",
      alreadyStarted: "Αυτό το χρονόμετρο έχει ήδη ξεκινήσει. Διάλεξε άλλη διάρκεια για να μην το χαλάσουμε.",
      otherRunning: "Ένα άλλο χρονόμετρο τρέχει ήδη. Κάνε παύση εκεί πριν ξεκινήσεις νέο.",
      busy: "Μία στιγμή, το χρονόμετρο ελέγχεται…",
      minutes: " λεπτά",
      placeholder: "π.χ. Να τελειώσω το κεφάλαιο τέσσερα απόψε, για να είμαι έτοιμος αύριο."
    },
    en: {
      close: "Close",
      ready: "Tap “Speak”, or type your intention.",
      listening: "Listening… speak calmly.",
      stopped: "Good. Edit the text if you like, then choose a duration.",
      unsupported: "Voice recognition is not available in this browser. Type your intention here instead.",
      denied: "Microphone permission was not granted. You can type your intention instead.",
      noSpeech: "I did not hear anything. Try again, or type it.",
      error: "Recognition stopped. You can try again, or type instead.",
      empty: "Say or type one intention first.",
      alreadyStarted: "That timer has already started. Choose another duration so we do not disturb it.",
      otherRunning: "Another timer is already running. Pause it before starting a new one.",
      busy: "One moment, the timer is being checked…",
      minutes: " minutes",
      placeholder: "e.g. Finish chapter four tonight, so tomorrow feels lighter."
    }
  };

  function lang() {
    if (window.NepsisI18n) return window.NepsisI18n.lang;
    var bridge = window.NepsisVoiceIntentionBridge;
    if (bridge && bridge.getLang) return bridge.getLang();
    return document.documentElement.lang || "el";
  }
  function t(key) {
    var l = lang();
    if (STRINGS[l]) return STRINGS[l][key];
    var en = STRINGS.en[key];
    return window.NepsisI18n ? window.NepsisI18n.t(en) : en;
  }

  var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var recognition = null;
  var wantListening = false;
  var listening = false;
  var baseText = "";
  var finalText = "";
  var noSpeechCount = 0;
  var selectedMinutes = 25;
  var lastFocused = null;
  var statusKey = "ready";
  var statusIsError = false;

  function setStatus(key, isError) {
    statusKey = key;
    statusIsError = !!isError;
    statusEl.textContent = t(key);
    statusEl.classList.toggle("is-error", statusIsError);
  }

  function renderCount() {
    countEl.textContent = textEl.value.length + " / 200";
  }

  function renderDynamic() {
    closeBtn.setAttribute("aria-label", t("close"));
    textEl.placeholder = t("placeholder");
    durationBtns.forEach(function (b) {
      b.setAttribute("aria-label", b.dataset.voiceDuration + t("minutes"));
      b.setAttribute("aria-pressed", Number(b.dataset.voiceDuration) === selectedMinutes ? "true" : "false");
    });
    if (!Recognition) setStatus("unsupported", false);
    else statusEl.textContent = t(statusKey);
    renderCount();
  }

  function joinText(parts) {
    return parts.map(function (p) { return (p || "").trim(); }).filter(Boolean).join(" ").slice(0, 200);
  }

  function showTranscript(interim) {
    textEl.value = joinText([baseText, finalText, interim]);
    // Interim words render softer; they firm up once recognised as final.
    card.classList.toggle("has-interim", Boolean((interim || "").trim()));
    renderCount();
  }

  function setListeningUi(on) {
    listening = on;
    card.classList.toggle("is-listening", on);
    if (!on) card.classList.remove("has-interim");
    stopBtn.hidden = !on;
    speakBtn.disabled = !Recognition;
    speakBtn.setAttribute("aria-pressed", on ? "true" : "false");
  }

  function stopRecognition() {
    wantListening = false;
    if (recognition) {
      try { recognition.stop(); } catch (e) {}
    }
    setListeningUi(false);
  }

  function startRecognition() {
    if (!Recognition) { setStatus("unsupported", false); textEl.focus(); return; }
    baseText = textEl.value.trim();
    finalText = "";
    noSpeechCount = 0;
    wantListening = true;

    recognition = new Recognition();
    recognition.lang = window.NepsisI18n ? window.NepsisI18n.speechLang : (lang() === "en" ? "en-US" : "el-GR");
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = function () {
      setListeningUi(true);
      setStatus("listening", false);
    };
    recognition.onresult = function (event) {
      var interim = "";
      for (var i = event.resultIndex; i < event.results.length; i++) {
        var result = event.results[i];
        var transcript = result[0] && result[0].transcript ? result[0].transcript : "";
        if (result.isFinal) finalText = joinText([finalText, transcript]);
        else interim += transcript;
      }
      showTranscript(interim);
    };
    recognition.onerror = function (event) {
      var error = event && event.error ? event.error : "";
      if (error === "not-allowed" || error === "service-not-allowed" || error === "audio-capture") {
        wantListening = false;
        setListeningUi(false);
        setStatus("denied", true);
        textEl.focus();
      } else if (error === "no-speech") {
        noSpeechCount += 1;
        if (noSpeechCount >= 3) {
          wantListening = false;
          setListeningUi(false);
          setStatus("noSpeech", true);
        }
      } else if (error !== "aborted") {
        wantListening = false;
        setListeningUi(false);
        setStatus("error", true);
      }
    };
    recognition.onend = function () {
      if (wantListening) {
        // Short recognition sessions end on their own (notably on iOS);
        // restart quietly until the user presses Stop.
        baseText = joinText([baseText, finalText]);
        finalText = "";
        try { recognition.start(); return; } catch (e) {}
      }
      setListeningUi(false);
      if (statusKey === "listening") setStatus("stopped", false);
    };

    try {
      recognition.start();
    } catch (e) {
      wantListening = false;
      setListeningUi(false);
      setStatus("error", true);
    }
  }

  function focusables() {
    return Array.prototype.slice.call(
      card.querySelectorAll("button:not([disabled]):not([hidden]), textarea")
    ).filter(function (el) { return el.offsetParent !== null || el === document.activeElement; });
  }

  function open() {
    lastFocused = document.activeElement;
    modal.hidden = false;
    modal.classList.add("open");
    document.body.classList.add("vi-open");
    statusKey = Recognition ? "ready" : "unsupported";
    renderDynamic();
    setListeningUi(false);
    if (Recognition) speakBtn.focus({ preventScroll: true });
    else textEl.focus({ preventScroll: true });
  }

  function close(returnFocus) {
    stopRecognition();
    modal.classList.remove("open");
    modal.hidden = true;
    document.body.classList.remove("vi-open");
    if (returnFocus !== false && lastFocused && lastFocused.focus) {
      lastFocused.focus({ preventScroll: true });
    }
  }

  entry.addEventListener("click", open);
  closeBtn.addEventListener("click", function () { close(true); });
  modal.querySelector("[data-vi-close]").addEventListener("click", function () { close(true); });

  modal.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key !== "Tab") return;
    var items = focusables();
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  speakBtn.addEventListener("click", function () {
    if (listening) {
      stopRecognition();
      setStatus("stopped", false);
    } else {
      startRecognition();
    }
  });
  stopBtn.addEventListener("click", function () {
    stopRecognition();
    setStatus("stopped", false);
    textEl.focus();
  });
  clearBtn.addEventListener("click", function () {
    stopRecognition();
    baseText = "";
    finalText = "";
    textEl.value = "";
    renderCount();
    setStatus(Recognition ? "ready" : "unsupported", false);
    textEl.focus();
  });
  textEl.addEventListener("input", function () {
    if (listening) {
      baseText = textEl.value.trim();
      finalText = "";
    }
    renderCount();
  });

  durationBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      selectedMinutes = Number(b.dataset.voiceDuration);
      renderDynamic();
    });
  });

  if (aiBtn) aiBtn.addEventListener("click", async function () {
    var text = textEl.value.trim().slice(0, 200);
    if (!text) { setStatus("empty", true); textEl.focus(); return; }
    stopRecognition();
    aiBtn.disabled = true;
    if (aiResult) { aiResult.hidden = false; aiResult.textContent = window.NepsisI18n ? window.NepsisI18n.t("One moment…") : "One moment…"; }
    try {
      var token = "";
      try {
        var raw = localStorage.getItem("sb-emhukqvetlhjgadgskbl-auth-token");
        if (raw) token = (JSON.parse(raw) || {}).access_token || "";
      } catch (e) {}
      var response = await fetch("https://emhukqvetlhjgadgskbl.supabase.co/functions/v1/ai-study-coach-v2", {
        method: "POST",
        headers: { "content-type": "application/json", "apikey": "sb_publishable_sdWqagLvXYQsmveUrmmw9g_neLoRMCl", "authorization": "Bearer " + (token || "sb_publishable_sdWqagLvXYQsmveUrmmw9g_neLoRMCl") },
        body: JSON.stringify({ action: "intention", language: lang(), task: text, timeMinutes: 60, obstacle: "getting started", consent: true })
      });
      var data = await response.json().catch(function () { return {}; });
      if (!response.ok || data.crisis || data.offTopic) throw new Error("ai_unavailable");
      if (data.message) { textEl.value = String(data.message).slice(0, 200); renderCount(); }
      var mins = [5, 10, 25, 45, 60].indexOf(Number(data.focusMinutes)) >= 0 ? Number(data.focusMinutes) : 25;
      selectedMinutes = mins;
      renderDynamic();
      if (aiResult) {
        var parts = [];
        if (data.firstStep) parts.push(String(data.firstStep));
        parts.push((window.NepsisI18n ? window.NepsisI18n.t("Suggested timer:") : "Suggested timer:") + " " + mins + "′");
        aiResult.textContent = parts.join(" · ");
      }
    } catch (e) {
      // Manual fallback: keep the user's words and the chosen duration.
      if (aiResult) aiResult.textContent = window.NepsisI18n ? window.NepsisI18n.t("AI suggestion is unavailable right now. Choose a duration yourself and start.") : "AI suggestion is unavailable right now. Choose a duration yourself and start.";
    } finally { aiBtn.disabled = false; }
  });

  startBtn.addEventListener("click", async function () {
    var text = textEl.value.trim().slice(0, 200);
    if (!text) {
      setStatus("empty", true);
      textEl.focus();
      return;
    }
    stopRecognition();
    var bridge = window.NepsisVoiceIntentionBridge;
    if (!bridge) { setStatus("error", true); return; }
    startBtn.disabled = true;
    try {
      var result = await bridge.startWithIntention(selectedMinutes, text);
      if (result && result.ok) {
        close(false);
        var stageBtn = document.querySelector("#stage-" + selectedMinutes + " [data-start]");
        if (stageBtn) stageBtn.focus({ preventScroll: true });
      } else if (result && result.reason === "already-started") {
        setStatus("alreadyStarted", true);
      } else if (result && result.reason === "other-running") {
        setStatus("otherRunning", true);
      } else if (result && result.reason === "busy") {
        setStatus("busy", true);
      } else {
        setStatus("error", true);
      }
    } finally {
      startBtn.disabled = false;
    }
  });

  // Hide the entry if none of the standard stages exist on this layout
  // (for example a custom-duration-only session).
  var bridge = window.NepsisVoiceIntentionBridge;
  if (bridge && bridge.stageState && !bridge.stageState(25)) entry.hidden = true;

  speakBtn.disabled = !Recognition;
  renderDynamic();

  window.NepsisVoiceIntention = {
    onLanguageChange: function () {
      if (listening) stopRecognition();
      renderDynamic();
    }
  };
})();
