/* Πανελλήνιες 2027: the dates are written once, in the lists of the page. A choice picks from them
   and puts the subjects into the same plan the exam planner uses. Nothing leaves the device. */
(() => {
  const KEY = "nepsis-planner-v1";
  const $ = (id) => document.getElementById(id);
  const lang = document.documentElement.lang;
  const say = (el, en) => lang === "el" ? el : window.NepsisI18n ? window.NepsisI18n.t(en) : en;
  const locale = lang === "el" ? "el-GR" : lang === "en" ? "en-GB" : lang;
  const exams = [...document.querySelectorAll("#allDates [data-date]")].map((e) => ({ kinds: e.dataset.for.split(" "), date: e.dataset.date, el: e.dataset.el, en: e.dataset.en }));
  const name = (exam) => say(exam.el, exam.en);
  const days = (date) => { const now = new Date(); now.setHours(0, 0, 0, 0); return Math.round((new Date(date + "T00:00:00") - now) / 86400000); };
  const day = (date) => new Date(date + "T00:00:00").toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  const left = (date) => { const n = days(date); return n < 0 ? say("πέρασε", "passed") : n === 0 ? say("σήμερα", "today") : n === 1 ? say("αύριο", "tomorrow") : say("σε {n} ημέρες", "in {n} days").replace("{n}", n); };
  const extra = new Set();
  let pick = "";

  const chosen = () => exams.filter((e) => e.kinds.includes(pick) || extra.has(e) && (e.kinds[0] === "special" || pick === "epal")).sort((a, b) => a.date.localeCompare(b.date));

  function draw() {
    const list = $("panList");
    list.replaceChildren(...chosen().map((exam) => {
      const row = document.createElement("div"), title = document.createElement("strong"), when = document.createElement("span");
      row.className = "plan-block";
      title.textContent = name(exam);
      when.textContent = day(exam.date) + ", " + left(exam.date);
      row.append(title, when);
      return row;
    }));
    $("panEpal").hidden = pick !== "epal";
    $("panResult").hidden = false;
    countdown();
  }
  function press(button, on) { button.classList.toggle("is-on", on); button.setAttribute("aria-pressed", String(on)); }
  function chips(box, kind) {
    box.replaceChildren(...exams.filter((e) => e.kinds.includes(kind)).map((exam) => {
      const chip = document.createElement("button");
      chip.type = "button"; chip.className = "plan-chip"; chip.textContent = name(exam);
      press(chip, extra.has(exam));
      chip.addEventListener("click", () => { if (!extra.delete(exam)) extra.add(exam); press(chip, extra.has(exam)); draw(); });
      return chip;
    }));
  }
  // The first exam of whoever is reading, in words and on the wooden cubes, like a block calendar.
  function countdown() {
    const dates = (pick ? chosen() : exams).map((e) => e.date).sort(), next = dates.find((date) => days(date) >= 0), line = $("panNext"), cubes = $("panCount");
    line.textContent = !next ? say("Οι εξετάσεις του 2027 τελείωσαν.", "The 2027 exams are over.")
      : (next === dates[0] ? say("Πρώτη εξέταση", "First exam") : say("Επόμενη εξέταση", "Next exam")) + ": " + day(next) + ", " + left(next) + ".";
    line.hidden = false;
    cubes.querySelectorAll("i").forEach((face) => face.remove());
    if (next) String(days(next)).padStart(3, "0").slice(-3).split("").forEach((digit, place) => {
      const face = document.createElement("i");
      face.style.cssText = "--place:" + place + ";--digit:" + digit;
      cubes.append(face);
    });
  }
  function words() {
    if (lang !== "el") document.querySelectorAll("#allDates time").forEach((t) => { t.textContent = day(t.dateTime); });
    chips($("panEpalChips"), "epal-more");
    chips($("panSpecialChips"), "special");
    countdown();
    if (pick) draw();
  }

  document.querySelectorAll("[data-pick]").forEach((button) => button.addEventListener("click", () => {
    pick = button.dataset.pick;
    document.querySelectorAll("[data-pick]").forEach((b) => press(b, b === button));
    draw();
    // On a phone the answer is under the fold: bring it up.
    if ($("panList").getBoundingClientRect().bottom > innerHeight) $("pick").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }));
  $("panAdd").addEventListener("click", () => {
    let plan;
    try { plan = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!plan || typeof plan !== "object") plan = {};
    if (!Array.isArray(plan.subjects)) plan.subjects = [];
    if (!Array.isArray(plan.revisions)) plan.revisions = [];
    const before = plan.subjects.length;
    chosen().forEach((exam) => {
      // A subject that is already there keeps its topics and only takes the official date.
      const old = plan.subjects.find((s) => s.name === exam.el || s.name === name(exam));
      if (old) old.date = exam.date; else plan.subjects.push({ name: name(exam), date: exam.date, topics: [] });
    });
    try { localStorage.setItem(KEY, JSON.stringify(plan)); sessionStorage.setItem("nepsis-plan-added", String(plan.subjects.length - before)); } catch (e) {}
    location.href = "exams#subjects";
  });

  words();
  // The other languages arrive a moment later than the page.
  if (lang !== "el" && window.NepsisI18n) window.NepsisI18n.ready.then(words);
})();
