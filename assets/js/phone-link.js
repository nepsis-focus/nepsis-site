/* The phone lying face down: what it feels (picked up, put back) and the wire between a phone and a computer.
   Used by the timer (phone-down.js) and by the phone that is paired to a computer (pages/focus-zone.js).
   The wire is an ephemeral Supabase Realtime broadcast channel named by a random code. Only ready / picked up /
   put down / start / end cross it, nothing is stored. */
(function () {
  "use strict";
  var core = window.NepsisFocusZoneCore;

  function makeCode() {
    var alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", out = "", buf = crypto.getRandomValues(new Uint8Array(8));
    for (var j = 0; j < 8; j++) out += alphabet[buf[j] % alphabet.length];
    return out;
  }

  /* on.event(name), on.open(), on.fail(). Returns { send(name), close() }. */
  function pair(code, on) {
    var topic = "realtime:nepsis-fz-pair-" + code, ref = 0, ws = null, beat = null, near = null;
    try {
      near = new BroadcastChannel("nepsis-fz-pair-" + code);
      near.onmessage = function (m) { if (m.data) on.event(m.data.event); };
    } catch (e) {}
    try {
      ws = new WebSocket("wss://emhukqvetlhjgadgskbl.supabase.co/realtime/v1/websocket" +
        "?apikey=sb_publishable_sdWqagLvXYQsmveUrmmw9g_neLoRMCl&vsn=1.0.0");
      ws.onopen = function () {
        ws.send(JSON.stringify({ topic: topic, event: "phx_join",
          payload: { config: { broadcast: { ack: false, self: false }, presence: { key: "" } } }, ref: String(++ref) }));
        beat = setInterval(function () {
          if (ws.readyState === 1) ws.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(++ref) }));
        }, 25000);
      };
      ws.onmessage = function (m) {
        try {
          var msg = JSON.parse(m.data);
          if (msg.event === "phx_reply" && msg.payload && msg.payload.status === "ok" && on.open) { var open = on.open; on.open = null; open(); }
          if (msg.event === "broadcast" && msg.payload && msg.payload.event) on.event(msg.payload.event);
        } catch (e) {}
      };
      ws.onerror = function () { if (on.fail) on.fail(); };
    } catch (e) { if (on.fail) on.fail(); }
    return {
      send: function (event) {
        if (ws && ws.readyState === 1) {
          try { ws.send(JSON.stringify({ topic: topic, event: "broadcast", payload: { type: "broadcast", event: event, payload: {} }, ref: String(++ref) })); } catch (e) {}
        }
        if (near) near.postMessage({ event: event, payload: {} });
      },
      close: function () { clearInterval(beat); on.fail = null; if (ws) ws.close(); if (near) near.close(); }
    };
  }

  /* iPhone asks before it tells how the phone moves, and only inside a tap. */
  function askMotion() {
    var DME = window.DeviceMotionEvent;
    if (!DME) return Promise.resolve(false);
    if (typeof DME.requestPermission !== "function") return Promise.resolve(true);
    return DME.requestPermission().then(function (r) { return r === "granted"; }, function () { return false; });
  }

  /* First it learns how the phone lies. Then on.up() when it is picked up and on.down() when it lies the same way again. */
  function watch(on) {
    var rest = null, learnt = false, learnUntil = Date.now() + 5000, up = false, since = null;
    function feel(e) {
      var g = e.accelerationIncludingGravity, lin = e.acceleration, now = Date.now();
      if (!g || g.x == null) return;
      var s = { x: g.x, y: g.y, z: g.z, linear: lin && lin.x != null ? Math.hypot(lin.x, lin.y, lin.z) : 0 };
      if (!learnt) {
        // It counts as put down only once it lies flat: until then it may still be in the hand.
        learnt = now >= learnUntil && !!rest && Math.abs(s.z) > 8.5;
        rest = rest ? { x: rest.x * 0.85 + s.x * 0.15, y: rest.y * 0.85 + s.y * 0.15, z: rest.z * 0.85 + s.z * 0.15 } : s;
        return;
      }
      if (core.isPickup(rest, s) === up) { since = null; return; }
      if (!since) since = now;
      else if (now - since > 800) { since = null; up = !up; if (up) on.up(); else on.down(); }
    }
    window.addEventListener("devicemotion", feel);
    return {
      learn: function (ms) { rest = null; learnt = false; up = false; since = null; learnUntil = Date.now() + ms; },
      stop: function () { window.removeEventListener("devicemotion", feel); }
    };
  }

  window.NepsisPhone = { makeCode: makeCode, pair: pair, askMotion: askMotion, watch: watch };
})();
