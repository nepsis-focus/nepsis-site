/* The analytics question, exactly as nepsis.dev shows it: the pages of this repository are served under the
   live address, so the panel appears by the real rules. It was once never tested, and people met dead buttons. */
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { chromium } from "playwright";

const repo = new URL("..", import.meta.url).pathname, base = "https://nepsis.dev";
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png" };
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
const screens = [{ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, { viewport: { width: 1440, height: 900 } }];

await Promise.all(screens.map(async (screen) => {
  const open = async (stored = {}) => {
    const context = await browser.newContext({ ...screen, serviceWorkers: "block" });
    const outside = [];
    await context.addInitScript((s) => { if (window === top && !sessionStorage.getItem("ready")) { sessionStorage.setItem("ready", "1"); localStorage.setItem("nepsis-lang", "el"); for (const k in s) localStorage.setItem(k, s[k]); } }, stored);
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (/functions\/v1\/focus-timer/.test(url.pathname)) return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, json: { ok: true, active: true, remaining_seconds: 1500 } });
      if (url.origin !== base) { outside.push(url.href); return route.abort(); }
      let path = decodeURIComponent(url.pathname); if (path.endsWith("/")) path += "index.html";
      let file = join(repo, path); if (!extname(file)) file += ".html";
      return existsSync(file) && statSync(file).isFile() ? route.fulfill({ status: 200, contentType: types[extname(file)] || "application/octet-stream", body: readFileSync(file) }) : route.fulfill({ status: 404, body: "" });
    });
    const page = await context.newPage(); page.setDefaultTimeout(8000);
    page.outside = outside; page.errors = []; page.on("pageerror", (e) => page.errors.push(e.message));
    return page;
  };
  const panel = ".nepsis-consent-panel", link = "footer [data-nepsis-analytics-settings]";
  const choice = (page) => page.evaluate(() => localStorage.getItem("nepsis-analytics-consent-v1"));
  const posthog = (page) => page.outside.some((u) => /posthog/.test(u));

  // A first visit is never interrupted, and nothing is sent.
  let page = await open();
  await page.goto(base + "/practice"); await page.waitForTimeout(1300);
  assert.ok(await page.locator(panel).isHidden(), "no question on a first visit");
  assert.ok(await page.locator(link).isVisible(), "the choice can be opened from the footer");
  assert.ok(!posthog(page), "nothing goes to PostHog before a yes");

  // After the first finished session the question is there; the timer still works under it.
  await page.evaluate(() => localStorage.setItem("nepsis-first-session-done", "1"));
  await page.reload(); await page.locator(panel).waitFor();
  const look = await page.evaluate(() => {
    const p = document.querySelector(".nepsis-consent-panel"), r = p.getBoundingClientRect();
    return { opaque: !/rgba\(.*, 0(\.\d+)?\)|transparent/.test(getComputedStyle(p).backgroundColor), inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, labels: [...p.querySelectorAll("button,a")].map((e) => [e.textContent, Math.round(e.getBoundingClientRect().height)]) };
  });
  assert.ok(look.opaque && look.inside, JSON.stringify(look));
  assert.ok(look.labels.length === 4 && look.labels.every(([t, h]) => t && h >= 44), "every choice is named and easy to press " + JSON.stringify(look.labels));
  await page.locator('.growth-quick__choice[data-minutes="25"]').click();
  await page.locator("#stage-25.is-running").waitFor();
  await page.locator("#stage-25 [data-start]").click();
  await page.locator("#stage-25.is-running").waitFor({ state: "detached" });

  // X and Escape only close it.
  await page.reload(); await page.locator(panel).waitFor();
  await page.keyboard.press("Escape");
  assert.ok(await page.locator(panel).isHidden()); assert.equal(await choice(page), null, "closing is not an answer");
  await page.waitForTimeout(1200);
  await page.locator(link).click(); await page.locator(panel).waitFor();
  await page.locator(".nepsis-consent-close").click();
  assert.equal(await choice(page), null);

  // No is kept and nothing is ever loaded.
  await page.locator(link).click();
  await page.locator(`${panel} button`, { hasText: "Απόρριψη" }).click();
  assert.equal(await choice(page), "denied");
  await page.reload(); await page.waitForTimeout(1200);
  assert.ok(await page.locator(panel).isHidden()); assert.ok(!posthog(page), "no means no");
  assert.deepEqual(page.errors, []);
  await page.context().close();

  // Yes is kept and only then PostHog is asked for.
  page = await open({ "nepsis-first-session-done": "1" });
  await page.goto(base + "/practice"); await page.locator(panel).waitFor();
  await page.locator(`${panel} .primary`).click();
  assert.equal(await choice(page), "granted");
  await page.waitForTimeout(800);
  assert.ok(posthog(page), "after a yes PostHog loads");
  assert.deepEqual(page.errors, []);
  await page.context().close();
}));
await browser.close();
console.log("CONSENT GREEN: first visit, question, close, no, yes; phone and computer.");
