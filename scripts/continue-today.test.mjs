// P1 «Σήμερα / Συνέχισε από εκεί που σταμάτησες»: the homepage card and the
// end-of-session next-step prompt share one device-local, identity-scoped record.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [indexHtml, homeJs, practiceJs] = await Promise.all([
  read("index.html"), read("assets/js/pages/home.js"), read("assets/js/pages/practice-1.js")
]);

test("home keeps one quiet line for the next step, hidden until there is one", () => {
  assert.match(indexHtml, /id="homeCue"[^>]*hidden/);
});

test("home reads only the active identity's record and shows it as text", () => {
  assert.match(homeJs, /nepsis-continue:user:\$\{activeUserId\}/);
  assert.match(homeJs, /"nepsis-continue:guest"/);
  assert.match(homeJs, /cueText\.textContent/);
  assert.doesNotMatch(homeJs, /innerHTML/);
});

test("practice saves the finished session and asks for the next step", () => {
  assert.match(practiceJs, /saveContinueRecord\(state, ""\)/);
  assert.match(practiceJs, /"nepsis-continue:user:" \+ sbUser\.id/);
  assert.match(practiceJs, /"nepsis-continue:guest"/);
  assert.match(practiceJs, /Ποιο είναι το επόμενο βήμα;/);
  assert.match(practiceJs, /data-next-step-input[^>]*maxlength="160"/);
  assert.match(practiceJs, /saveContinueRecord\(state, next\)/);
});
