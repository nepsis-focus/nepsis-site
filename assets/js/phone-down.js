/* The timer with the phone face down. It is the same timer: this only keeps the person in it.
   On a phone it catches picking it up, on a computer leaving full screen, the tab or the window. Then there are ten
   seconds to come back. Whoever does not finds the timer paused, with every minute kept.
   Credits: +1 a minute, -2 each time, +5 when nothing was caught (focus-zone-core.js). */
(function () {
  "use strict";
  var core = window.NepsisFocusZoneCore, phone = window.NepsisPhone, timer = window.NepsisTimer;
  var idle = document.getElementById("downStart");
  if (!core || !phone || !timer || !idle) return;

  var CARD_KEY = "nepsis-focus-card-v1";
  var computer = window.matchMedia("(min-width: 920px) and (pointer: fine)").matches;
  var root = document.documentElement;
  var isEl = function () { return root.lang === "el"; };
  function t(el, en, values) {
    var line = isEl() ? el : window.NepsisI18n ? window.NepsisI18n.t(en) : en;
    Object.keys(values || {}).forEach(function (k) { line = line.replace("{" + k + "}", values[k]); });
    return line;
  }

  var session = null, waiting = 0, moves = null, motion = false, warned = 0, quietUntil = 0, lastAt = 0;
  var link = null, code = "", paired = false, stream = null, wake = null, audio = null, countdown = null, deadline = 0, reason = "", earned = null;

  /* ---- sound, screen, notification ---- */
  function unlockAudio() {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === "suspended") audio.resume(); } catch (e) {}
  }
  function tone(freq, at, long) {
    if (!audio) return;
    var o = audio.createOscillator(), g = audio.createGain(), now = audio.currentTime + at;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.16, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + long);
    o.connect(g).connect(audio.destination);
    o.start(now); o.stop(now + long + 0.05);
  }
  function call() {
    if (navigator.vibrate) navigator.vibrate([90, 50, 90, 50, 140]);
    tone(392, 0, 0.28); tone(330, 0.22, 0.34);
    try {
      if (document.hidden && Notification.permission === "granted") new Notification("Nepsis", { body: warnTitle(), icon: "assets/brand/nepsis-mark.svg" });
    } catch (e) {}
  }
  function keepAwake() {
    if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request("screen").then(function (w) { if (session) wake = w; else w.release(); }, function () {});
  }
  var wide = false, pausing = null;
  function fullScreen() {
    wide = true;
    if (computer && !document.fullscreenElement && root.requestFullscreen) { quietUntil = Date.now() + 2500; root.requestFullscreen().then(function () { if (!wide) leaveFullScreen(); }).catch(function () {}); }
  }
  function leaveFullScreen() { wide = false; if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); }

  /* ---- the choice, before the timer starts or while it runs ---- */
  var sheet = document.createElement("dialog");
  sheet.className = "nepsis-dialog down-sheet";
  sheet.setAttribute("aria-labelledby", "downTitle");
  document.body.appendChild(sheet);
  var CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

  function name() { return computer ? t("Σε πλήρη οθόνη", "In full screen") : t("Με το κινητό ανάποδα", "With the phone face down"); }
  function goOn() { return computer ? t("Συνέχισε σε πλήρη οθόνη", "Continue in full screen") : t("Συνέχισε", "Continue"); }
  function startText() {
    var now = timer.current();
    return now ? goOn() : document.getElementById("practiceStart").textContent;
  }
  function openSheet() {
    if (computer) connect();
    sheet.innerHTML = '<button type="button" class="dialog-close" data-down-close aria-label="' + t("Κλείσιμο", "Close") + '">' + CLOSE + '</button>' +
      '<h2 id="downTitle">' + name() + '</h2>' +
      (computer
        ? '<p>' + t("Το χρονόμετρο ανοίγει σε πλήρη οθόνη. Αν βγεις ή αλλάξεις παράθυρο, έχεις 10 δευτερόλεπτα να γυρίσεις.", "The timer opens in full screen. If you leave it or change window, you have 10 seconds to come back.") + '</p>' +
          '<div class="down-pair"><div class="down-qr" role="img" aria-label="' + t("QR σύνδεσης κινητού", "QR code to connect your phone") + '"></div><div><strong>' + t("Βάλε και το κινητό", "Add your phone too") + '</strong><p>' +
          t("Σκάναρε, άφησέ το ανάποδα δίπλα σου και σου λέω αν το σηκώσεις.", "Scan, leave it face down next to you and I tell you if you pick it up.") + '</p><p class="down-code">' + code.slice(0, 4) + " " + code.slice(4) + '</p><p class="down-status" role="status"></p></div></div>'
        : '<p>' + t("Διάλεξε ένα σημείο στο γραφείο σου και άφησέ το εκεί, ανάποδα. Αν το σηκώσεις, έχεις 10 δευτερόλεπτα να το αφήσεις πάλι κάτω.", "Choose a spot on your desk and leave it there, face down. If you pick it up, you have 10 seconds to put it back.") + '</p>' +
          '<div class="down-desk"><video playsinline muted autoplay hidden></video><div class="down-spot" tabindex="0" role="img" aria-label="' + t("Η θέση του κινητού", "Where the phone goes") + '"><span>' + t("Εδώ, ανάποδα", "Here, face down") + '</span></div></div>' +
          '<button type="button" class="btn-quiet" data-down-camera>' + t("Άνοιξε την κάμερα", "Open the camera") + '</button><p class="down-status" role="status"></p>') +
      '<button type="button" class="btn" data-down-go>' + startText() + '</button>';
    sheet.querySelector("[data-down-close]").onclick = function () { sheet.close(); };
    sheet.querySelector("[data-down-go]").onclick = go;
    if (computer) showCode(); else deskSpot();
    sheet.showModal();
    sheet.scrollTop = 0;
  }
  function status(line) { var p = sheet.querySelector(".down-status"); if (p) p.textContent = line; }
  sheet.addEventListener("close", stopCamera);

  /* The spot on the desk: seen through the camera, moved with a finger or the arrows. Nothing is recorded or sent. */
  function deskSpot() {
    var desk = sheet.querySelector(".down-desk"), spot = sheet.querySelector(".down-spot"), camera = sheet.querySelector("[data-down-camera]"), video = sheet.querySelector("video"), at = { x: 50, y: 50 }, grip = null;
    function put(x, y) { at.x = Math.max(20, Math.min(80, x)); at.y = Math.max(32, Math.min(68, y)); spot.style.left = at.x + "%"; spot.style.top = at.y + "%"; }
    spot.onpointerdown = function (e) { grip = { x: e.clientX, y: e.clientY, ox: at.x, oy: at.y }; spot.setPointerCapture(e.pointerId); };
    spot.onpointermove = function (e) {
      if (!grip) return;
      var r = desk.getBoundingClientRect();
      put(grip.ox + (e.clientX - grip.x) / r.width * 100, grip.oy + (e.clientY - grip.y) / r.height * 100);
    };
    spot.onpointerup = spot.onpointercancel = function () { grip = null; };
    spot.onkeydown = function (e) {
      var by = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[e.key];
      if (by) { e.preventDefault(); put(at.x + by[0], at.y + by[1]); }
    };
    camera.onclick = function () {
      if (stream) { stopCamera(); return; }
      var none = function () { status(t("Η κάμερα δεν άνοιξε. Δεν πειράζει, διάλεξε το σημείο με το μάτι.", "The camera did not open. No problem, choose the spot by eye.")); };
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { none(); return; }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }).then(function (s) {
        if (!sheet.open) { s.getTracks().forEach(function (one) { one.stop(); }); return; }
        stream = s; video.srcObject = s; video.hidden = false;
        camera.textContent = t("Κλείσε την κάμερα", "Turn the camera off");
        status(t("Σύρε το πλαίσιο στο σημείο που θέλεις. Η εικόνα μένει στο κινητό σου.", "Drag the frame to the spot you want. The picture stays on your phone."));
      }, none);
    };
  }
  function stopCamera() {
    if (!stream) return;
    stream.getTracks().forEach(function (one) { one.stop(); });
    stream = null;
    var video = sheet.querySelector("video"), camera = sheet.querySelector("[data-down-camera]");
    if (video) { video.srcObject = null; video.hidden = true; }
    if (camera) camera.textContent = t("Άνοιξε την κάμερα", "Open the camera");
    status("");
  }

  /* A computer has no idea where the phone is, so the phone itself tells it. */
  function connect() {
    if (link) return;
    code = phone.makeCode();
    link = phone.pair(code, {
      event: function (name) {
        if (name === "phone-ready") { paired = true; pairedText(); }
        else if (name === "phone-pickup") caught("pickup");
        else if (name === "phone-down" && reason === "pickup") back();
      },
      fail: function () { if (!paired) status(t("Το κινητό δεν συνδέεται τώρα. Ξεκίνα και χωρίς αυτό.", "The phone cannot connect now. Start without it.")); }
    });
  }
  function pairedText() { status(paired ? t("Το κινητό συνδέθηκε. Άφησέ το ανάποδα.", "The phone is connected. Leave it face down.") : t("Προαιρετικό. Περιμένω το κινητό σου.", "Optional. Waiting for your phone.")); }
  function showCode() {
    pairedText();
    var url = new URL("focus-zone", document.baseURI);
    url.search = "?pair=" + code + "&role=phone&lang=" + root.lang;
    var draw = function () {
      var qr = window.qrcode(0, "M");
      qr.addData(url.href); qr.make();
      sheet.querySelector(".down-qr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    };
    if (window.qrcode) { draw(); return; }
    var file = document.createElement("script");
    file.src = document.querySelector('script[src*="/phone-down.js"]').src.replace("phone-down.js", "qrcode.js");
    file.onload = draw;
    document.head.appendChild(file);
  }

  function go() {
    unlockAudio();
    var allowed = computer ? Promise.resolve(false) : phone.askMotion();
    sheet.close();
    fullScreen();
    waiting = Date.now();
    Promise.all([allowed, pausing]).then(function (all) { // a pause still on its way ends first
      motion = all[0]; pausing = null;
      var now = timer.current();
      if (now && now.running) begin(now); else timer.start();
    });
  }

  /* ---- while the time runs ---- */
  function begin(now) {
    waiting = 0; earned = null; reason = "";
    session = core.createSession({ durationMs: (now.left + 3600) * 1000 }); // the timer says when it is over, not this
    session.warnings = warned;
    core.start(session, Date.now());
    quietUntil = Date.now() + 2500; lastAt = 0;
    root.classList.add("is-guarded");
    if (motion) moves = phone.watch({ up: function () { caught("pickup"); }, down: function () { if (reason === "pickup") back(); } });
    keepAwake();
    if (link) link.send("pc-start");
    draw();
  }
  function stop() {
    if (!session) return;
    clearInterval(countdown); reason = "";
    if (warn.open) warn.close();
    if (moves) moves.stop();
    moves = null;
    if (wake) wake.release().catch(function () {});
    wake = null;
    root.classList.remove("is-guarded");
    if (link) link.send("pc-end");
    bank();
    session = null;
    draw();
  }
  /* What was earned goes on the card, the same one as always. */
  function bank() {
    var card = { credits: 0, stamps: 0, sessions: 0 };
    try { card = Object.assign(card, JSON.parse(localStorage.getItem(CARD_KEY) || "{}")); } catch (e) {}
    earned = { credits: session.creditsEarned, stamp: session.stampEarned };
    card.credits += earned.credits; card.sessions += 1;
    if (earned.stamp) card.stamps += 1;
    try { localStorage.setItem(CARD_KEY, JSON.stringify(card)); } catch (e) {}
  }

  var warn = document.createElement("dialog");
  warn.className = "nepsis-dialog down-warn";
  warn.setAttribute("role", "alertdialog");
  warn.setAttribute("aria-labelledby", "downWarnTitle");
  warn.addEventListener("cancel", function (e) { e.preventDefault(); });
  document.body.appendChild(warn);
  function warnTitle() { return reason === "pickup" ? t("Άσε το κινητό κάτω", "Put the phone down") : t("Γύρνα στο χρονόμετρο", "Come back to the timer"); }

  function caught(why) {
    var now = Date.now();
    if (!session || session.phase !== "running" || now - lastAt < 4000) return;
    lastAt = now;
    core.distract(session, now, why);
    warned = session.warnings;
    reason = why;
    if (session.phase === "ended") { call(); giveUp(); return; }
    deadline = now + core.RETURN_WINDOW_MS;
    warn.innerHTML = '<h2 id="downWarnTitle">' + warnTitle() + '</h2><p class="down-count" aria-hidden="true"></p><p>' +
      (why === "pickup" ? t("Το σήκωσες.", "You picked it up.") : t("Βγήκες από το χρονόμετρο.", "You left the timer.")) + " " +
      t("−{n} credits. Ευκαιρίες που μένουν: {left}.", "−{n} credits. Chances left: {left}.", { n: core.PICKUP_PENALTY, left: session.chancesLeft }) + '</p>' +
      '<button type="button" class="btn">' + (why === "pickup" ? t("Το άφησα, συνεχίζω", "It is down, I continue") : t("Συνεχίζω", "I continue")) + '</button>';
    warn.querySelector("button").onclick = back;
    if (sheet.open) sheet.close();
    if (!warn.open) warn.showModal();
    call(); draw(); count();
    clearInterval(countdown);
    countdown = setInterval(count, 200);
  }
  function count() {
    var left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    warn.querySelector(".down-count").textContent = left;
    if (!left) giveUp();
  }
  function back() {
    if (!session || session.phase !== "warning") return;
    clearInterval(countdown);
    warn.close();
    fullScreen();
    if (reason === "left" && moves) moves.learn(4000);
    reason = "";
    core.returned(session, Date.now());
    quietUntil = Date.now() + 2500;
    draw();
  }
  function giveUp() {
    stop();
    pausing = timer.pause();
    warn.innerHTML = '<h2 id="downWarnTitle">' + t("Το χρονόμετρο έκανε παύση", "The timer is paused") + '</h2><p>' +
      t("Τα λεπτά σου έμειναν. Συνέχισε από εκεί που ήσουν.", "Your minutes are kept. Continue from where you were.") + '</p><button type="button" class="btn">' +
      goOn() + '</button><button type="button" class="btn-quiet">' + t("Όχι τώρα", "Not now") + '</button>';
    warn.querySelector(".btn").onclick = function () { warn.close(); go(); };
    warn.querySelector(".btn-quiet").onclick = function () { warn.close(); leaveFullScreen(); };
    if (!warn.open) warn.showModal();
  }

  document.addEventListener("visibilitychange", function () {
    if (!session) return;
    if (document.hidden) caught("left"); else keepAwake();
  });
  window.addEventListener("blur", function () { if (computer && Date.now() > quietUntil) caught("left"); });
  document.addEventListener("fullscreenchange", function () { if (computer && !document.fullscreenElement && Date.now() > quietUntil) caught("left"); });
  window.addEventListener("pagehide", function () { if (session) { core.tick(session, Date.now()); bank(); session = null; } });

  /* ---- the timer tells what happens to it ---- */
  window.addEventListener("nepsis:timer", function (e) {
    var now = e.detail;
    if (now.reset) { stop(); warned = 0; if (!waiting) leaveFullScreen(); }
    else if (now.running) {
      if (session && session.phase === "paused") { core.resume(session, Date.now()); if (moves) moves.learn(5000); fullScreen(); }
      else if (!session && waiting && Date.now() - waiting < 20000) begin(now);
    } else if (session && !now.running) core.pause(session, Date.now());
    draw();
  });
  window.addEventListener("nepsis:session-completed", function () {
    if (session) {
      if (session.phase === "warning") core.returned(session, Date.now());
      if (session.phase === "paused") core.resume(session, Date.now());
      core.tick(session, Date.now() + 1500);
      core.complete(session);
      stop();
    } else earned = null;
    warned = 0;
    leaveFullScreen();
  });

  /* ---- the button beside pause, and what it turns into ---- */
  var live = document.createElement("button"), chances = document.createElement("p");
  live.type = "button"; live.className = "btn-quiet down-live"; chances.className = "down-chances";
  live.onclick = openSheet; idle.onclick = openSheet;
  function draw() {
    var now = timer.current();
    live.textContent = name();
    live.hidden = !now || !!session; chances.hidden = !now || !session;
    if (session) { core.tick(session, Date.now()); chances.textContent = t("Credits: {n}. Ευκαιρίες: {left}.", "Credits: {n}. Chances: {left}.", { n: session.creditsEarned, left: session.chancesLeft }) +
      (computer || motion ? "" : " " + t("Δεν μπορώ να δω αν το σηκώσεις. Σου λέω μόνο αν φύγεις.", "I cannot tell if you pick it up. I only tell you if you leave.")); }
    if (now) { var by = now.el.querySelector("[data-start]"); if (by.nextElementSibling !== live) by.after(live, chances); }
  }
  setInterval(function () { if (session && session.phase === "running") draw(); }, 5000);
  new MutationObserver(draw).observe(root, { attributes: true, attributeFilter: ["lang"] });
  if (window.NepsisI18n) window.NepsisI18n.ready.then(draw);
  draw();
  if (/[?&]down=1/.test(location.search)) (window.NepsisI18n ? window.NepsisI18n.ready : Promise.resolve()).then(openSheet);

  window.NepsisPhoneDown = {
    /* For the title of the tab while the ten seconds run. */
    title: function () { return session && session.phase === "warning" ? "(" + Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) + ") " + warnTitle() : ""; },
    /* For the end of the session. */
    earned: function () {
      return !earned ? "" : t("Χωρίς περισπασμούς: +{n} credits", "Without distractions: +{n} credits", { n: earned.credits }) + (earned.stamp ? t(" και μία σφραγίδα", " and one stamp") : "");
    }
  };
})();
