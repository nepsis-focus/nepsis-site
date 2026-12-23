/* Growth A v2 (v195 provisional) + Motion B «Κινητό κάτω»: one focal moment — notifications leave,
   then a time menu appears with NO preselected duration — the person
   chooses (Αλέξανδρος 2026-12-23). Direct start stays quiet, no time imposed. */
(function () {
  var hero = document.querySelector("[data-motion-b]");
  if (!hero) return;
  var btn = document.getElementById("phoneDownBtn");
  var label = document.getElementById("phoneDownLabel");
  var chooser = document.getElementById("timeChooser");
  var reset = document.getElementById("phoneDownReset");
  if (!btn || !label) return;
  function setLabel(el, en) {
    label.setAttribute("data-el", el);
    label.setAttribute("data-en", en);
    label.textContent = document.documentElement.lang === "el" ? el : en;
  }
  btn.addEventListener("click", function () {
    if (btn.dataset.state !== "chips") return;
    hero.classList.add("is-down");
    btn.dataset.state = "choose";
    btn.setAttribute("aria-expanded", "true");
    setLabel("Διάλεξε χρόνο", "Choose your time");
    if (window.nepsisAnalytics) window.nepsisAnalytics.track("hero_cta_clicked", { section: "home", item_id: "choose_time" });
    var arrow = btn.querySelector("b");
    if (arrow) arrow.textContent = "↓";
    if (chooser) chooser.hidden = false;
  });
  if (reset) reset.addEventListener("click", function () {
    hero.classList.remove("is-down");
    btn.dataset.state = "chips";
    btn.setAttribute("aria-expanded", "false");
    setLabel("Διάλεξε χρόνο και ξεκίνα", "Choose a time and start");
    if (window.nepsisAnalytics) window.nepsisAnalytics.track("chooser_closed", { section: "home" });
    var arrow = btn.querySelector("b");
    if (arrow) arrow.textContent = "↓";
    if (chooser) chooser.hidden = true;
    btn.focus();
  });
  document.querySelectorAll(".time-choice[data-minutes]").forEach(function (choice) {
    choice.addEventListener("click", function () {
      var minutes = Number(choice.dataset.minutes);
      try {
        var one = document.getElementById("growthOneThing");
        if (one && one.value.trim()) sessionStorage.setItem("nepsis-growth-one-thing", one.value.trim().slice(0, 120));
        else sessionStorage.removeItem("nepsis-growth-one-thing");
      } catch (e) {}
      if (window.nepsisAnalytics) window.nepsisAnalytics.track("duration_chosen", { section: "home", duration: minutes });
    });
  });
  /* Desktop-only subtle parallax on the visual (transform only, max 6px). */
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var figure = hero.querySelector(".blender-hero");
  if (!reduce && fine && figure) {
    hero.addEventListener("pointermove", function (event) {
      var r = hero.getBoundingClientRect();
      var x = ((event.clientX - r.left) / r.width - 0.5) * 12;
      var y = ((event.clientY - r.top) / r.height - 0.5) * 12;
      figure.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
    });
    hero.addEventListener("pointerleave", function () { figure.style.transform = ""; });
  }
})();
