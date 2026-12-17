import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/* Design system direction 1 (2026-12-14): one tokens file, Nunito only,
   Lucide only, one card radius, 3 shadows, one motion language. */
const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");

const tokens = read("assets/css/tokens.css");
for (const hex of ["#FBBA72", "#CA5310", "#BB4D00", "#8F250C"]) {
  assert.ok(tokens.includes(hex), `tokens.css missing palette ${hex}`);
}
for (const name of ["--ds-font-sans", "--ds-radius-card: 24px", "--ds-radius-pill",
  "--ds-shadow-sm", "--ds-shadow-md", "--ds-shadow-lg",
  "--ds-duration-fast: 180ms", "--ds-duration-base: 280ms",
  "--ds-duration-slow: 450ms", "--ds-ease", "--primary", "--ring"]) {
  assert.ok(tokens.includes(name), `tokens.css missing ${name}`);
}
assert.match(tokens, /--ds-font-sans: Nunito/);

function walk(dir, ext) {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const p = join(dir, name);
    return statSync(join(root, p)).isDirectory() ? walk(p, ext)
      : p.endsWith(ext) ? [p] : [];
  });
}

const cssFiles = [...walk("assets/css", ".css"), ...walk("islands/src", ".css")]
  .filter((p) => p !== "assets/css/islands.css" && p !== "assets/css/tokens.css");
for (const file of cssFiles) {
  const css = read(file);
  assert.ok(!/Literata|Manrope|Comfortaa/.test(css), `${file} uses a non-Nunito font`);
  assert.ok(!/\.var\(--ds/.test(css), `${file} has broken .var(--ds…)`);
  assert.ok(!/var\(--[a-z-]*var\(--ds/.test(css), `${file} has nested var(--ds…)`);
  for (const m of css.matchAll(/font-family\s*:\s*([^;}]+)/g)) {
    assert.ok(/var\(--ds-font|inherit/.test(m[1]),
      `${file} font-family not from tokens: ${m[1].trim()}`);
  }
}

const pkg = JSON.parse(read("package.json"));
assert.ok(pkg.dependencies["lucide-react"], "lucide-react missing");
assert.ok(pkg.dependencies["@radix-ui/react-slot"], "Radix Slot missing");
assert.ok(!JSON.stringify(pkg).includes("hugeicons"), "HugeIcons still in package.json");

for (const file of walk("islands/src", ".jsx")) {
  assert.ok(!read(file).includes("hugeicons"), `${file} still uses HugeIcons`);
}
for (const page of ["index.html", "practice.html", "students.html", "card.html", "premium.html"]) {
  const html = read(page);
  assert.ok(html.includes("assets/css/tokens.css"), `${page} does not load tokens.css`);
  assert.ok(!/family=(Literata|Manrope)/.test(html), `${page} loads a second font`);
}
assert.match(read("sw.js"), /nepsis-v140/);
console.log("design-system.test.mjs: OK");
