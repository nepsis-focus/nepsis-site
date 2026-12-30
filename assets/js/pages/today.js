/* My space: today's one step, and sessions per month from the saved progress. */
(function () {
  "use strict";
  var el = document.documentElement.lang === "el";
  function t(greek, english) {
    if (el) return greek;
    return window.NepsisI18n && window.NepsisI18n.t ? window.NepsisI18n.t(english) : english;
  }

  var STEPS = [
    ["Άνοιξε αυτό που αναβάλλεις. Μόνο η πρώτη σελίδα.", "Open the thing you're putting off. Just the first page."],
    ["Βάλε το κινητό μακριά. Άνοιξε μόνο το πρώτο πράγμα.", "Put your phone away. Open only the first thing."],
    ["Γράψε το επόμενο μικρό βήμα. Μόνο αυτό.", "Write down the next small step. Only that."]
  ];
  var step = document.getElementById("todayStep");
  var done = document.getElementById("todayDone");
  var index = 0;
  try { index = (parseInt(localStorage.getItem("nepsis-today-step"), 10) || 0) % STEPS.length; } catch (e) {}
  function show() { step.textContent = t(STEPS[index][0], STEPS[index][1]); done.hidden = false; }
  document.getElementById("todayChange").addEventListener("click", function () {
    index = (index + 1) % STEPS.length;
    try { localStorage.setItem("nepsis-today-step", index); } catch (e) {}
    show();
  });
  done.addEventListener("click", function () {
    step.textContent = t("Έγινε. Αυτό αρκεί για τώρα.", "Done. That is enough for now.");
    done.hidden = true;
  });

  function readDays() {
    var best = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!/^nepsis-progress:(guest|user:.+)$/.test(key || "")) continue;
        var days = JSON.parse(localStorage.getItem(key) || "{}").days || {};
        if (Object.keys(days).length >= Object.keys(best).length) best = days;
      }
    } catch (e) {}
    return best;
  }
  var STAGES = [["Πρόθεση", "Intention"], ["Αρχή", "Start"], ["Ρυθμός", "Rhythm"], ["Βάθος", "Depth"], ["Συνέχεια", "Continuity"]];
  function stageOf(n) { return n >= 40 ? 4 : n >= 25 ? 3 : n >= 12 ? 2 : n >= 4 ? 1 : 0; }

  function drawMonths() {
    var days = readDays(), now = new Date(), months = [];
    for (var i = 5; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      var prefix = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-";
      var n = Object.keys(days).reduce(function (sum, key) {
        return sum + (key.indexOf(prefix) === 0 ? (days[key] || []).length : 0);
      }, 0);
      months.push({ date: d, n: n });
    }
    var max = Math.max.apply(null, months.map(function (m) { return m.n; }).concat(1));
    var locale = (window.NepsisI18n && window.NepsisI18n.locale) || (el ? "el-GR" : "en-GB");
    var stage = STAGES[stageOf(months[5].n)];
    document.getElementById("monthsChart").innerHTML =
      "<h3>" + t("Συνεδρίες ανά μήνα", "Sessions per month") + "</h3>" +
      '<p class="tool-intro">' + t("Αυτόν τον μήνα είσαι στο στάδιο:", "This month you are at the stage:") + " <strong>" + t(stage[0], stage[1]) + "</strong></p>" +
      '<ol class="months">' + months.map(function (m, k) {
        return "<li" + (k === 5 ? ' class="now"' : "") + "><b>" + m.n + '</b><i style="height:' + Math.max(3, Math.round(m.n / max * 110)) + 'px"></i><span>' +
          m.date.toLocaleDateString(locale, { month: "short" }).replace(".", "") + "</span></li>";
      }).join("") + "</ol>";
  }

  // The tag appears only for a signed-in account, next to the profile name.
  function showTag() {
    var tag = document.getElementById("profileTag"), signedIn = document.getElementById("signedIn");
    if (!tag || !signedIn || signedIn.hidden) { if (tag) tag.hidden = true; return; }
    var name = document.getElementById("profileDisplay").textContent.trim().toLowerCase();
    tag.textContent = "#nepsis-" + name.replace(/\s+/g, "-").replace(/[^a-z0-9\u0370-\u03ff-]/g, "");
    tag.hidden = false;
  }
  new MutationObserver(showTag).observe(document.getElementById("signedIn"), { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(showTag).observe(document.getElementById("profileDisplay"), { childList: true });

  /* A drawer opens by itself once there is something in it. What the visitor opens or closes stays that way. */
  function drawers() {
    var KEY = "nepsis-space-drawers", chosen = {};
    try { chosen = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    var $ = function (id) { return document.getElementById(id); };
    var filled = {
      mission: function () { return !$("missionDone").disabled; },
      progress: function () { return $("firstHint").hidden; },
      goals: function () { return !$("missionDone").disabled || !!document.querySelector("#goalList .goal-row, #routineList .routine-row"); }
    };
    function look() {
      Object.keys(filled).forEach(function (id) { if (!(id in chosen) && filled[id]()) $(id).open = true; });
    }
    ["mission", "progress", "goals", "profile"].forEach(function (id) {
      if (chosen[id]) $(id).open = true;
      $(id).querySelector("summary").addEventListener("click", function () {
        chosen[id] = !$(id).open;
        try { localStorage.setItem(KEY, JSON.stringify(chosen)); } catch (e) {}
      });
    });
    var watch = new MutationObserver(look);
    watch.observe($("missionDone"), { attributes: true, attributeFilter: ["disabled"] });
    watch.observe($("firstHint"), { attributes: true, attributeFilter: ["hidden"] });
    watch.observe($("goalList"), { childList: true });
    watch.observe($("routineList"), { childList: true });
    look();
  }

  drawers();
  function start() { show(); drawMonths(); showTag(); }
  if (window.NepsisI18n && window.NepsisI18n.ready && window.NepsisI18n.ready.then) window.NepsisI18n.ready.then(start);
  else start();
})();
