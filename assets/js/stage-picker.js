/* Stage picker: presents the existing timer stages as compact pills.
   The original timer/session logic remains in practice-1.js. */
(function () {
  "use strict";
  var grid = document.getElementById("stageGrid");
  var picker = document.getElementById("stagePicker");
  var status = document.getElementById("stagePickerStatus");
  if (!grid || !picker) return;

  var cards = Array.prototype.slice.call(grid.querySelectorAll(".stage[id^='stage-']"));
  if (!cards.length) return;
  var buttons = new Map();

  function cardFromHash() {
    var match = (location.hash || "").match(/^#stage-(\d+)$/);
    return match ? cards.find(function (card) { return card.id === "stage-" + match[1]; }) || null : null;
  }
  function language() {
    return document.documentElement.lang === "en" ? "en" : "el";
  }
  function cardFromQuery() {
    try {
      var focus = new URLSearchParams(location.search).get("focus");
      return focus ? cards.find(function (card) { return minutesFor(card) === focus; }) || null : null;
    } catch (error) {
      return null;
    }
  }
  var selected = cards.find(function (card) { return card.classList.contains("is-running"); }) || cardFromHash() || cardFromQuery() || cards[0];

  function minutesFor(card) {
    return card.id.slice("stage-".length);
  }
  function sync() {
    cards.forEach(function (card) {
      var active = card === selected;
      card.classList.toggle("is-selected", active);
      var button = buttons.get(card);
      if (button) {
        button.setAttribute("aria-pressed", active ? "true" : "false");
        button.setAttribute("aria-label", language() === "el" ? minutesFor(card) + " λεπτά" : minutesFor(card) + " minutes");
      }
    });
  }
  function choose(card, scrollButton) {
    if (!card) return;
    var running = cards.find(function (item) { return item.classList.contains("is-running"); });
    if (running && running !== card) {
      selected = running;
      sync();
      if (status) status.textContent = language() === "el"
        ? "Το χρονόμετρο τρέχει ήδη. Κάνε παύση πριν αλλάξεις στάδιο."
        : "A timer is running. Pause it before switching stages.";
      return;
    }
    selected = card;
    if (status) status.textContent = "";
    sync();
    if (scrollButton) {
      var button = buttons.get(card);
      if (button) button.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    }
  }

  cards.forEach(function (card) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "stage-picker__button";
    button.textContent = minutesFor(card) + "′";
    button.addEventListener("click", function () { choose(card, true); });
    buttons.set(card, button);
    picker.appendChild(button);
  });

  function selectFromHash() {
    var target = cardFromHash();
    if (target) choose(target, false);
  }
  window.addEventListener("hashchange", selectFromHash);

  // The progress view has shortcuts to individual stages. Select the matching
  // card before the existing handler scrolls to it.
  document.addEventListener("click", function (event) {
    var shortcut = event.target && event.target.closest ? event.target.closest("[data-goto]") : null;
    if (!shortcut) return;
    var target = cards.find(function (card) { return minutesFor(card) === String(shortcut.dataset.goto); });
    if (target) choose(target, false);
  }, true);

  var observer = new MutationObserver(function () {
    var running = cards.find(function (card) { return card.classList.contains("is-running"); });
    if (running) {
      selected = running;
      if (status) status.textContent = "";
    }
    sync();
  });
  cards.forEach(function (card) {
    observer.observe(card, { attributes: true, attributeFilter: ["class"] });
  });
  document.documentElement.addEventListener("languagechange", sync);
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  sync();
})();
