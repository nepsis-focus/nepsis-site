/* The timer's place on the screen (v226): on a phone it comes first with the start button under it, on a computer the
   running timer is large and stands on its shelf, and it travels between the two places instead of jumping. */
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });

async function open(path, width, height, extra = {}) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700, locale: "el-GR", ...extra });
  await context.addInitScript(() => localStorage.setItem("nepsis-analytics-consent-v1", "denied"));
  // The movement lasts 0.6s: it is written down when it starts, so a busy computer cannot miss it.
  await context.addInitScript(() => {
    const animate = Element.prototype.animate;
    window.clockMoves = 0;
    Element.prototype.animate = function (frames, options) { if (options?.id === "clock-move") window.clockMoves++; return animate.apply(this, arguments); };
  });
  const end = Date.now() + 25 * 60000, headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  await context.route((url) => !url.href.startsWith(base), (route) => {
    if (!route.request().url().includes("focus-timer")) return route.abort();
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    return route.fulfill({ status: 200, headers, json: { ok: true, session_id: "00000000-0000-4000-8000-000000000001", active: true, completed: false, remaining_seconds: Math.ceil((end - Date.now()) / 1000) } });
  });
  const page = await context.newPage();
  await page.goto(`${base}/${path}`);
  return page;
}
const box = (page, selector) => page.locator(selector).first().boundingBox();
const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

async function phone(path, start, width, height) {
  const page = await open(path, width, height), where = `${path} ${width}x${height}`;
  const dial = await box(page, "#timeChooser"), button = await box(page, start);
  assert.ok(dial.y + dial.height <= button.y, `${where}: the start button is not under the timer`);
  assert.ok(button.y + button.height <= height, `${where}: the start button is below the first screen`);
  assert.equal(await sideways(page), 0, `${where}: the page moves sideways`);
  await page.context().close();
}

async function computer(width, height) {
  const page = await open("practice.html", width, height), where = `running timer ${width}x${height}`;
  await page.locator("#practiceStart").click();
  await page.waitForSelector("html.is-focusing");
  assert.ok(await page.evaluate(() => window.clockMoves) > 0, `${where}: the timer jumped to its new place`);
  await page.waitForFunction(() => !document.querySelector(".is-selected .ring").getAnimations().some((one) => one.id === "clock-move"));
  const ring = await box(page, ".is-selected .ring"), pause = await box(page, ".is-selected .start"), all = await box(page, "#stages");
  assert.ok(ring.height >= height * 0.6, `${where}: the timer is small, ${Math.round(ring.height)}px`);
  assert.ok(pause.x >= ring.x + ring.width, `${where}: pause is not beside the timer`);
  assert.ok(Math.abs(all.y + all.height - (ring.y + ring.height) - 16) <= 6, `${where}: the timer does not stand on its shelf`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${where}: the page scrolls`);
  assert.equal(await sideways(page), 0, `${where}: the page moves sideways`);
  await page.context().close();
}

/* v227: the end of a session lights up, on a shelf that crosses the screen. */
async function finish(width, height) {
  const page = await open("practice.html", width, height), where = `finish ${width}x${height}`;
  await page.route("**/focus-timer", (route) => route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, json: { ok: true, session_id: "00000000-0000-4000-8000-000000000001", active: route.request().postData()?.includes("start"), completed: !route.request().postData()?.includes("start"), remaining_seconds: route.request().postData()?.includes("start") ? 1 : 0 } }));
  await page.locator("#practiceStart").click();
  const button = page.locator(".is-done [data-finish-break]");
  await button.waitFor({ timeout: 20000 });
  await page.waitForFunction(() => !document.querySelector(".finish-shelf.is-flying"));
  const overlay = await page.locator("#timerFinishOverlay").evaluate((e) => e.scrollWidth - e.clientWidth);
  assert.equal(overlay, 0, `${where}: the screen moves sideways`);
  const thing = await box(page, ".finish-shelf .is-new"), main = await button.boundingBox();
  assert.ok(thing.width >= 150 && thing.x >= 0, `${where}: what was earned is small or cut`);
  assert.ok(main.y + main.height <= height, `${where}: the break button is below the first screen`);
  if (width >= 1000) assert.ok(main.x >= thing.x + thing.width, `${where}: the words are not beside the shelf`);
  else assert.ok(main.y >= thing.y + thing.height, `${where}: the words are not under the shelf`);
  await page.context().close();
}

/* v227: five drawers in the footer of a phone, one open at a time; plain columns on a computer. */
async function footer() {
  const page = await open("faq.html", 390, 844), drawers = page.locator(".site-foot details");
  assert.equal(await drawers.count(), 5, "phone footer: five drawers");
  assert.equal(await page.locator(".site-foot__groups a:visible").count(), 0, "phone footer: starts closed");
  await drawers.nth(0).locator("summary").click(); await drawers.nth(1).locator("summary").click();
  assert.equal(await page.locator(".site-foot details[open]").count(), 1, "phone footer: one open at a time");
  assert.ok(await page.locator('.site-foot a[data-key="library"]').isVisible(), "phone footer: the links are inside");
  assert.equal(await sideways(page), 0, "phone footer: the page moves sideways");
  await page.context().close();
  const wide = await open("faq.html", 1440, 900);
  assert.equal(await wide.locator(".site-foot details").count(), 0, "computer footer: no drawers");
  assert.ok(await wide.locator('.site-foot a[data-key="library"]').isVisible(), "computer footer: the links show");
  await wide.context().close();
}

async function still() {
  const page = await open("practice.html", 1440, 900, { reducedMotion: "reduce" });
  await page.locator("#practiceStart").click();
  await page.waitForSelector("html.is-focusing");
  assert.equal(await page.evaluate(() => window.clockMoves), 0, "reduced motion: the timer still moves");
  await page.context().close();
}

try {
  await Promise.all([phone("index.html", "#heroStart", 390, 664), phone("practice.html", "#practiceStart", 390, 664), phone("index.html", "#heroStart", 360, 640),
    computer(1440, 900), computer(1000, 700), still(),
    finish(390, 664), finish(1440, 900), footer()]);
  console.log("Timer stage GREEN");
} finally { await browser.close(); }
