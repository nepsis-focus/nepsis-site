/* Pictures of the main pages before and after the change (pixelmatch). It only shows what looks different, it never stops a change.
   Usage: node compare.mjs <folder before> <folder after> <folder for the pictures> */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import pixelmatch from "pixelmatch";
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { PAGES, SIZES, chrome, pool, report, samplePlan, serve } from "./lib.mjs";

const [before, after, out = "pictures"] = process.argv.slice(2);
const sites = await Promise.all([serve(before), serve(after)]);
const browser = await chromium.launch({ executablePath: chrome });
await mkdir(out, { recursive: true });

async function shot(url, viewport) {
  const context = await browser.newContext({ viewport, locale: "el-GR", timezoneId: "Europe/Athens", reducedMotion: "reduce", serviceWorkers: "block" });
  const page = await context.newPage();
  // The same day and the same dice for both, so only the change itself can differ.
  await page.clock.setFixedTime(new Date("2027-01-11T10:00:00Z"));
  await page.addInitScript(() => {
    let n = 1;
    const next = () => (n = (n * 16807) % 2147483647);
    Math.random = () => next() / 2147483647;
    crypto.getRandomValues = (list) => { for (let i = 0; i < list.length; i++) list[i] = next(); return list; };
  });
  await page.addInitScript(samplePlan);
  const answer = await page.goto(url, { waitUntil: "load" });
  if (!answer.ok()) { await context.close(); return null; }
  // Left out: the version in the footer and the code to pair a phone, which holds the address of this small server.
  await page.addStyleTag({ content: "#fzQr,.site-foot__build{visibility:hidden!important}" });
  // Pictures further down load only when someone gets there.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight) { scrollTo(0, y); await new Promise((done) => setTimeout(done, 60)); }
    scrollTo(0, 0);
    await Promise.all([...document.images].filter((i) => i.src && i.checkVisibility()).map((i) => i.decode().catch(() => {})));
    await document.fonts.ready;
  });
  await page.waitForTimeout(700);
  const png = PNG.sync.read(await page.screenshot({ fullPage: true, animations: "disabled" }));
  await context.close();
  return png;
}
function fit(png, width, height) {
  if (png.width === width && png.height === height) return png;
  const wide = new PNG({ width, height, fill: true });
  PNG.bitblt(png, wide, 0, 0, png.width, png.height, 0, 0);
  return wide;
}

const rows = [];
await pool(PAGES.flatMap((page) => Object.keys(SIZES).map((size) => [page, size])), 3, async ([name, size]) => {
  const path = name === "index" ? "/" : "/" + name;
  const [a, b] = await Promise.all(sites.map((site) => shot(site.url + path, SIZES[size])));
  if (!a || !b) { rows.push(`| ${name} | ${size} | ${a ? "δεν υπάρχει πια" : "νέα σελίδα"} |`); return; }
  const width = Math.max(a.width, b.width), height = Math.max(a.height, b.height);
  const [x, y, diff] = [fit(a, width, height), fit(b, width, height), new PNG({ width, height })];
  const count = pixelmatch(x.data, y.data, diff.data, width, height, { threshold: 0.1 });
  if (count < 50) return;
  rows.push(`| ${name} | ${size} | ${(count / (width * height) * 100).toFixed(2)}%${a.height === b.height ? "" : `, ύψος ${a.height} → ${b.height}`} |`);
  await Promise.all([[a, "before"], [b, "after"], [diff, "diff"]].map(([png, kind]) => writeFile(join(out, `${name}-${size}-${kind}.png`), PNG.sync.write(png))));
});
await browser.close();
sites.forEach((site) => site.close());
report(`### Τι φαίνεται διαφορετικό (pixelmatch)\n\n${rows.length ? `| Σελίδα | Οθόνη | Διαφορά |\n|---|---|---|\n${rows.sort().join("\n")}\n\nΟι εικόνες πριν, μετά και η διαφορά είναι στο αρχείο «pictures» αυτής της εκτέλεσης.` : `Τίποτα: ${PAGES.length} σελίδες ίδιες σε κινητό και υπολογιστή.`}\n`);
