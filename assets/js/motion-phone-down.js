/* Motion B «Κινητό κάτω» (v188): one focal moment — notifications leave,
   then the primary becomes the 5-minute start. Direct start stays quiet. */
(function () {
  var hero = document.querySelector("[data-motion-b]");
  if (!hero) return;
  var btn = document.getElementById("phoneDownBtn");
  var label = document.getElementById("phoneDownLabel");
  var ready = document.getElementById("timerReady");
  var reset = document.getElementById("phoneDownReset");
  if (!btn || !label) return;
  function setLabel(el, en) {
    label.setAttribute("data-el", el);
    label.setAttribute("data-en", en);
    label.textContent = document.documentElement.lang === "el" ? el : en;
  }
  btn.addEventListener("click", function (event) {
    if (btn.dataset.state !== "chips") return; /* ready: follow deep link */
    event.preventDefault();
    hero.classList.add("is-down");
    btn.dataset.state = "ready";
    setLabel("Ξεκίνα 5 λεπτά", "Start 5 minutes");
    var arrow = btn.querySelector("b");
    if (arrow) arrow.textContent = "→";
    if (ready) ready.hidden = false;
    if (reset) reset.hidden = false;
  });
  if (reset) reset.addEventListener("click", function () {
    hero.classList.remove("is-down");
    btn.dataset.state = "chips";
    setLabel("Βάλε το κινητό κάτω", "Put your phone down");
    var arrow = btn.querySelector("b");
    if (arrow) arrow.textContent = "↓";
    if (ready) ready.hidden = true;
    reset.hidden = true;
    btn.focus();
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
