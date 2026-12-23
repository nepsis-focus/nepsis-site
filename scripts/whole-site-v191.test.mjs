import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("whole-site v192: 13 distinct Blender scenes, one per function", () => {
  const names = ["home","practice","exams","library","break","ego","more",
    "premium","community","how","faq","article","popup"];
  const seen = new Set();
  for (const n of names) {
    const f = `assets/blender/scene-${n}.svg`;
    assert.ok(existsSync(new URL("../" + f, import.meta.url)), f + " exists");
    const s = read(f);
    assert.match(s, /data:image\/webp;base64,/, f + " embedded webp");
    assert.ok(!seen.has(s), f + " is not a repeat of another scene");
    seen.add(s);
  }
  const js = read("assets/js/whole-site-v191.js");
  for (const n of names.slice(1, 12)) assert.match(js, new RegExp(`"${n}"`), n + " mapped");
});

test("whole-site v192: Comfortaa titles + Manrope body, Greek fonts", () => {
  const css = read("assets/css/whole-site-v191.css");
  assert.match(css, /font-family:Manrope/);
  assert.match(css, /font-family:Comfortaa/);
  for (const page of ["index.html","practice.html","library.html","premium.html","faq.html"]) {
    const s = read(page);
    assert.match(s, /family=Comfortaa/, page + " Comfortaa");
    assert.match(s, /family=Manrope/, page + " Manrope");
    assert.match(s, /whole-site-v191\.css\?v=(19[2-9]|[2-9]\d\d)/, page + " css");
  }
});

test("whole-site v192: home hero is one unified background, no small piece", () => {
  const css = read("assets/css/whole-site-v191.css");
  assert.match(css, /\.blender-hero\{[^}]*position:absolute;inset:0/);
  assert.match(css, /object-fit:cover;object-position:68% center/);
  assert.match(css, /border-radius:0;box-shadow:none/);
  const idx = read("index.html");
  assert.match(idx, /scene-home\.svg/);
  assert.doesNotMatch(idx, /hero-mobile\.svg|hero-desktop\.svg/);
});

test("whole-site v192: pixels pop + hover, reduced-motion, no blocking", () => {
  const css = read("assets/css/whole-site-v191.css");
  assert.match(css, /\.ws-pixels\{[^}]*pointer-events:none/);
  assert.match(css, /@keyframes ws-pixel-pop/);
  assert.match(css, /hover:hover/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  const js = read("assets/js/whole-site-v191.js");
  assert.match(js, /addPixels/);
});

test("whole-site v192: version markers bumped", () => {
  assert.match(read("sw.js"), /nepsis-v(19[2-9]|[2-9]\d\d)/);
  assert.match(read("assets/js/v11.js"), /Nepsis v(19[2-9]|[2-9]\d\d)/);
});

test("whole-site v192: perf budget — mobile pixels 8, lazy scenes, 5 font weights", () => {
  const js = read("assets/js/whole-site-v191.js");
  assert.match(js, /window\.innerWidth <= 760 \? 8 : 12/, "8 pixels on mobile");
  assert.match(js, /img\.loading = "lazy"/, "scenes lazy");
  assert.match(js, /img\.fetchPriority = "low"/, "scenes low priority");
  for (const page of ["index.html","practice.html","library.html","premium.html","faq.html","contact.html"]) {
    const s = read(page);
    assert.match(s, /Comfortaa:wght@600;700&family=Manrope:wght@400;600;800/, page + " exactly 5 font weights");
    assert.doesNotMatch(s, /Comfortaa:wght@500|Manrope:wght@400;600;700/, page + " no extra font weights");
  }
});

test("whole-site v192: Motion B chooser + book pop-up survive the rebase", () => {
  const idx = read("index.html");
  assert.match(idx, /id="timeChooser" hidden/, "chooser starts hidden, nothing preselected");
  assert.doesNotMatch(idx, /time-choice[^>]*aria-pressed="true"|time-choice is-selected/, "no preselected duration");
  assert.match(idx, /class="notif-layer"/, "notifications one unified layer");
  assert.match(idx, /motion-phone-down\.js\?v=(19[2-9]|[2-9]\d\d)/, "Motion B script v192");
  for (const page of ["practice.html","library.html","premium.html"])
    assert.match(read(page), /book-popup\.js\?v=(19[2-9]|[2-9]\d\d)/, page + " book pop-up wiring v192");
  assert.match(read("assets/js/book-popup.js"), /scene-popup\.svg/, "pop-up cover uses its Blender scene");
  const wd = read("scripts/site-watchdog.mjs");
  for (const gate of ["motion-phone-down.test.mjs","book-popup-after-focus.test.mjs","whole-site-v191.test.mjs"])
    assert.ok(wd.includes(gate), "watchdog gate " + gate);
});
