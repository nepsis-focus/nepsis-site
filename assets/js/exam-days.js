/* How many days are left until the national exams, in words and on the wooden cubes. The home page and the exams page
   say the same thing because both ask here. */
(() => {
  "use strict";
  const lang = () => document.documentElement.lang;
  const say = (el, en) => (lang() === "el" ? el : window.NepsisI18n ? window.NepsisI18n.t(en) : en);
  const days = (date) => { const now = new Date(); now.setHours(0, 0, 0, 0); return Math.round((new Date(date + "T00:00:00") - now) / 86400000); };
  const day = (date) => new Date(date + "T00:00:00").toLocaleDateString(lang() === "el" ? "el-GR" : lang() === "en" ? "en-GB" : lang(), { weekday: "long", day: "numeric", month: "long" });
  const left = (date) => { const n = days(date); return n < 0 ? say("πέρασε", "passed") : n === 0 ? say("σήμερα", "today") : n === 1 ? say("αύριο", "tomorrow") : say("σε {n} ημέρες", "in {n} days").replace("{n}", n); };

  /* The first exam that is not over, or undefined when all of them are. */
  const next = (dates) => [...dates].sort().find((date) => days(date) >= 0);
  function line(dates) {
    const date = next(dates);
    return !date ? say("Οι εξετάσεις του 2027 τελείωσαν.", "The 2027 exams are over.")
      : (date === [...dates].sort()[0] ? say("Πρώτη εξέταση", "First exam") : say("Επόμενη εξέταση", "Next exam")) + ": " + day(date) + ", " + left(date) + ".";
  }
  /* Three digits, one on each cube of the still picture. */
  const digits = (date) => String(days(date)).padStart(3, "0").slice(-3);
  function cubes(host, text) {
    host.querySelectorAll("i").forEach((face) => face.remove());
    [...text].forEach((digit, place) => {
      const face = document.createElement("i");
      face.style.cssText = "--place:" + place + ";--digit:" + digit;
      host.append(face);
    });
  }
  window.NepsisExamDays = { say, days, day, left, next, line, digits, cubes };
})();
