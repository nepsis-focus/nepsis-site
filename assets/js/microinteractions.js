/* Nepsis microinteractions (2026-12-17, saved-collection 1/5).
   One motion language from tokens.css: spring press (polish.css),
   sliding tab indicator, count-up progress numbers, dialogs opening
   from the tapped card/button, animated undo toast.
   Everything is interruptible: CSS transitions retarget from their
   current value, count-up cancels its rAF when a new value arrives,
   and prefers-reduced-motion turns all of it off. */
(function () {
  "use strict";
  var reduce = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Sliding tab indicator ----------
     One pill travels to the active item, changing position AND width
     together. The active item keeps its text colour; its background
     becomes transparent so only the travelling pill shows. */
  var GROUPS = [
    { box: ".filters", item: ".filter", active: ".filter.active" },
    { box: ".free-time-chips", item: ".pill", active: ".pill.active" },
    { box: ".custom-stage-patterns", item: ".pill", active: ".pill.active" }
  ];

  function enhanceGroup(cfg) {
    var box = document.querySelector(cfg.box);
    /* Expando, not dataset: islands.js re-renders <main> from serialized
       markup, and a serialized flag would block enhancing the live copy. */
    if (!box || box.__npSliding) return;
    var items = box.querySelectorAll(cfg.item);
    if (items.length < 2) return;
    box.__npSliding = true;
    box.querySelectorAll(".np-tab-indicator").forEach(function (n) { n.remove(); });
    box.classList.add("np-sliding");
    var pill = document.createElement("span");
    pill.className = "np-tab-indicator";
    pill.setAttribute("aria-hidden", "true");
    box.insertBefore(pill, box.firstChild);

    var placed = false;
    function move(instant) {
      var active = box.querySelector(cfg.active);
      if (!active) { pill.classList.remove("is-visible"); return; }
      if (instant || reduce) pill.classList.add("no-transition");
      pill.style.width = active.offsetWidth + "px";
      pill.style.height = active.offsetHeight + "px";
      pill.style.transform =
        "translate(" + active.offsetLeft + "px," + active.offsetTop + "px)";
      if (!pill.classList.contains("is-visible")) pill.classList.add("is-visible");
      if (instant || reduce) {
        void pill.offsetWidth; /* commit the jump before transitions return */
        pill.classList.remove("no-transition");
      }
      placed = true;
    }
    move(true);
    /* Active class flips after click handlers run; observe instead of
       guessing order. Rapid taps retarget the same transition, so the
       pill never jumps or queues. */
    new MutationObserver(function (records) {
      /* Ignore our own pill mutations or this loops forever. */
      if (records.every(function (r) { return r.target === pill; })) return;
      move(false);
    }).observe(box, {
      attributes: true, attributeFilter: ["class", "aria-pressed"], subtree: true
    });
    window.addEventListener("resize", function () { move(true); });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { move(true); });
    }
    /* The React island re-renders <main> on some pages; if this box is
       replaced, the fresh copy gets enhanced by the observer below. */
    if (!placed) move(true);
  }

  function enhanceAll() { GROUPS.forEach(enhanceGroup); bindCounts(); }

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
  /* Library/my-nepsis main is re-rendered by islands.js after load;
     re-enhance the live copy (expando guards prevent double-binding). */
  enhanceAll();
  var tries = 0;
  var retry = setInterval(function () {
    enhanceAll();
    if (++tries > 12) clearInterval(retry);
  }, 400);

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

  window.NepsisMicro = { undo: undo, enhanceTabs: enhanceAll };
})();
