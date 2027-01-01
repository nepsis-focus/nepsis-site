/* Logo B «Αναπνέει» + improved logo F install icon (Αλέξανδρος 01/01/2027).
   Home: large centred triple-knot, slow 14s turn + 4s breathe, reduced-motion
   still, small top logo unchanged. Install/favicon/apple icons: improved F. */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");

test("home hero carries the breathing logo, top logo stays small and still", () => {
  const html = read("index.html");
  assert.match(html, /class="hero-logo"/, "hero logo missing");
  assert.match(html, /hero-logo__spin/, "spin wrapper missing");
  assert.equal((html.match(/<circle cx=/g) || []).length >= 6, true, "triple knot circles missing");
  const css = read("assets/css/pages/home.css");
  assert.match(css, /hero-logo-spin 14s linear infinite/, "14s turn missing");
  assert.match(css, /hero-logo-breathe 4s ease-in-out infinite alternate/, "4s breathe missing");
  assert.match(css, /scale\(1\.045\)/, "breathe scale missing");
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.hero-logo__spin,\.hero-logo svg\{animation:none/, "reduced-motion still missing");
});

test("install, favicon and apple icons are the improved logo F", () => {
  for (const p of ["assets/brand/nepsis-mark.svg", "icons/icon-192.svg", "icons/icon-512.svg",
                   "icons/icon-512-maskable.svg", "icons/apple-touch-icon.svg"]) {
    assert.ok(existsSync(join(root, p)), `${p} missing`);
    assert.match(read(p), /data:image\/webp;base64,/, `${p} does not embed the improved logo`);
  }
  const manifest = JSON.parse(read("manifest.json"));
  const srcs = manifest.icons.map((i) => i.src);
  assert.ok(srcs.some((s) => s.includes("icon-192.svg")), "manifest 192 icon not improved logo");
  assert.ok(srcs.some((s) => s.includes("icon-512.svg")), "manifest 512 icon not improved logo");
  assert.ok(manifest.icons.some((i) => i.purpose === "maskable"), "manifest maskable icon missing");
  const html = read("index.html");
  assert.match(html, /rel="icon" href="assets\/brand\/nepsis-mark\.svg\?v=3"/, "favicon not improved logo");
  assert.match(html, /rel="apple-touch-icon" href="icons\/apple-touch-icon\.svg\?v=3"/, "apple icon not improved logo");
});
