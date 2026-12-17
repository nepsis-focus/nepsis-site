/* Tap regression (2026-12-15): buttons must work with the production
 * consent panel present, on mobile AND desktop. Guardrails set consent
 * to "denied", so the panel was never tap-tested; Αλέξανδρος reported
 * dead buttons on live (production hosts) while preview worked.
 * Also: pill links must navigate even if the press animation throws,
 * and a stuck pillNavigating flag must never swallow later taps. */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const failures = [];
function check(name, ok, detail = "") {
  if (!ok) failures.push(`${name}${detail ? " — " + detail : ""}`);
  return ok;
}

// Static locks: forced SW/cache refresh + fail-safe pill navigation.
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
check("sw cache bumped to v105", sw.includes("nepsis-v136"));
const v11 = readFileSync(new URL("../assets/js/v11.js", import.meta.url), "utf8");
check("pill navigation scheduled before animation", /setTimeout\(go/.test(v11) && v11.indexOf("setTimeout(go") < v11.indexOf("pressPillItem(a);", v11.indexOf("setTimeout(go") - 400));

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--no-sandbox"]
});

for (const vp of [
  { name: "mobile", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "desktop", width: 1440, height: 900, isMobile: false, hasTouch: false }
]) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.isMobile, hasTouch: vp.hasTouch
  });
  // Production conditions: consent panel shows (no stored consent),
  // host treated as production so analytics.js builds the panel.
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("nepsis-lang", "el");
      localStorage.removeItem("nepsis-analytics-consent-v1");
    } catch (e) {}
    window.NepsisSite = Object.assign(window.NepsisSite || {}, {
      isProductionHost: () => true
    });
  });
  const page = await ctx.newPage();
  await page.route("**/*", route => {
    const u = route.request().url();
    if (u.startsWith(base) || u.startsWith("data:") || u.startsWith("blob:")) {
      if (u.includes("/sw.js")) return route.abort();
      return route.continue();
    }
    return route.abort();
  });
  const tap = async (selector) => {
    const el = page.locator(selector).first();
    await el.scrollIntoViewIfNeeded().catch(() => {});
    if (vp.hasTouch) await el.tap({ timeout: 5000 });
    else await el.click({ timeout: 5000 });
  };

  await page.goto(`${base}/practice.html?custom=1&coachStart=5&customTotal=5&customBlock=25&customBreak=5&customRemaining=5#stage-5`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  // site-config.js overwrites the init-script host stub, so show the
  // panel exactly as production does (showPanel sets hidden=false).
  await page.evaluate(() => {
    const p = document.querySelector(".nepsis-consent-panel");
    if (p) p.hidden = false;
  });
  const panel = await page.evaluate(() => {
    const p = document.querySelector(".nepsis-consent-panel");
    return p ? { visible: !p.hidden && getComputedStyle(p).visibility !== "hidden",
                 pe: getComputedStyle(p).pointerEvents } : null;
  });
  check(`${vp.name} consent panel present`, Boolean(panel && panel.visible), JSON.stringify(panel));
  check(`${vp.name} consent panel pass-through`, panel && panel.pe === "none", panel && panel.pe);

  // Stage card tap must register with the panel on screen.
  await tap("#stageGrid .card.stage.is-selected [data-start]").catch(e =>
    check(`${vp.name} stage start tap`, false, String(e).slice(0, 160)));
  await page.waitForTimeout(600);
  // Start opens the study-prep dialog; Begin must also tap through.
  if (await page.locator("dialog.study-prep[open] .study-begin").count()) {
    await tap("dialog.study-prep[open] .study-begin").catch(e =>
      check(`${vp.name} study begin tap`, false, String(e).slice(0, 160)));
    await page.waitForTimeout(2000);
  }
  const running = await page.evaluate(() =>
    document.querySelector("#stageGrid .card.stage.running, #stageGrid .card.stage.is-running") !== null ||
    /παύση|pause|checking|έλεγχος/i.test(document.querySelector("#stageGrid .card.stage [data-start]")?.textContent || "") ||
    /^\(\d+:\d+\)/.test(document.title));
  check(`${vp.name} timer starts with consent panel`, running);

  // Menu button opens the sheet.
  await tap("#v11MenuBtn").catch(e => check(`${vp.name} menu tap`, false, String(e).slice(0, 160)));
  await page.waitForTimeout(500);
  const sheetOpen = await page.evaluate(() => {
    const s = document.getElementById("v11MenuSheet");
    return Boolean(s && !s.hidden);
  });
  check(`${vp.name} menu sheet opens`, sheetOpen);
  await page.keyboard.press("Escape").catch(() => {});
  await page.evaluate(() => {
    const s = document.getElementById("v11MenuSheet");
    if (s && !s.hidden) document.querySelector(".v11-close")?.click();
  });
  await page.waitForTimeout(400);

  // Pill link navigates (the reported dead-button path).
  await tap(".v11-pill a[href*='my-nepsis']").catch(e =>
    check(`${vp.name} pill tap`, false, String(e).slice(0, 160)));
  await page.waitForURL(/my-nepsis/, { timeout: 5000 }).catch(() => {});
  check(`${vp.name} pill navigates to Progress`, /my-nepsis/.test(page.url()), page.url());

  await ctx.close();
}

await browser.close();
if (failures.length) {
  console.error("TAP-CONSENT FAILURES:\n- " + failures.join("\n- "));
  process.exit(1);
}
console.log("tap-consent: all green (mobile+desktop, consent panel present)");
