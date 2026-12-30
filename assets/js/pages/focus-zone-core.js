/* Nepsis Focus Zone — pure session logic (no DOM), unit-tested in Node.
   Honest web limits live in the page copy; this core only decides state. */
(function (root) {
  "use strict";
  var MAX_CHANCES = 3;
  var RETURN_WINDOW_MS = 10000;
  var PICKUP_PENALTY = 2;
  var STAMP_MIN_MS = 10 * 60 * 1000;

  function createSession(opts) {
    opts = opts || {};
    return {
      phase: "setup", // setup | running | warning | paused | complete | ended
      durationMs: Math.max(60 * 1000, opts.durationMs || 25 * 60 * 1000),
      intention: String(opts.intention || "").slice(0, 80),
      focusedMs: 0,
      startedAt: null,
      lastTickAt: null,
      chancesLeft: MAX_CHANCES,
      warnings: 0,
      warningStartedAt: null,
      warningReason: null,
      stampEarned: false,
      creditsEarned: 0,
      penaltyCredits: 0,
      bonusCredits: 0
    };
  }

  function start(s, now) {
    s.phase = "running"; s.startedAt = now; s.lastTickAt = now;
    return s;
  }

  /* Advance focused time. Only "running" accrues; warning/paused do not,
     so credits always mean real focused minutes. */
  function tick(s, now) {
    if (s.phase === "running" && s.lastTickAt != null) {
      s.focusedMs = Math.min(s.durationMs, s.focusedMs + Math.max(0, now - s.lastTickAt));
    }
    s.lastTickAt = now;
    s.creditsEarned = Math.max(0, Math.floor(s.focusedMs / 60000) - s.penaltyCredits + s.bonusCredits);
    if (s.phase === "running" && s.focusedMs >= s.durationMs) complete(s);
    if (s.phase === "warning" && s.warningStartedAt != null &&
        now - s.warningStartedAt > RETURN_WINDOW_MS) {
      /* Did not return in time: session ends, credits kept, no stamp. */
      s.phase = "ended"; s.warningStartedAt = null;
    }
    return s;
  }

  function complete(s) {
    s.phase = "complete";
    s.bonusCredits = s.warnings === 0 ? 5 : 0;
    s.creditsEarned = Math.max(0, Math.floor(s.focusedMs / 60000) - s.penaltyCredits + s.bonusCredits);
    s.stampEarned = s.focusedMs >= STAMP_MIN_MS;
    return s;
  }

  /* A distraction event: left page, picked phone up, app switch.
     Returns true when it consumed a chance. Debounced by caller. */
  function distract(s, now, reason) {
    if (s.phase !== "running") return false;
    tick(s, now);
    if (s.phase !== "running") return false;
    s.warnings += 1;
    s.penaltyCredits += PICKUP_PENALTY;
    s.creditsEarned = Math.max(0, Math.floor(s.focusedMs / 60000) - s.penaltyCredits + s.bonusCredits);
    s.warningReason = reason || "left";
    if (s.chancesLeft > 0) {
      s.chancesLeft -= 1;
      s.phase = "warning";
      s.warningStartedAt = now;
    } else {
      s.phase = "ended";
    }
    return true;
  }

  function returned(s, now) {
    if (s.phase !== "warning") return false;
    s.phase = "running";
    s.lastTickAt = now;
    s.warningStartedAt = null;
    s.warningReason = null;
    return true;
  }

  function pause(s, now) {
    if (s.phase !== "running") return false;
    tick(s, now); s.phase = "paused"; return true;
  }
  function resume(s, now) {
    if (s.phase !== "paused") return false;
    s.phase = "running"; s.lastTickAt = now; return true;
  }
  function endEarly(s, now) {
    tick(s, now);
    if (s.phase === "complete") return s;
    s.phase = "ended";
    s.stampEarned = false;
    return s;
  }

  function remainingMs(s) { return Math.max(0, s.durationMs - s.focusedMs); }
  function progress(s) { return s.durationMs ? s.focusedMs / s.durationMs : 0; }

  /* Motion: compare gravity vector with calibrated baseline.
     Pickup = direction change > ~28 degrees OR strong linear accel. */
  function isPickup(baseline, sample) {
    if (!baseline || !sample) return false;
    var dot = baseline.x * sample.x + baseline.y * sample.y + baseline.z * sample.z;
    var magA = Math.hypot(baseline.x, baseline.y, baseline.z) || 1;
    var magB = Math.hypot(sample.x, sample.y, sample.z) || 1;
    var cos = Math.max(-1, Math.min(1, dot / (magA * magB)));
    var angle = Math.acos(cos) * 180 / Math.PI;
    var linear = sample.linear || 0;
    return angle > 28 || linear > 3.2;
  }
  function isFaceDown(g) { return !!g && g.z > 7.5; }

  var api = { MAX_CHANCES: MAX_CHANCES, RETURN_WINDOW_MS: RETURN_WINDOW_MS,
    STAMP_MIN_MS: STAMP_MIN_MS, PICKUP_PENALTY: PICKUP_PENALTY, createSession: createSession, start: start,
    tick: tick, distract: distract, returned: returned, pause: pause,
    resume: resume, endEarly: endEarly, remainingMs: remainingMs,
    progress: progress, complete: complete, isPickup: isPickup, isFaceDown: isFaceDown };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.NepsisFocusZoneCore = api;
})(typeof window !== "undefined" ? window : globalThis);
