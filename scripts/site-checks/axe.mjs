/* Accessibility (axe-core, WCAG 2.0 to 2.2 A and AA) on the main pages, phone and computer. One finding stops the change.
   Usage: node axe.mjs <site folder> */
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { PAGES, SIZES, chrome, pool, report, samplePlan, serve } from "./lib.mjs";

const source = await readFile(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const site = await serve(process.argv[2] || "../..");
const browser = await chromium.launch({ executablePath: chrome });
const found = [];
await pool(PAGES.flatMap((page) => Object.keys(SIZES).map((size) => [page, size])), 4, async ([name, size]) => {
  const context = await browser.newContext({ viewport: SIZES[size], locale: "el-GR", bypassCSP: true, serviceWorkers: "block" });
  const page = await context.newPage();
  await page.addInitScript(samplePlan);
  await page.goto(`${site.url}/${name === "index" ? "" : name}`, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  await page.evaluate(source);
  const { violations } = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }));
  for (const v of violations) found.push(`| ${name} | ${size} | ${v.help} (${v.id}) | \`${v.nodes[0].target.join(" ").replaceAll("|", "\\|")}\` ×${v.nodes.length} |`);
  await context.close();
});
await browser.close();
site.close();
report(`### Προσβασιμότητα (axe-core)\n\n${found.length ? `| Σελίδα | Οθόνη | Τι βρέθηκε | Πού |\n|---|---|---|---|\n${found.sort().join("\n")}` : `Κανένα εύρημα σε ${PAGES.length} σελίδες, κινητό και υπολογιστή.`}\n`);
process.exitCode = found.length ? 1 : 0;
