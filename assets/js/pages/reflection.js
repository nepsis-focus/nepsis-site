(function () {
  "use strict";
  var card, textarea, currentMinutes = 0;

  function courseId() {
    var root = document.documentElement;
    var id = root.dataset.courseFocusId || "";
    return root.dataset.courseFocus === "1" && id ? id : "";
  }

  function buildCard() {
    card = document.createElement("aside");
    card.className = "reflection-card";
    card.innerHTML = '<button class="reflection-close" type="button" aria-label="Close">✕</button><span class="eyebrow">NEPSIS REFLECTION</span><h2 data-el="Πώς ήταν η συγκέντρωσή σου;" data-en="How did your focus feel?">Πώς ήταν η συγκέντρωσή σου;</h2><p data-el="Μία πρόταση αρκεί. Το κείμενο μένει μόνο στη συσκευή σου." data-en="One sentence is enough. This text stays only on your device.">Μία πρόταση αρκεί. Το κείμενο μένει μόνο στη συσκευή σου.</p><p class="reflection-five-note" hidden></p><textarea aria-label="Reflection" placeholder="Τι παρατήρησες;"></textarea><div class="reflection-actions"><button class="btn btn-ghost" type="button" data-dismiss>Όχι τώρα</button><button class="btn btn-primary" type="button" data-save>Αποθήκευση τοπικά</button></div>';
    document.body.appendChild(card);
    textarea = card.querySelector("textarea");
    card.querySelector(".reflection-close").onclick = close;
    card.querySelector("[data-dismiss]").onclick = close;
    card.querySelector("[data-save]").onclick = function () {
      try {
        localStorage.setItem("nepsis-last-reflection", JSON.stringify({
          minutes: currentMinutes,
          text: textarea.value,
          at: new Date().toISOString()
        }));
      } catch (error) {}
      close();
    };
  }

  function syncCourseField(id) {
    var block = card.querySelector(".reflection-course");
    if (!id) {
      if (block) block.remove();
      card.dataset.courseId = "";
      return;
    }
    var en = document.documentElement.lang === "en";
    if (!block) {
      block = document.createElement("div");
      block.className = "reflection-course";
      var label = document.createElement("label");
      label.className = "reflection-course-label";
      label.htmlFor = "reflectionCourseNote";
      var input = document.createElement("input");
      input.id = "reflectionCourseNote";
      input.type = "text";
      input.maxLength = 160;
      input.autocomplete = "off";
      block.appendChild(label);
      block.appendChild(input);
      card.insertBefore(block, card.querySelector("textarea"));
    }
    var label = block.querySelector("label");
    var input = block.querySelector("input");
    label.textContent = en ? "What did you cover?" : "Τι κάλυψες;";
    input.placeholder = en ? "e.g. Chapter 3, exercises 1–5" : "π.χ. Κεφάλαιο 3, ασκήσεις 1–5";
    input.setAttribute("aria-label", label.textContent);
    var existing = "";
    if (window.NepsisCourseFocus && typeof window.NepsisCourseFocus.noteFor === "function") {
      existing = window.NepsisCourseFocus.noteFor(id) || "";
    }
    input.value = existing;
    card.dataset.courseId = id;
  }

  function persistCourseNote() {
    if (!card) return;
    var id = card.dataset.courseId || "";
    var input = card.querySelector("#reflectionCourseNote");
    if (!id || !input) return;
    if (window.NepsisCourseFocus && typeof window.NepsisCourseFocus.saveCoveredNote === "function") {
      window.NepsisCourseFocus.saveCoveredNote(id, input.value);
    }
  }

  function fitCard() {
    if (!card || !card.classList.contains("open")) return;
    var viewport = window.visualViewport;
    if (!viewport) {
      card.style.bottom = "";
      card.style.maxHeight = "";
      return;
    }
    var gap = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
    card.style.bottom = Math.max(12, gap + 8) + "px";
    card.style.maxHeight = Math.max(180, viewport.height - 24) + "px";
  }

  function open(minutes) {
    if (!card) buildCard();
    currentMinutes = Number(minutes) || 0;
    var fiveNote = card.querySelector(".reflection-five-note");
    fiveNote.hidden = currentMinutes !== 5;
    if (currentMinutes === 5) {
      fiveNote.textContent = document.documentElement.lang === "en"
        ? "You can continue or stop here. Both count."
        : "Μπορείς να συνεχίσεις ή να σταματήσεις εδώ. Και τα δύο μετράνε.";
    }
    syncCourseField(courseId());
    card.classList.add("open");
    fitCard();
    var courseInput = card.querySelector("#reflectionCourseNote");
    if (courseInput) courseInput.focus();
    else textarea.focus();
  }

  function close() {
    persistCourseNote();
    if (!card) return;
    card.classList.remove("open");
    card.dataset.courseId = "";
    card.style.bottom = "";
    card.style.maxHeight = "";
  }

  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", fitCard);
    window.visualViewport.addEventListener("scroll", fitCard);
  }

  window.addEventListener("nepsis:session-completed", function (event) {
    open(event.detail && event.detail.minutes || 0);
  });
})();
