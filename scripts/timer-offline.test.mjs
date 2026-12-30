/* The timer runs without a connection (Alexandros 2026-12-29): Start must never
 * end in an error only because the server did not answer. A server that does
 * answer, and says no, is still respected. */
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = "http://nepsis.local";
const mime = {".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".ico":"image/x-icon"};
const failures = [];
const check = (n, ok, d = "") => { console.log((ok ? "PASS " : "FAIL ") + n + (d ? " — " + d : "")); if (!ok) failures.push(n); };
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
async function open(vp, server, query = "") {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });
  await ctx.addInitScript(() => { try { localStorage.setItem("nepsis-lang", "en"); localStorage.setItem("nepsis-analytics-consent-v1", "denied"); localStorage.setItem("nepsis-pwa-install-dismissed-until", String(Date.now() + 86400000)); } catch (e) {} });
  const page = await ctx.newPage(); page.asked = [];
  page.errors = []; page.on("pageerror", (e) => page.errors.push(String(e)));
  await page.clock.install();
  await page.route("**/*", async (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.includes("/functions/v1/focus-timer")) {
      const action = JSON.parse(r.request().postData() || "{}").action; page.asked.push(action);
      const answer = server(action);
      return answer ? r.fulfill({ status: answer.status || 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(answer) }) : r.abort();
    }
    if (u.origin !== base) return r.abort();
    let p = decodeURIComponent(u.pathname);
    if (!path.extname(p) && fs.existsSync(path.join(repo, p + ".html"))) p += ".html";
    const f = path.join(repo, p);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({ status: 200, contentType: mime[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
    return r.fulfill({ status: 404, body: "nf" });
  });
  await page.goto(`${base}/practice.html${query}`, { waitUntil: "load" });
  await page.clock.runFor(1500);
  return page;
}
const S = "#stage-5 ";
const text = (page, q) => page.locator(S + q).evaluate((e) => e.textContent.trim());
const click = (page, q) => page.evaluate((s) => document.querySelector(s).click(), S + q);
// Move the page's clock on in steps, so that network answers land in between.
const pass = async (page, ms) => { for (let t = 0; t < ms; t += 500) { await page.clock.runFor(500); await page.waitForTimeout(15); } };
const days = (page) => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("nepsis-progress:guest") || "{}").days || {}).flat());
for (const vp of [{ name: "mobile", width: 390, height: 844, mobile: true }, { name: "desktop", width: 1440, height: 900, mobile: false }]) {
  let page = await open(vp, () => null);
  await click(page, "[data-start]"); await pass(page, 9000);
  check(`${vp.name} starts with no server`, /Pause/.test(await text(page, "[data-start]")), await text(page, "[data-start]"));
  check(`${vp.name} says it runs on the device`, /runs on this device/.test(await text(page, "[data-msg]")));
  await pass(page, 10000);
  const before = await text(page, ".time");
  check(`${vp.name} time goes down`, /^0?4:/.test(before), before);
  await click(page, "[data-start]"); await pass(page, 1000);
  const paused = await text(page, ".time"); await pass(page, 5000);
  check(`${vp.name} pause holds the time`, /Resume/.test(await text(page, "[data-start]")) && paused === await text(page, ".time"), paused);
  const digits = () => page.locator(S + ".time").evaluate((e) => e.textContent.trim().slice(0, 4)); // the last digit may be turning
  const reload = async () => { await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300); await pass(page, 1500); };
  const held = await digits();
  await reload();
  check(`${vp.name} a paused time survives a reload`, /Resume/.test(await text(page, "[data-start]")) && held === await digits(), await digits());
  await click(page, "[data-start]"); await pass(page, 2000);
  check(`${vp.name} resume continues at once`, /Pause/.test(await text(page, "[data-start]")));
  await reload();
  check(`${vp.name} a running time survives a reload`, /Pause/.test(await text(page, "[data-start]")) && /^0?4/.test(await digits()), await digits());
  await page.clock.runFor(300000); await page.waitForTimeout(800); await pass(page, 2000); // the tick comes from a real worker
  check(`${vp.name} finishes`, await page.locator("#timerFinishOverlay").isVisible());
  check(`${vp.name} counts for today`, (await days(page)).includes(5));
  check(`${vp.name} no JS errors`, page.errors.length === 0, page.errors.join(" | "));
  await page.context().close();

  // Connection lost halfway: the finished time is kept.
  let up = true;
  page = await open(vp, () => up ? { ok: true, active: true, completed: false, remaining_seconds: 300, session_id: "test-session" } : null);
  await click(page, "[data-start]"); await pass(page, 1500);
  check(`${vp.name} normal start says what to do, not an offline note`, /^Put the phone down/.test(await text(page, "[data-msg]")), await text(page, "[data-msg]"));
  up = false; await page.clock.runFor(300000); await page.waitForTimeout(800); await pass(page, 16000);
  check(`${vp.name} lost connection at the end still finishes`, await page.locator("#timerFinishOverlay").isVisible());
  await page.context().close();

  // The server answers and refuses: no local start behind its back.
  page = await open(vp, () => ({ status: 400, ok: false, error: "invalid_stage" }));
  await click(page, "[data-start]"); await pass(page, 3000);
  check(`${vp.name} a refusal is respected`, !/Pause/.test(await text(page, "[data-start]")));
  await page.context().close();
}
await browser.close();
if (failures.length) { console.error("Failed: " + failures.join(", ")); process.exit(1); }
console.log("Timer runs without a connection.");
