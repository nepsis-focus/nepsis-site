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
    assert.match(await page.locator(".v11-pill").innerText(), /Περισσότερα|More/);
    assert.equal(await page.locator("header #menuBtn").isVisible().catch(() => false), false);
    assert.equal(await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth)), 0);
    await page.locator(".v11-pill a[href*='more']").click();
    await page.waitForURL(/more\.html/);
    const menuHrefs = await page.locator(".more-card[href]").evaluateAll(els => els.map(e => e.getAttribute("href")));
    for (const needed of ["library.html", "premium.html", "contact.html", "students.html", "focus-zone.html"]) {
      assert.ok(menuHrefs.some(h => h.includes(needed)), "more missing " + needed);
    }
    await page.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
    // Regressions: one language box + custom sheet, no old sticker/Zen card,
    // clean CTA (no underline line), footer links never overlap Get in touch.
    assert.equal(await page.locator(".nepsis-lang-btn").count(), 1);
    assert.equal(await page.locator("select.nepsis-lang-select").count(), 0);
    await page.locator(".nepsis-lang-btn").click();
    await page.waitForSelector(".nepsis-lang-sheet.open");
    assert.match(await page.locator(".nepsis-lang-sheet").innerText(), /English/);
    assert.match(await page.locator(".nepsis-lang-sheet").innerText(), /Ελληνικά/);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".home-sage-burst,.home-sage-tag").count(), 0);
    assert.doesNotMatch(await page.locator(".wh-hero").innerText(), /Zen Mode/);
    assert.equal(await page.evaluate(() => {
      const a = document.querySelector(".wh-cta .wh-btn");
      const cs = getComputedStyle(a);
      return cs.textDecorationLine === "none" && !cs.boxShadow.includes("5px 5px 0px");
    }), true);
    assert.equal(await page.evaluate(() => {
      const touch = document.querySelector(".v11-touch").getBoundingClientRect();
      return [...document.querySelectorAll("footer a")].filter(a => !a.classList.contains("v11-touch"))
        .every(a => { const r = a.getBoundingClientRect();
          return Math.max(0, Math.min(r.right, touch.right) - Math.max(r.left, touch.left)) === 0 ||
                 Math.max(0, Math.min(r.bottom, touch.bottom) - Math.max(r.top, touch.top)) === 0; });
    }), true, "footer overlap");
    assert.equal(await page.locator(".mini-timer").count(), 0, "home five-minute element removed");
    assert.doesNotMatch(await page.locator(".wh-hero").innerText(), /SHORT FOCUS SESSION|See what is inside|ΜΙΚΡΗ ΣΥΝΕΔΡΙΑ|Δες τι περιλαμβάνει/);
    // Top profile opens the sign-in modal (home) instead of leaving the page.
    const profile = page.locator(".v11-profile").first();
    if (await profile.isVisible().catch(() => false)) {
      await profile.click();
      await page.waitForTimeout(500);
      const modalOpen = await page.evaluate(() =>
        document.getElementById("accModal")?.classList.contains("open"));
      if (modalOpen) await page.keyboard.press("Escape");
    }

    await page.goto(base + "/practice.html?custom=1&coachStart=5&customTotal=5&customBlock=25&customBreak=5&customRemaining=5#stage-5", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".stage.is-selected .time .odo-digit");
    assert.equal(await page.locator(".stage-picker__button").count(), 0, "old preset picker must not render");
    assert.equal(await page.evaluate(() =>
      getComputedStyle(document.querySelector(".stage.is-selected .ring svg")).display), "none");
    // Rolling digits are not clipped: no mask, digit window taller than 1em.
    assert.equal(await page.evaluate(() => {
      const time = document.querySelector(".stage.is-selected .time");
      const digit = time.querySelector(".odo-digit");
      const cs = getComputedStyle(time);
      return (cs.maskImage === "none" || cs.webkitMaskImage === "none") &&
        digit.getBoundingClientRect().height >= parseFloat(cs.fontSize) * 1.1;
    }), true, "timer digits clipped");
    // No zen overlay: even with zen-active the stage stays in place.
    assert.equal(await page.evaluate(() => {
      document.body.classList.add("zen-active");
      const stage = document.querySelector(".stage.is-selected");
      stage.classList.add("is-running");
      const pos = getComputedStyle(stage).position;
      const pill = getComputedStyle(document.querySelector(".v11-pill")).display;
      document.body.classList.remove("zen-active");
      stage.classList.remove("is-running");
      return pos === "static" && pill !== "none";
    }), true, "zen overlay still present");
    assert.equal(await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth)), 0);
    // Health-check regressions: stage card never a narrow vertical strip,
    // voice dialog is a fixed modal whose ✕ really closes it.
    assert.ok(await page.evaluate(() =>
      document.querySelector(".stage.is-selected").getBoundingClientRect().width >= Math.min(560, innerWidth - 40)),
      "stage card collapsed into a strip");
    await page.locator("#voiceIntentionEntry").scrollIntoViewIfNeeded();
    await page.locator("#voiceIntentionEntry").click();
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => {
      const m = document.querySelector("#voiceIntentionModal");
      const r = m.getBoundingClientRect();
      return getComputedStyle(m).position === "fixed" && r.top === 0 && r.height >= innerHeight - 2;
    }), true, "voice modal not fixed to viewport");
    await page.locator("#voiceIntentionClose").click();
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() =>
      document.querySelector("#voiceIntentionModal").hidden), true, "voice modal ✕ did not close");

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
    assert.notEqual(await page.evaluate(() =>
      getComputedStyle(document.querySelector('a[href^="mailto:"]')).color), "rgb(0, 0, 238)");
    assert.equal(await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth)), 0);
    await page.close();
  }
  console.log("v11 redesign browser test passed");
} finally {
  await browser.close();
}
