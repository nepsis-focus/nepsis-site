/* Contrast guardrail — practice (Στάδια) + reset (Μικρή παύση).
 * Regression 2026-12-17: Brandy night v145 left dark-on-dark and
 * cream-on-white text on these two pages (their bodies are .wp, not .v11,
 * so the strong Brandy pass never reached them). Αλέξανδρος: «να φαίνονται
 * τα γράμματα τουλάχιστον». Every visible text element on both pages,
 * mobile + desktop, must meet WCAG contrast (4.5:1, 3:1 for large text)
 * against its composited background. Red blocks merge (AGENTS.md). */
import { chromium } from "playwright";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const PAGES = ["practice.html", "reset.html"];
const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "desktop", width: 1440, height: 900, isMobile: false, hasTouch: false }
];
const failures = [];
const check = (name, ok, detail = "") => { if (!ok) failures.push(`${name}${detail ? " — " + detail : ""}`); };

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--no-sandbox"]
});

async function newPage(vp, lang = "en") {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.isMobile, hasTouch: vp.hasTouch
  });
  await ctx.addInitScript(l => {
    try {
      localStorage.setItem("nepsis-lang", l);
      localStorage.setItem("nepsis-analytics-consent-v1", "denied");
      // PWA install prompt is a site-wide component (daily pair 12); keep
      // it out of this page-scoped scan so timing cannot flake the gate.
      localStorage.setItem("nepsis-pwa-install-dismissed-until", String(Date.now() + 86400000));
    } catch (e) {}
  }, lang);
  const page = await ctx.newPage();
  await page.route("**/*", route => {
    const u = route.request().url();
    if ((u.startsWith(base) || u.startsWith("data:") || u.startsWith("blob:")) && !u.includes("/sw.js")) return route.continue();
    return route.abort();
  });
  page._ctx = ctx;
  return page;
}

const scanContrast = () => {
  const parse = c => {
    const m = String(c).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(",").map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const over = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1
  });
  const out = [];
  for (const e of document.querySelectorAll("body *")) {
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1);
    // The back link lies on the wall of the title, a sibling; guardrails-browser measures it there.
    if (!own || e.disabled || e.closest(".back")) continue;
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if (s.display === "none" || s.visibility === "hidden" || r.width === 0 || r.height === 0) continue;
    let op = 1;
    const chain = [];
    for (let a = e; a; a = a.parentElement) { chain.push(a); op *= parseFloat(getComputedStyle(a).opacity || 1); }
    if (op < 0.05) continue;
    // Composite background layers bottom-up; gradient stops branch alternatives.
    let bgs = [{ r: 32, g: 10, b: 2, a: 1 }];
    for (const a of chain.reverse()) {
      const as = getComputedStyle(a);
      const img = as.backgroundImage;
      if (img && img !== "none" && img.includes("gradient")) {
        const stops = [...img.matchAll(/rgba?\([^)]+\)/g)].map(m => parse(m[0])).filter(Boolean);
        if (stops.length) bgs = bgs.flatMap(bg => stops.map(st => over(st, bg))).slice(0, 24);
      }
      const c = parse(as.backgroundColor);
      if (c && c.a > 0) bgs = bgs.map(bg => over(c, bg));
    }
    let fg = parse(s.color);
    if (e.namespaceURI && e.namespaceURI.includes("svg") && s.fill && s.fill !== "none") fg = parse(s.fill) || fg;
    const fill = s.webkitTextFillColor;
    if (!(e.namespaceURI && e.namespaceURI.includes("svg")) && fill && fill !== "rgba(0, 0, 0, 0)") fg = parse(fill) || fg;
    if (!fg) continue;
    const fs = parseFloat(s.fontSize), bold = parseInt(s.fontWeight) >= 700;
    const need = (fs >= 24 || (fs >= 18.66 && bold)) ? 3 : 4.5;
    let worst = Infinity;
    for (const bg of bgs) {
      const eff = over({ ...fg, a: (fg.a ?? 1) * op }, bg);
      worst = Math.min(worst, ratio(eff, bg));
    }
    if (worst < need) out.push({
      cr: +worst.toFixed(2), need,
      sel: e.tagName.toLowerCase() + "." + String(e.className).split(" ").join("."),
      txt: e.textContent.trim().slice(0, 44)
    });
  }
  return out.sort((a, b) => a.cr - b.cr);
};

for (const vp of VIEWPORTS) {
  for (const path of PAGES) {
    const page = await newPage(vp);
    const resp = await page.goto(`${base}/${path}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    check(`[${vp.name}] ${path} loads`, resp?.status() === 200, `HTTP ${resp?.status()}`);
    await page.waitForTimeout(800);
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        scrollTo(0, y); await new Promise(r => setTimeout(r, 110));
      }
      scrollTo(0, 0);
    });
    await page.waitForTimeout(500);
    const rows = await page.evaluate(scanContrast);
    check(`[${vp.name}] ${path} all text readable contrast`, rows.length === 0,
      rows.slice(0, 6).map(r => `${r.sel} "${r.txt}" ${r.cr}<${r.need}`).join(" | "));

    if (path === "reset.html") {
      // Daily simplicity 2026-12-18: one timer readout (orb count), one
      // clear primary action, and a next step back to studying.
      const resetUi = await page.evaluate(() => {
        const vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
        const timer = document.querySelector("#timer"), count = document.querySelector("#count");
        const start = document.querySelector("#start"), reset = document.querySelector("#reset");
        const next = document.querySelector(".reset-next");
        return {
          timerVisible: !!timer && vis(timer), countVisible: !!count && vis(count),
          startBg: start ? getComputedStyle(start).backgroundImage + getComputedStyle(start).backgroundColor : "",
          resetBg: reset ? getComputedStyle(reset).backgroundImage + getComputedStyle(reset).backgroundColor : "",
          nextVisible: !!next && vis(next), nextHref: next ? next.getAttribute("href") : ""
        };
      });
      check(`[${vp.name}] reset shows one timer readout`, resetUi.countVisible && !resetUi.timerVisible, JSON.stringify(resetUi));
      check(`[${vp.name}] reset Start is the clear primary`, resetUi.startBg !== resetUi.resetBg, JSON.stringify(resetUi));
      check(`[${vp.name}] reset has next step to practice`, resetUi.nextVisible && /practice/.test(resetUi.nextHref || ""), JSON.stringify(resetUi));
      await page.locator("#start").scrollIntoViewIfNeeded();
      await page.locator("#start").click();
      await page.waitForTimeout(400);
      const label = await page.locator("#start").textContent();
      check(`[${vp.name}] reset Start starts breathing`, /Pause|Παύση/.test(label || ""), label || "");
      await page.locator("#reset").click();
      await page.waitForTimeout(300);
      const timer = await page.locator("#timer").textContent();
      check(`[${vp.name}] reset Reset restores 02:00`, (timer || "").trim() === "02:00", timer || "");
      const rows2 = await page.evaluate(scanContrast);
      check(`[${vp.name}] reset contrast after taps`, rows2.length === 0,
        rows2.slice(0, 4).map(r => `${r.sel} "${r.txt}" ${r.cr}`).join(" | "));
    }
    if (path === "practice.html") {
      // Daily simplicity 2026-12-18: the hero must offer its one main
      // action on phones too (it was display:none <=430px, so the first
      // screen had no way to start).
      const heroCta = await page.evaluate(() => {
        const a = document.querySelector(".growth-quick__choice"); // v197: durations are the one start path
        if (!a) return { visible: false };
        const s = getComputedStyle(a), r = a.getBoundingClientRect();
        return { visible: s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height >= 44, h: Math.round(r.height) };
      });
      check(`[${vp.name}] practice duration main action visible`, heroCta.visible, JSON.stringify(heroCta));
      await page.locator("#practicePlanSummary").click(); await page.waitForTimeout(300);
      await page.locator("#flowReadyYes").scrollIntoViewIfNeeded();
      await page.locator("#flowReadyYes").click();
      await page.waitForTimeout(600);
      const rows2 = await page.evaluate(scanContrast);
      check(`[${vp.name}] practice contrast in flow step 2`, rows2.length === 0,
        rows2.slice(0, 6).map(r => `${r.sel} "${r.txt}" ${r.cr}<${r.need}`).join(" | "));
      // Walk the whole flow: contrast must hold on every step, including
      // the confirmation summary cards (cream-on-cream regression found
      // 2026-12-18 — the old test only reached step 2).
      await page.locator("#flowToRatio").scrollIntoViewIfNeeded();
      await page.locator("#flowToRatio").click();
      await page.waitForTimeout(600);
      const rows3 = await page.evaluate(scanContrast);
      check(`[${vp.name}] practice contrast in flow step 3 (rhythm)`, rows3.length === 0,
        rows3.slice(0, 6).map(r => `${r.sel} "${r.txt}" ${r.cr}<${r.need}`).join(" | "));
      await page.locator("#flowToConfirm").scrollIntoViewIfNeeded();
      await page.locator("#flowToConfirm").click();
      await page.waitForTimeout(600);
      const rows4 = await page.evaluate(scanContrast);
      check(`[${vp.name}] practice contrast in flow confirmation`, rows4.length === 0,
        rows4.slice(0, 6).map(r => `${r.sel} "${r.txt}" ${r.cr}<${r.need}`).join(" | "));
    }
    await page._ctx.close();
  }
}
await browser.close();
if (failures.length) {
  console.error("CONTRAST PRACTICE/RESET RED:\n" + failures.map(f => " - " + f).join("\n"));
  process.exit(1);
}
console.log("contrast practice/reset: GREEN (mobile+desktop, all text readable, taps work)");
