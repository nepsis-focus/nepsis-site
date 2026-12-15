import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const students = readFileSync("islands/src/StudentsPage.jsx", "utf8");
const dial = readFileSync("islands/src/Dial.jsx", "utf8");
const css = readFileSync("islands/src/islands.css", "utf8");
const sw = readFileSync("sw.js", "utf8");

// 1. Saved plan survives reload: step/selected initialise from savedPlan.
assert.match(students, /savedPlan \? savedPlan\.items\.map/);
assert.match(students, /savedPlan \? savedPlan\.items\.length \+ 2 : 0/);
// 2. Negative / zero ECTS never stored.
assert.match(students, /Number\.isFinite\(n\) && n > 0 \? n : null/);
assert.doesNotMatch(students, /ects: Number\(newEcts\) \|\| null/);
// 3. Past exam date: honest UI text, no per-day hours for a passed exam.
assert.match(students, /η εξέταση πέρασε/);
assert.match(students, /days != null && days < 0 \? null/);
// 4. Dial accumulates fractional minutes instead of rounding each move away.
assert.match(dial, /fracRef\.current \+=/);
assert.match(dial, /Math\.trunc\(fracRef\.current\)/);
// 5. Dial max consistent with custom-stage 720' limit.
assert.match(dial, /max = 720/);
assert.match(students, /<Dial[^>]*max=\{720\}/);
// 6. students.html in offline precache.
assert.match(sw, /asset\('students\.html'\)/);
// 7. Long course names wrap instead of overflowing.
assert.match(css, /\.uni-course span\{[^}]*overflow-wrap:break-word/);
assert.match(css, /\.uni-plan-item h3\{[^}]*overflow-wrap:break-word/);
// 8. done/readiness persist in localStorage.
assert.match(students, /nepsis-study-plan-progress/);
assert.match(students, /localStorage\.setItem\(PROGRESS_KEY/);
// 9. deleteData asks for confirmation first.
assert.match(students, /window\.confirm\(/);
// 10. totalPerDay is hours/day; undated courses flagged as not counted.
assert.match(students, /partialPerDay/);
// 11. Dial exposes aria-valuemax.
assert.match(dial, /aria-valuemax=\{max\}/);
// Cache bumped so phones get the fix.
assert.match(sw, /nepsis-v115/);

console.log("students-review-fixes: all assertions passed");

// Live-only bug: consent panel (production hosts only, absent on preview)
// covered timer buttons. Panel passes taps through except its own controls.
const analytics = readFileSync("assets/js/analytics.js", "utf8");
assert.match(analytics, /\.nepsis-consent-panel\{position:fixed;z-index:30;pointer-events:none;/);
assert.match(analytics, /\.nepsis-consent-actions button,\.nepsis-consent-actions a,[^}]*pointer-events:auto;/);
console.log("live consent overlay: pass-through ok");
