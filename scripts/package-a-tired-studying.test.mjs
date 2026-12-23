import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("package A: tired studying EL+EN, chooser nothing preselected, one primary", () => {
  const s = read("faq.html");
  assert.equal((s.match(/id="tired-studying"/g) || []).length, 1);
  for (const t of ["Μην διαβάσεις σαν ξεκούραστος.", "Don't study like you're rested.",
    "Χαμηλή", "Μέτρια", "Υψηλή", "Low", "Medium", "High",
    "Το μυαλό μου είναι fried", "My brain is fried",
    "Το μυαλό μου φεύγει συνέχεια", "My mind keeps wandering",
    "Άνοιξε την Εξάσκηση", "Open Practice", "Διάλεξε εσύ πόση ώρα", "You choose how long"])
    assert.ok(s.includes(t), "missing: " + t);
  assert.equal((s.match(/data-energy=/g) || []).length, 3, "3 energy choices");
  assert.equal((s.match(/aria-pressed="false"/g) || []).length, 3, "none preselected");
  assert.doesNotMatch(s.slice(s.indexOf('id="tired-studying"'), s.indexOf('class="faq-list"')), /is-selected|aria-pressed="true"|start=|Ξεκίνα \d|Start \d/, "no preselected energy/duration");
  assert.equal((s.match(/class="btn ts-cta"/g) || []).length, 1, "one primary");
  assert.match(s, /href="practice\.html#stageGrid"/);
  const js = read("assets/js/package-a.js");
  assert.match(js, /aria-pressed/);
  const exams = read("exams.html");
  assert.match(exams, /Κουρασμένος σήμερα;/);
  assert.match(exams, /href="faq\.html#tired-studying"/);
});

test("package A CSS: no borders/white boxes, tap targets, reduced motion", () => {
  const css = read("assets/css/brandy-night.css");
  const block = css.slice(css.indexOf("Package A tired studying"));
  assert.ok(block.length > 200);
  assert.doesNotMatch(block, /border:\s*[1-9]/);
  assert.doesNotMatch(block, /#fff\b|#ffffff|background:\s*white/i);
  assert.match(block, /min-height:88px/);
  assert.match(block, /min-height:44px/);
  assert.match(block, /prefers-reduced-motion/);
  assert.match(read("sw.js"), /nepsis-v193/);
});
