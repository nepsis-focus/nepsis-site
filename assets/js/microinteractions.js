/* Small answers to what a person does: progress numbers count up, windows
   open from the button that was pressed, undo appears and leaves by itself.
   Each can be interrupted, and reduced motion turns them off. */
(function () {
  "use strict";
  var reduce = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Count-up progress / result numbers ----------
     Never the running timer: only stat/result figures. A new value
     mid-animation cancels the old rAF and counts from what is on
     screen, so it stays interruptible. */
  var COUNT_IDS = ["daysStat", "sessionsStat", "minutesStat", "streakStat",
    "weekMinutes", "weekDays", "weekSessions",
    "monthMinutes", "monthDays", "monthSessions"];
  function bindCounts() { COUNT_IDS.forEach(function (id) {
    var el = document.getElementById(id);
    if (!el || el.__npCount) return;
    el.__npCount = true;
    el.classList.add("np-count");
    var shown = parseInt(el.textContent, 10) || 0;
    var raf = 0, writing = false;
    function animateTo(target) {
      cancelAnimationFrame(raf);
      if (reduce || target === shown) { shown = target; return; }
      var from = shown, start = performance.now(), dur = 900;
      function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        var eased = 1 - Math.pow(1 - t, 3);
        shown = Math.round(from + (target - from) * eased);
        writing = true;
        el.textContent = String(shown);
        writing = false;
        if (t < 1) raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
    }
    new MutationObserver(function () {
      if (writing) return;
      var target = parseInt(el.textContent, 10);
      if (Number.isFinite(target)) animateTo(target);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  }); }
  bindCounts();

  /* ---------- Cards/dialogs open from where they were tapped ---------- */
  var lastOrigin = null;
  document.addEventListener("pointerdown", function (event) {
    var hit = event.target && event.target.closest &&
      event.target.closest(".goal-row, .routine-row, .card, button, a");
    if (!hit) return;
    var r = hit.getBoundingClientRect();
    lastOrigin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, true);
  new MutationObserver(function (records) {
    records.forEach(function (rec) {
      rec.addedNodes.forEach(function (node) {
        if (!node.classList || !node.classList.contains("nepsis-dialog")) return;
        requestAnimationFrame(function () {
          var r = node.getBoundingClientRect();
          if (lastOrigin && r.width) {
            var ox = Math.max(0, Math.min(100,
              (lastOrigin.x - r.left) / r.width * 100));
            var oy = Math.max(0, Math.min(100,
              (lastOrigin.y - r.top) / r.height * 100));
            node.style.transformOrigin = ox + "% " + oy + "%";
          }
          node.classList.add("np-open-from");
        });
      });
    });
  }).observe(document.body, { childList: true });

  /* ---------- Animated undo toast («Αναίρεση») ---------- */
  var toast = null, toastTimer = 0;
  function dismissToast() {
    if (!toast) return;
    var el = toast; toast = null;
    clearTimeout(toastTimer);
    el.classList.remove("is-in");
    setTimeout(function () { el.remove(); }, reduce ? 0 : 280);
  }
  function undo(message, actionLabel, onUndo) {
    dismissToast();
    var el = document.createElement("div");
    el.className = "np-undo-toast";
    el.setAttribute("role", "status");
    var text = document.createElement("span");
    text.textContent = message;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "np-undo-btn";
    btn.textContent = actionLabel;
    btn.addEventListener("click", function () {
      dismissToast();
      if (onUndo) onUndo();
    });
    var bar = document.createElement("span");
    bar.className = "np-undo-bar";
    bar.setAttribute("aria-hidden", "true");
    el.append(text, btn, bar);
    document.body.appendChild(el);
    toast = el;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { el.classList.add("is-in"); });
    });
    toastTimer = setTimeout(dismissToast, 6000);
  }

  window.NepsisMicro = { undo: undo };
})();
