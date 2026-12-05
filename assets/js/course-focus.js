/* Per-course focus time. Stored on this device only. Never stores university credentials. */
(function () {
  "use strict";

  var REAL_KEY = "nepsis-course-focus";
  var DEMO_KEY = "nepsis-course-focus-demo";
  var ID_RE = /^[a-z0-9][a-z0-9-]{2,64}$/;
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  function text(el, en) {
    return document.documentElement.lang === "en" ? en : el;
  }

  function readStore(key) {
    try {
      var parsed = JSON.parse(localStorage.getItem(key) || "null");
      if (!parsed || !Array.isArray(parsed.courses)) return [];
      return parsed.courses.map(cleanCourse).filter(Boolean).slice(0, 200);
    } catch (error) {
      return [];
    }
  }

  function writeStore(key, courses) {
    try {
      localStorage.setItem(key, JSON.stringify({ courses: courses.slice(0, 200) }));
    } catch (error) {}
  }

  function newId() {
    var bytes = new Uint8Array(8);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (var i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
    var hex = Array.prototype.map.call(bytes, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
    return "c" + hex;
  }

  function cleanNumber(value, max) {
    if (value == null || String(value).trim() === "") return null;
    var n = typeof value === "number" ? value : Number(String(value).replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > max) return null;
    return Math.round(n * 10) / 10;
  }

  function cleanCourse(raw) {
    if (!raw || typeof raw !== "object") return null;
    var name = String(raw.name || "").trim().slice(0, 120);
    if (!name) return null;
    var id = String(raw.id || "").toLowerCase();
    if (!ID_RE.test(id)) id = newId();
    var exam = String(raw.examDate || "");
    var hours = cleanNumber(raw.targetHours, 400);
    var ects = cleanNumber(raw.ects, 60);
    var minutes = Number(raw.minutes);
    var course = {
      id: id,
      name: name,
      ects: ects,
      status: raw.status === "passed" ? "passed" : "owed",
      examDate: DATE_RE.test(exam) ? exam : "",
      targetHours: hours,
      minutes: Number.isInteger(minutes) && minutes >= 0 && minutes <= 100000 ? minutes : 0,
      note: String(raw.note || "").trim().slice(0, 160),
      externalId: String(raw.externalId || "").trim().slice(0, 80)
    };
    if (id.indexOf("sample-") === 0 && raw.nameEn) course.nameEn = String(raw.nameEn).trim().slice(0, 120);
    return course;
  }

  function norm(value) {
    return String(value || "").trim().toLocaleLowerCase("el").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
  }

  function splitCsv(line) {
    var out = [];
    var cur = "";
    var quoted = false;
    for (var i = 0; i < line.length; i += 1) {
      var ch = line.charAt(i);
      if (ch === '"') {
        if (quoted && line.charAt(i + 1) === '"') { cur += '"'; i += 1; }
        else quoted = !quoted;
      } else if (ch === "," && !quoted) {
        out.push(cur.trim());
        cur = "";
      } else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }

  function statusOf(value) {
    var v = norm(value);
    if (!v) return "owed";
    if (v === "passed" || v === "pass" || v === "yes" || v === "1" || v.indexOf("περασ") === 0 || v === "περασα") return "passed";
    return "owed";
  }

  function dateOf(value) {
    var v = String(value || "").trim();
    if (DATE_RE.test(v)) return v;
    var m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(v);
    if (!m) return "";
    var day = m[1].padStart(2, "0");
    var month = m[2].padStart(2, "0");
    var iso = m[3] + "-" + month + "-" + day;
    return DATE_RE.test(iso) ? iso : "";
  }

  function parseImport(text) {
    var lines = String(text || "").split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean).slice(0, 200);
    if (!lines.length) return [];
    var header = splitCsv(lines[0]).map(norm);
    var columns = { name: -1, ects: -1, status: -1, exam: -1, hours: -1 };
    header.forEach(function (cell, index) {
      if (["name", "μαθημα", "course", "title"].indexOf(cell) >= 0) columns.name = index;
      else if (cell === "ects") columns.ects = index;
      else if (["status", "κατασταση", "state"].indexOf(cell) >= 0) columns.status = index;
      else if (["exam", "examdate", "ημερομηνια", "date"].indexOf(cell) >= 0) columns.exam = index;
      else if (["hours", "target", "στοχος", "targethours"].indexOf(cell) >= 0) columns.hours = index;
    });
    var start = columns.name >= 0 ? 1 : 0;
    var courses = [];
    for (var i = start; i < lines.length; i += 1) {
      var cells = splitCsv(lines[i]);
      var positional = columns.name < 0 && cells.length > 1 && lines[i].indexOf(",") >= 0;
      var name = columns.name >= 0 ? cells[columns.name] : (positional ? cells[0] : lines[i]);
      if (!name || norm(name) === "name" || norm(name) === "μαθημα") continue;
      courses.push(cleanCourse({
        name: name,
        ects: columns.ects >= 0 ? cells[columns.ects] : (positional ? cells[1] : ""),
        status: columns.status >= 0 ? statusOf(cells[columns.status]) : (positional ? statusOf(cells[2]) : "owed"),
        examDate: columns.exam >= 0 ? dateOf(cells[columns.exam]) : (positional ? dateOf(cells[3]) : ""),
        targetHours: columns.hours >= 0 ? cells[columns.hours] : (positional ? cells[4] : "")
      }));
    }
    return courses.filter(Boolean);
  }

  function passedFromCourse(course) {
    if (!course || typeof course !== "object") return false;
    if (course.isExempted === true) return true;
    var latest = course.latestExamGrade;
    if (latest && typeof latest.isPassed === "boolean") return latest.isPassed;
    if (typeof course.grade === "number") return course.grade >= 5;
    if (latest && typeof latest.grade === "number") return latest.grade >= 5;
    return false;
  }

  function coursesFromPayload(payload) {
    var student = payload && payload.student ? payload.student : {};
    var pools = [];
    if (student.grades && Array.isArray(student.grades.semesters)) pools.push(student.grades.semesters);
    if (student.progress && Array.isArray(student.progress.semesters)) pools.push(student.progress.semesters);
    var out = [];
    pools.forEach(function (semesters) {
      semesters.forEach(function (semester) {
        (Array.isArray(semester.courses) ? semester.courses : []).forEach(function (course) {
          var name = String(course && course.name || "").trim();
          if (!name) return;
          out.push({
            name: name.slice(0, 120),
            ects: course.ects,
            status: passedFromCourse(course) ? "passed" : "owed",
            externalId: String(course.id || course.displayCode || "").slice(0, 80)
          });
        });
      });
    });
    return out.slice(0, 200);
  }

  function sampleCourses() {
    return [
      { id: "sample-analysis", name: "Ανάλυση Ι", nameEn: "Analysis I", ects: 6, status: "owed", examDate: "2026-06-15", targetHours: 8, minutes: 25, note: "", externalId: "" },
      { id: "sample-physics", name: "Φυσική Ι", nameEn: "Physics I", ects: 5, status: "owed", examDate: "", targetHours: null, minutes: 0, note: "", externalId: "" },
      { id: "sample-history", name: "Ιστορία της τέχνης", nameEn: "Art history", ects: 4, status: "passed", examDate: "", targetHours: null, minutes: 40, note: "", externalId: "" }
    ].map(cleanCourse);
  }

  function countImport(text) {
    var lines = String(text || "").split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean);
    if (!lines.length) return { added: 0, skipped: 0 };
    var headerCells = splitCsv(lines[0]).map(norm);
    var header = ["name", "μαθημα", "course", "title"].indexOf(headerCells[0]) >= 0 || headerCells.indexOf("name") >= 0 || headerCells.indexOf("μαθημα") >= 0;
    var dataCount = header ? Math.max(0, lines.length - 1) : lines.length;
    var added = parseImport(text).length;
    return { added: added, skipped: Math.max(0, dataCount - added) };
  }

  function importMessage(added, skipped, lang) {
    var en = lang === "en";
    var first = en
      ? (added === 1 ? "Added 1 course." : "Added " + added + " courses.")
      : (added === 1 ? "Προστέθηκε 1 μάθημα." : "Προστέθηκαν " + added + " μαθήματα.");
    if (!skipped) return first;
    var second = en
      ? (skipped === 1 ? "Skipped 1 line that couldn't be read." : "Skipped " + skipped + " lines that couldn't be read.")
      : (skipped === 1 ? "Αγνοήθηκε 1 γραμμή που δεν διαβάστηκε." : "Αγνοήθηκαν " + skipped + " γραμμές που δεν διαβάστηκαν.");
    return first + " " + second;
  }

  var api = {
    REAL_KEY: REAL_KEY,
    DEMO_KEY: DEMO_KEY,
    parseImport: parseImport,
    countImport: countImport,
    importMessage: importMessage,
    coursesFromPayload: coursesFromPayload,
    sampleCourses: sampleCourses
  };
  if (typeof window !== "undefined") window.NepsisCourseFocus = api;

  function demoOn() {
    try { return new URLSearchParams(location.search).get("demo") === "1"; }
    catch (error) { return false; }
  }

  function loadVisible() {
    var real = readStore(REAL_KEY);
    if (!demoOn()) return real;
    var demo = readStore(DEMO_KEY);
    if (!demo.length) {
      demo = sampleCourses();
      writeStore(DEMO_KEY, demo);
    }
    return real.concat(demo);
  }

  function saveCourse(course) {
    var key = course.id.indexOf("sample-") === 0 ? DEMO_KEY : REAL_KEY;
    if (key === DEMO_KEY && !demoOn()) return;
    var courses = readStore(key);
    var index = courses.findIndex(function (item) { return item.id === course.id; });
    if (index >= 0) courses[index] = course;
    else courses.push(course);
    writeStore(key, courses);
  }

  function removeCourse(course) {
    var key = course.id.indexOf("sample-") === 0 ? DEMO_KEY : REAL_KEY;
    writeStore(key, readStore(key).filter(function (item) { return item.id !== course.id; }));
  }

  function mergeIncoming(rows) {
    var courses = readStore(REAL_KEY);
    rows.forEach(function (row) {
      var externalId = String(row.externalId || "");
      var nameKey = norm(row.name);
      var found = courses.find(function (item) {
        return (externalId && item.externalId === externalId) || norm(item.name) === nameKey;
      });
      if (found) {
        found.name = row.name;
        found.status = row.status === "passed" ? "passed" : "owed";
        if (row.ects != null) found.ects = cleanNumber(row.ects, 60);
        if (externalId) found.externalId = externalId;
      } else {
        courses.push(cleanCourse({
          name: row.name,
          ects: row.ects,
          status: row.status,
          externalId: externalId
        }));
      }
    });
    writeStore(REAL_KEY, courses.map(cleanCourse).filter(Boolean));
  }

  function displayName(course) {
    if (document.documentElement.lang === "en" && course.nameEn) return course.nameEn;
    return course.name;
  }

  function hourNumber(value) {
    var n = Math.round(Number(value) * 10) / 10;
    var shown = String(n);
    if (document.documentElement.lang !== "en") shown = shown.replace(".", ",");
    return shown;
  }

  function hoursLine(minutes, target) {
    var x = hourNumber(minutes / 60);
    var y = hourNumber(target);
    return text(x + " από " + y + " ώρες", x + " of " + y + " hours");
  }

  function formatMinutes(minutes) {
    var hours = Math.floor(minutes / 60);
    var rest = minutes % 60;
    if (document.documentElement.lang === "en") {
      if (hours && rest) return hours + " h " + rest + " min";
      if (hours) return hours + " h";
      return rest + " min";
    }
    if (hours && rest) return hours + " ώ " + rest + " λεπτά";
    if (hours) return hours + " ώ";
    return rest + " λεπτά";
  }

  function practiceUrl(course, minutes, custom) {
    var url = new URL("practice.html", location.href);
    url.searchParams.set("course", course.id);
    if (demoOn()) url.searchParams.set("demo", "1");
    if (document.documentElement.lang === "en") url.searchParams.set("lang", "en");
    if (custom) {
      url.searchParams.set("custom", "1");
      url.searchParams.set("coachStart", String(minutes));
      url.searchParams.set("customTotal", String(minutes));
      url.searchParams.set("customBlock", "25");
      url.searchParams.set("customBreak", "5");
      url.searchParams.set("customRemaining", String(minutes));
    } else {
      url.searchParams.set("focus", String(minutes));
    }
    url.hash = "courseFocusBanner";
    return url.href;
  }

  function el(tag, className, value) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (value != null) node.textContent = value;
    return node;
  }

  function renderCourse(course) {
    var card = el("article", "course-focus-card");
    card.dataset.courseId = course.id;
    var head = el("div", "course-focus-card-head");
    head.appendChild(el("h4", "course-focus-name", displayName(course)));
    var meta = [];
    if (course.ects != null) meta.push(course.ects + " ECTS");
    if (course.examDate) meta.push(course.examDate);
    if (meta.length) head.appendChild(el("p", "course-focus-meta", meta.join(" · ")));
    card.appendChild(head);
    card.appendChild(el("p", "course-focus-time", text("Χρόνος σε αυτό το μάθημα: ", "Time on this course: ") + formatMinutes(course.minutes)));
    if (course.targetHours) {
      var max = course.targetHours * 60;
      var pct = Math.max(0, Math.min(100, Math.round((course.minutes / max) * 100)));
      var bar = el("div", "course-focus-bar");
      bar.setAttribute("role", "progressbar");
      bar.setAttribute("aria-valuemin", "0");
      bar.setAttribute("aria-valuemax", "100");
      bar.setAttribute("aria-valuenow", String(pct));
      bar.setAttribute("aria-label", hoursLine(course.minutes, course.targetHours));
      var fill = el("span", "course-focus-bar-fill");
      fill.style.width = pct + "%";
      bar.appendChild(fill);
      card.appendChild(bar);
      card.appendChild(el("p", "course-focus-meta", hoursLine(course.minutes, course.targetHours)));
    }
    if (course.status === "owed") {
      var actions = el("div", "course-focus-actions");
      var start = el("a", "tool-button course-focus-start", text("Εστίαση σε αυτό", "Focus on this"));
      start.href = practiceUrl(course, 25, false);
      [5, 10, 25, 45, 60].forEach(function (value) {
        var pill = el("button", "course-focus-pill" + (value === 25 ? " is-selected" : ""), value + "′");
        pill.type = "button";
        pill.setAttribute("aria-pressed", value === 25 ? "true" : "false");
        pill.addEventListener("click", function () {
          customInput.value = "";
          hint.textContent = "";
          start.removeAttribute("aria-disabled");
          actions.querySelectorAll(".course-focus-pill").forEach(function (item) {
            var on = item === pill;
            item.classList.toggle("is-selected", on);
            item.setAttribute("aria-pressed", on ? "true" : "false");
          });
          start.href = practiceUrl(course, value, false);
        });
        actions.appendChild(pill);
      });
      var customInput = document.createElement("input");
      customInput.type = "number";
      customInput.min = "5";
      customInput.max = "180";
      customInput.step = "1";
      customInput.inputMode = "numeric";
      customInput.className = "tool-input course-focus-custom";
      customInput.placeholder = text("Δικά σου λεπτά", "Your minutes");
      customInput.setAttribute("aria-label", text("Δικά σου λεπτά, από 5 έως 180", "Your minutes, from 5 to 180"));
      var hint = el("p", "course-focus-hint", "");
      hint.setAttribute("role", "status");
      function commitCustom() {
        var raw = customInput.value.trim();
        if (raw === "") {
          hint.textContent = "";
          start.removeAttribute("aria-disabled");
          return;
        }
        var typed = Number(raw);
        var low = !Number.isInteger(typed) || typed < 5;
        if (low || typed > 180) {
          hint.textContent = low
            ? text("Το ελάχιστο είναι 5 λεπτά.", "Minimum is 5 minutes.")
            : text("Το μέγιστο είναι 180 λεπτά.", "Maximum is 180 minutes.");
          start.setAttribute("aria-disabled", "true");
          return;
        }
        hint.textContent = "";
        start.removeAttribute("aria-disabled");
        actions.querySelectorAll(".course-focus-pill").forEach(function (item) {
          item.classList.remove("is-selected");
          item.setAttribute("aria-pressed", "false");
        });
        start.href = practiceUrl(course, typed, true);
      }
      customInput.addEventListener("input", commitCustom);
      customInput.addEventListener("change", commitCustom);
      start.addEventListener("click", function (event) {
        if (start.getAttribute("aria-disabled") === "true") event.preventDefault();
      });
      actions.appendChild(customInput);
      actions.appendChild(hint);
      actions.appendChild(start);
      card.appendChild(actions);
    }
    var last = null;
    if (course.note) last = el("p", "course-focus-last", text("Σταμάτησες εδώ: ", "You left off here: ") + course.note);
    if (last) card.appendChild(last);
    var noteLabel = el("label", "course-focus-note-label", text("Τι κάλυψες;", "What did you cover?"));
    var note = document.createElement("input");
    note.type = "text";
    note.className = "tool-input course-focus-note";
    note.maxLength = 160;
    note.value = course.note || "";
    note.autocomplete = "off";
    note.placeholder = text("π.χ. Κεφάλαιο 3, ασκήσεις 1–5", "e.g. Chapter 3, exercises 1–5");
    note.setAttribute("aria-label", text("Τι κάλυψες;", "What did you cover?"));
    noteLabel.setAttribute("for", "course-note-" + course.id);
    note.id = "course-note-" + course.id;
    note.addEventListener("change", function () {
      course.note = note.value.trim().slice(0, 160);
      saveCourse(course);
      if (!course.note) {
        if (last) last.remove();
        last = null;
        return;
      }
      var line = text("Σταμάτησες εδώ: ", "You left off here: ") + course.note;
      if (!last) {
        last = el("p", "course-focus-last", line);
        noteLabel.before(last);
      } else last.textContent = line;
    });
    card.appendChild(noteLabel);
    card.appendChild(note);
    var hours = document.createElement("input");
    hours.type = "number";
    hours.min = "0";
    hours.max = "400";
    hours.step = "0.5";
    hours.className = "tool-input course-focus-hours";
    hours.value = course.targetHours == null ? "" : String(course.targetHours);
    hours.placeholder = text("Πόσες ώρες θέλεις να δώσεις σε αυτό;", "How many hours do you want to give it?");
    hours.setAttribute("aria-label", text("Πόσες ώρες θέλεις να δώσεις σε αυτό;", "How many hours do you want to give it?"));
    hours.addEventListener("change", function () {
      course.targetHours = cleanNumber(hours.value, 400);
      saveCourse(course);
      render();
    });
    card.appendChild(hours);
    var row = el("div", "course-focus-quiet");
    var toggle = el("button", "mini-button", course.status === "owed" ? text("Σημείωσε ως περασμένο", "Mark as passed") : text("Σημείωσε ως χρωστούμενο", "Mark as owed"));
    toggle.type = "button";
    toggle.addEventListener("click", function () {
      course.status = course.status === "owed" ? "passed" : "owed";
      saveCourse(course);
      render();
    });
    var remove = el("button", "mini-button", text("Αφαίρεση", "Remove"));
    remove.type = "button";
    remove.addEventListener("click", function () {
      removeCourse(course);
      render();
    });
    row.appendChild(toggle);
    row.appendChild(remove);
    card.appendChild(row);
    return card;
  }

  function renderList(root, courses, empty) {
    root.replaceChildren();
    if (!courses.length) {
      if (empty) root.appendChild(el("p", "course-focus-empty", empty));
      return;
    }
    courses.forEach(function (course) { root.appendChild(renderCourse(course)); });
  }

  function render() {
    var owedRoot = document.getElementById("courseFocusOwed");
    var passedRoot = document.getElementById("courseFocusPassed");
    if (!owedRoot || !passedRoot) return;
    var courses = loadVisible();
    var owed = courses.filter(function (course) { return course.status !== "passed"; });
    var passed = courses.filter(function (course) { return course.status === "passed"; });
    renderList(owedRoot, owed, courses.length ? text("Δεν έχεις χρωστούμενα σε αυτή τη λίστα.", "Nothing to pass in this list.") : text("Δεν έχεις προσθέσει μαθήματα ακόμα. Πρόσθεσε το πρώτο σου ή φέρε μια λίστα από CSV.", "No courses yet. Add your first one, or import a list from CSV."));
    renderList(passedRoot, passed, courses.length ? text("Δεν υπάρχουν περασμένα σε αυτή τη λίστα.", "No passed courses in this list.") : "");
    var demoButton = document.getElementById("courseFocusDemo");
    if (demoButton) demoButton.textContent = demoOn() ? text("Απόκρυψη δείγματος", "Hide sample data") : text("Δοκίμασε με δείγμα", "Try with sample data");
    var tablist = document.querySelector("#courseFocus .course-focus-tabs");
    if (tablist) tablist.setAttribute("aria-label", text("Μαθήματα", "Courses"));
    selectTab(selectedTab());
    watchClearance();
    stickToCourseHash();
  }

  function stickToCourseHash() {
    var id = (location.hash || "").replace(/^#/, "");
    if (id !== "courseFocus" && id !== "courseFocusBanner") return;
    var target = document.getElementById(id);
    if (!target) return;
    var y = Math.max(0, target.getBoundingClientRect().top + window.scrollY - 72);
    if (Math.abs(window.scrollY - y) < 12) return;
    if (window.__nepsisLenis && typeof window.__nepsisLenis.scrollTo === "function") {
      try { window.__nepsisLenis.scrollTo(y, { immediate: true }); return; } catch (error) {}
    }
    window.scrollTo(0, y);
  }

  function selectedTab() {
    var passed = document.getElementById("courseTabPassed");
    return passed && passed.getAttribute("aria-selected") === "true" ? "passed" : "owed";
  }

  function selectTab(which) {
    var owedTab = document.getElementById("courseTabOwed");
    var passedTab = document.getElementById("courseTabPassed");
    var owedPanel = document.getElementById("courseFocusOwed");
    var passedPanel = document.getElementById("courseFocusPassed");
    if (!owedTab || !passedTab || !owedPanel || !passedPanel) return;
    var owed = which !== "passed";
    owedTab.setAttribute("aria-selected", owed ? "true" : "false");
    passedTab.setAttribute("aria-selected", owed ? "false" : "true");
    owedTab.tabIndex = owed ? 0 : -1;
    passedTab.tabIndex = owed ? -1 : 0;
    owedPanel.hidden = !owed;
    passedPanel.hidden = owed;
  }

  function addManual(form) {
    var data = new FormData(form);
    var course = cleanCourse({
      name: data.get("name"),
      ects: data.get("ects"),
      status: data.get("status") === "passed" ? "passed" : "owed",
      examDate: dateOf(data.get("examDate")),
      targetHours: data.get("targetHours")
    });
    var message = document.getElementById("courseFocusMessage");
    if (!course) {
      if (message) message.textContent = text("Γράψε το όνομα του μαθήματος.", "Enter the course name.");
      return;
    }
    var courses = readStore(REAL_KEY);
    var existing = courses.find(function (item) { return norm(item.name) === norm(course.name); });
    if (existing) {
      existing.ects = course.ects != null ? course.ects : existing.ects;
      existing.status = course.status;
      if (course.examDate) existing.examDate = course.examDate;
      if (course.targetHours != null) existing.targetHours = course.targetHours;
      writeStore(REAL_KEY, courses);
    } else {
      courses.push(course);
      writeStore(REAL_KEY, courses);
    }
    form.reset();
    if (message) message.textContent = text("Το μάθημα μπήκε στη λίστα.", "The course is on the list.");
    render();
  }

  function importText(value) {
    var counted = countImport(value);
    var rows = parseImport(value);
    var message = document.getElementById("courseFocusMessage");
    if (message) message.textContent = importMessage(counted.added, counted.skipped, document.documentElement.lang === "en" ? "en" : "el");
    if (!rows.length) return;
    mergeIncoming(rows.map(function (row) {
      return { name: row.name, ects: row.ects, status: row.status, externalId: "", examDate: row.examDate, targetHours: row.targetHours };
    }));
    var courses = readStore(REAL_KEY);
    rows.forEach(function (row) {
      var found = courses.find(function (item) { return norm(item.name) === norm(row.name); });
      if (!found) return;
      if (row.examDate) found.examDate = row.examDate;
      if (row.targetHours != null) found.targetHours = row.targetHours;
    });
    writeStore(REAL_KEY, courses);
    render();
  }

  function findVisible(id) {
    return loadVisible().find(function (course) { return course.id === id; }) || null;
  }

  function mountPractice() {
    var params;
    try { params = new URLSearchParams(location.search); } catch (error) { return; }
    var id = String(params.get("course") || "").toLowerCase();
    if (!ID_RE.test(id)) return;
    if (id.indexOf("sample-") === 0 && params.get("demo") !== "1") return;
    var grid = document.getElementById("stageGrid");
    if (!grid || document.getElementById("courseFocusBanner")) return;
    var course = findVisible(id);
    if (!course) return;
    document.documentElement.dataset.courseFocus = "1";
    document.documentElement.dataset.courseFocusId = course.id;
    var banner = el("section", "course-focus-banner");
    banner.id = "courseFocusBanner";
    banner.appendChild(el("h2", "", text("Τώρα διαβάζεις: ", "Now studying: ") + displayName(course)));
    var time = el("p", "course-focus-time", text("Χρόνος σε αυτό το μάθημα: ", "Time on this course: ") + formatMinutes(course.minutes));
    banner.appendChild(time);
    banner.appendChild(el("p", "course-focus-meta", text("Αυτή η συνεδρία μετράει μόνο σε αυτό το μάθημα.", "This session counts only toward this course.")));
    var back = el("a", "mini-button course-focus-switch", text("Συνέχισε σε άλλο χρωστούμενο", "Move on to another course"));
    var backUrl = new URL("my-nepsis.html", location.href);
    if (params.get("demo") === "1") backUrl.searchParams.set("demo", "1");
    if (params.get("lang") === "en") backUrl.searchParams.set("lang", "en");
    backUrl.hash = "courseFocus";
    back.href = backUrl.href;
    banner.appendChild(back);
    var noteWrap = el("div", "course-focus-after");
    noteWrap.hidden = true;
    if (course.note) noteWrap.appendChild(el("p", "course-focus-last", text("Σταμάτησες εδώ: ", "You left off here: ") + course.note));
    noteWrap.appendChild(el("label", "course-focus-note-label", text("Τι κάλυψες;", "What did you cover?")));
    var note = document.createElement("input");
    note.type = "text";
    note.maxLength = 160;
    note.className = "tool-input course-focus-note";
    note.autocomplete = "off";
    note.placeholder = text("π.χ. Κεφάλαιο 3, ασκήσεις 1–5", "e.g. Chapter 3, exercises 1–5");
    note.setAttribute("aria-label", text("Τι κάλυψες;", "What did you cover?"));
    note.value = course.note || "";
    note.addEventListener("change", function () {
      course.note = note.value.trim().slice(0, 160);
      saveCourse(course);
      var existing = noteWrap.querySelector(".course-focus-last");
      if (!course.note) {
        if (existing) existing.remove();
        return;
      }
      var line = text("Σταμάτησες εδώ: ", "You left off here: ") + course.note;
      if (!existing) {
        existing = el("p", "course-focus-last", line);
        noteWrap.insertBefore(existing, noteWrap.firstChild);
      } else existing.textContent = line;
    });
    noteWrap.appendChild(note);
    grid.parentNode.insertBefore(banner, grid);
    window.addEventListener("nepsis:session-completed", function (event) {
      var minutes = event.detail && event.detail.minutes;
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) return;
      if (document.documentElement.dataset.courseFocusId !== course.id) return;
      course.minutes += minutes;
      saveCourse(course);
      time.textContent = text("Χρόνος σε αυτό το μάθημα: ", "Time on this course: ") + formatMinutes(course.minutes);
      window.setTimeout(function () {
        var overlay = document.getElementById("customSessionOverlay");
        var host = overlay && !overlay.hidden ? overlay.querySelector(".custom-session-card") : document.querySelector("#stageGrid .stage.is-complete [data-after]");
        if (!host || host.querySelector(".course-focus-after")) return;
        noteWrap.hidden = false;
        host.appendChild(noteWrap);
      }, 0);
    });
  }

  var clearanceFrame = 0;
  function watchClearance() {
    var sync = function () {
      clearanceFrame = 0;
      var starts = document.querySelectorAll(".course-focus-start, .course-focus-quiet button, #courseFocusAdd button, #courseFocusBanner .course-focus-switch, .stage .start, .stage .stage-reset, .stage .time");
      var cover = false;
      var launcherTop = window.innerHeight - 168;
      var dock = document.getElementById("wcDock");
      var dockTop = dock ? dock.getBoundingClientRect().top : window.innerHeight - 84;
      starts.forEach(function (node) {
        var rect = node.getBoundingClientRect();
        if (rect.width < 2 || rect.bottom < 0 || rect.top > window.innerHeight) return;
        var inLauncher = rect.bottom > launcherTop && rect.right > window.innerWidth - 210 && rect.left < window.innerWidth;
        var inDock = rect.bottom > dockTop && rect.top < window.innerHeight;
        if (inLauncher || inDock) cover = true;
      });
      document.body.classList.toggle("course-focus-clear", cover);
    };
    if (!watchClearance.bound) {
      watchClearance.bound = true;
      window.addEventListener("scroll", function () { if (!clearanceFrame) clearanceFrame = window.requestAnimationFrame(sync); }, { passive: true });
      window.addEventListener("resize", function () { if (!clearanceFrame) clearanceFrame = window.requestAnimationFrame(sync); });
    }
    sync();
  }

  function boot() {
    api.ingestPayload = function (payload) {
      var rows = coursesFromPayload(payload);
      if (rows.length) mergeIncoming(rows);
      render();
    };
    api.render = render;
    if (document.getElementById("courseFocus")) {
      var form = document.getElementById("courseFocusAdd");
      if (form) form.addEventListener("submit", function (event) {
        event.preventDefault();
        addManual(form);
      });
      var importer = document.getElementById("courseFocusImport");
      if (importer) importer.addEventListener("click", function () {
        var box = document.getElementById("courseFocusPaste");
        importText(box ? box.value : "");
        if (box) box.value = "";
      });
      var file = document.getElementById("courseFocusFile");
      if (file) file.addEventListener("change", function () {
        var picked = file.files && file.files[0];
        if (!picked) return;
        var reader = new FileReader();
        reader.onload = function () { importText(String(reader.result || "")); file.value = ""; };
        reader.readAsText(picked);
      });
      var demo = document.getElementById("courseFocusDemo");
      if (demo) demo.addEventListener("click", function () {
        var url = new URL(location.href);
        if (demoOn()) url.searchParams.delete("demo");
        else url.searchParams.set("demo", "1");
        history.replaceState({}, "", url.href);
        render();
      });
      document.querySelectorAll("[data-lang]").forEach(function (button) {
        button.addEventListener("click", function () { window.setTimeout(render, 0); });
      });
      var tablist = document.querySelector(".course-focus-tabs");
      if (tablist) {
        tablist.addEventListener("click", function (event) {
          var tab = event.target.closest ? event.target.closest("[role='tab']") : null;
          if (!tab || !tablist.contains(tab)) return;
          selectTab(tab.id === "courseTabPassed" ? "passed" : "owed");
          tab.focus();
        });
        tablist.addEventListener("keydown", function (event) {
          var tabs = [document.getElementById("courseTabOwed"), document.getElementById("courseTabPassed")];
          var index = tabs.indexOf(document.activeElement);
          if (index < 0) return;
          var next = index;
          if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % tabs.length;
          else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + tabs.length) % tabs.length;
          else if (event.key === "Home") next = 0;
          else if (event.key === "End") next = tabs.length - 1;
          else return;
          event.preventDefault();
          selectTab(next === 0 ? "owed" : "passed");
          tabs[next].focus();
        });
      }
      render();
    }
    mountPractice();
    watchClearance();
    window.addEventListener("load", function () {
      watchClearance();
      stickToCourseHash();
    });
    window.setTimeout(stickToCourseHash, 300);
    window.setTimeout(stickToCourseHash, 1100);
  }

  if (typeof document !== "undefined" && document.getElementById) boot();
})();
