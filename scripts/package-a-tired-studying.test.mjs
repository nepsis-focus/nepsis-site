import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

/* Package A guardrail (v193, after whole-site v192).
   Scoped to the #tired-studying section so whole-site / book pop-up /
   Motion B markup elsewhere on the page can never false-fail this gate. */
test("package A: tired studying EL+EN, chooser nothing preselected, one primary", () => {
  const s = read("faq.html");
  assert.equal((s.match(/id="tired-studying"/g) || []).length, 1, "one section");
  const start = s.indexOf('id="tired-studying"');
  const end = Math.min(...['class="faq-list"','id="phone-down-ritual"'].map(x=>s.indexOf(x,start)).filter(x=>x>start));
  assert.ok(start > 0 && end > start, "section before faq-list");
  const sec = s.slice(start, end);
  for (const t of ["Μην διαβάσεις σαν ξεκούραστος.", "Don't study like you're rested.",
    "Χαμηλή", "Μέτρια", "Υψηλή", "Low", "Medium", "High",
    "Το μυαλό μου είναι καμένο", "My brain is fried",
    "Το μυαλό μου φεύγει συνέχεια", "My mind keeps wandering",
    "Διάλεξε εσύ πόση ώρα", "You choose how long"])
    assert.ok(sec.includes(t), "missing: " + t);
  assert.equal((sec.match(/data-energy=/g) || []).length, 3, "3 energy choices");
  assert.equal((sec.match(/data-energy-panel=/g) || []).length, 3, "3 result panels");
  assert.equal((sec.match(/ hidden>/g) || []).length, 3, "panels hidden until chosen");
  assert.equal((sec.match(/aria-pressed="false"/g) || []).length, 3, "none preselected");
  assert.doesNotMatch(sec, /is-selected|aria-pressed="true"|start=|Ξεκίνα \d|Start \d/,
    "no preselected energy/duration");
  /* Daily pair 6 (2026-12-24): no repeated start CTA in guides;
     the FAQ has exactly one «Ξεκίνα» at the end, no preset time. */
  assert.equal((sec.match(/class="btn ts-cta"/g) || []).length, 0, "no repeated primary in section");
  assert.equal((s.match(/class="btn faq-start-cta"/g) || []).length, 1, "one FAQ start CTA");
  assert.match(s, /assets\/js\/package-a\.js\?v=(19[3-9]|[2-9]\d\d)/, "chooser script cache-bumped");
  const js = read("assets/js/package-a.js");
  assert.match(js, /aria-pressed/);
  assert.match(js, /closest\("#tired-studying \[data-energy\]"\)/, "delegated, scoped to section");
  const exams = read("exams.html");
  assert.equal((exams.match(/ts-exams-card/g) || []).length, 1, "one quiet Exams card");
  assert.match(exams, /Κουρασμένος σήμερα;/);
  assert.match(exams, /href="faq#tired-studying"/);
  const card = exams.slice(exams.indexOf("ts-exams-card"), exams.indexOf("planner-grid"));
  assert.doesNotMatch(card, /btn primary|Ξεκίνα \d|Start \d/, "Exams card stays quiet, no duration");
});

test("package A CSS/cache/footer: no borders/white boxes, tap targets, v193", () => {
  const css = read("assets/css/brandy-night.css");
  const at = css.indexOf("Package A tired studying");
  assert.ok(at > 0, "package A CSS block present");
  const block = css.slice(at, at + 4000);
  assert.doesNotMatch(block, /border:\s*[1-9]/);
  assert.doesNotMatch(block, /#fff\b|#ffffff|background:\s*white/i);
  assert.match(block, /min-height:88px/);
  assert.match(block, /min-height:44px/);
  assert.match(block, /focus-visible/);
  assert.match(block, /prefers-reduced-motion/);
  assert.match(read("sw.js"), /nepsis-v(19[3-9]|[2-9]\d\d)/);
  assert.match(read("sw.js"), /assets\/js\/package-a\.js/, "chooser in SW core assets");
  assert.match(read("assets/js/v11.js"), /Nepsis v(19[3-9]|[2-9]\d\d)/, "footer version");
  assert.match(read("scripts/site-watchdog.mjs"), /package-a-tired-studying\.test\.mjs/,
    "gate registered in watchdog");
});
