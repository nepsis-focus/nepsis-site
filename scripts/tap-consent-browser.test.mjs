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

  // The question is there from the first page, takes no key press by itself, and nothing is sent before an answer.
  let page = await open();
  await page.goto(base + "/"); await page.locator(panel).waitFor(); await page.waitForTimeout(1300);
  assert.equal(await page.evaluate(() => document.activeElement.tagName), "BODY", "Enter or Space on arrival is not a yes");
  await page.keyboard.press("Enter"); assert.equal(await choice(page), null);
  assert.ok(!posthog(page), "nothing goes to PostHog before a yes");

  // Home: the question never lies over Start, and what the site is can be read on the first screen.
  for (const [width, height] of screen.isMobile ? [[360, 640], [390, 664], [390, 844]] : [[1280, 800], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.goto(base + "/"); await page.locator(panel).waitFor();
    const first = await page.evaluate(() => {
      const start = document.querySelector("#heroStart"), s = start.getBoundingClientRect(), what = document.querySelector(".hero-what").getBoundingClientRect(), p = document.querySelector(".nepsis-consent-panel").getBoundingClientRect();
      const free = [s.top + 4, s.top + s.height / 2, Math.min(s.bottom, innerHeight) - 4].every((y) => start.contains(document.elementFromPoint(s.left + s.width / 2, y)));
      return { free, read: what.bottom < Math.min(innerHeight, p.top), inside: p.left >= 0 && p.right <= innerWidth };
    });
    assert.deepEqual(first, { free: true, read: true, inside: true }, `home at ${width}x${height}`);
  }
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${screen.isMobile ? "m" : "d"}.png`, fullPage: true });
  await page.setViewportSize(screen.viewport);

  // The two answers can be read and look the same; the timer still works under the question.
  await page.goto(base + "/practice"); await page.locator(panel).waitFor();
  const answers = await page.locator(`${panel} .nepsis-consent-actions button`).evaluateAll((all) => all.map((one) => {
    const css = getComputedStyle(one), light = (color) => color.match(/[\d.]+/g).slice(0, 3).map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, k) => sum + v * [.2126, .7152, .0722][k], 0);
    const [a, b] = [light(css.color), light(css.backgroundColor)].sort((x, y) => y - x);
    return { solid: !/rgba\(.*, 0(\.\d+)?\)/.test(css.backgroundColor), contrast: (a + .05) / (b + .05), look: [css.color, css.backgroundColor, css.borderColor, css.boxShadow, css.fontSize, css.fontWeight, one.offsetHeight].join() };
  }));
  assert.ok(answers.length === 2 && answers.every((one) => one.solid && one.contrast >= 4.5), "both answers can be read " + JSON.stringify(answers));
  assert.equal(answers[0].look, answers[1].look, "yes and no look the same");
  const look = await page.evaluate(() => {
    const p = document.querySelector(".nepsis-consent-panel"), r = p.getBoundingClientRect();
    return { opaque: !/rgba\(.*, 0(\.\d+)?\)|transparent/.test(getComputedStyle(p).backgroundColor), inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, labels: [...p.querySelectorAll("button,a")].map((e) => [e.textContent, Math.round(e.getBoundingClientRect().height)]) };
  });
  assert.ok(look.opaque && look.inside, JSON.stringify(look));
  assert.ok(look.labels.length === 4 && look.labels.every(([t, h]) => t && h >= 44), "every choice is named and easy to press " + JSON.stringify(look.labels));
  await page.locator('.growth-quick__choice[data-minutes="25"]').click();
  await page.locator("#stage-25.is-running").waitFor();
  assert.ok(await page.locator(panel).isHidden(), "the question does not cover a running session");
  await page.locator("#stage-25 [data-start]").click();
  await page.locator("#stage-25.is-running").waitFor({ state: "detached" });
  await page.locator(panel).waitFor();
  await page.setViewportSize({ width: 320, height: 568 });
  assert.ok(await page.evaluate(() => { const p = document.querySelector(".nepsis-consent-panel"), edge = p.getBoundingClientRect(); return [...p.querySelectorAll("button,a")].every((e) => { const r = e.getBoundingClientRect(); return r.right <= edge.right - 6 && r.bottom <= edge.bottom; }); }), "every choice fits the smallest phone");
  await page.setViewportSize(screen.viewport);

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

  // A link with the time already chosen (social posts use it): Start is free to press, the question waits under it.
  page = await open();
  for (const [width, height] of [[375, 667], [375, 760], [390, 844], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await page.goto(base + "/practice?start=10&utm_source=youtube&utm_content=two-tabs"); await page.locator(`${panel}.is-inline`).waitFor();
    const free = await page.evaluate(() => {
      const start = document.querySelector("#stage-10 [data-start]"), s = start.getBoundingClientRect(), p = document.querySelector(".nepsis-consent-panel").getBoundingClientRect();
      const hit = [s.top + 4, s.top + s.height / 2, s.bottom - 4].every((y) => start.contains(document.elementFromPoint(s.left + s.width / 2, y)));
      return { hit, under: p.top >= s.bottom, inside: p.left >= 0 && p.right <= innerWidth };
    });
    assert.deepEqual(free, { hit: true, under: true, inside: true }, `the question covers Start at ${width}x${height}`);
  }
  await page.setViewportSize(screen.viewport);
  await page.evaluate(() => { window.sent = []; addEventListener("nepsis:analytics", (e) => window.sent.push(e.detail)); });
  await page.locator(`${panel} .primary`).click();
  await page.locator("#stage-10 [data-start]").click();
  await page.locator("#stage-10.is-running").waitFor();
  const started = await page.evaluate(() => window.sent.find((e) => e.name === "timer_started"));
  assert.equal(started && started.properties.utm_content, "two-tabs", "a started timer says which post it came from " + JSON.stringify(started));
  assert.deepEqual(page.errors, []);
  await page.context().close();

  // Yes is kept and only then PostHog is asked for.
  page = await open();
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
