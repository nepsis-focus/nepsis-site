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
      // The error page is served under any address, so its own paths start from the root of nepsis.dev.
      if ((pageRel === "404.html" || pageRel === "offline.html") && target.startsWith("/")) {
        const file = join(repoRoot, target);
        if (!(await exists(file)) && !(await exists(`${file}.html`))) problems.push(`${pageRel}: missing target "${raw}"`);
        continue;
      }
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

test("«Το Διάλειμμα» has its games, three difficulties and one next step", async () => {
  const [html, js, page, practice, nav, sw] = await Promise.all([
    readFile(join(repoRoot, "break.html"), "utf8"),
    readFile(join(repoRoot, "assets/js/games.js"), "utf8"),
    readFile(join(repoRoot, "assets/js/pages/break.js"), "utf8"),
    readFile(join(repoRoot, "practice.html"), "utf8"),
    readFile(join(repoRoot, "more.html"), "utf8"),
    readFile(join(repoRoot, "sw.js"), "utf8")
  ]);
  for (const name of ["Μνήμη Καμάρας", "Λέξεις", "Χρώματα", "Κυνήγι Αριθμών", "Μοτίβα"]) {
    assert.match(js, new RegExp(name));
  }
  for (const label of ["Εύκολο", "Μεσαίο", "Δύσκολο"]) assert.match(html, new RegExp(label));
  // Difficulty buttons must translate too (EN page showed Greek labels, 2026-12-11).
  for (const pair of ['data-el="Εύκολο" data-en="Easy"', 'data-el="Μεσαίο" data-en="Medium"', 'data-el="Δύσκολο" data-en="Hard"', 'data-aria-en="Difficulty level"', 'data-en="All games"']) {
    assert.ok(html.includes(pair), `break.html missing ${pair}`);
  }
  assert.match(js, /const rounds = \[3, 5, 7\]\[difficulty\]/);
  assert.match(js, /const total = \[6, 8, 12\]\[difficulty\]/);
  assert.match(js, /const side = \[3, 4, 5\]\[difficulty\]/);
  // One main way on after a game (2026-12-27); the bot and the library stay in the menu.
  assert.match(page, /"Back to work"\), "practice", true/);
  assert.match(html, /t\.me\/nepsis_start_bot|href="coach"/);
  assert.match(html, /href="library"/);
  // The break of the timer brings the games by itself.
  assert.match(practice, /assets\/js\/games\.js[\s\S]*assets\/js\/break-time\.js/);
  assert.match(nav, /href="break"/);
  assert.match(sw, /'break'/);
});

test("domain nepsis.dev is canonical everywhere (v161)", async () => {
  const pages = await htmlFiles(repoRoot);
  for (const page of pages) {
    const html = await readFile(page, "utf8");
    // The only allowed old-host mention is the canonical redirect script
    // that sends old hosts to nepsis.dev (v165); links/canonical/OG stay clean.
    const withoutRedirect = html.replace(/<script data-nepsis-canonical-redirect>[\s\S]*?<\/script>/, "");
    assert.ok(!withoutRedirect.includes("nepsis-focus.github.io"),
      `${relative(repoRoot, page)}: old github.io URL remains`);
  }
  const sitemap = await readFile(join(repoRoot, "sitemap.xml"), "utf8");
  assert.ok(sitemap.includes("https://nepsis.dev/") && !sitemap.includes("github.io"));
  const robots = await readFile(join(repoRoot, "robots.txt"), "utf8");
  assert.ok(robots.includes("Sitemap: https://nepsis.dev/sitemap.xml"));
  const cfg = await readFile(join(repoRoot, "assets/js/site-config.js"), "utf8");
  assert.ok(cfg.includes('PUBLIC_HOST = "nepsis.dev"'));
  const proxy = await readFile(join(repoRoot, "cloudflare/student-api-proxy/src/index.js"), "utf8");
  assert.ok(proxy.includes('"https://nepsis.dev"') && proxy.includes('"https://www.nepsis.dev"'));
});
