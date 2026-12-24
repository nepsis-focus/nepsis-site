/* Daily function design 2026-12-16 — Progress/My Nepsis + Diary pair.
 * Locks the fixes Αλέξανδρος approved a preview for, mobile AND desktop:
 *  - stat cards show their real numbers (0 for a guest), not blank cards
 *  - account modal is fixed/centred inside the viewport (it was pulled
 *    into page flow after the footer by body.v11>*{position:relative},
 *    so tapping sign-in showed nothing and left a huge gap)
 *  - no huge empty gap after the footer
 *  - badges/stat icons are line SVGs, not emoji/glyphs
 *  - diary passphrase show/hide works, "already have a diary" import
 *    exists on setup, footer links Privacy/Terms
 *  - consent panel can be closed with X and Escape without choosing */
import { chromium } from "playwright";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const failures = [];
function check(name, ok, detail = "") {
  if (!ok) failures.push(`${name}${detail ? " — " + detail : ""}`);
  return ok;
}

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
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("nepsis-lang", "el");
      localStorage.setItem("nepsis-analytics-consent-v1", "denied");
      localStorage.setItem("nepsis-pwa-install-dismissed-until", String(Date.now() + 86400000));
    } catch (e) {}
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
  const errors = [];
  page.on("pageerror", e => errors.push(e.message.slice(0, 160)));

  /* ---- Progress / My Nepsis ---- */
  await page.goto(`${base}/my-nepsis.html`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  const stats = await page.evaluate(() =>
    [...document.querySelectorAll(".dashboard-stats .stat strong")].map(el => ({
      text: el.textContent.trim(),
      visible: getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0
    })));
  check(`${vp.name} progress stat numbers visible`,
    stats.length === 4 && stats.every(s => s.visible && /^\d+$/.test(s.text)),
    JSON.stringify(stats));
  const icons = await page.evaluate(() => ({
    statSvg: document.querySelectorAll(".dashboard-stats .stat-icon svg").length,
    badgeSvg: document.querySelectorAll("#badgeGrid .award-icon svg").length,
    badgeText: document.getElementById("badgeGrid")?.innerText || ""
  }));
  check(`${vp.name} progress stat icons are svg`, icons.statSvg === 4, JSON.stringify(icons.statSvg));
  check(`${vp.name} badge icons are svg, no emoji`,
    icons.badgeSvg === 5 && !/[\u{1F300}-\u{1FAFF}]/u.test(icons.badgeText),
    JSON.stringify(icons.badgeSvg));
  const mission = await page.evaluate(() => ({
    disabled: document.getElementById("missionDone").disabled,
    hint: document.getElementById("missionHint")?.textContent.trim() || ""
  }));
  check(`${vp.name} mission disabled explains itself`,
    mission.disabled && mission.hint.length > 10, JSON.stringify(mission));

  // Account modal opens centred inside the viewport, closes with Escape.
  await page.click("#welcomeAction");
  await page.waitForTimeout(700);
  const modal = await page.evaluate(() => {
    const m = document.getElementById("accountModal");
    const card = m.querySelector(".account-card");
    const r = card.getBoundingClientRect();
    return {
      open: m.classList.contains("open"),
      pos: getComputedStyle(m).position,
      l: Math.round(r.left), r: Math.round(r.right),
      t: Math.round(r.top), b: Math.round(r.bottom),
      vw: innerWidth, vh: innerHeight,
      scrollW: card.scrollWidth, clientW: card.clientWidth, overflowX: getComputedStyle(card).overflowX
    };
  });
  check(`${vp.name} account modal fixed inside viewport`,
    modal.open && modal.pos === "fixed" && modal.l >= 0 && modal.r <= modal.vw &&
    modal.t >= 0 && modal.b <= modal.vh + 1, JSON.stringify(modal));
  check(`${vp.name} account modal no horizontal scroll`,
    modal.overflowX === "clip" || modal.overflowX === "hidden" || modal.scrollW <= modal.clientW + 1, JSON.stringify(modal));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  check(`${vp.name} account modal closes with Escape`,
    await page.evaluate(() => !document.getElementById("accountModal").classList.contains("open")));
  // Window-chrome red dot is the visible close control.
  await page.click("#welcomeAction");
  await page.waitForTimeout(600);
  await page.click("#accountModal .wc-red").catch(e =>
    check(`${vp.name} account modal red-dot tap`, false, String(e).slice(0, 140)));
  await page.waitForTimeout(400);
  check(`${vp.name} account modal closes with red dot`,
    await page.evaluate(() => !document.getElementById("accountModal").classList.contains("open")));

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(700);
  const gap = await page.evaluate(() => {
    const f = document.querySelector("footer");
    const r = f.getBoundingClientRect();
    return Math.round(document.documentElement.scrollHeight - (r.bottom + window.scrollY));
  });
  check(`${vp.name} progress no huge gap after footer`, gap <= 160, `gap ${gap}px`);
  check(`${vp.name} progress final practice CTA`,
    await page.evaluate(() => Boolean(document.querySelector(".final-cta a[href*='practice']"))));

  /* ---- Diary ---- */
  await page.goto(`${base}/diary.html`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  const diary = await page.evaluate(() => ({
    toggles: document.querySelectorAll("[data-pass-toggle]").length,
    haveDiary: Boolean(document.getElementById("importBackupSetup")),
    footer: [...document.querySelectorAll("footer a")].map(a => a.getAttribute("href"))
  }));
  check(`${vp.name} diary passphrase toggles present`, diary.toggles === 3, JSON.stringify(diary));
  check(`${vp.name} diary already-have import present`, diary.haveDiary);
  check(`${vp.name} diary footer privacy+terms`,
    diary.footer.some(h=>/(^|\/)privacy$/.test(h)) && diary.footer.some(h=>/(^|\/)terms$/.test(h)),
    JSON.stringify(diary.footer));
  await page.fill("#newPass", "dokimi-frasis-123");
  await page.click('[data-pass-toggle="newPass"]');
  await page.waitForTimeout(200);
  check(`${vp.name} diary show passphrase works`,
    await page.evaluate(() => document.getElementById("newPass").type === "text"));
  await page.click('[data-pass-toggle="newPass"]');
  await page.waitForTimeout(200);
  check(`${vp.name} diary hide passphrase works`,
    await page.evaluate(() => document.getElementById("newPass").type === "password"));

  /* ---- Consent panel close (production shape, shown manually) ---- */
  await page.evaluate(() => {
    try { localStorage.removeItem("nepsis-analytics-consent-v1"); } catch (e) {}
    const p = document.querySelector(".nepsis-consent-panel");
    if (p) p.hidden = false;
  });
  await page.waitForTimeout(200);
  const closeBtn = page.locator(".nepsis-consent-close");
  check(`${vp.name} consent close button present`, await closeBtn.count() === 1);
  await closeBtn.click().catch(e => check(`${vp.name} consent close tap`, false, String(e).slice(0, 140)));
  await page.waitForTimeout(300);
  const afterClose = await page.evaluate(() => ({
    hidden: document.querySelector(".nepsis-consent-panel").hidden,
    saved: localStorage.getItem("nepsis-analytics-consent-v1")
  }));
  check(`${vp.name} consent X closes without saving a choice`,
    afterClose.hidden && afterClose.saved === null, JSON.stringify(afterClose));
  await page.evaluate(() => { document.querySelector(".nepsis-consent-panel").hidden = false; });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  check(`${vp.name} consent Escape closes`,
    await page.evaluate(() => document.querySelector(".nepsis-consent-panel").hidden));

  check(`${vp.name} no page errors`, errors.length === 0, errors.join(" | "));
  await ctx.close();
}

await browser.close();
if (failures.length) {
  console.error("PROGRESS-DIARY FAILURES:\n- " + failures.join("\n- "));
  process.exit(1);
}
console.log("progress-diary-design: all green (mobile+desktop)");
