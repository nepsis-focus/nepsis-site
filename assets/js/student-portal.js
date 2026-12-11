(function () {
  "use strict";

  var config = window.NepsisStudentPortalConfig || {};
  var form = document.getElementById("studentPortalForm");
  if (!form) return;

  var university = document.getElementById("studentUniversity");
  var username = document.getElementById("studentUsername");
  var password = document.getElementById("studentPassword");
  var usernameLabel = document.getElementById("studentUsernameLabel");
  var passwordLabel = document.getElementById("studentPasswordLabel");
  var yorkPortalLink = document.getElementById("studentYorkPortalLink");
  var submit = document.getElementById("studentPortalSubmit");
  var status = document.getElementById("studentPortalStatus");
  var results = document.getElementById("studentPortalResults");
  var lang = document.documentElement.lang === "el" ? "el" : "en";
  var lastResult = null;
  var busy = false;

  var messages = {
    el: {
      setup: "Η υπηρεσία δεν έχει ενεργοποιηθεί ακόμη. Δεν στάλθηκαν στοιχεία σύνδεσης.",
      yorkInfo: "Το York University χρησιμοποιεί το Passport York. Το Nepsis δεν ζητά ούτε διαβιβάζει τα στοιχεία σου και δεν εισάγει αυτόματα βαθμούς. Συνέχισε μόνο από την επίσημη αναφορά του πανεπιστημίου.",
      yorkLink: "Άνοιγμα επίσημης αναφοράς βαθμολογίας",
      required: "Συμπλήρωσε το ίδρυμα, το όνομα χρήστη και τον κωδικό σου.",
      loading: "Συνδέεται…",
      failed: "Δεν ήταν δυνατή η σύνδεση αυτή τη στιγμή. Δοκίμασε ξανά αργότερα.",
      invalid: "Λάθος στοιχεία. Έλεγξε το όνομα χρήστη και τον κωδικό.",
      timeout: "Η σύνδεση ξεπέρασε το ένα λεπτό. Ο διακομιστής μπορεί να ξυπνά. Πάτα ξανά για δοκιμή.",
      captcha: "Το συγκεκριμένο φοιτητολόγιο ζήτησε επιπλέον επαλήθευση, η οποία δεν υποστηρίζεται ακόμη από αυτή την έκδοση.",
      noData: "Η υπηρεσία δεν επέστρεψε αναγνώσιμα στοιχεία φοιτητή.",
      student: "Φοιτητικά στοιχεία",
      progress: "Ακαδημαϊκή εικόνα",
      passed: "Περασμένα μαθήματα",
      average: "Μέσος όρος",
      ects: "ECTS",
      semester: "Τρέχον εξάμηνο",
      department: "Τμήμα / Πρόγραμμα",
      year: "Έτος εγγραφής",
      degree: "Κύκλος σπουδών",
      courses: "Μαθήματα",
      course: "Μάθημα",
      grade: "Βαθμός",
      period: "Εξεταστική",
      noCourses: "Δεν υπάρχουν διαθέσιμα μαθήματα στα δεδομένα που επέστρεψε το σύστημα.",
      completed: "Επιτυχής ανάκτηση στοιχείων.",
      hide: "Απόκρυψη αποτελεσμάτων",
      retry: "Νέα αναζήτηση"
    },
    en: {
      setup: "The service is not enabled yet. No sign-in details were sent.",
      yorkInfo: "York University uses Passport York. Nepsis does not request or transmit your credentials and cannot import grades automatically. Continue only through the university’s official report.",
      yorkLink: "Open official York grade report",
      required: "Choose an institution and enter your username and password.",
      loading: "Connecting…",
      failed: "The connection could not be completed. Please try again later.",
      invalid: "Wrong details. Check your username and password.",
      timeout: "The connection took longer than a minute. The server may be waking up. Press the button to try again.",
      captcha: "This university portal requires an additional verification step that this version does not support yet.",
      noData: "The service did not return readable student information.",
      student: "Student information",
      progress: "Academic overview",
      passed: "Passed courses",
      average: "Average grade",
      ects: "ECTS",
      semester: "Current semester",
      department: "Department / Programme",
      year: "Registration year",
      degree: "Study cycle",
      courses: "Courses",
      course: "Course",
      grade: "Grade",
      period: "Exam period",
      noCourses: "No course details were included in the information returned by the portal.",
      completed: "Information retrieved successfully.",
      hide: "Hide results",
      retry: "New search"
    }
  };

  function t(key) { return messages[lang][key] || key; }

  function setStatus(message, state) {
    status.textContent = message;
    status.classList.toggle("is-error", state === "error");
    status.classList.toggle("is-success", state === "success");
    status.classList.toggle("is-loading", state === "loading");
  }

  function addText(parent, tag, className, value) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = value == null || value === "" ? "—" : String(value);
    parent.appendChild(node);
    return node;
  }

  function addMetric(parent, label, value) {
    var card = document.createElement("div");
    card.className = "student-portal-metric";
    addText(card, "span", "", label);
    addText(card, "strong", "", value == null ? "—" : value);
    parent.appendChild(card);
  }

  function renderResult(payload) {
    results.replaceChildren();
    var student = payload && payload.student ? payload.student : {};
    var info = student.info || {};
    var grades = student.grades || {};
    var name = [info.firstName, info.lastName].filter(Boolean).join(" ");
    var heading = document.createElement("div");
    heading.className = "student-portal-result-head";
    addText(heading, "h3", "", name || t("student"));
    addText(heading, "p", "", info.department || "");
    results.appendChild(heading);

    var infoGrid = document.createElement("div");
    infoGrid.className = "student-portal-info-grid";
    if (info.department) addMetric(infoGrid, t("department"), info.department);
    if (info.registrationYear) addMetric(infoGrid, t("year"), info.registrationYear);
    if (info.semester) addMetric(infoGrid, t("semester"), info.semester);
    if (infoGrid.childNodes.length) {
      addText(results, "h4", "student-portal-subtitle", t("student"));
      results.appendChild(infoGrid);
    }

    var progressGrid = document.createElement("div");
    progressGrid.className = "student-portal-metrics";
    if (grades.totalPassedCourses != null) addMetric(progressGrid, t("passed"), grades.totalPassedCourses);
    if (grades.totalAverageGrade != null) addMetric(progressGrid, t("average"), grades.totalAverageGrade);
    if (grades.totalEcts != null) addMetric(progressGrid, t("ects"), grades.totalEcts);
    if (progressGrid.childNodes.length) {
      addText(results, "h4", "student-portal-subtitle", t("progress"));
      results.appendChild(progressGrid);
    }

    var semesters = Array.isArray(grades.semesters) ? grades.semesters : [];
    if (semesters.length) {
      addText(results, "h4", "student-portal-subtitle", t("courses"));
      var list = document.createElement("div");
      list.className = "student-portal-course-list";
      semesters.forEach(function (semester) {
        (Array.isArray(semester.courses) ? semester.courses : []).forEach(function (course) {
          var row = document.createElement("article");
          row.className = "student-portal-course";
          addText(row, "strong", "student-portal-course-name", course.name || t("course"));
          addText(row, "span", "student-portal-course-meta", [
            semester.id != null ? (lang === "el" ? "Εξάμηνο " : "Semester ") + semester.id : "",
            course.type || "",
            course.examPeriod || ""
          ].filter(Boolean).join(" · "));
          addText(row, "span", "student-portal-course-grade", course.grade == null ? "—" : course.grade);
          list.appendChild(row);
        });
      });
      if (list.childNodes.length) results.appendChild(list);
      else addText(results, "p", "student-portal-empty", t("noCourses"));
    } else {
      addText(results, "p", "student-portal-empty", t("noCourses"));
    }

    var footer = document.createElement("div");
    footer.className = "student-portal-result-actions";
    addText(footer, "p", "student-portal-result-note", t("completed"));
    var hide = document.createElement("button");
    hide.type = "button";
    hide.className = "mini-button";
    hide.textContent = t("hide");
    hide.addEventListener("click", function () {
      results.hidden = true;
      results.replaceChildren();
      lastResult = null;
    });
    footer.appendChild(hide);
    results.appendChild(footer);
    results.hidden = false;
  }

  function setUniversityMode() {
    var isYork = university.value === "york";
    usernameLabel.hidden = isYork;
    username.hidden = isYork;
    passwordLabel.hidden = isYork;
    password.hidden = isYork;
    username.required = !isYork;
    password.required = !isYork;
    submit.hidden = isYork;
    yorkPortalLink.hidden = !isYork;
    yorkPortalLink.textContent = t("yorkLink");

    if (isYork) {
      username.value = "";
      password.value = "";
      setStatus(t("yorkInfo"), "");
      return;
    }

    submit.disabled = config.enabled !== true || typeof config.apiBaseUrl !== "string" || config.apiBaseUrl.indexOf("https://") !== 0;
    submit.textContent = lang === "el" ? "Σύνδεση στο φοιτητολόγιο" : "Connect to university portal";
    setStatus(submit.disabled ? t("setup") : "", "");
  }

  function setLanguage() {
    lang = document.documentElement.lang === "el" ? "el" : "en";
    if (lastResult && !results.hidden) renderResult(lastResult);
    setUniversityMode();
  }

  document.querySelectorAll("[data-lang]").forEach(function (button) {
    button.addEventListener("click", setLanguage);
  });

  university.addEventListener("change", setUniversityMode);
  setUniversityMode();

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (busy) return;
    if (config.enabled !== true || !config.apiBaseUrl) {
      setStatus(t("setup"), "error");
      return;
    }
    var selectedUniversity = university.value;
    if (selectedUniversity === "york") {
      setStatus(t("yorkInfo"), "");
      return;
    }
    var userValue = username.value.trim();
    var passwordValue = password.value;
    if (!selectedUniversity || !userValue || !passwordValue) {
      setStatus(t("required"), "error");
      return;
    }

    busy = true;
    submit.disabled = true;
    submit.setAttribute("aria-busy", "true");
    submit.textContent = t("loading");
    setStatus(t("loading"), "loading");
    results.hidden = true;
    results.replaceChildren();

    var controller = new AbortController();
    var timeout = window.setTimeout(function () { controller.abort(); }, 60000);

    try {
      var endpoint = config.apiBaseUrl.replace(/\/+$/, "") + "/api/student/" + encodeURIComponent(selectedUniversity);
      var response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ username: userValue, password: passwordValue }),
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        redirect: "error",
        signal: controller.signal
      });

      var body = null;
      try { body = await response.json(); } catch (parseError) { body = null; }

      if (response.status === 401) throw new Error("invalid");
      if (response.status === 408 || response.status === 504) throw new Error("timeout");
      if (response.status === 400 && body && body.captchaSystem) throw new Error("captcha");
      if (!response.ok) throw new Error("failed");
      if (!body || !body.student) throw new Error("noData");

      if (window.NepsisCourseFocus && typeof window.NepsisCourseFocus.ingestPayload === "function") {
        window.NepsisCourseFocus.ingestPayload(body);
      }
      lastResult = body;
      renderResult(body);
      setStatus(t("completed"), "success");
    } catch (error) {
      if (error && error.name === "AbortError") setStatus(t("timeout"), "error");
      else setStatus(t(error && messages.el[error.message] ? error.message : "failed"), "error");
    } finally {
      window.clearTimeout(timeout);
      if (!results.hidden) {
        username.value = "";
        password.value = "";
      }
      busy = false;
      submit.disabled = config.enabled !== true;
      submit.removeAttribute("aria-busy");
      if (submit.disabled) submit.textContent = lang === "el" ? "Σύνδεση στο φοιτητολόγιο" : "Connect to university portal";
      else submit.textContent = lang === "el" ? "Δοκίμασε ξανά" : "Try again";
    }
  });
})();