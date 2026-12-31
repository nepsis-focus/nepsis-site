/* One design for the whole site (DESIGN.md): the same shell on every page, one stylesheet, our own fonts and
   objects, and an offline list that names only files that exist. */
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const here = (path) => existsSync(new URL(path, root));
const list = (dir) => readdirSync(new URL(dir, root)).filter((f) => f.endsWith(".html") && !f.startsWith("google"));
const REDIRECTS = ["students.html", "focus-rooms.html"];
const pages = [...list(".").filter((f) => !REDIRECTS.includes(f)), ...list("tips").map((f) => `tips/${f}`)];
const css = read("assets/css/nepsis.css");

test("header, menu, footer and scripts are the shared ones on every page", () => {
  execFileSync(process.execPath, [new URL("scripts/build-shell.mjs", root).pathname, "--check"], { stdio: "pipe" });
});

test("every function says what it is for: in the menu and at the top of its own page (v229)", () => {
  const menu = read("index.html").match(/<nav class="menu[\s\S]*?<\/nav>/)[0];
  const items = [...menu.matchAll(/<a href="([^"#]+)(#[^"]*)?"[^>]*>([\s\S]*?)<\/a>/g)];
  assert.ok(items.length >= 20, String(items.length));
  for (const [, href, part, inside] of items) {
    assert.match(inside, /<small data-el="[^"]+" data-en="[^"]+">/, `${href}: the menu does not say what it is for`);
    if (part) continue;
    const page = read(href.endsWith("/") ? `${href}index.html` : `${href}.html`);
    assert.match(page.slice(page.indexOf("<main")), /<h1[\s\S]*?<\/h1>\s*<p[^>]* data-el="[^"]+"/, `${href}: no sentence under the title`);
  }
});

test("every page loads the one stylesheet and at most one more of its own", () => {
  for (const page of pages) {
    const sheets = [...read(page).matchAll(/<link rel="stylesheet" href="([^"?]+)/g)].map((m) => m[1]);
    assert.ok(/assets\/css\/nepsis\.css$/.test(sheets[0]), `${page}: ${sheets}`);
    assert.ok(sheets.length <= 3, `${page}: ${sheets}`);
  }
});

test("the brand colours are kept", () => {
  for (const colour of ["#2B0D03", "#8F250C", "#BB4D00", "#FBBA72"]) assert.ok(css.toUpperCase().includes(colour), colour);
});

test("fonts come from the site itself, in Greek and Latin", () => {
  for (const name of ["zen-maru-black", "mplus-rounded-medium", "mplus-rounded-bold"]) for (const script of ["greek", "latin"]) assert.ok(here(`assets/fonts/${name}-${script}.woff2`));
  for (const page of pages) assert.doesNotMatch(read(page), /fonts\.(googleapis|gstatic)/, page);
});

test("every picture, object and font named in the CSS exists", () => {
  for (const file of ["nepsis.css", ...readdirSync(new URL("assets/css/pages/", root)).map((f) => `pages/${f}`)]) {
    for (const [, url] of read(`assets/css/${file}`).matchAll(/url\(["']?((?!data:|#|["'])[^"')]+)/g))
      assert.ok(existsSync(new URL(url.split(/[?#]/)[0], new URL(`assets/css/${file}`, root))), `${file}: ${url}`);
  }
});

test("the offline list names only files that exist and has what its pages load", () => {
  const self = { location: new URL("https://nepsis.dev/sw.js"), addEventListener() {} };
  const files = vm.runInNewContext(`${read("sw.js")};CORE_ASSETS`, { self, URL }).map((u) => new URL(u).pathname.slice(1));
  for (const file of files) assert.ok(["", file, `${file}.html`, `${file}index.html`].some((f) => f && here(f)) || file === "", file);
  assert.match(read("sw.js"), /nepsis-v\d+/);
  for (const page of ["practice", "focus-zone", "reset", "break", "library", "exams", "panellinies", "my-nepsis", "diary"]) {
    assert.ok(files.includes(page), page);
    for (const [, src] of read(`${page}.html`).matchAll(/<(?:script src|link rel="stylesheet" href)="(assets\/[^"?]+)/g)) assert.ok(files.includes(src), `${page} needs ${src} offline`);
  }
});

test("every string has its English next to its Greek", () => {
  for (const page of pages) for (const [tag] of read(page).matchAll(/<[a-z][a-z0-9]*(?:\s+[\w:-]+(?:="[^"]*"|='[^']*')?)*\s*\/?>/g))
    if (/\sdata-el=/.test(tag)) assert.match(tag, /\sdata-en=/, `${page}: ${tag.slice(0, 120)}`);
});

test("every quiet button shows that it was pressed", () => {
  const css = read("assets/css/nepsis.css"), rule = css.split("\n").find((line) => line.includes(":active:not(:disabled){translate:0 2px"));
  for (const name of [".btn-quiet", ".card-btn", ".pass-toggle", ".fz-ghost", ".fz-code-link", ".account", ".daily-card__btn", ".vi-entry", ".menu-toggle", ".nepsis-lang-btn", ".together-btn", ".notify-btn", "summary"]) assert.ok(rule.includes(name), name);
});

test("home counts down to the same exam dates as the page of the national exams", () => {
  const dates = [...new Set([...read("panellinies.html").matchAll(/data-date="([\d-]+)"/g)].map((m) => m[1]))].sort().join(" ");
  assert.equal(read("index.html").match(/data-dates="([^"]+)"/)[1], dates);
});

test("the countdown for school pages has the same dates, and brings nothing with it", () => {
  const page = read("panellinies.html"), widget = read("embed/panellinies.html");
  const official = (kinds) => [...new Set([...page.matchAll(/data-for="([^"]+)" data-date="([\d-]+)"/g)].filter((m) => kinds.test(m[1])).map((m) => m[2]))].sort();
  const own = (kind) => JSON.parse(widget.match(new RegExp(`${kind}:(\\[[^\\]]+\\])`))[1]);
  assert.deepEqual(own("gel"), official(/^[1-4 ]+$/));
  assert.deepEqual(own("epal"), official(/^epal/));
  assert.doesNotMatch(widget, /<script[^>]+src=|localStorage|sessionStorage|document\.cookie|fetch\(|<link rel="stylesheet"/);
  assert.match(read("_headers"), /^\/embed\/panellinies\n  ! Content-Security-Policy-Report-Only$/m);
});

test("3D and movement never hold a page back: only motion.js may ask for them, after the page is ready", () => {
  for (const page of pages) assert.doesNotMatch(read(page), /<script[^>]+vendor\//, page);
  assert.match(read("assets/js/motion.js"), /prefers-reduced-motion: reduce/);
  assert.match(read("assets/js/motion.js"), /saveData/);
});
