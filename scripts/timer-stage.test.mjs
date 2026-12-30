/* The timer's place on the screen (v226): on a phone it comes first with the start button under it, on a computer the
   running timer is large and stands on its shelf, and it travels between the two places instead of jumping. */
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });

async function open(path, width, height, extra = {}) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700, locale: "el-GR", ...extra });
  await context.addInitScript(() => localStorage.setItem("nepsis-analytics-consent-v1", "denied"));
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
  assert.ok(await page.evaluate(() => document.querySelector(".is-selected .ring").getAnimations().some((one) => one.id === "clock-move")), `${where}: the timer jumped to its new place`);
  await page.waitForFunction(() => !document.querySelector(".is-selected .ring").getAnimations().some((one) => one.id === "clock-move"));
  const ring = await box(page, ".is-selected .ring"), pause = await box(page, ".is-selected .start"), all = await box(page, "#stages");
  assert.ok(ring.height >= height * 0.6, `${where}: the timer is small, ${Math.round(ring.height)}px`);
  assert.ok(pause.x >= ring.x + ring.width, `${where}: pause is not beside the timer`);
  assert.ok(Math.abs(all.y + all.height - (ring.y + ring.height) - 16) <= 6, `${where}: the timer does not stand on its shelf`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), `${where}: the page scrolls`);
  assert.equal(await sideways(page), 0, `${where}: the page moves sideways`);
  await page.context().close();
}

async function still() {
  const page = await open("practice.html", 1440, 900, { reducedMotion: "reduce" });
  await page.locator("#practiceStart").click();
  await page.waitForSelector("html.is-focusing");
  assert.equal(await page.evaluate(() => document.querySelector(".is-selected .ring").getAnimations().filter((one) => one.id === "clock-move").length), 0, "reduced motion: the timer still moves");
  await page.context().close();
}

try {
  await Promise.all([phone("index.html", "#heroStart", 390, 664), phone("practice.html", "#practiceStart", 390, 664), phone("index.html", "#heroStart", 360, 640),
    computer(1440, 900), computer(1000, 700), still()]);
  console.log("Timer stage GREEN");
} finally { await browser.close(); }
