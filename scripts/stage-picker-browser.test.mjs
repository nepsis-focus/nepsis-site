import assert from "node:assert/strict";
import { chromium } from "playwright";
process.on("uncaughtException", e => { console.log(`::error title=scripts/stage-picker-browser.test.mjs crash::${String(e && e.stack || e).slice(0,900)}`); process.exit(1); });
process.on("unhandledRejection", e => { console.log(`::error title=scripts/stage-picker-browser.test.mjs crash::${String(e && e.stack || e).slice(0,900)}`); process.exit(1); });

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });

async function openMenu(page) {
  await page.locator("#menuBtn").click();
  await page.locator("#siteMenu.open").waitFor({ state: "visible", timeout: 10000 });
}
async function closeMenu(page) {
  await page.keyboard.press("Escape");
  await page.locator("#siteMenu.open").waitFor({ state: "detached", timeout: 10000 });
}

try {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));

  await page.goto(base + "/practice.html", { waitUntil: "domcontentloaded" });
  // Stages flow screen 1: ready? Screen 2 holds the one dial.
  await page.locator("#practicePlanSummary").click(); await page.waitForTimeout(300);
  await page.locator("#flowReadyYes").waitFor({ state: "visible", timeout: 15000 });
  await page.locator("#flowReadyYes").click();
  await page.locator("#customDial").waitFor({ state: "visible", timeout: 15000 });
  // Keep analytics opt-in: dismiss the consent panel using the privacy-preserving choice.
  const consentReject = page.getByRole("button", { name: /reject|απόρριψη/i });
  if (await consentReject.isVisible().catch(() => false)) await consentReject.click();

  await openMenu(page);
  const mainItems = await page.locator("#siteMenu.open a").count();
  assert.ok(mainItems >= 16, "the menu should contain every function, got " + mainItems);
  await closeMenu(page);
  await page.goto(base + "/more.html", { waitUntil: "domcontentloaded" });
  const studentLink = page.locator('main a[href="exams"]');
  assert.equal(await studentLink.count(), 1, "Exam plan should have a dedicated navigation destination");
  assert.match(await studentLink.getAttribute("href"), /exams$/, "Exam navigation should open the Exam plan page");
  await page.goto(base + "/practice.html", { waitUntil: "domcontentloaded" });
  await page.locator("#practicePlanSummary").click(); await page.waitForTimeout(300); await page.locator("#flowReadyYes").click(); await page.locator("#customDial").waitFor({ state: "visible", timeout: 15000 }).catch(async () => { await page.locator("#flowReadyYes").click(); await page.locator("#customDial").waitFor({ state: "visible", timeout: 15000 }); });
  // One timer design (Αλέξανδρος 2026-12-16): no preset picker/cards for
  // choosing time — only the dial and the free-time plan.
  assert.equal(await page.locator("#stagePicker .stage-picker__button").count(), 0, "old preset picker must not render");
  assert.equal(await page.locator("#stageGrid .stage:visible").count(), 0, "preset stage cards stay hidden until a timer runs");
  assert.equal(await page.locator("#customDial").isVisible(), true, "circular dial is the time chooser");
  const freeChipBox = await page.locator("[data-free-minutes]").first().boundingBox();
  assert.ok(freeChipBox && freeChipBox.height >= 44, "free-time choices should be easy to tap on mobile");

  await page.locator("#accBtn").click();
  await page.waitForFunction(() => document.getElementById("accModal")?.classList.contains("open"));
  assert.equal(await page.locator("#accScrim").evaluate(el => el.classList.contains("open")), true,
    "profile navigation should open the page's full sign-in modal and backdrop");
  await page.locator("#accClose").click();
  await page.waitForFunction(() => !document.getElementById("accModal")?.classList.contains("open"));

  // The user says their free time; a plan of stages/breaks is proposed.
  await page.locator('[data-free-minutes="180"]').click();
  const freeNote = await page.locator("#freePlanNote").textContent();
  assert.ok(freeNote && freeNote.trim().length > 10, "free-time plan note should appear: " + freeNote);
  await page.locator("#flowToRatio").click();
  await page.locator('[data-custom-pattern="30"]').click();
  await page.locator("#flowToConfirm").click();
  const planText = await page.locator("#customPlanPreview").textContent();
  assert.ok(planText && planText.trim().length > 5, "plan preview should list stages/breaks: " + planText);

  await page.locator('.nepsis-lang-btn').first().click(); await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}), page.locator('[data-lang-option="en"]').click()]);
  await page.waitForFunction(() => document.documentElement.lang === "en");
  await page.locator("#practicePlanSummary").click(); await page.waitForTimeout(300);
  await page.locator("#flowReadyYes").click();
  await page.locator("#customDial").waitFor({ state: "visible", timeout: 15000 });
  assert.equal(await page.locator("#stageGrid .stage:visible").count(), 0, "preset cards stay hidden in English too");

  await page.goto(base + "/practice.html?custom=1&coachStart=45&customTotal=45&customBlock=45&customBreak=5&customRemaining=45#stage-45", { waitUntil: "domcontentloaded" });
  await page.locator("#stage-45").waitFor({ state: "visible", timeout: 15000 });
  assert.equal(await page.locator("#customStage").isVisible(), false, "builder hides while the chosen timer is shown");
  await openMenu(page);
  assert.ok(await page.locator('#siteMenu.open a[href*="practice"]').count() >= 1, "menu keeps the practice path");
  await closeMenu(page);

  await openMenu(page);
  await Promise.all([page.waitForNavigation({ waitUntil: "domcontentloaded" }),
    page.locator('#siteMenu.open .menu__group:has(a[href="my-nepsis"]) > summary').click().then(() => page.locator('#siteMenu.open a[href="my-nepsis"]').click())]);
  assert.match(page.url(), /my-nepsis(\.html)?$/);
  await openMenu(page);
  assert.equal(await page.locator('#siteMenu.open a[href="my-nepsis"]').count(), 1, "menu keeps the progress path");
  await closeMenu(page);
  await page.goto(base + "/practice.html?custom=1&coachStart=45&customTotal=45&customBlock=45&customBreak=5&customRemaining=45#stage-45", { waitUntil: "domcontentloaded" });
  await page.locator("#stage-45").waitFor({ state: "visible", timeout: 15000 });

  for (const width of [360, 375]) {
    await page.setViewportSize({ width, height: 800 });
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth
    }));
    assert.ok(dimensions.document <= dimensions.viewport + 2, `home pill/dial must not cause horizontal overflow at ${width}px: ${JSON.stringify(dimensions)}`);
  }

  // Running timer must stay centred and fully visible on mobile.
  await page.setViewportSize({ width: 375, height: 800 });
  // Timer start needs the backend; simulate its running-state classes.
  await page.evaluate(() => {
    document.body.classList.add("zen-active");
    document.querySelector("#stage-45").classList.add("is-running", "is-selected");
  });
  await page.waitForTimeout(600);
  const running = await page.evaluate(() => {
    const box = sel => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r && {left:r.left,right:r.right,width:r.width}; };
    return { viewport: innerWidth, scrollWidth: document.documentElement.scrollWidth,
      stage: box("#stage-45"), ring: box("#stage-45 .ring"), time: box("#stage-45 .ring .time"),
      start: box("#stage-45 .start") };
  });
  for (const [name,b] of Object.entries(running).filter(([k])=>["stage","ring","time","start"].includes(k))) {
    assert.ok(b && b.left >= -1 && b.right <= running.viewport + 1, `running ${name} must fit viewport: ${JSON.stringify(running)}`);
  }
  assert.ok(running.scrollWidth <= running.viewport + 2, `running timer must not overflow horizontally: ${JSON.stringify(running)}`);

  assert.deepEqual(errors.filter(e => !/ViewTransition/.test(e)), [], "practice page should not throw browser JavaScript errors");
  console.log("One-dial stages and menu browser checks passed.");
} finally {
  await browser.close();
}
