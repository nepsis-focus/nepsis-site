// P1 «Σήμερα / Συνέχισε από εκεί που σταμάτησες»: the homepage card and the
// end-of-session next-step prompt share one device-local, identity-scoped record.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [indexHtml, indexJs, practiceJs, css, sw] = await Promise.all([
  read("index.html"),
  read("assets/js/pages/index-1.js"),
  read("assets/js/pages/practice-1.js"),
  read("assets/css/calm-sage.css"),
  read("sw.js")
]);

test("homepage has a hidden-by-default continue card with one start button", () => {
  assert.match(indexHtml, /id="continueToday" hidden/);
  assert.match(indexHtml, /Συνέχισε από εκεί που σταμάτησες/);
  assert.match(indexHtml, /id="continueLast"/);
  assert.match(indexHtml, /id="continueNext"[^>]*hidden/);
  assert.match(indexHtml, /wh-continue__cta" href="practice\.html#stageGrid"/);
});

test("homepage reads only the active identity's continue record", () => {
  assert.match(indexJs, /nepsis-continue:user:\$\{activeUserId\}/);
  assert.match(indexJs, /"nepsis-continue:guest"/);
  assert.doesNotMatch(indexJs, /localStorage\.length[\s\S]{0,200}nepsis-continue/);
  // User-written next step / intention are rendered as text, never markup.
  assert.match(indexJs, /nextNode\.textContent/);
  assert.match(indexJs, /lastNode\.textContent/);
});

test("practice saves the finished session and asks for the next step", () => {
  assert.match(practiceJs, /saveContinueRecord\(state, ""\)/);
  assert.match(practiceJs, /"nepsis-continue:user:" \+ sbUser\.id/);
  assert.match(practiceJs, /"nepsis-continue:guest"/);
  assert.match(practiceJs, /Ποιο είναι το επόμενο βήμα;/);
  assert.match(practiceJs, /data-next-step-input[^>]*maxlength="160"/);
  assert.match(practiceJs, /saveContinueRecord\(state, next\)/);
});

test("card and prompt are styled and the cache version moved", () => {
  assert.match(css, /\.wh-continue__card/);
  assert.match(css, /\.next-step-prompt/);
  assert.match(sw, /nepsis-v55/);
});
