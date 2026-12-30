/* The rules of the exam planner around ts-fsrs and ics, on the same files the site serves. No browser needed. */
import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../assets/js/" + path, import.meta.url), "utf8");
function site({ library = true } = {}) {
  const window = {};
  const box = vm.createContext({ window, URL, Date, console, TextEncoder, crypto: globalThis.crypto, document: { currentScript: { src: "https://nepsis.dev/assets/js/smart-review.js?v=1" } } });
  if (library) vm.runInContext(read("vendor/fsrs.min.js") + ";window.NepsisFSRS=NepsisFSRS", box);
  vm.runInContext(read("vendor/ics.min.js") + ";window.NepsisCalendar=NepsisCalendar", box);
  vm.runInContext(read("smart-review.js"), box);
  return window;
}
const { NepsisReview: review, NepsisCalendar } = site();
const plus = (day, n) => new Date(Date.parse(day + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const topic = (more) => ({ name: "Μίτωση", next: "2027-01-02", step: 0, mastered: false, ...more });
const subject = (date) => [{ name: "Βιολογία", date, topics: [{ name: "Μίτωση" }] }];
const walk = (r, grades, subjects = [], day = r.next) => grades.map((grade) => {
  const { days } = review.answer(r, grade, subjects, day);
  review.apply(r, grade, subjects, day);
  assert.equal(r.next, plus(day, days));
  day = r.next;
  return days;
});

test("what is remembered comes back later, what is not comes back tomorrow", () => {
  assert.deepEqual(walk(topic(), ["good", "good"]), [3, 14]);
  const slow = walk(topic(), ["again", "again", "good"]);
  assert.deepEqual(slow.slice(0, 2), [1, 1]);
  assert.ok(slow[2] < 14);
  const { days: hard } = review.answer(topic(), "hard", [], "2027-01-02");
  assert.ok(hard > 1 && hard < 3);
});
test("without an exam a topic rests when it can wait more than a month", () => {
  const r = topic();
  walk(r, ["good", "good", "good"]);
  assert.equal(r.mastered, true);
});
test("with an exam date every review is before the exam", () => {
  for (let left = 2; left < 90; left++) {
    const today = "2027-01-02", exam = plus(today, left), r = topic();
    let day = today;
    for (let i = 0; i < 40 && day < exam && !r.mastered; i++) {
      review.apply(r, i % 4 === 2 ? "hard" : "good", subject(exam), day);
      assert.ok(r.mastered || r.next < exam || day === plus(exam, -1), `${left} days: ${r.next} for ${exam}`);
      assert.ok(r.next > day);
      day = r.next;
    }
  }
});
test("near an exam, what was hard still comes back sooner than what went well", () => {
  const old = topic({ step: 2 }), all = subject("2027-01-26");
  const [again, hard, good] = ["again", "hard", "good"].map((g) => review.answer(old, g, all, "2027-01-02").days);
  assert.ok(again === 1 && hard < good && hard > again, [again, hard, good].join());
});
test("last looks of many topics do not all fall on the last evening", () => {
  const names = [..."ΑΒΓΔΕΖΗΘΙΚ"].map((c) => "Κεφάλαιο " + c), exam = "2027-01-14";
  const all = [{ name: "Χ", date: exam, topics: names.map((name) => ({ name })) }];
  const days = names.map((name) => review.apply(topic({ name, step: 1, memory: { s: 200, d: 2, state: 2, reps: 4, lapses: 0, last: "2026-12-20" } }), "good", all, "2027-01-02").next);
  assert.ok(new Set(days).size >= 3, days.join());
});
test("a plan made before v225 keeps its place", () => {
  const old = topic({ step: 2, next: "2027-01-12" }), fresh = topic();
  const a = review.answer(old, "good", [], "2027-01-12").days, b = review.answer(fresh, "good", [], "2027-01-12").days;
  assert.ok(a > b, `${a} after two reviews, ${b} after none`);
});
test("without the library the old days still work", () => {
  const { NepsisReview: plain } = site({ library: false }), r = topic();
  const days = ["good", "good", "again"].map((g) => { const n = plain.answer(r, g, [], r.next).days; plain.apply(r, g, [], r.next); return n; });
  assert.deepEqual(days, [3, 7, 1]);
});
test("the calendar file: whole days, a link to the timer, the same id every time", () => {
  const state = { revisions: [topic(), topic({ name: "Έτοιμο", mastered: true })], subjects: [...subject("2027-02-15"), { name: "Παλιό", date: "2026-01-01", topics: [] }] };
  const list = review.events(state, "2027-01-05", (el) => el);
  assert.equal(list.length, 2);
  const file = NepsisCalendar.calendar(list), lines = file.replace(/\r\n[\t ]/g, "");
  assert.match(lines, /DTSTART;VALUE=DATE:20270105/); // a review that waited goes to today
  assert.match(lines, /DTSTART;VALUE=DATE:20270215/);
  assert.match(lines, /SUMMARY:Επανάληψη: Μίτωση/);
  assert.match(lines, /URL:https:\/\/nepsis\.dev\/practice\?growthStart=10#stage-10/);
  assert.equal(review.events(state, "2027-01-09", (el) => el)[0].uid, list[0].uid);
});
