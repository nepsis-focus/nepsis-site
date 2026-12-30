/* When a topic comes back, by how much of it was remembered (ts-fsrs), and the plan as a calendar file (ics).
   Both libraries are our own copies in vendor/, fetched only when needed. Everything stays in this browser. */
(() => {
  "use strict";
  const own = new URL(document.currentScript.src);
  const asked = {};
  const get = (name) => asked[name] ||= new Promise((done, fail) => {
    const script = document.createElement("script");
    script.src = new URL("vendor/" + name + ".min.js" + own.search, own).href;
    script.onload = done;
    script.onerror = () => { asked[name] = null; script.remove(); fail(new Error(name)); };
    document.head.append(script);
  });
  const OLD = [1, 3, 7, 14]; // the fixed days of plans made before v224, also used if the library did not arrive
  const MASTERED = 30;
  const plus = (day, n) => new Date(Date.parse(day + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  const between = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
  const sum = (text) => [...text].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7);

  /* The nearest coming exam of the subjects that have this topic, or null. */
  function examOf(revision, subjects, today) {
    return (subjects || []).filter((s) => s.date > today && (s.topics || []).some((t) => t.name === revision.name))
      .map((s) => s.date).sort()[0] || null;
  }
  /* A plan from before v224 knows only its step: the same reviews, played again. */
  function memoryOf(revision) {
    if (revision.memory) return revision.memory;
    const step = Math.min(revision.step || 0, 3);
    let memory = null, day = plus(revision.next, -OLD.slice(1, step + 1).reduce((a, b) => a + b, 0));
    for (let i = 1; i <= step; i++) { memory = window.NepsisFSRS.rate(memory, day, "good").memory; day = plus(day, OLD[i]); }
    return memory;
  }
  /* {days, next, memory, mastered} for one answer: "again", "hard" or "good". Changes nothing. */
  function answer(revision, grade, subjects, today) {
    if (grade === "hard") {
      // With an exam ahead both answers can meet the same limit: what was hard comes back in half the time.
      const well = Math.ceil(raw(revision, "good", subjects, today).days / 2), hard = raw(revision, grade, subjects, today);
      return hard.days > well ? { ...hard, days: well, next: plus(today, well) } : hard;
    }
    return raw(revision, grade, subjects, today);
  }
  function raw(revision, grade, subjects, today) {
    const step = grade === "again" ? 0 : Math.min((revision.step || 0) + 1, 3);
    let memory = null, days = grade === "good" ? OLD[step] : grade === "hard" ? 2 : 1;
    if (window.NepsisFSRS) ({ memory, days } = window.NepsisFSRS.rate(memoryOf(revision), today, grade));
    if (grade === "again") days = 1;
    const exam = examOf(revision, subjects, today);
    let mastered = false;
    if (exam) {
      const left = between(today, exam);
      if (left === 1) mastered = grade === "good";
      // The last look is one to five days before the exam, not every topic on the last evening.
      if (days >= left) days = Math.max(1, left - 1 - sum(revision.name) % Math.max(1, Math.min(5, Math.floor(left / 3))));
    } else mastered = grade === "good" && days > MASTERED;
    return { days, next: plus(today, days), memory, mastered, step };
  }
  function apply(revision, grade, subjects, today) {
    const { next, memory, mastered, step } = answer(revision, grade, subjects, today);
    Object.assign(revision, { next, mastered, step });
    if (memory) revision.memory = memory; else delete revision.memory;
    return revision;
  }

  /* What goes in the calendar: the next review of every topic and the exams still ahead. */
  function events(state, today, say) {
    const base = "https://nepsis.dev/", out = [];
    for (const r of state.revisions || []) if (!r.mastered) out.push({
      uid: "review-" + sum(r.name).toString(36) + "@nepsis.dev", day: r.next < today ? today : r.next,
      title: say("Επανάληψη", "Review") + ": " + r.name, url: base + "practice?growthStart=10#stage-10" });
    for (const s of state.subjects || []) if (s.date >= today) out.push({
      uid: "exam-" + sum(s.name).toString(36) + "@nepsis.dev", day: s.date,
      title: say("Εξέταση", "Exam") + ": " + s.name, url: base + "exams" });
    return out;
  }
  async function calendar(list) {
    await get("ics");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([window.NepsisCalendar.calendar(list)], { type: "text/calendar;charset=utf-8" }));
    link.download = "nepsis.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  }
  window.NepsisReview = { load: () => get("fsrs"), answer, apply, events, calendar };
})();
