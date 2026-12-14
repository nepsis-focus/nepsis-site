// Static audit of local links and asset paths in every HTML page.
// Fails when a relative link/asset points to a file that is not in the repository,
// or when a root-absolute path (/page.html) is used, because the site is served from
// the project path /nepsis-site/ on GitHub Pages and root-absolute paths break there.
import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, join, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = /^(https?:|\/\/|mailto:|tel:|data:|javascript:|#|$)/i;

async function htmlFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await htmlFiles(full)));
    else if (entry.name.endsWith(".html")) files.push(full);
  }
  return files;
}

async function exists(path) {
  try { await stat(path); return true; } catch { return false; }
}

test("every relative link and asset in the HTML pages resolves to a repository file", async () => {
  const problems = [];
  const pages = await htmlFiles(repoRoot);
  for (const page of pages) {
    // Inline script bodies are JavaScript, not markup, so they are not scanned.
    const html = (await readFile(page, "utf8")).replace(/<script[\s\S]*?<\/script>/gi, "");
    const pageRel = relative(repoRoot, page);
    for (const match of html.matchAll(/\b(?:href|src)="([^"]*)"/g)) {
      const raw = match[1].trim();
      if (SKIP.test(raw)) continue;
      const target = raw.split(/[?#]/)[0];
      if (target.startsWith("/")) {
        problems.push(`${pageRel}: root-absolute path "${raw}" (use a relative path)`);
        continue;
      }
      let path = resolve(dirname(page), decodeURI(target));
      if (target.endsWith("/")) path = join(path, "index.html");
      if (!(await exists(path))) problems.push(`${pageRel}: missing target "${raw}"`);
    }
  }
  assert.equal(problems.length, 0, "Broken or root-absolute links:\n" + problems.join("\n"));
});

test("«Το Διάλειμμα» has five games, three difficulties and next steps", async () => {
  const [html, js, nav, sw] = await Promise.all([
    readFile(join(repoRoot, "break.html"), "utf8"),
    readFile(join(repoRoot, "assets/js/pages/break.js"), "utf8"),
    readFile(join(repoRoot, "assets/js/site-navigation.js"), "utf8"),
    readFile(join(repoRoot, "sw.js"), "utf8")
  ]);
  for (const name of ["Μνήμη Καμάρας", "Λέξεις", "Χρώματα", "Κυνήγι Αριθμών", "Μοτίβα"]) {
    assert.match(js, new RegExp(name));
  }
  for (const label of ["Εύκολο", "Μεσαίο", "Δύσκολο"]) assert.match(html, new RegExp(label));
  // Difficulty buttons must translate too (EN page showed Greek labels, 2026-12-11).
  for (const pair of ['data-el="Εύκολο" data-en="Easy"', 'data-el="Μεσαίο" data-en="Medium"', 'data-el="Δύσκολο" data-en="Hard"', 'data-aria-en="Difficulty level"', 'data-en="← All games"']) {
    assert.ok(html.includes(pair), `break.html missing ${pair}`);
  }
  assert.match(js, /const rounds = \[3, 5, 7\]\[difficulty\]/);
  assert.match(js, /const total = \[6, 8, 12\]\[difficulty\]/);
  assert.match(js, /const side = \[3, 4, 5\]\[difficulty\]/);
  assert.equal((js.match(/quiz\(sets\[difficulty\]\)/g) || []).length, 2);
  assert.match(js, /"practice\.html", true/);
  assert.match(js, /"AI Coach", "coach\.html", false/);
  assert.match(js, /"library\.html", false/);
  assert.match(nav, /\["break\.html", "Το Διάλειμμα", "The Break"\]/);
  assert.match(sw, /asset\('break\.html'\)/);
});

test("practice ambient panel is not forced into page flow on mobile", async () => {
  const nav = await readFile(join(repoRoot, "assets/css/nav-polish.css"), "utf8");
  assert.match(nav, /html body:not\(\.practice-page\) \.nepsis-ambient/);
  assert.doesNotMatch(nav, /html body \.nepsis-ambient \{\s*position: relative !important;/);
});

test("no missing-glyph icons; Progress follows page language (2026-12-14)", async () => {
  const [i18n, mine, mineJs, v11] = await Promise.all([
    readFile(join(repoRoot, "assets/js/i18n.js"), "utf8"),
    readFile(join(repoRoot, "my-nepsis.html"), "utf8"),
    readFile(join(repoRoot, "assets/js/pages/my-nepsis-1.js"), "utf8"),
    readFile(join(repoRoot, "assets/css/v11.css"), "utf8")
  ]);
  // ⌄ (U+2304) rendered as ▯ in the site font; chevron/check are SVG now.
  assert.ok(!i18n.includes("\\u2304"), "i18n.js still uses U+2304 chevron glyph");
  assert.match(i18n, /nepsis-lang-chevron/);
  assert.match(i18n, /nepsis-lang-check/);
  for (const glyph of ["◌", "↗", "◷", "✦"]) {
    assert.ok(!mine.includes(`stat-icon" aria-hidden="true">${glyph}<`), `my-nepsis.html still uses ${glyph} stat glyph`);
  }
  assert.equal((mine.match(/class="stat-icon" aria-hidden="true"><svg/g) || []).length, 4);
  assert.ok(!mine.includes("<span>◉ <span"), "my-nepsis.html still uses ◉ legend glyph");
  assert.match(mine, /auth-signed-mark" aria-hidden="true"><svg/);
  // Weekday initials stayed Greek in EN because lang defaulted to "el".
  assert.match(mineJs, /lang=\(document\.documentElement\.lang==="el"\?"el":"en"\)/);
  assert.match(v11, /body\.v11 footer :is\(\.wordmark,\.logo\)\{color:#F7F3E6!important\}/);
});
