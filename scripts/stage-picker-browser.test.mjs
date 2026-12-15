import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });

// Home pill (2026-12-15): only a small «Αρχική» pill top-left; tapping it
// opens the panel, and «Μενού» there opens the general menu sheet.
async function openHomePanel(page) {
  await page.locator(".nepsis-home-pill").click();
  await page.locator(".nepsis-home-panel").waitFor({ state: "visible", timeout: 10000 });
}
async function closeHomePanel(page) {
  await page.keyboard.press("Escape");
  await page.locator(".nepsis-home-panel").waitFor({ state: "hidden", timeout: 10000 });
}
async function openSideMenu(page) {
  await openHomePanel(page);
  await page.locator(".nepsis-home-menu").click();
  await page.waitForFunction(() => document.getElementById("v11MenuSheet")?.classList.contains("open"));
}

try {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));

  await page.goto(base + "/practice.html", { waitUntil: "domcontentloaded" });
  await page.locator("#stagePicker .stage-picker__button").first().waitFor({ state: "visible", timeout: 15000 });
  // Keep analytics opt-in: dismiss the consent panel using the privacy-preserving choice.
  const consentReject = page.getByRole("button", { name: /reject|απόρριψη/i });
  if (await consentReject.isVisible().catch(() => false)) await consentReject.click();

  await openHomePanel(page);
  const mainItems = await page.locator(".nepsis-home-panel a").count();
  assert.equal(mainItems, 4, "the home panel should contain four primary destinations plus Menu");
  await closeHomePanel(page);
  const studentLink = page.locator('.v11-menuitem[href$="my-nepsis.html#studentPortal"]');
  assert.equal(await studentLink.count(), 1, "Student Portal should have a dedicated navigation destination");
  assert.match(await studentLink.getAttribute("href"), /my-nepsis\.html#studentPortal$/, "Student navigation should open the Student Portal section");
  assert.equal(await page.locator("#stagePicker .stage-picker__button").count(), 5, "all five standard stages should be selectable");

  const firstStageButton = page.locator("#stagePicker .stage-picker__button").first();
  const stageButtonBox = await firstStageButton.boundingBox();
  assert.ok(stageButtonBox && stageButtonBox.width >= 68 && stageButtonBox.height >= 54,
    "stage duration controls should remain large and easy to tap on mobile");

  await page.locator("#accBtn").click();
  await page.waitForFunction(() => document.getElementById("accModal")?.classList.contains("open"));
  assert.equal(await page.locator("#accScrim").evaluate(el => el.classList.contains("open")), true,
    "profile navigation should open the page's full sign-in modal and backdrop");
  await page.locator("#accModal .wc-red").click();
  await page.waitForFunction(() => !document.getElementById("accModal")?.classList.contains("open"));

  await page.locator("#stagePicker .stage-picker__button").filter({ hasText: "25" }).click();
  assert.equal(await page.locator("#stage-25").isVisible(), true, "selecting 25 minutes should show its timer card");
  assert.equal(await page.locator("#stage-5").isVisible(), false, "unselected timer cards should be hidden");

  await page.locator('.nepsis-lang-btn').first().click(); await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}), page.locator('[data-lang-option="en"]').click()]);
  await page.waitForFunction(() => document.documentElement.lang === "en");
  await page.locator("#stagePicker .stage-picker__button").filter({ hasText: "25" }).click();
  assert.equal(await page.locator('#stagePicker .stage-picker__button[aria-pressed="true"]').getAttribute("aria-label"), "25 minutes");

  await page.goto(base + "/practice.html#stage-45", { waitUntil: "domcontentloaded" });
  await page.locator("#stagePicker .stage-picker__button").first().waitFor({ state: "visible", timeout: 15000 });
  assert.equal(await page.locator("#stage-45").isVisible(), true, "direct links to a stage must select that stage");
  await openHomePanel(page);
  assert.equal(await page.locator('.nepsis-home-panel a[href$="practice.html#stageGrid"]').getAttribute("aria-current"), "page");
  await closeHomePanel(page);

  await openSideMenu(page);
  await Promise.all([page.waitForNavigation({ waitUntil: "domcontentloaded" }),
    page.locator('.v11-menuitem[href$="my-nepsis.html"]').first().click()]);
  assert.match(page.url(), /my-nepsis\.html$/);
  await openHomePanel(page);
  assert.equal(await page.locator('.nepsis-home-panel a[href$="my-nepsis.html"]').getAttribute("aria-current"), "page", "progress navigation should become active on the progress page");
  await closeHomePanel(page);
  await page.goto(base + "/practice.html#stage-45", { waitUntil: "domcontentloaded" });
  await page.locator("#stagePicker .stage-picker__button").first().waitFor({ state: "visible", timeout: 15000 });

  for (const width of [360, 375]) {
    await page.setViewportSize({ width, height: 800 });
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth
    }));
    assert.ok(dimensions.document <= dimensions.viewport + 2, `home pill/stage picker must not cause horizontal overflow at ${width}px: ${JSON.stringify(dimensions)}`);
  }

  // Running timer must stay centred and fully visible on mobile.
  await page.setViewportSize({ width: 375, height: 800 });
  // Timer start needs the backend; simulate its running-state classes.
  await page.evaluate(() => {
    document.body.classList.add("zen-active");
    document.querySelector("#stage-45").classList.add("is-running");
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
  console.log("Stage picker and home pill navigation browser checks passed.");
} finally {
  await browser.close();
}
