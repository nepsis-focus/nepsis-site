/* Brick ritual (v197): anchor chooser (none preselected) + phone flips
 * face-down on tap. Delegated clicks survive islands re-render.
 * No app-locking claim, no guilt/streak. */
(function () {
  var chosen = null;
  function setStatus(guide, el, en) {
    var status = guide.querySelector("#brickStatus");
    if (!status) return;
    status.setAttribute("data-el", el);
    status.setAttribute("data-en", en);
    status.textContent = document.documentElement.lang === "en" ? en : el;
  }
  document.addEventListener("click", function (e) {
    var guide = document.getElementById("phone-down-ritual");
    if (!guide) return;
    var anchor = e.target.closest(".brick-anchor");
    if (anchor && guide.contains(anchor)) {
      var was = anchor.getAttribute("aria-pressed") === "true";
      guide.querySelectorAll(".brick-anchor").forEach(function (b) {
        b.setAttribute("aria-pressed", "false");
      });
      if (was) {
        chosen = null;
        setStatus(guide, "Διάλεξε σημείο. Μετά μία κίνηση.", "Pick a spot. Then one move.");
        return;
      }
      anchor.setAttribute("aria-pressed", "true");
      chosen = anchor;
      setStatus(guide,
        "Σημείο: " + anchor.getAttribute("data-el") + ". Τώρα μία κίνηση.",
        "Spot: " + anchor.getAttribute("data-en") + ". Now one move.");
      return;
    }
    if (e.target.closest("#brickFlipBtn")) {
      var down = guide.classList.toggle("is-down");
      if (down) {
        setStatus(guide,
          chosen ? "Έγινε. Το κινητό κάτω, στο σημείο σου. Ξεκίνα το πρώτο βήμα."
                 : "Έγινε. Το κινητό κάτω. Ξεκίνα το πρώτο βήμα.",
          chosen ? "Done. Phone down, on your spot. Start the first step."
                 : "Done. Phone down. Start the first step.");
      } else {
        setStatus(guide, "Διάλεξε σημείο. Μετά μία κίνηση.", "Pick a spot. Then one move.");
      }
    }
  });
})();
