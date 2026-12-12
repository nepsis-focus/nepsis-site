import assert from "node:assert/strict";
import { chromium } from "playwright";

// V11 redesign shell: black bottom pill + menu with every page, no top nav,
// Comfortaa, rolling timer without a circle, glass article folder,
// Analytics-9 chart (month above, stage below, nothing inside bars),
// profile tag only after login, Get in touch contact page, no overflow.
const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--no-sandbox"]
});

try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport });
    await page.addInitScript(() => {
      try { localStorage.setItem("nepsis-lang", "el"); } catch (e) {}
      const days = {};
      const now = new Date();
      [14, 22, 29, 37, 43, 48].forEach((n, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 10);
        const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-10";
        days[k] = Array.from({ length: n }, () => 25);
      });
      try { localStorage.setItem("nepsis-progress:guest", JSON.stringify({ days, distractions: {} })); } catch (e) {}
    });

    await page.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".v11-pill");
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).fontFamily.includes("Comfortaa")), true);
    assert.equal(await page.locator(".v11-pill a").count(), 4);
    assert.match(await page.locator("#v11MenuBtn").innerText(), /Μενού/);
    assert.equal(await page.locator("header #menuBtn").isVisible().catch(() => false), false);
    assert.equal(await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth)), 0);
    await page.locator("#v11MenuBtn").click();
    await page.waitForSelector(".v11-sheet.open");
    const menuHrefs = await page.locator(".v11-menuitem[href]").evaluateAll(els => els.map(e => e.getAttribute("href")));
    for (const needed of ["practice.html", "coach.html", "library.html", "premium.html", "contact.html", "privacy.html"]) {
      assert.ok(menuHrefs.some(h => h.includes(needed)), "menu missing " + needed);
    }
    await page.keyboard.press("Escape");
    // Top profile opens the sign-in modal (home) instead of leaving the page.
    const profile = page.locator(".v11-profile").first();
    if (await profile.isVisible().catch(() => false)) {
      await profile.click();
      await page.waitForTimeout(500);
      const modalOpen = await page.evaluate(() =>
        document.getElementById("accModal")?.classList.contains("open"));
      if (modalOpen) await page.keyboard.press("Escape");
    }

    await page.goto(base + "/practice.html", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".stage.is-selected .time .odo-digit");
    assert.equal(await page.locator(".stage-picker__button").count(), 5);
    assert.equal(await page.evaluate(() =>
      getComputedStyle(document.querySelector(".stage.is-selected .ring svg")).display), "none");
    assert.equal(await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth)), 0);

    await page.goto(base + "/library.html", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".v11-folder");
    assert.equal(await page.locator("#cards").isVisible(), false);
    await page.locator(".v11-folder").click();
    assert.equal(await page.locator("#cards").isVisible(), true);

    await page.goto(base + "/my-nepsis.html", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".v11-analytics .v11-barcol");
    assert.equal(await page.locator(".v11-barcol").count(), 6);
    assert.equal(await page.locator(".v11-barcol .bar").first().innerText(), "");
    assert.ok((await page.locator(".v11-barcol .mon").last().innerText()).length > 0);
    assert.ok((await page.locator(".v11-barcol .snum").last().innerText()).length > 0);
    // No profile tag before login.
    assert.equal(await page.locator(".v11-profiletag:not([hidden])").count(), 0);

    await page.goto(base + "/coach.html", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".v11-limitpill");
    assert.match(await page.locator(".v11-limitpill").innerText(), /5 σχέδια/);
    assert.match(await page.locator(".v11-limitpill").innerText(), /50/);

    await page.goto(base + "/premium.html", { waitUntil: "domcontentloaded" });
    assert.match(await page.locator("main").innerText(), /€3,99|€3\.99/);
    assert.match(await page.locator("main").innerText(), /€29,99|€29\.99/);

    await page.goto(base + "/contact.html", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#v11ContactForm");
    assert.match(await page.locator("main").innerText(), /Get in touch/);
    assert.equal(await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth)), 0);
    await page.close();
  }
  console.log("v11 redesign browser test passed");
} finally {
  await browser.close();
}
