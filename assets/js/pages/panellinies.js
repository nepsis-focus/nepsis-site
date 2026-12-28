/* Πανελλήνιες 2027: the dates are written once, in the lists of the page. A choice picks from them
   and puts the subjects into the same plan the exam planner uses. Nothing leaves the device. */
(() => {
  if (!window.NepsisExamDays) return;      // the dates of the page can still be read
  const KEY = "nepsis-planner-v1";
  const $ = (id) => document.getElementById(id);
  const lang = document.documentElement.lang, { say, day, left, next, line, digits, cubes } = window.NepsisExamDays;
  const exams = [...document.querySelectorAll("#allDates [data-date]")].map((e) => ({ kinds: e.dataset.for.split(" "), date: e.dataset.date, el: e.dataset.el, en: e.dataset.en }));
  const name = (exam) => say(exam.el, exam.en);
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
  let shown = "", real = null;
  function countdown() {
    const dates = (pick ? chosen() : exams).map((e) => e.date), date = next(dates), before = shown;
    $("panNext").textContent = line(dates);
    $("panNext").hidden = false;
    shown = date ? digits(date) : "";
    cubes($("panCount"), shown);
    if (shown && real && shown !== before) real.roll(shown, [0, 1, 2].filter((i) => shown[i] !== before[i]));
  }
  /* The same cubes as real objects: they tumble once when they arrive, and can be turned with the finger. A phone that
     would struggle, or that asked for less motion or less data, keeps the picture. */
  async function lift() {
    const motion = window.NepsisMotion, host = $("panCount");
    if (!shown || !motion || motion.still || (navigator.deviceMemory || 4) < 3 || (navigator.hardwareConcurrency || 4) < 4) return;
    if (!document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true })) return;
    try {
      if (!await motion.load()) return;
      await motion.get("cubes3d.min");
      real = await window.NepsisCubes3D(host, shown, new URL("assets/things/cube-faces.webp", document.baseURI).href);
      motion.whenSeen(host, () => real.roll(shown, [0, 1, 2], true));
    } catch (error) { host.classList.remove("is-3d"); host.querySelector("canvas")?.remove(); real = null; }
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
  lift();
})();
