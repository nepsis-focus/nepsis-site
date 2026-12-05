// Every visitor HTML page has a trailing-slash stub for GitHub Pages,
// Workers is told not to upload those stubs, and 404.html can map a
// trailing slash to the .html file when a stub is missing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function skipPage(name) {
  return name === "404.html" || /^google.+\.html$/i.test(name);
}

async function visitorPages() {
  const pages = [];
  for (const name of await readdir(repoRoot)) {
    if (name.endsWith(".html") && !skipPage(name)) pages.push(name);
  }
  for (const name of await readdir(join(repoRoot, "tips"))) {
    // tips/index.html is the GitHub Pages stub for /tips.html, not its own page.
    if (name.endsWith(".html") && name !== "index.html") pages.push("tips/" + name);
  }
  return pages.sort();
}

function stubPath(page) {
  return page.replace(/\.html$/, "") + "/index.html";
}

function ignoredByAssets(path, lines) {
  return lines.some((line) => {
    if (!line || line.startsWith("#")) return false;
    if (line === path) return true;
    const dir = line.endsWith("/") ? line : line + "/";
    return path.startsWith(dir);
  });
}

test("every visitor page has a relative trailing-slash stub", async () => {
  const pages = await visitorPages();
  assert.ok(pages.includes("desktop.html"));
  assert.ok(pages.includes("coach.html"));
  assert.ok(pages.includes("tips/no-mobile-internet.html"));
  const problems = [];
  for (const page of pages) {
    const file = page.split("/").pop();
    const href = "../" + file;
    const rel = stubPath(page);
    let html = "";
    try {
      html = await readFile(join(repoRoot, rel), "utf8");
    } catch {
      problems.push(rel + " is missing");
      continue;
    }
    if (!html.includes('content="noindex"')) problems.push(rel + " is missing noindex");
    if (!html.includes('rel="canonical" href="' + href + '"')) problems.push(rel + " canonical is not " + href);
    if (!html.includes('http-equiv="refresh" content="0; url=' + href + '"')) problems.push(rel + " is missing the meta refresh");
    if (!html.includes('location.replace("' + href + '" + location.search + location.hash)')) {
      problems.push(rel + " does not keep the query and hash");
    }
    if (!html.includes('href="' + href + '"')) problems.push(rel + " has no fallback link");
    if (/(?:href|src)="\//.test(html)) problems.push(rel + " uses a root-absolute URL");
  }
  assert.deepEqual(problems, []);
});

test("stubs are not listed in the sitemap", async () => {
  const sitemap = await readFile(join(repoRoot, "sitemap.xml"), "utf8");
  assert.doesNotMatch(sitemap, /index\.html/);
  const pages = await visitorPages();
  const problems = [];
  for (const page of pages) {
    if (page === "index.html") continue;
    const stem = page.replace(/\.html$/, "");
    if (sitemap.includes("/" + stem + "/")) problems.push(stem);
  }
  assert.deepEqual(problems, []);
});

test("Workers does not upload the stubs and keeps slash handling explicit", async () => {
  const ignore = await readFile(join(repoRoot, ".assetsignore"), "utf8");
  const lines = ignore.split(/\r?\n/);
  const pages = await visitorPages();
  const problems = [];
  for (const page of pages) {
    const rel = stubPath(page);
    if (!ignoredByAssets(rel, lines)) problems.push(rel + " is not in .assetsignore");
  }
  assert.deepEqual(problems, []);
  const wrangler = await readFile(join(repoRoot, "wrangler.toml"), "utf8");
  assert.match(wrangler, /html_handling\s*=\s*"auto-trailing-slash"/);
  assert.match(wrangler, /not_found_handling\s*=\s*"404-page"/);
  assert.match(ignore, /^desktop$/m);
  assert.match(ignore, /^\*\.md$/m);
});

test("Netlify redirects trailing slashes to the html file and hides the desktop README", async () => {
  const toml = await readFile(join(repoRoot, "netlify.toml"), "utf8");
  assert.match(toml, /pretty_urls\s*=\s*false/);
  assert.match(toml, /from = "\/desktop\/README\.md"/);
  assert.match(toml, /to = "\/desktop\.html"/);
  assert.match(toml, /from = "\/tips\/:slug\/"/);
  assert.match(toml, /to = "\/tips\/:slug\.html"/);
  assert.match(toml, /from = "\/:page\/"/);
  assert.match(toml, /to = "\/:page\.html"/);
  assert.match(toml, /force = true/);
});

test("GitHub Pages does not publish desktop/README.md as a site page", async () => {
  const config = await readFile(join(repoRoot, "_config.yml"), "utf8");
  assert.match(config, /enabled:\s*false/);
  assert.match(config, /desktop\/README\.md/);
});

test("404.html maps a trailing slash to the html page", async () => {
  const html = await readFile(join(repoRoot, "404.html"), "utf8");
  const match = html.match(/function trailingSlashTarget\(pathname, search, hash\) \{[\s\S]*?\n\}/);
  assert.ok(match, "trailingSlashTarget was not found in 404.html");
  const trailingSlashTarget = new Function(
    "pathname",
    "search",
    "hash",
    match[0] + "\nreturn trailingSlashTarget(pathname, search, hash);"
  );
  assert.equal(trailingSlashTarget("/coach/", "", ""), "/coach.html");
  assert.equal(trailingSlashTarget("/library/", "?q=1", "#saved"), "/library.html?q=1#saved");
  assert.equal(trailingSlashTarget("/nepsis-site/desktop/", "", "#top"), "/nepsis-site/desktop.html#top");
  assert.equal(trailingSlashTarget("/nepsis-site/community-rules/", "?x=1", ""), "/nepsis-site/community-rules.html?x=1");
  assert.equal(
    trailingSlashTarget("/nepsis-site/tips/no-mobile-internet/", "?a=1", "#b"),
    "/nepsis-site/tips/no-mobile-internet.html?a=1#b"
  );
  assert.equal(trailingSlashTarget("/tips/ai-in-studying/", "", ""), "/tips/ai-in-studying.html");
  assert.equal(trailingSlashTarget("/", "", ""), "");
  assert.equal(trailingSlashTarget("/nepsis-site/", "", ""), "");
  assert.equal(trailingSlashTarget("/coach", "", ""), "");
  assert.equal(trailingSlashTarget("/coach.html", "", ""), "");
  assert.equal(trailingSlashTarget("/assets/css/", "", ""), "");
  assert.equal(trailingSlashTarget("/desktop/ui/", "", ""), "");
  assert.equal(trailingSlashTarget("/desktop/README.md", "", ""), "");
  assert.match(html, /location\.replace\(target\)/);
});
