// Render assets/brand/nepsis-timer-og.svg to a 1200×630 PNG.
// Uses the same Nunito and Literata files as the Windows timer, so the
// card does not depend on a network font. Re-run after editing the SVG:
//   node scripts/render-timer-og.mjs
import { spawn } from "node:child_process";
import { readFile, writeFile, mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const svgPath = join(root, "assets/brand/nepsis-timer-og.svg");
const pngPath = join(root, "assets/brand/nepsis-timer-og.png");
const fontDir = join(root, "desktop/ui/fonts");

const svg = await readFile(svgPath, "utf8");
const inline = svg.replace(/^\s*<\?xml[^>]*>\s*/i, "").replace(/<svg\b/, "<svg");
const dir = await mkdtemp(join(tmpdir(), "nepsis-og-"));
const htmlPath = join(dir, "card.html");

const html = `<!DOCTYPE html>
<html lang="el">
<head>
<meta charset="utf-8">
<style>
  @font-face {
    font-family: Nunito;
    src: url("file://${fontDir}/nunito.woff2") format("woff2");
    font-weight: 200 1000;
    font-style: normal;
    font-display: block;
  }
  @font-face {
    font-family: Literata;
    src: url("file://${fontDir}/literata-latin-italic.woff2") format("woff2");
    font-weight: 500;
    font-style: italic;
    font-display: block;
    unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2212;
  }
  @font-face {
    font-family: Literata;
    src: url("file://${fontDir}/literata-greek-italic.woff2") format("woff2");
    font-weight: 500;
    font-style: italic;
    font-display: block;
    unicode-range: U+0370-03FF, U+1F00-1FFF;
  }
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #FFFDF8; }
  svg { display: block; width: 1200px; height: 630px; }
</style>
</head>
<body>
${inline}
</body>
</html>`;

await writeFile(htmlPath, html);

const chrome = process.env.CHROME || "/usr/bin/google-chrome-stable";
const shot = join(dir, "card.png");
const profile = join(dir, "profile");
await new Promise((resolvePromise, reject) => {
  const child = spawn(chrome, [
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--hide-scrollbars",
    "--allow-file-access-from-files",
    "--force-device-scale-factor=1",
    "--default-background-color=FFFFFFFF",
    "--virtual-time-budget=4000",
    `--user-data-dir=${profile}`,
    "--window-size=1200,630",
    `--screenshot=${shot}`,
    htmlPath
  ], { stdio: ["ignore", "pipe", "pipe"] });
  let err = "";
  let settled = false;
  const finish = (error) => {
    if (settled) return;
    settled = true;
    clearInterval(poll);
    clearTimeout(limit);
    child.kill("SIGKILL");
    if (error) reject(error);
    else resolvePromise();
  };
  let lastSize = 0;
  const poll = setInterval(async () => {
    try {
      const info = await stat(shot);
      if (info.size > 1000 && info.size === lastSize) finish();
      lastSize = info.size;
    } catch { /* screenshot not written yet */ }
  }, 250);
  const limit = setTimeout(() => finish(new Error(`chrome did not write a screenshot\n${err}`)), 20000);
  child.stderr.on("data", (chunk) => { err += chunk; });
  child.on("error", (error) => finish(error));
  child.on("close", () => finish());
});

const png = await readFile(shot);
if (png.readUInt32BE(16) !== 1200 || png.readUInt32BE(20) !== 630) {
  throw new Error(`expected 1200x630, got ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`);
}
await writeFile(pngPath, png);
await rm(dir, { recursive: true, force: true });
console.log(`${pngPath} ${png.length} bytes`);
