/* Package A: energy chooser, nothing preselected (2026-12-23).
   Delegated on document: other deferred site scripts may re-render the
   section after this file runs, which would drop per-button listeners. */
(function () {
  if (window.__nepsisPackageA) return;
  window.__nepsisPackageA = true;
  document.addEventListener("click", function (event) {
    var btn = event.target.closest("#tired-studying [data-energy]");
    if (!btn) return;
    var root = document.getElementById("tired-studying");
    if (!root) return;
    root.querySelectorAll("[data-energy]").forEach(function (b) {
      var on = b === btn;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.classList.toggle("is-selected", on);
    });
    root.querySelectorAll("[data-energy-panel]").forEach(function (p) {
      p.hidden = p.getAttribute("data-energy-panel") !== btn.getAttribute("data-energy");
    });
  });
})();
