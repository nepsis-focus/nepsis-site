(() => {
  if (document.getElementById("nepsisAmbient")) return;

  const IS_PRACTICE = document.body.classList.contains("practice-page");
  const STORAGE_KEY = IS_PRACTICE ? "nepsis-ambient-practice-v2" : "nepsis-ambient-v1";
  const SOUNDS = IS_PRACTICE ? [
    { id: "rain", el: "Βροχή", en: "Rain" },
    { id: "cafe", el: "Καφέ", en: "Cafe" },
    { id: "library", el: "Βιβλιοθήκη", en: "Library" },
    { id: "white", el: "Λευκός ήχος", en: "White Noise" }
  ] : [
    { id: "brown", el: "Καφέ θόρυβος", en: "Brown noise" },
    { id: "rain", el: "Βροχή", en: "Rain" },
    { id: "cafe", el: "Καφετέρια", en: "Cafe" },
    { id: "binaural", el: "Διφωνικά", en: "Binaural" }
  ];

  let audioCtx = null;
  let masterGain = null;
  let activeNodes = [];
  let currentSound = null;
  let selectedSound = null;
  let volume = 0.35;
  let muted = false;
  let panelOpen = false;
  const noiseBuffers = Object.create(null);

  function lang() {
    try {
      if (localStorage.getItem("nepsis-lang") === "en") return "en";
    } catch (_) {}
    return document.documentElement.lang === "el" ? "el" : "en";
  }

  function t(el, en) {
    return lang() === "en" ? en : el;
  }

  function readPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data.volume === "number" && data.volume >= 0 && data.volume <= 1) volume = data.volume;
      if (typeof data.muted === "boolean") muted = data.muted;
      if (typeof data.sound === "string" && SOUNDS.some(sound => sound.id === data.sound)) {
        selectedSound = data.sound;
      }
    } catch (_) {}
  }

  function writePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        sound: selectedSound,
        volume: volume,
        muted: muted
      }));
    } catch (_) {}
  }

  function ensureContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = muted ? 0 : volume;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function stopSound() {
    activeNodes.forEach(function (node) {
      try {
        if (typeof node.stop === "function") node.stop();
      } catch (_) {}
      try { node.disconnect(); } catch (_) {}
    });
    activeNodes = [];
    currentSound = null;
    syncUi();
  }

  // Generate short, seamless-enough noise beds locally; no remote or copyrighted audio.
  function makeNoiseBuffer(kind, seconds = 8) {
    if (!audioCtx) return null;
    if (noiseBuffers[kind]) return noiseBuffers[kind];
    const length = Math.floor(audioCtx.sampleRate * seconds);
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (kind === "white") {
        data[i] = white;
      } else if (kind === "brown") {
        last = (last + 0.02 * white) / 1.02;
        data[i] = Math.max(-1, Math.min(1, last * 3.5));
      } else {
        // Paul Kellet-style filtered white noise: a light pink-noise approximation.
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    }
    noiseBuffers[kind] = buffer;
    return buffer;
  }

  function startLoop(buffer, options) {
    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    let output = src;
    if (options.filterType) {
      const filter = audioCtx.createBiquadFilter();
      filter.type = options.filterType;
      filter.frequency.value = options.frequency || 800;
      if (options.Q) filter.Q.value = options.Q;
      src.connect(filter);
      output = filter;
      activeNodes.push(filter);
    }
    const gain = audioCtx.createGain();
    gain.gain.value = options.gain == null ? 1 : options.gain;
    output.connect(gain);
    gain.connect(masterGain);
    src.start();
    activeNodes.push(src, gain);
  }

  function startBrown() {
    startLoop(makeNoiseBuffer("brown"), { filterType: "lowpass", frequency: 280, gain: 0.7 });
  }

  function startRain() {
    const buffer = makeNoiseBuffer("pink");
    startLoop(buffer, { filterType: "lowpass", frequency: 1250, gain: 0.62 });
    startLoop(buffer, { filterType: "highpass", frequency: 2800, gain: 0.13 });
  }

  function startCafe() {
    const buffer = makeNoiseBuffer("pink");
    startLoop(buffer, { filterType: "bandpass", frequency: 520, Q: 0.85, gain: 0.43 });
    startLoop(buffer, { filterType: "bandpass", frequency: 1650, Q: 0.7, gain: 0.2 });
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.value = 92;
    gain.gain.value = 0.012;
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    activeNodes.push(osc, gain);
  }

  function startLibrary() {
    const buffer = makeNoiseBuffer("pink");
    startLoop(buffer, { filterType: "lowpass", frequency: 620, gain: 0.22 });
    startLoop(buffer, { filterType: "highpass", frequency: 2100, gain: 0.018 });
  }

  function startWhite() {
    startLoop(makeNoiseBuffer("white"), { gain: 0.2 });
  }

  function startBinaural() {
    const carrier = 180;
    const beat = 10;
    const merger = audioCtx.createChannelMerger(2);
    const left = audioCtx.createOscillator();
    const right = audioCtx.createOscillator();
    const leftGain = audioCtx.createGain();
    const rightGain = audioCtx.createGain();
    left.type = "sine";
    right.type = "sine";
    left.frequency.value = carrier;
    right.frequency.value = carrier + beat;
    leftGain.gain.value = 0.08;
    rightGain.gain.value = 0.08;
    left.connect(leftGain);
    right.connect(rightGain);
    leftGain.connect(merger, 0, 0);
    rightGain.connect(merger, 0, 1);
    merger.connect(masterGain);
    left.start();
    right.start();
    activeNodes.push(left, right, leftGain, rightGain, merger);
  }

  function playSound(id) {
    if (!SOUNDS.some(sound => sound.id === id)) return;
    if (currentSound === id) {
      selectedSound = id;
      stopSound();
      writePrefs();
      return;
    }
    if (!ensureContext()) {
      setStatus(t("Ο ήχος δεν υποστηρίζεται σε αυτό το πρόγραμμα περιήγησης.", "Audio is not supported in this browser."));
      return;
    }
    stopSound();
    selectedSound = id;
    currentSound = id;
    if (id === "brown") startBrown();
    else if (id === "rain") startRain();
    else if (id === "cafe") startCafe();
    else if (id === "library") startLibrary();
    else if (id === "white") startWhite();
    else if (id === "binaural") startBinaural();
    writePrefs();
    syncUi();
  }

  function setStatus(message) {
    const status = document.getElementById("nepsisAmbientStatus");
    if (status) status.textContent = message;
  }

  function setVolume(next) {
    volume = Math.max(0, Math.min(1, next));
    if (masterGain && audioCtx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : volume, audioCtx.currentTime, 0.03);
    }
    writePrefs();
    syncUi();
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain && audioCtx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : volume, audioCtx.currentTime, 0.03);
    }
    writePrefs();
    syncUi();
  }

  function buildWidget() {
    const root = document.createElement("div");
    root.id = "nepsisAmbient";
    root.className = "nepsis-ambient";
    root.innerHTML =
      '<button type="button" class="nepsis-ambient-toggle" id="nepsisAmbientToggle" aria-expanded="false" aria-controls="nepsisAmbientPanel">' +
      '<svg class="nepsis-ambient-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path fill="currentColor" d="M4 10v4h3l4 3V7L7 10H4zm11.5 2a2.5 2.5 0 0 0-1.5-2.3v4.6a2.5 2.5 0 0 0 1.5-2.3zm0-5.2v1.6a4.5 4.5 0 0 1 0 7.2v1.6a6.1 6.1 0 0 0 0-10.4z"/>' +
      "</svg>" +
      '<span class="nepsis-ambient-pulse" aria-hidden="true"></span>' +
      '<span class="visually-hidden" data-el="Ήχοι συγκέντρωσης" data-en="Focus sounds">Ήχοι συγκέντρωσης</span>' +
      "</button>" +
      '<div class="nepsis-ambient-panel" id="nepsisAmbientPanel" hidden>' +
      '<div class="nepsis-ambient-head">' +
      '<p class="nepsis-ambient-title" data-el="Ήχοι συγκέντρωσης" data-en="Focus sounds">Ήχοι συγκέντρωσης</p>' +
      '<button type="button" class="nepsis-ambient-close" id="nepsisAmbientClose" aria-label="Κλείσιμο">×</button>' +
      "</div>" +
      '<p class="nepsis-ambient-hint" data-el="Διάλεξε έναν ήχο για το διάβασμα ή τη δουλειά σου." data-en="Choose a sound for reading or focused work.">Διάλεξε έναν ήχο για το διάβασμα ή τη δουλειά σου.</p>' +
      '<div class="nepsis-ambient-picks" id="nepsisAmbientPicks" role="group" aria-label="Ambient sounds"></div>' +
      '<p class="nepsis-ambient-status" id="nepsisAmbientStatus" role="status" aria-live="polite"></p>' +
      '<label class="nepsis-ambient-vol">' +
      '<span data-el="Ένταση" data-en="Volume">Ένταση</span>' +
      '<input type="range" id="nepsisAmbientVolume" min="0" max="100" step="1" value="35">' +
      "</label>" +
      '<div class="nepsis-ambient-actions">' +
      '<button type="button" class="nepsis-ambient-mute" id="nepsisAmbientMute" aria-pressed="false" data-el="Σίγαση" data-en="Mute">Σίγαση</button>' +
      '<button type="button" class="nepsis-ambient-stop" id="nepsisAmbientStop" data-el="Διακοπή" data-en="Stop">Διακοπή</button>' +
      "</div>" +
      '<p class="nepsis-ambient-footnote" data-el="Η επιλογή και η ένταση αποθηκεύονται σε αυτή τη συσκευή. Ο ήχος ξεκινά όταν τον επιλέξεις." data-en="Your sound choice and volume are saved on this device. Audio starts when you select a sound.">Η επιλογή και η ένταση αποθηκεύονται σε αυτή τη συσκευή. Ο ήχος ξεκινά όταν τον επιλέξεις.</p>' +
      "</div>";

    const picks = root.querySelector("#nepsisAmbientPicks");
    SOUNDS.forEach(function (sound) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nepsis-ambient-pick";
      btn.dataset.sound = sound.id;
      btn.dataset.el = sound.el;
      btn.dataset.en = sound.en;
      btn.setAttribute("aria-pressed", "false");
      btn.textContent = t(sound.el, sound.en);
      picks.appendChild(btn);
    });

    if (IS_PRACTICE) {
      // Keep the control outside the header so it remains reachable when Zen Mode hides page chrome.
      document.body.appendChild(root);
    } else {
      const host =
        document.querySelector(".head-right, .coach-controls, .controls, .top-actions") ||
        document.querySelector("header .lang")?.parentElement ||
        null;
      const before = (host && host.querySelector(".menu-btn, .nepsis-menu-button, #menuBtn")) || null;
      if (host) {
        if (before) host.insertBefore(root, before);
        else host.appendChild(root);
      } else {
        document.body.appendChild(root);
      }
    }
    return root;
  }

  function applyLangTexts(root) {
    const current = lang();
    root.querySelectorAll("[data-el][data-en]").forEach(function (el) {
      const next = current === "en" ? el.dataset.en : el.dataset.el;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") return;
      if (el.classList.contains("nepsis-ambient-toggle")) return;
      el.textContent = next;
    });
    const toggle = root.querySelector("#nepsisAmbientToggle");
    if (toggle) toggle.setAttribute("aria-label", t("Ήχοι συγκέντρωσης", "Focus sounds"));
    const close = root.querySelector("#nepsisAmbientClose");
    if (close) close.setAttribute("aria-label", t("Κλείσιμο", "Close"));
    const group = root.querySelector("#nepsisAmbientPicks");
    if (group) group.setAttribute("aria-label", t("Ήχοι περιβάλλοντος", "Ambient sounds"));
  }

  function syncUi() {
    const root = document.getElementById("nepsisAmbient");
    if (!root) return;
    root.classList.toggle("is-playing", !!currentSound);
    root.classList.toggle("is-muted", muted);
    root.classList.toggle("is-open", panelOpen);
    const toggle = root.querySelector("#nepsisAmbientToggle");
    const panel = root.querySelector("#nepsisAmbientPanel");
    if (toggle) toggle.setAttribute("aria-expanded", panelOpen ? "true" : "false");
    if (panel) panel.hidden = !panelOpen;

    root.querySelectorAll(".nepsis-ambient-pick").forEach(function (btn) {
      const selected = btn.dataset.sound === selectedSound;
      const playing = btn.dataset.sound === currentSound;
      btn.classList.toggle("active", selected);
      btn.classList.toggle("playing", playing);
      btn.setAttribute("aria-pressed", playing ? "true" : "false");
    });

    const vol = root.querySelector("#nepsisAmbientVolume");
    if (vol && Number(vol.value) !== Math.round(volume * 100)) vol.value = String(Math.round(volume * 100));
    const mute = root.querySelector("#nepsisAmbientMute");
    if (mute) {
      mute.textContent = muted ? t("Κατάργηση σίγασης", "Unmute") : t("Σίγαση", "Mute");
      mute.setAttribute("aria-pressed", muted ? "true" : "false");
    }
    const stop = root.querySelector("#nepsisAmbientStop");
    if (stop) stop.disabled = !currentSound;
    if (currentSound) {
      const sound = SOUNDS.find(item => item.id === currentSound);
      setStatus(t("Αναπαραγωγή: " + sound.el, "Playing: " + sound.en));
    } else if (selectedSound) {
      const sound = SOUNDS.find(item => item.id === selectedSound);
      setStatus(t("Αποθηκευμένη επιλογή: " + sound.el, "Saved choice: " + sound.en));
    } else {
      setStatus(t("Δεν αναπαράγεται ήχος.", "No sound is playing."));
    }
  }

  function setOpen(open) {
    panelOpen = !!open;
    syncUi();
  }

  function bind(root) {
    root.querySelector("#nepsisAmbientToggle").addEventListener("click", function () {
      setOpen(!panelOpen);
    });
    root.querySelector("#nepsisAmbientClose").addEventListener("click", function () {
      setOpen(false);
    });
    root.querySelector("#nepsisAmbientStop").addEventListener("click", function () {
      stopSound();
    });
    root.querySelector("#nepsisAmbientMute").addEventListener("click", toggleMute);
    root.querySelector("#nepsisAmbientVolume").addEventListener("input", function (event) {
      setVolume(Number(event.target.value) / 100);
    });
    root.querySelectorAll(".nepsis-ambient-pick").forEach(function (btn) {
      btn.addEventListener("click", function () {
        playSound(btn.dataset.sound);
      });
    });

    document.querySelectorAll("[data-lang]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.setTimeout(function () {
          applyLangTexts(root);
          syncUi();
        }, 0);
      });
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && panelOpen) setOpen(false);
    });

    document.addEventListener("visibilitychange", function () {
      if (!audioCtx || !currentSound) return;
      if (document.hidden) {
        if (audioCtx.state === "running") audioCtx.suspend();
      } else if (audioCtx.state === "suspended") {
        audioCtx.resume().catch(() => {});
      }
    });
  }

  readPrefs();
  const root = buildWidget();
  applyLangTexts(root);
  syncUi();
  bind(root);
})();