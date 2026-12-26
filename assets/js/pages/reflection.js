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
    card.innerHTML = '<button class="reflection-close" type="button" aria-label="Κλείσιμο" data-aria-el="Κλείσιμο" data-aria-en="Close">✕</button><h2 data-el="Πώς ήταν η συγκέντρωσή σου;" data-en="How did your focus feel?">Πώς ήταν η συγκέντρωσή σου;</h2><p data-el="Μία πρόταση αρκεί. Το κείμενο μένει μόνο στη συσκευή σου." data-en="One sentence is enough. This text stays only on your device.">Μία πρόταση αρκεί. Το κείμενο μένει μόνο στη συσκευή σου.</p><p class="reflection-five-note" hidden></p><textarea aria-label="Τι παρατήρησες;" data-aria-el="Τι παρατήρησες;" data-aria-en="What did you notice?" placeholder="Τι παρατήρησες;" data-placeholder-el="Τι παρατήρησες;" data-placeholder-en="What did you notice?"></textarea><div class="reflection-actions"><button class="btn btn-ghost" type="button" data-dismiss>Όχι τώρα</button><button class="btn btn-primary" type="button" data-save>Αποθήκευση τοπικά</button></div>';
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
    var en = document.documentElement.lang !== "el";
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

  function open(minutes) {
    if (!card) buildCard();
    currentMinutes = Number(minutes) || 0;
    var fiveNote = card.querySelector(".reflection-five-note");
    fiveNote.hidden = currentMinutes !== 5;
    if (currentMinutes === 5) {
      fiveNote.textContent = document.documentElement.lang !== "el"
        ? "You can continue or stop here. Both count."
        : "Μπορείς να συνεχίσεις ή να σταματήσεις εδώ. Και τα δύο μετράνε.";
    }
    syncCourseField(courseId());
    textarea.value = "";
    // In the page, right after the finished timer: it covers nothing and asks for no keyboard.
    var done = document.querySelector(".stage.is-complete [data-after]");
    if (!done) return;
    done.before(card);
    card.classList.add("open");
  }

  function close() {
    persistCourseNote();
    if (!card) return;
    card.classList.remove("open");
    card.dataset.courseId = "";
  }

  window.addEventListener("nepsis:session-completed", function (event) {
    // The timer script marks the stage as finished right after this event.
    setTimeout(open, 0, event.detail && event.detail.minutes || 0);
  });
})();
