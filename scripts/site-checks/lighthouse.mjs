/* Lighthouse as a phone. Accessibility and SEO have a floor. Speed is only shown: on this small server the number jumps and
   does not stand for nepsis.dev. With a second argument it measures that address instead.
   Usage: node lighthouse.mjs <site folder> [https://nepsis.dev] */
import lighthouse from "lighthouse";
import { chromium } from "playwright";
import { chrome, report, serve } from "./lib.mjs";

const FLOOR = { accessibility: 95, seo: 90 };
const local = process.argv[3] ? null : await serve(process.argv[2] || "../..");
const base = process.argv[3] || local.url;
const port = 9333;
const browser = await chromium.launch({ executablePath: chrome, args: [`--remote-debugging-port=${port}`] });
const rows = [], low = [];
for (const name of ["", "practice", "exams"]) {
  const { lhr } = await lighthouse(`${base}/${name}`, { port, logLevel: "error", onlyCategories: ["performance", "accessibility", "seo"] });
  const score = Object.fromEntries(Object.entries(lhr.categories).map(([key, value]) => [key, Math.round((value.score ?? 0) * 100)]));
  rows.push(`| ${name || "index"} | ${score.accessibility} | ${score.seo} | ${score.performance} |`);
  for (const [key, floor] of Object.entries(FLOOR)) if (score[key] < floor) {
    const why = lhr.categories[key].auditRefs.map((ref) => lhr.audits[ref.id]).filter((audit) => audit.score !== null && audit.score < 1).map((audit) => audit.title);
    low.push(`- ${name || "index"}, ${key} ${score[key]} (όριο ${floor}): ${why.join(", ")}`);
  }
}
await browser.close();
local?.close();
report(`### Lighthouse, κινητό\n\n| Σελίδα | Προσβασιμότητα | SEO | Ταχύτητα (ενδεικτικά) |\n|---|---|---|---|\n${rows.join("\n")}\n${low.length ? "\n" + low.join("\n") + "\n" : ""}`);
process.exitCode = low.length ? 1 : 0;
