/* Nepsis+ workbooks preview (22/12/2026): status card 3 states + local
   progress. Real entitlement comes later from Whop -> plus-status;
   until then default is Free and the state switch is a labelled preview. */
(function () {
  "use strict";
  var card = document.getElementById("plusStatus");
  if (!card) return;
  var KEY = "nepsis-workbook-progress-v1";
  var lang = function () { return document.documentElement.lang === "en" ? "en" : "el"; };
  var T = {
    free: { el: ["Nepsis+ δεν είναι ενεργό", "Τα 15 τετράδια ανοίγουν με το Nepsis+. Η βασική εξάσκηση μένει δωρεάν.", "Δες το Nepsis+ στο Whop →"],
            en: ["Nepsis+ is not active", "The 15 workbooks open with Nepsis+. Core practice stays free.", "See Nepsis+ on Whop →"] },
    active: { el: ["Nepsis+ ενεργό", "Τα τετράδιά σου είναι ανοιχτά εδώ. Σημείωσε πρόοδο σε καθένα.", "Άνοιξε τα τετράδια"],
              en: ["Nepsis+ active", "Your workbooks are open here. Mark progress on each one.", "Open the workbooks"] },
    other: { el: ["Αγόρασες με άλλο email;", "Σύνδεσε το Whop σου για να ανοίξουν τα τετράδια εδώ. Η σύνδεση έρχεται σύντομα.", "Σύνδεσε το Whop σου"],
              en: ["Bought with a different email?", "Connect your Whop so the workbooks open here. Connecting is coming soon.", "Connect your Whop"] }
  };
  var title = card.querySelector("[data-plus-title]"), text = card.querySelector("[data-plus-text]"),
      cta = card.querySelector("[data-plus-cta]"), tabs = card.querySelectorAll("[data-plus-state]");
  var items = document.querySelectorAll(".wp-workbooks__list li");
  var progress = {};
  try { progress = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
  var state = "free";
  function render() {
    var t = T[state][lang()];
    title.textContent = t[0]; text.textContent = t[1]; cta.textContent = t[2];
    cta.href = state === "free" ? "https://whop.com/nepsis-focus" : "#workbooks";
    if (state === "free") { cta.target = "_blank"; cta.rel = "noopener noreferrer"; }
    else { cta.removeAttribute("target"); cta.removeAttribute("rel"); }
    tabs.forEach(function (b) {
      var on = b.getAttribute("data-plus-state") === state;
      b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    items.forEach(function (li, i) {
      var pct = Math.min(100, Math.max(0, progress[i] || 0));
      var bar = li.querySelector(".wb-bar i"), lab = li.querySelector(".wb-pct"), btn = li.querySelector(".wb-btn");
      if (bar) bar.style.width = pct + "%";
      if (lab) lab.textContent = pct + "%";
      if (btn) {
        btn.disabled = state !== "active" || pct >= 100;
        btn.textContent = state !== "active" ? (lang() === "en" ? "Locked" : "Κλειδωμένο")
          : pct >= 100 ? (lang() === "en" ? "Done" : "Έτοιμο")
          : (lang() === "en" ? "Mark progress" : "Σημείωσε πρόοδο");
      }
      li.classList.toggle("is-locked", state !== "active");
    });
  }
  tabs.forEach(function (b) { b.addEventListener("click", function () { state = b.getAttribute("data-plus-state"); render(); }); });
  items.forEach(function (li, i) {
    var btn = li.querySelector(".wb-btn");
    if (btn) btn.addEventListener("click", function () {
      progress[i] = Math.min(100, (progress[i] || 0) + 25);
      try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch (e) {}
      render();
    });
  });
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  render();
})();
