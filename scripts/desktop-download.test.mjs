// The website download stays on one filename, and a desktop-v* tag is what publishes it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFile(join(root, path), "utf8");
const DOWNLOAD = "https://github.com/nepsis-focus/nepsis-site/releases/latest/download/NepsisTimer-setup.exe";

test("the Windows page links to the stable setup filename", async () => {
  const page = await read("desktop.html");
  assert.match(page, new RegExp(`href="${DOWNLOAD.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
  assert.match(page, /data-el="Κατέβασε για Windows"/);
  assert.match(page, /data-en="Download for Windows"/);
  assert.doesNotMatch(page, /€|\$\d|whop\.com/i);
});

test("the Windows page has its own share image", async () => {
  const page = await read("desktop.html");
  const image = "https://nepsis-focus.github.io/nepsis-site/assets/brand/nepsis-timer-og.png?v=1";
  assert.match(page, /rel="canonical" href="https:\/\/nepsis-focus\.github\.io\/nepsis-site\/desktop\.html"/);
  assert.match(page, /property="og:title" content="Nepsis · Χρονόμετρο για Windows"/);
  assert.match(page, /property="og:description" content="Δωρεάν χρονόμετρο για Windows\. Μένει στη γραμμή εργασιών, χωρίς λογαριασμό και χωρίς δεδομένα που φεύγουν από τον υπολογιστή\."/);
  assert.match(page, /property="og:url" content="https:\/\/nepsis-focus\.github\.io\/nepsis-site\/desktop\.html"/);
  assert.match(page, new RegExp(`property="og:image" content="${image.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
  assert.match(page, /property="og:image:width" content="1200"/);
  assert.match(page, /property="og:image:height" content="630"/);
  assert.match(page, /name="twitter:card" content="summary_large_image"/);
  assert.match(page, new RegExp(`name="twitter:image" content="${image.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
  const png = await readFile(join(root, "assets/brand/nepsis-timer-og.png"));
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  assert.ok(png.length < 300 * 1024, `share image is ${png.length} bytes`);
  const svg = await read("assets/brand/nepsis-timer-og.svg");
  assert.match(svg, /Ένα ήσυχο χρονόμετρο/);
  assert.match(svg, /A quiet timer, in the taskbar/);
});

test("a desktop-v tag publishes the stable installer names", async () => {
  const build = await read(".github/workflows/desktop-windows.yml");
  const release = await read(".github/workflows/desktop-release.yml");
  assert.match(build, /NepsisTimer-setup\.exe/);
  assert.match(build, /NepsisTimer\.msi/);
  assert.match(build, /NepsisTimer-portable\.exe/);
  assert.match(release, /tags:\s*\n\s*- "desktop-v\*"/);
  assert.match(release, /github\.token/);
  assert.match(release, /NepsisTimer-setup\.exe/);
  assert.doesNotMatch(release, /paths:/);
});
