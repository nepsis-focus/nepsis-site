/* Nepsis Focus Zone — page controller.
   Catches: leaving the page (visibility/pagehide), sustained pickup motion,
   face-down loss. Cannot lock other apps from the web — copy says so.
   Credits: +1 per focused minute, -2 per pickup/leave, +5 clean finish.
   Vibration: Android only; iOS Safari has no Vibration API, so sound +
   visual pulse carry the warning there. */
(function () {
  "use strict";
  var core = window.NepsisFocusZoneCore;
  if (!core) return;
  var $ = function (id) { return document.getElementById(id); };
  var lang = document.documentElement.lang === "el" ? "el" : "en";
  function t(el, en) { return lang === "en" ? en : el; }

  var els = {
    stamps: $("fzStamps"), credits: $("fzCredits"), stampText: $("fzStampText"),
    intention: $("fzIntention"), stage: $("fzStage"), zone: $("fzZone"),
    video: $("fzVideo"), desk: $("fzDesk"), cameraBtn: $("fzCameraBtn"),
    size: $("fzZoneSize"), start: $("fzStart"), startNote: $("fzStartNote"),
    stageStatus: $("fzStageStatus"), zen: $("fzZen"), zenTime: $("fzZenTime"),
    zenCredits: $("fzZenCredits"), zenIntention: $("fzZenIntention"),
    zenStatus: $("fzZenStatus"), ring: $("fzRingBar"), chances: $("fzChances"),
    pause: $("fzPauseBtn"), end: $("fzEndBtn"), endFill: $("fzEndFill"),
    sheetWrap: $("fzSheetWrap"), sheetTitle: $("fzSheetTitle"),
    sheetText: $("fzSheetText"), sheetBtn: $("fzSheetBtn"),
    sheetAlt: $("fzSheetAlt"), sheetCount: $("fzSheetCount"), sheetIcon: $("fzSheetIcon"),
    pc: $("fzPc"), pair: $("fzPair"), qr: $("fzQr"), pairCode: $("fzPairCode"),
    pairStatus: $("fzPairStatus"), codeLink: $("fzCodeLink"),
    companion: $("fzCompanion"), companionForm: $("fzCompanionForm"),
    companionCode: $("fzCompanionCode"), companionStatus: $("fzCompanionStatus"),
    companionBack: $("fzCompanionBack"), main: document.querySelector(".fz-main")
  };
  var ICON = {
    stamp: '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3.4 1-4.5 2.5C10.9 4 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M12 18h.01"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>'
  };

  /* ---------- persistent Focus Card ---------- */
  var CARD_KEY = "nepsis-focus-card-v1";
  var card = { credits: 0, stamps: 0, sessions: 0 };
  try { card = Object.assign(card, JSON.parse(localStorage.getItem(CARD_KEY) || "{}")); } catch (e) {}
  function saveCard() { try { localStorage.setItem(CARD_KEY, JSON.stringify(card)); } catch (e) {} }
  function renderCard() {
    els.stamps.innerHTML = "";
    for (var i = 0; i < 10; i++) {
      var d = document.createElement("span");
      d.className = "fz-stamp" + (i < (card.stamps % 10 || (card.stamps > 0 && card.stamps % 10 === 0 ? 10 : 0)) ? " on" : "");
      d.innerHTML = ICON.stamp;
      els.stamps.appendChild(d);
    }
    els.credits.textContent = card.credits;
    els.stampText.textContent = (card.stamps % 10) + "/10 " + t("σφραγίδες", "stamps") +
      (card.stamps >= 10 ? " · " + Math.floor(card.stamps / 10) + " " + t("κάρτες γεμάτες", "full cards") : "");
  }
  renderCard();

  /* ---------- setup choices ---------- */
  var minutes = 25, mode = "facedown";
  document.querySelectorAll(".fz-durations button").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll(".fz-durations button").forEach(function (x) { x.classList.remove("active"); });
      b.classList.add("active"); minutes = +b.dataset.min;
    });
  });
  document.querySelectorAll(".fz-modes button").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll(".fz-modes button").forEach(function (x) { x.classList.remove("active"); });
      b.classList.add("active"); mode = b.dataset.mode;
      els.startNote.textContent = mode === "facedown"
        ? t("Θα ζητήσουμε άδεια κίνησης. Μετά γύρνα το κινητό ανάποδα και άφησέ το.", "We will ask for motion permission. Then flip the phone face down and leave it.")
        : t("Το κινητό μένει ανοιχτό με τον timer. Αν το σηκώσεις ή φύγεις, το πιάνουμε.", "The phone stays open with the timer. Pick it up or leave, and we catch it.");
    });
  });

  /* ---------- zone drag / size / keys ---------- */
  var zonePos = { x: 50, y: 42 };
  function placeZone() { els.zone.style.left = zonePos.x + "%"; els.zone.style.top = zonePos.y + "%"; els.zone.setAttribute("aria-valuenow", Math.round(zonePos.x)); }
  var drag = null;
  els.zone.addEventListener("pointerdown", function (e) {
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: zonePos.x, oy: zonePos.y };
    els.zone.setPointerCapture(e.pointerId);
  });
  els.zone.addEventListener("pointermove", function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var r = els.stage.getBoundingClientRect();
    zonePos.x = Math.max(24, Math.min(76, drag.ox + (e.clientX - drag.sx) / r.width * 100));
    zonePos.y = Math.max(28, Math.min(74, drag.oy + (e.clientY - drag.sy) / r.height * 100));
    placeZone();
  });
  ["pointerup", "pointercancel"].forEach(function (ev) {
    els.zone.addEventListener(ev, function () { drag = null; });
  });
  els.zone.addEventListener("keydown", function (e) {
    var step = e.shiftKey ? 6 : 2, used = true;
    if (e.key === "ArrowLeft") zonePos.x -= step;
    else if (e.key === "ArrowRight") zonePos.x += step;
    else if (e.key === "ArrowUp") zonePos.y -= step;
    else if (e.key === "ArrowDown") zonePos.y += step;
    else used = false;
    if (used) { e.preventDefault(); zonePos.x = Math.max(24, Math.min(76, zonePos.x)); zonePos.y = Math.max(28, Math.min(74, zonePos.y)); placeZone(); }
  });
  els.size.addEventListener("input", function () { els.zone.style.width = els.size.value + "%"; });

  /* ---------- camera placement (stops before session) ---------- */
  var stream = null;
  function stopCamera() {
    if (stream) stream.getTracks().forEach(function (tr) { tr.stop(); });
    stream = null; els.video.hidden = true; els.stage.classList.remove("has-video");
  }
  els.cameraBtn.addEventListener("click", function () {
    if (stream) { stopCamera(); els.stageStatus.textContent = t("Κάμερα κλειστή. Η ζώνη μένει εδώ.", "Camera off. The zone stays here."); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      els.stageStatus.textContent = t("Η κάμερα δεν υποστηρίζεται εδώ. Η ζώνη δουλεύει και χωρίς αυτήν.", "Camera is not supported here. The zone works without it.");
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then(function (s) {
        stream = s; els.video.srcObject = s; els.video.hidden = false;
        els.stage.classList.add("has-video");
        els.stageStatus.textContent = t("Σύρε τη ζώνη πάνω στο γραφείο σου. Τίποτα δεν ανεβαίνει.", "Drag the zone onto your desk. Nothing is uploaded.");
      })
      .catch(function () {
        els.stageStatus.textContent = t("Χωρίς κάμερα, κανένα πρόβλημα. Βάλε τη ζώνη εδώ και ξεκίνα.", "No camera, no problem. Place the zone here and start.");
      });
  });

  /* ---------- sound / vibration / wake lock ---------- */
  var audio = null;
  function unlockAudio() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
    } catch (e) {}
  }
  function tone(freq, at, dur) {
    if (!audio) return;
    try {
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = "sine"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, audio.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.16, audio.currentTime + at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + at + dur);
      o.connect(g).connect(audio.destination);
      o.start(audio.currentTime + at); o.stop(audio.currentTime + at + dur + 0.05);
    } catch (e) {}
  }
  function warnSignal() {
    if (navigator.vibrate) navigator.vibrate([90, 50, 90, 50, 140]); /* Android; iOS Safari: no-op */
    tone(392, 0, 0.28); tone(330, 0.22, 0.34);
    els.zen.animate([{ transform: "scale(1)" }, { transform: "scale(1.012)" }, { transform: "scale(1)" }],
      { duration: 420, iterations: 2 });
  }
  function doneSignal() {
    if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
    tone(523, 0, 0.3); tone(659, 0.16, 0.3); tone(784, 0.32, 0.5);
  }
  var wakeLock = null;
  function requestWake() {
    if (!("wakeLock" in navigator)) return;
    navigator.wakeLock.request("screen").then(function (w) { wakeLock = w; }).catch(function () {});
  }
  function releaseWake() { if (wakeLock) { wakeLock.release().catch(function () {}); wakeLock = null; } }


  /* ---------- PC without camera: QR/code phone pairing ----------
     Camera is optional. On PC the main road is: QR/code -> phone face
     down beside the PC -> fullscreen timer here. Pairing rides an
     ephemeral Supabase Realtime broadcast channel named by a random
     code; no intention, credits or personal data cross it, only
     ready / pickup / down / start / end signals. Credits and stamps
     stay on the PC card, same as mobile. */
  var isDesktop = window.matchMedia("(min-width: 920px) and (pointer: fine)").matches;
  var params = new URLSearchParams(location.search);
  var pairCode = "", pairChannel = null, pairRef = 0, phoneReady = false, pairJoined = false, pairPendingReady = false;
  var companionMode = false, companionBaseline = null, companionCalibrateUntil = 0, companionPickupSince = null;
  function makeCode() {
    var alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", out = "";
    var buf = new Uint8Array(8);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(buf);
    else for (var i = 0; i < 8; i++) buf[i] = Math.floor(Math.random() * 256);
    for (var j = 0; j < 8; j++) out += alphabet[buf[j] % alphabet.length];
    return out;
  }
  function pairSend(event, payload) {
    if (pairChannel && pairChannel.readyState === 1) {
      try { pairChannel.send(JSON.stringify({ topic: "realtime:nepsis-fz-pair-" + pairCode,
        event: "broadcast", payload: { type: "broadcast", event: event, payload: payload || {} },
        ref: String(++pairRef) })); } catch (e) {}
    }
    try { new BroadcastChannel("nepsis-fz-pair-" + pairCode).postMessage({ event: event, payload: payload || {} }); } catch (e) {}
  }
  function setPairStatus(ready, text) {
    phoneReady = !!ready;
    if (els.pairStatus) {
      els.pairStatus.textContent = text;
      els.pairStatus.classList.toggle("ready", !!ready);
    }
    if (isDesktop && !session) els.startNote.textContent = ready
      ? t("Το κινητό είναι έτοιμο ανάποδα. Πάτα έναρξη, ο timer ανοίγει fullscreen.", "Your phone is ready face down. Press start, the timer opens fullscreen.")
      : t("Χωρίς κάμερα. Σκάναρε το QR ή ξεκίνα και χωρίς κινητό, fullscreen.", "No camera. Scan the QR or start without a phone, fullscreen.");
  }
  function onPairEvent(event, payload) {
    if (event === "phone-ready") setPairStatus(true, t("Το κινητό συνδέθηκε. Βάλτο ανάποδα δίπλα σου.", "Phone paired. Put it face down beside you."));
    else if (event === "phone-pickup") { if (session && session.phase === "running") { lastDistractAt = 0; onDistract("pickup"); } }
    else if (event === "phone-down") {
      setPairStatus(true, t("Το κινητό είναι κάτω. Συνεχίζουμε.", "Phone is down. We continue."));
      if (session && session.phase === "warning" && returnFromWarning) returnFromWarning();
    }
    else if (event === "pc-start" && companionMode) {
      els.companionStatus.textContent = t("Ξεκίνησε στο PC. Μείνε ανάποδα, εγώ φυλάω τη ζώνη.", "Started on the PC. Stay face down, I guard the zone.");
    }
    else if (event === "pc-end" && companionMode) {
      els.companionStatus.textContent = t("Τέλος. Μπορείς να με σηκώσεις.", "Done. You can pick me up.");
    }
  }
  function joinPairChannel(code) {
    pairCode = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!pairCode) return;
    try {
      var bc = new BroadcastChannel("nepsis-fz-pair-" + pairCode);
      bc.onmessage = function (m) { if (m.data) onPairEvent(m.data.event, m.data.payload); };
    } catch (e) {}
    /* Lightweight Phoenix/Realtime broadcast client: no SDK download,
       publishable key only, ephemeral signals, nothing stored. */
    try {
      var ws = new WebSocket("wss://emhukqvetlhjgadgskbl.supabase.co/realtime/v1/websocket" +
        "?apikey=sb_publishable_sdWqagLvXYQsmveUrmmw9g_neLoRMCl&vsn=1.0.0");
      pairChannel = ws;
      ws.onopen = function () {
        ws.send(JSON.stringify({ topic: "realtime:nepsis-fz-pair-" + pairCode, event: "phx_join",
          payload: { config: { broadcast: { ack: false, self: false }, presence: { key: "" } } },
          ref: String(++pairRef) }));
        setInterval(function () {
          if (ws.readyState === 1) ws.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(++pairRef) }));
        }, 25000);
      };
      ws.onmessage = function (m) {
        try {
          var msg = JSON.parse(m.data);
          if (msg.event === "phx_reply" && msg.payload && msg.payload.status === "ok") {
            pairJoined = true;
            if (pairPendingReady) { pairPendingReady = false; pairSend("phone-ready"); }
          }
          if (msg.event === "broadcast" && msg.payload && msg.payload.event)
            onPairEvent(msg.payload.event, msg.payload.payload);
        } catch (e) {}
      };
      ws.onerror = function () {
        if (isDesktop && !phoneReady) setPairStatus(false,
          t("Η σύνδεση κινητού δεν άνοιξε εδώ. Ξεκίνα fullscreen και χωρίς κινητό.", "Phone pairing did not open here. Start fullscreen without a phone."));
        if (companionMode) els.companionStatus.textContent =
          t("Η σύνδεση δεν άνοιξε. Έλεγξε internet και ξαναπάτα.", "Pairing did not open. Check internet and tap again.");
      };
    } catch (e) { pairChannel = null; }
  }
  function setupPcPairing() {
    if (!isDesktop || !els.pc) return;
    document.body.classList.add("fz-is-desktop");
    els.stage.classList.add("fz-pc-mode");
    els.pc.hidden = false;
    var code = makeCode();
    els.pairCode.textContent = code.slice(0, 4) + " " + code.slice(4);
    var url = location.origin + location.pathname + "?pair=" + code + "&role=phone&lang=" + lang;
    try {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
      var qr = qrcode(0, "M"); qr.addData(url); qr.make();
      els.qr.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    } catch (e) { els.qr.textContent = code; }
    joinPairChannel(code);
    setPairStatus(false, t("Περιμένω το κινητό σου…", "Waiting for your phone…"));
    els.start.querySelector("span").textContent = t("Ξεκίνα fullscreen", "Start fullscreen");
    var lead = document.querySelector(".fz-lead");
    if (lead) lead.textContent = t("Για όταν πιάνεις συνέχεια το κινητό. Το αφήνεις ανάποδα δίπλα σου και κάθε λεπτό παίρνεις ένα credit. Αν το σηκώσεις ή αλλάξεις καρτέλα, έχεις τρεις ευκαιρίες.",
      "For when you keep reaching for your phone. Leave it face down next to you and earn one credit a minute. Pick it up or change tab and you have three chances.");
    document.querySelectorAll("[data-pc-view]").forEach(function (b) {
      b.addEventListener("click", function () {
        document.querySelectorAll("[data-pc-view]").forEach(function (x) { x.classList.remove("active"); });
        b.classList.add("active");
        var camera = b.dataset.pcView === "camera";
        els.stage.classList.toggle("fz-camera-view", camera);
        if (!camera) stopCamera();
      });
    });
  }
  function showCompanion(code) {
    companionMode = true;
    if (els.main) els.main.hidden = true;
    els.companion.hidden = false;
    if (code) els.companionCode.value = code;
    window.scrollTo(0, 0);
  }
  function companionMotion(e) {
    var g = e.accelerationIncludingGravity;
    if (!g || g.x == null) return;
    var lin = e.acceleration;
    var sample = { x: g.x, y: g.y, z: g.z, linear: lin && lin.x != null ? Math.hypot(lin.x, lin.y, lin.z) : 0 };
    var now = Date.now();
    if (now < companionCalibrateUntil || !companionBaseline) {
      companionBaseline = companionBaseline
        ? { x: companionBaseline.x * 0.85 + sample.x * 0.15, y: companionBaseline.y * 0.85 + sample.y * 0.15, z: companionBaseline.z * 0.85 + sample.z * 0.15 }
        : sample;
      return;
    }
    if (core.isPickup(companionBaseline, sample)) {
      if (!companionPickupSince) companionPickupSince = now;
      else if (now - companionPickupSince > 800) {
        companionPickupSince = null;
        els.companionStatus.textContent = t("Με σήκωσες. Άσε με κάτω για να συνεχίσει το PC.", "You picked me up. Put me down so the PC can continue.");
        pairSend("phone-pickup");
        companionBaseline = null; companionCalibrateUntil = now + 4000;
      }
    } else companionPickupSince = null;
  }
  if (els.codeLink) els.codeLink.addEventListener("click", function () { showCompanion(""); });
  if (els.companionBack) els.companionBack.addEventListener("click", function () {
    companionMode = false; els.companion.hidden = true; if (els.main) els.main.hidden = false;
  });
  if (els.companionForm) els.companionForm.addEventListener("submit", function (e) {
    e.preventDefault(); unlockAudio();
    var code = els.companionCode.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length < 6) {
      els.companionStatus.textContent = t("Γράψε τον κωδικό από την οθόνη του PC.", "Type the code from the PC screen.");
      return;
    }
    joinPairChannel(code);
    function ready() {
      companionBaseline = null; companionCalibrateUntil = Date.now() + 4000;
      window.addEventListener("devicemotion", companionMotion);
      els.companionStatus.textContent = pairJoined
        ? t("Συνδέθηκα. Γύρνα με ανάποδα δίπλα στο PC και άφησέ με.", "Paired. Flip me face down beside the PC and leave me.")
        : t("Συνδέομαι με το PC… Γύρνα με ανάποδα δίπλα του.", "Pairing with the PC… Flip me face down beside it.");
      if (pairJoined) pairSend("phone-ready"); else pairPendingReady = true;
      setTimeout(function () { if (pairJoined) pairSend("phone-ready"); }, 1500);
    }
    var DME = window.DeviceMotionEvent;
    if (DME && typeof DME.requestPermission === "function")
      DME.requestPermission().then(function () { ready(); }).catch(function () { ready(); });
    else ready();
  });
  document.addEventListener("visibilitychange", function () {
    if (!companionMode || !pairCode) return;
    if (document.hidden) pairSend("phone-pickup");
    else { pairSend("phone-down"); companionBaseline = null; companionCalibrateUntil = Date.now() + 3000; }
  });
  if (params.get("role") === "phone" || params.get("pair")) showCompanion(params.get("pair") || "");
  setupPcPairing();

  /* ---------- session ---------- */
  var session = null, timerId = null, baseline = null, calibrateUntil = 0;
  var motionOK = false, pickupSince = null, lastDistractAt = 0, hiddenAt = null;
  var SESSION_KEY = "nepsis-focus-zone-session-v1";

  function fmt(ms) {
    var s = Math.ceil(ms / 1000), m = Math.floor(s / 60), r = s % 60;
    return (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r;
  }
  function renderZen() {
    if (!session) return;
    els.zenTime.textContent = fmt(core.remainingMs(session));
    els.zenCredits.textContent = session.creditsEarned;
    els.ring.style.strokeDashoffset = String(653.45 * (1 - core.progress(session)));
    window.NepsisKnob?.show($("fzClock"), core.remainingMs(session) / 60000);
    els.chances.innerHTML = "";
    for (var i = 0; i < core.MAX_CHANCES; i++) {
      var c = document.createElement("span");
      c.className = "fz-chance" + (i < session.chancesLeft ? "" : " lost");
      c.innerHTML = ICON.heart; els.chances.appendChild(c);
    }
  }
  function persist() {
    try {
      if (session && (session.phase === "running" || session.phase === "warning" || session.phase === "paused"))
        localStorage.setItem(SESSION_KEY, JSON.stringify({ session: session, mode: mode, savedAt: Date.now() }));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }

  function showSheet(o) {
    els.sheetIcon.innerHTML = o.icon || ICON.spark;
    els.sheetTitle.textContent = o.title;
    els.sheetText.textContent = o.text;
    els.sheetBtn.textContent = o.button;
    els.sheetCount.hidden = !o.count;
    if (o.count) els.sheetCount.textContent = o.count;
    els.sheetAlt.hidden = !o.alt;
    if (o.alt) els.sheetAlt.textContent = o.alt;
    els.sheetWrap.hidden = false;
    els.sheetBtn.onclick = o.onButton;
    els.sheetAlt.onclick = o.onAlt || null;
    setTimeout(function () { els.sheetBtn.focus(); }, 60);
  }
  function hideSheet() { els.sheetWrap.hidden = true; }

  function finishSession() {
    clearInterval(timerId); timerId = null;
    releaseWake(); persist();
    var earned = session.creditsEarned, stamp = session.stampEarned;
    card.credits += earned; card.sessions += 1;
    if (stamp) card.stamps += 1;
    saveCard(); renderCard();
    els.zen.hidden = true;
    pairSend("pc-end");
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    if (session.phase === "complete") {
      doneSignal();
      showSheet({
        icon: ICON.check,
        title: stamp ? t("Σφραγίδα κερδισμένη.", "Stamp earned.") : t("Ολοκληρώθηκε.", "Complete."),
        text: "+" + earned + " credits" + (session.warnings === 0 ? t(" (μαζί με +5 καθαρής ολοκλήρωσης)", " (including +5 clean-finish bonus)") : "") +
          ". " + t("Η κάρτα σου γέμισε λίγο ακόμα.", "Your card filled a little more."),
        button: t("Ξεκίνα διάλειμμα 5′", "Start a 5-minute break"),
        onButton: function () { session = null; location.href = "break?next=focus-zone&until=" + (Date.now() + 300000); },
        alt: t("Τέλος για τώρα", "Done for now"),
        onAlt: function () { hideSheet(); session = null; }
      });
    } else {
      showSheet({
        icon: ICON.phone,
        title: t("Η συνεδρία έκλεισε εδώ.", "The session closed here."),
        text: t("Κράτησες ", "You kept ") + earned + " credits. " +
          t("Χωρίς ντροπή — η επόμενη ζώνη είναι μία απόφαση μακριά.", "No shame — the next zone is one decision away."),
        button: t("Ξανά, όταν είμαι έτοιμος", "Again, when I am ready"),
        onButton: function () { hideSheet(); session = null; }
      });
    }
  }

  var warningTimer = null, returnFromWarning = null, sessionGraceUntil = 0;
  function onDistract(reason) {
    if (!session || session.phase !== "running") return;
    var now = Date.now();
    if (now - lastDistractAt < 4000) return; /* pickup+leave = one event */
    lastDistractAt = now;
    if (!core.distract(session, now, reason)) return;
    renderZen(); persist();
    if (session.phase === "ended") { finishSession(); return; }
    warnSignal();
    var left = session.chancesLeft;
    var deadline = now + core.RETURN_WINDOW_MS;
    function paint() {
      var remain = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      els.sheetCount.textContent = remain;
      if (remain <= 0) {
        clearInterval(warningTimer);
        core.tick(session, Date.now());
        hideSheet(); finishSession();
      }
    }
    showSheet({
      icon: ICON.phone,
      title: t("Άσε το κινητό κάτω", "Put the phone down"),
      text: (reason === "pickup"
        ? t("Το σήκωσες. ", "You picked it up. ")
        : t("Έφυγες από τη ζώνη. ", "You left the zone. ")) +
        "−" + core.PICKUP_PENALTY + " credits · " + left + " " +
        t(left === 1 ? "ευκαιρία έμεινε." : "ευκαιρίες έμειναν.", left === 1 ? "chance left." : "chances left.") +
        " " + t("Γύρνα το πίσω και συνέχισε.", "Put it back and continue."),
      count: "10",
      button: t("Το άφησα κάτω, συνεχίζω", "It is down, continue"),
      onButton: function () { if (returnFromWarning) returnFromWarning(); }
    });
    returnFromWarning = function () {
      if (!session || session.phase !== "warning") return;
      clearInterval(warningTimer); hideSheet();
      core.returned(session, Date.now());
      baseline = null; calibrateUntil = Date.now() + 2500; pickupSince = null;
      sessionGraceUntil = Date.now() + 1500;
      els.zenStatus.textContent = t("Ωραία. Πίσω στο ένα πράγμα.", "Good. Back to the one thing.");
      renderZen(); persist();
    };
    clearInterval(warningTimer);
    warningTimer = setInterval(paint, 200); paint();
  }

  function tickLoop() {
    if (!session) return;
    core.tick(session, Date.now());
    renderZen();
    if (session.phase === "complete" || session.phase === "ended") {
      if (els.sheetWrap.hidden) finishSession();
    }
  }

  /* Motion: calibrate baseline while phone rests, sustained pickup only. */
  function onMotion(e) {
    if (!session || session.phase !== "running") return;
    var g = e.accelerationIncludingGravity;
    if (!g || g.x == null) return;
    var lin = e.acceleration;
    var sample = { x: g.x, y: g.y, z: g.z,
      linear: lin && lin.x != null ? Math.hypot(lin.x, lin.y, lin.z) : 0 };
    var now = Date.now();
    if (now < calibrateUntil || !baseline) {
      baseline = baseline
        ? { x: baseline.x * 0.85 + sample.x * 0.15, y: baseline.y * 0.85 + sample.y * 0.15, z: baseline.z * 0.85 + sample.z * 0.15 }
        : sample;
      if (mode === "facedown" && core.isFaceDown(sample))
        els.zenStatus.textContent = t("Ανάποδα. Η ζώνη σε κρατάει.", "Face down. The zone holds you.");
      return;
    }
    if (core.isPickup(baseline, sample)) {
      if (!pickupSince) pickupSince = now;
      else if (now - pickupSince > 800) { pickupSince = null; onDistract("pickup"); }
    } else pickupSince = null;
  }

  document.addEventListener("visibilitychange", function () {
    if (!session) return;
    if (document.hidden) {
      hiddenAt = Date.now(); persist();
      if (session.phase === "running") onDistract("left");
    } else {
      requestWake();
      if (hiddenAt && session.phase === "warning") {
        /* Returned to page: warning sheet is waiting with its countdown. */
        els.zenStatus.textContent = t("Γύρισες. Άσε το κάτω για να συνεχίσεις.", "You are back. Put it down to continue.");
      }
      hiddenAt = null;
    }
  });
  window.addEventListener("pagehide", persist);
  window.addEventListener("blur", function () {
    /* Mobile: blur is noisy (notifications), visibility handles it.
       Desktop: blur means another app/window took focus = tab exit. */
    if (!isDesktop || !session || session.phase !== "running") return;
    if (Date.now() < sessionGraceUntil || !els.sheetWrap.hidden) return;
    onDistract("left");
  });
  document.addEventListener("fullscreenchange", function () {
    if (!isDesktop || document.fullscreenElement) return;
    if (!session || session.phase !== "running" || Date.now() < sessionGraceUntil) return;
    onDistract("left");
  });

  els.pause.addEventListener("click", function () {
    if (!session) return;
    if (session.phase === "running") {
      core.pause(session, Date.now());
      els.pause.querySelector("span").textContent = t("Συνέχεια", "Resume");
      els.zenStatus.textContent = t("Παύση. Τα credits περιμένουν.", "Paused. Your credits wait.");
    } else if (session.phase === "paused") {
      core.resume(session, Date.now());
      els.pause.querySelector("span").textContent = t("Παύση", "Pause");
      baseline = null; calibrateUntil = Date.now() + 2000;
    }
    renderZen(); persist();
  });

  var endHold = null, endStart = 0;
  function endDown(e) {
    e.preventDefault(); endStart = Date.now();
    endHold = setInterval(function () {
      var p = Math.min(1, (Date.now() - endStart) / 1200);
      els.endFill.style.width = (p * 100) + "%";
      if (p >= 1) {
        clearInterval(endHold); els.endFill.style.width = "0";
        if (session) { core.endEarly(session, Date.now()); finishSession(); }
      }
    }, 40);
  }
  function endUp() { clearInterval(endHold); els.endFill.style.width = "0"; }
  els.end.addEventListener("pointerdown", endDown);
  ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) { els.end.addEventListener(ev, endUp); });

  function begin() {
    stopCamera(); unlockAudio();
    session = core.createSession({ durationMs: minutes * 60000, intention: els.intention.value.trim() });
    core.start(session, Date.now());
    els.zenIntention.textContent = session.intention || t("Ένα πράγμα κάθε φορά", "One thing at a time");
    els.zen.classList.toggle("facedown", !isDesktop && mode === "facedown");
    els.zenStatus.textContent = isDesktop
      ? (phoneReady
        ? t("Κινητό ανάποδα δίπλα σου. Εσύ στο ένα πράγμα, εδώ.", "Phone face down beside you. You on the one thing, here.")
        : t("Fullscreen, χωρίς κάμερα. Αν αλλάξεις tab ή εφαρμογή, το πιάνουμε.", "Fullscreen, no camera. Switch tab or app and we catch it."))
      : mode === "facedown"
        ? t("Γύρνα το κινητό ανάποδα τώρα. Έχεις λίγα δευτερόλεπτα.", "Flip the phone face down now. You have a few seconds.")
        : t("Κινητό κάτω, timer ανοιχτός. Εσύ στο ένα πράγμα.", "Phone down, timer open. You on the one thing.");
    els.zen.hidden = false;
    baseline = null; calibrateUntil = Date.now() + 5000; pickupSince = null; lastDistractAt = Date.now();
    requestWake();
    sessionGraceUntil = Date.now() + 2500;
    if (document.documentElement.requestFullscreen && (isDesktop || mode === "visible"))
      document.documentElement.requestFullscreen().catch(function () {});
    pairSend("pc-start", { minutes: minutes });
    renderZen(); persist();
    clearInterval(timerId); timerId = setInterval(tickLoop, 250);
    if (motionOK) window.addEventListener("devicemotion", onMotion);
  }

  els.start.addEventListener("click", function () {
    unlockAudio();
    if (isDesktop) { motionOK = false; begin(); return; }
    var DME = window.DeviceMotionEvent;
    if (DME && typeof DME.requestPermission === "function") {
      DME.requestPermission().then(function (res) {
        motionOK = res === "granted";
        if (!motionOK) els.startNote.textContent = t("Χωρίς άδεια κίνησης πιάνουμε μόνο έξοδο από τη σελίδα. Ξεκινάμε έτσι.", "Without motion permission we only catch leaving the page. Starting that way.");
        begin();
      }).catch(function () { motionOK = false; begin(); });
    } else {
      motionOK = !!DME;
      begin();
    }
  });

  /* Restore an interrupted session honestly. */
  try {
    var saved = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (saved && saved.session && Date.now() - saved.savedAt < 6 * 3600 * 1000) {
      showSheet({
        icon: ICON.spark,
        title: t("Μια ζώνη έμεινε ανοιχτή.", "A zone was left open."),
        text: t("Η προηγούμενη συνεδρία διακόπηκε. Τα credits της δεν χάνονται αν συνεχίσεις από εκεί που έμεινες.", "The previous session was interrupted. Its credits are kept if you continue where you left off."),
        button: t("Συνέχεια συνεδρίας", "Continue session"),
        alt: t("Κλείσ' την", "Close it"),
        onButton: function () {
          hideSheet();
          session = saved.session; mode = saved.mode || "facedown";
          if (session.phase === "warning") session.phase = "paused";
          els.zenIntention.textContent = session.intention || "";
          els.zen.classList.toggle("facedown", !isDesktop && mode === "facedown");
          els.zen.hidden = false;
          core.resume(session, Date.now());
          baseline = null; calibrateUntil = Date.now() + 3000;
          motionOK = !!window.DeviceMotionEvent;
          if (motionOK) window.addEventListener("devicemotion", onMotion);
          requestWake(); renderZen();
          clearInterval(timerId); timerId = setInterval(tickLoop, 250);
        },
        onAlt: function () {
          hideSheet();
          try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
        }
      });
    }
  } catch (e) {}

  /* Test hooks for guardrails (no user data). */
  window.__fz = {
    session: function () { return session; },
    card: function () { return card; },
    distract: function (r) { lastDistractAt = 0; onDistract(r || "pickup"); },
    setMinutes: function (m) { minutes = m; },
    pairCode: function () { return pairCode; },
    isDesktop: function () { return isDesktop; },
    simulatePhone: function (ev) { onPairEvent(ev || "phone-ready"); }
  };
})();
