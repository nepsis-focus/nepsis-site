/* Canonical-domain redirect guardrail (2026-12-20).
   Old live hosts must land on https://nepsis.dev (path/query/hash kept),
   so Google and old links/bookmarks/PWA stop showing the old domain.
   Branch previews, localhost and nepsis.dev itself must never redirect. */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import vm from "node:vm";

const root = new URL("..", import.meta.url).pathname;
const MARKER = "nepsis-canonical-redirect";

function htmlFiles(dir, prefix = "") {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const path = join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    if (statSync(path).isDirectory()) out.push(...htmlFiles(path, rel));
    else if (name.endsWith(".html")) out.push(rel);
  }
  return out;
}

function snippetOf(html) {
  const match = html.match(new RegExp(`<script data-${MARKER}>([\\s\\S]*?)</script>`));
  return match ? match[1] : null;
}

test("every page carries the early canonical redirect (except Google verification)", () => {
  const files = htmlFiles(root).filter((f) => !/^google[0-9a-f]+\.html$/.test(f));
  assert.ok(files.length > 50, `expected site pages, got ${files.length}`);
  let reference = null;
  for (const file of files) {
    const html = readFileSync(join(root, file), "utf8");
    const snippet = snippetOf(html);
    assert.ok(snippet, `${file} is missing the canonical redirect script`);
    if (reference === null) reference = snippet;
    assert.equal(snippet, reference, `${file} redirect script differs from the others`);
    const headEnd = html.indexOf("</head>");
    assert.ok(html.indexOf(MARKER) < headEnd, `${file} redirect must run inside <head>`);
  }
});

test("redirect mapping: old exact hosts -> nepsis.dev, previews/localhost untouched", () => {
  const html = readFileSync(join(root, "index.html"), "utf8");
  const snippet = snippetOf(html);
  assert.ok(snippet, "index.html is missing the canonical redirect script");

  function targetFor(url) {
    const u = new URL(url);
    let replaced = null;
    const sandbox = {
      location: {
        hostname: u.hostname,
        pathname: u.pathname,
        search: u.search,
        hash: u.hash,
        replace: (next) => { replaced = next; }
      }
    };
    vm.runInNewContext(snippet, sandbox);
    return replaced;
  }

  // Old hosts land on nepsis.dev, page/query/hash preserved.
  assert.equal(targetFor("https://nepsis-focus.github.io/nepsis-site/"), "https://nepsis.dev/");
  assert.equal(targetFor("https://nepsis-focus.github.io/nepsis-site"), "https://nepsis.dev/");
  assert.equal(
    targetFor("https://nepsis-focus.github.io/nepsis-site/practice.html?lang=en#top"),
    "https://nepsis.dev/practice.html?lang=en#top"
  );
  assert.equal(
    targetFor("https://nepsis-site.pages.dev/faq#reset-2"),
    "https://nepsis.dev/faq#reset-2"
  );
  assert.equal(
    targetFor("https://nepsis-site.nepsis-corp.workers.dev/library.html"),
    "https://nepsis.dev/library.html"
  );
  assert.equal(
    targetFor("https://www.nepsis.dev/practice?x=1"),
    "https://nepsis.dev/practice?x=1"
  );

  // Never redirect: canonical host, previews, localhost, other GitHub Pages projects.
  assert.equal(targetFor("https://nepsis.dev/practice"), null);
  assert.equal(targetFor("https://feature-x.nepsis-site.pages.dev/practice"), null);
  assert.equal(targetFor("https://feature-x-nepsis-site.nepsis-corp.workers.dev/"), null);
  assert.equal(targetFor("http://127.0.0.1:4173/practice.html"), null);
  assert.equal(targetFor("http://localhost:4173/"), null);
  assert.equal(targetFor("https://nepsis-focus.github.io/other-project/"), null);
});
