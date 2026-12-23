import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("whole-site v191: 13 distinct Blender scenes, one per function", () => {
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

test("whole-site v191: Comfortaa titles + Manrope body, Greek fonts", () => {
  const css = read("assets/css/whole-site-v191.css");
  assert.match(css, /font-family:Manrope/);
  assert.match(css, /font-family:Comfortaa/);
  for (const page of ["index.html","practice.html","library.html","premium.html","faq.html"]) {
    const s = read(page);
    assert.match(s, /family=Comfortaa/, page + " Comfortaa");
    assert.match(s, /family=Manrope/, page + " Manrope");
    assert.match(s, /whole-site-v191\.css\?v=191/, page + " css");
  }
});

test("whole-site v191: home hero is one unified background, no small piece", () => {
  const css = read("assets/css/whole-site-v191.css");
  assert.match(css, /html body\.home-page \.blender-hero\{pointer-events:none;position:absolute;inset:0/);
  assert.match(css, /object-fit:cover;object-position:68% center/);
  assert.match(css, /border-radius:0;box-shadow:none/);
  const idx = read("index.html");
  assert.match(idx, /scene-home\.svg/);
  assert.doesNotMatch(idx, /hero-mobile\.svg|hero-desktop\.svg/);
});

test("whole-site v191: pixels pop + hover, reduced-motion, no blocking", () => {
  const css = read("assets/css/whole-site-v191.css");
  assert.match(css, /\.ws-pixels\{[^}]*pointer-events:none/);
  assert.match(css, /@keyframes ws-pixel-pop/);
  assert.match(css, /hover:hover/);
  assert.match(css, /prefers-reduced-motion:reduce/);
  const js = read("assets/js/whole-site-v191.js");
  assert.match(js, /addPixels/);
});

test("whole-site v191: version markers bumped", () => {
  assert.match(read("sw.js"), /nepsis-v191/);
  assert.match(read("assets/js/v11.js"), /Nepsis v191/);
});
