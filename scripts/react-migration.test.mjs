import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("React island bundle remains loaded on all public root pages", async () => {
  const files = (await readdir(new URL(".", root))).filter((name) => name.endsWith(".html"));
  const failures = [];
  for (const file of files) {
    if (file === "google10c8a8f5b89c30d9.html" || file === "focus-zone.html") continue; // focus-zone: camera page, no islands by design
    const html = await read(file);
    if (!html.includes("assets/js/islands.js")) failures.push(file);
  }
  assert.deepEqual(failures, []);
});

test("the remaining static pages are mounted through a React island", async () => {
  const [main, staticPage, library, myNepsis, exams, reset] = await Promise.all([
    read("islands/src/main.jsx"),
    read("islands/src/StaticPage.jsx"),
    read("library.html"),
    read("my-nepsis.html"),
    read("exams.html"),
    read("reset.html"),
  ]);
  assert.ok(main.includes("mountRemainingStaticPages"));
  assert.ok(staticPage.includes("dangerouslySetInnerHTML"));
  assert.ok(library.includes('id="nepsisStatic"') === false);
  assert.ok(myNepsis.includes("assets/js/pages/my-nepsis-1.js"));
  assert.ok(exams.includes("assets/js/pages/exams-1.js"));
  assert.ok(reset.includes("assets/js/pages/reset-1.js"));
});
