/* Nepsis guardrails: Αλέξανδρος' standing rules (AGENTS.md), on every page, on a phone and on a computer.
   What each control does is tested in functions-browser.test.mjs; this file is about what the eye and the thumb meet.
   Checks that carry the word REGRESSION are named after a problem he photographed. */
import { readdirSync } from "node:fs";
import { chromium } from "playwright";

const root = new URL("..", import.meta.url);
const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const REDIRECTS = ["students.html", "focus-rooms.html"];
const html = (dir) => readdirSync(new URL(dir, root)).filter((f) => f.endsWith(".html") && !f.startsWith("google") && !REDIRECTS.includes(f));
const PAGES = [...html("."), ...html("tips").map((f) => `tips/${f}`)];
const SCREENS = [
  { name: "phone", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "computer", width: 1440, height: 900, isMobile: false, hasTouch: false }
];
const failures = [];
const check = (name, ok, detail = "") => { if (!ok) failures.push(`${name}${detail ? " — " + String(detail).slice(0, 400) : ""}`); };
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });

async function open(screen, path, lang = "el", more = {}) {
  const context = await browser.newContext({ viewport: { width: screen.width, height: screen.height }, isMobile: screen.isMobile, hasTouch: screen.hasTouch, reducedMotion: "reduce", ...more });
  await context.addInitScript((l) => {
    if (window !== top) return;
    localStorage.setItem("nepsis-lang", l);
    localStorage.setItem("nepsis-analytics-consent-v1", "denied");
  }, lang);
  await context.route((url) => url.origin !== new URL(base).origin || /\/sw\.js/.test(url.pathname), (route) => route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.errors = [];
  page.on("pageerror", (error) => page.errors.push(error.message));
  page.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(base) && !path.startsWith("404")) page.errors.push(`${r.status()} ${r.url()}`); });
  page.status = (await page.goto(`${base}/${path}`, { waitUntil: "load" }))?.status();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  return page;
}

/* Runs inside the page. Everything folded away is opened first, so nothing hides from the check. */
function look() {
  document.querySelectorAll("details").forEach((d) => { d.open = true; });
  const vw = innerWidth, out = {};
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const name = (e) => `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}.${String(e.className?.baseVal ?? e.className).split(" ")[0]} "${(e.innerText || e.getAttribute("aria-label") || "").trim().slice(0, 28)}"`;
  const all = [...document.querySelectorAll("body *")].filter((e) => !e.closest("svg *") && seen(e) && !e.closest(".np-newsletter-honeypot"));
  const clipped = (e) => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== "visible") return true; return false; };

  out.scroll = document.documentElement.scrollWidth - vw;
  out.offSide = all.filter((e) => { const r = e.getBoundingClientRect(); return (r.left < -2 || r.right > vw + 2) && (e.innerText || "").trim() && r.width <= vw * 1.6 && !clipped(e); }).map(name).slice(0, 4);
  out.fields = all.filter((e) => e.matches("input:not([type=checkbox],[type=radio],[type=range],[type=file]),select,textarea") && parseFloat(getComputedStyle(e).fontSize) < 16).map(name);
  out.small = all.filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(name).slice(0, 4);

  // A control may be smaller than 44px only inside a line of text (WCAG 2.5.8 makes the same exception).
  const inline = (e) => e.tagName === "A" && getComputedStyle(e).display === "inline" && (e.parentElement.innerText || "").trim().length > (e.innerText || "").trim().length + 1;
  out.taps = all.filter((e) => e.matches("a[href],button,summary,select,input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden])") && !inline(e)).filter((e) => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map((e) => `${name(e)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`).slice(0, 6);
  out.tight = all.filter((e) => e.matches(".btn,button")).filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== "visible").map(name).slice(0, 4);

  const rgb = (c) => { const m = c.match(/[\d.]+/g)?.map(Number) || [0, 0, 0, 0]; return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  // White boxes (2026-12-18): no large near-white surface. The QR square needs white to be read.
  out.white = all.filter((e) => { const r = e.getBoundingClientRect(), c = rgb(getComputedStyle(e).backgroundColor); return r.width > 60 && r.height > 24 && c.a > 0.5 && lum(c) > 0.86 && !e.closest('[class*="qr"],[id*="Qr"]'); }).map(name).slice(0, 4);

  const walls = [...document.querySelectorAll(".wall,.wp-head,.page-heading,.page-title")].filter(seen);
  // The back link lies over the textured wall of the title; everything else takes the colour of the box it is in.
  const under = (e) => {
    const r = e.getBoundingClientRect();
    if (e.closest(".back-row,header")) {
      const wall = walls.find((w) => { const q = w.getBoundingClientRect(); return r.top >= q.top - 1 && r.bottom <= q.bottom + 1; });
      if (wall) return rgb(getComputedStyle(wall).backgroundColor);
    }
    if (/url\(/.test(getComputedStyle(e).backgroundImage)) return null; // a pictured key: its colour is in the picture
    for (let a = e; a !== document.body; a = a.parentElement) {
      const c = rgb(getComputedStyle(a).backgroundColor), behind = getComputedStyle(a, "::before"), w = rgb(behind.backgroundColor);
      if (c.a > 0.9) return c;
      if (behind.content !== "none" && behind.position === "absolute" && w.a > 0.9) return w;
    }
    return rgb(getComputedStyle(document.body).backgroundColor);
  };
  const seenPairs = new Set();
  out.faint = [];
  for (const e of all) {
    if (e.closest("[disabled],[aria-disabled=true],[aria-hidden=true],.is-disabled") || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
    const s = getComputedStyle(e), ink = rgb(s.color), wall = under(e);
    if (!wall || ink.a < 0.05) continue;
    const mix = ink.a < 1 ? { r: ink.r * ink.a + wall.r * (1 - ink.a), g: ink.g * ink.a + wall.g * (1 - ink.a), b: ink.b * ink.a + wall.b * (1 - ink.a) } : ink;
    const [hi, lo] = [lum(mix), lum(wall)].sort((a, b) => b - a), ratio = (hi + 0.05) / (lo + 0.05), size = parseFloat(s.fontSize);
    const need = size >= 24 || (size >= 18.66 && +s.fontWeight >= 700) ? 3 : 4.5;
    const key = s.color + JSON.stringify(wall);
    if (ratio < need && !seenPairs.has(key)) { seenPairs.add(key); out.faint.push(`${name(e)} ${ratio.toFixed(2)}`); }
  }
  out.faint = out.faint.slice(0, 5);

  const foot = document.querySelector("footer"), main = document.querySelector("main");
  out.gap = foot && main ? Math.round(foot.getBoundingClientRect().top - main.getBoundingClientRect().bottom) : 0;
  out.header = [...document.querySelectorAll("header a,header button")].filter(seen).map((e) => { const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return top && (e.contains(top) || top.contains(e)) ? "" : name(e); }).filter(Boolean);
  out.h1 = document.querySelectorAll("h1").length;
  out.zoom = /maximum-scale=1(?!\d)|user-scalable=no/.test(document.querySelector("meta[name=viewport]")?.content || "");
  out.twoLang = document.querySelectorAll(".nepsis-lang-btn").length;
  out.icons = /[\u2304\u25b7\u2715\ufffd]/.test(document.body.innerText);
  // The same page on both screens: the order of its headings and its links (Αλέξανδρος 2026-12-26).
  out.order = [...document.querySelectorAll("main h1,main h2,main h3,main a[href],main button")].filter(seen).map((e) => e.tagName + ":" + (e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 40)).filter((t) => !/^\w+:$/.test(t));
  return out;
}

const order = {};
const sweep = PAGES.flatMap((path) => [...SCREENS.map((s) => [s, path, "el"]), [SCREENS[0], path, "de"]]);
await Promise.all(Array.from({ length: 4 }, async () => {
  while (sweep.length) {
    const [screen, path, lang] = sweep.shift(), at = `[${screen.name} ${lang}] ${path}`;
    try {
      const page = await open(screen, path, lang);
      const d = await page.evaluate(look);
      check(`${at} loads`, page.status === 200, page.status);
      check(`${at} no-horizontal-overflow`, d.scroll <= 0, `+${d.scroll}px`);
      check(`REGRESSION no-sideways-clipping ${at}`, !d.offSide.length, d.offSide.join("; "));
      check(`${at} fields-16px-no-ios-zoom`, !d.fields.length, d.fields.join("; "));
      check(`${at} text-12px-or-more`, !d.small.length, d.small.join("; "));
      check(`${at} every-control-44px`, !d.taps.length, d.taps.join("; "));
      check(`${at} button-text-fits`, !d.tight.length, d.tight.join("; "));
      check(`REGRESSION no-white-box ${at}`, !d.white.length, d.white.join("; "));
      check(`${at} readable-contrast`, !d.faint.length, d.faint.join("; "));
      check(`REGRESSION no-huge-empty-gap-above-footer ${at}`, d.gap <= 96, `${d.gap}px`);
      check(`${at} header-never-covered`, !d.header.length, d.header.join("; "));
      check(`${at} one-title`, d.h1 === 1, d.h1);
      check(`REGRESSION zoom-open ${at}`, !d.zoom);
      check(`${at} one-language-button`, d.twoLang === 1, d.twoLang);
      check(`REGRESSION no-tofu-icons ${at}`, !d.icons);
      check(`${at} no-page-errors`, !page.errors.length, page.errors.join("; "));
      if (lang === "el") (order[path] ??= {})[screen.name] = d.order;
      if (screen.name === "phone" && lang === "el") {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.waitForTimeout(120);
        check(`[320px] ${path} no-horizontal-overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const small = await page.evaluate(look);
        check(`REGRESSION no-sideways-clipping [320px] ${path}`, !small.offSide.length, small.offSide.join("; "));
        check(`[320px] ${path} button-text-fits`, !small.tight.length, small.tight.join("; "));
      }
      await page.context().close();
    } catch (error) { check(`${at} opens`, false, error.message); }
  }
}));
for (const [path, { phone = [], computer = [] }] of Object.entries(order)) {
  // One button is meant to differ: a phone is put face down, a computer goes to full screen.
  const same = (t) => t.replace(/^BUTTON:Σε πλήρη οθόνη .*/, "phone-down").replace(/^BUTTON:Με το κινητό ανάποδα .*/, "phone-down");
  const differ = phone.findIndex((t, i) => same(t) !== same(computer[i] ?? ""));
  check(`same-page-on-phone-and-computer ${path}`, phone.length === computer.length && differ < 0, `phone "${phone[differ < 0 ? computer.length : differ]}" / computer "${computer[differ < 0 ? phone.length : differ]}"`);
}

/* ---- windows: opaque, on top, one at a time, every action reachable ---- */
const windowState = (selector) => {
  const box = document.querySelector(selector); if (!box) return { missing: true };
  const r = box.getBoundingClientRect(), bg = getComputedStyle(box).backgroundColor.match(/[\d.]+/g).map(Number);
  const deaf = [];
  for (const e of box.querySelectorAll("button,a[href],input,textarea")) {
    if (!e.checkVisibility() || e.disabled) continue;
    e.scrollIntoView({ block: "center" });
    const q = e.getBoundingClientRect(); if (!q.width) continue;
    const top = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
    if (!top || !(e.contains(top) || top.contains(e))) deaf.push((e.innerText || e.id).trim().slice(0, 30));
    if (q.height < 43.5 && e.type !== "range" && e.type !== "checkbox") deaf.push(`${(e.innerText || e.id).trim().slice(0, 20)} ${Math.round(q.height)}px`);
  }
  return { opaque: (bg[3] ?? 1) >= 0.95, inside: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1, centred: Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 24, deaf };
};
await Promise.all(SCREENS.map(async (screen) => {
  const at = `[${screen.name}]`;
  const step = async (name, run) => { try { await run(); } catch (error) { check(`${name} ${at}`, false, error.message.split("\n")[0]); } };
  await step("REGRESSION voice-dialog-not-tappable", async () => {
    const page = await open({ ...screen, height: 640 }, "practice.html");
    await page.locator("#practiceMore > summary").click(); await page.locator("#practiceIntention > summary").click();
    await page.locator("#voiceIntentionEntry").click();
    await page.waitForTimeout(350);
    const w = await page.evaluate(windowState, ".vi-card");
    check(`REGRESSION voice-dialog-not-tappable-or-stuck-left ${at}`, w.opaque && w.inside && w.centred && !w.deaf.length, JSON.stringify(w));
    await page.locator("#voiceIntentionClose").click();
    await page.context().close();
  });
  await step("account window", async () => {
    const page = await open(screen, "my-nepsis.html");
    await page.locator("#accountBtn").click();
    await page.waitForTimeout(350);
    const s = await page.evaluate(windowState, ".account-card");
    check(`account-window-opaque-and-reachable ${at}`, s.opaque && s.inside && !s.deaf.length, JSON.stringify(s));
    await page.context().close();
  });
  await step("REGRESSION focus-sounds", async () => {
    const page = await open(screen, "contact.html");
    await page.locator("#menuBtn").click();
    await page.locator("[data-open-sounds]:visible").click();
    await page.locator("#nepsisAmbientPanel").waitFor({ state: "visible", timeout: 15000 }); // its script loads on the first tap
    await page.waitForTimeout(350);
    const s = await page.evaluate(windowState, "#nepsisAmbientPanel");
    check(`REGRESSION focus-sounds-panel-opaque-over-email-form ${at}`, s.opaque && s.inside && !s.deaf.length, JSON.stringify(s));
    check(`menu-closes-when-sounds-open ${at}`, await page.evaluate(() => !document.querySelector("#siteMenu").classList.contains("open")));
    await page.context().close();
  });
  await step("menu", async () => {
    const page = await open(screen, "faq.html");
    await page.locator("#menuBtn").click();
    await page.waitForTimeout(400);
    const s = await page.evaluate(windowState, "#siteMenu");
    check(`menu-opaque-and-reachable ${at}`, s.opaque && !s.deaf.length, JSON.stringify(s));
    const sizes = await page.evaluate(() => [...new Set([...document.querySelectorAll(".menu__group a")].map((a) => getComputedStyle(a.querySelector("b,strong") || a).fontSize))]);
    check(`REGRESSION menu-items-same-size ${at}`, sizes.length === 1, sizes.join());
    const links = await page.evaluate(() => [...document.querySelectorAll(".menu__group a")].map((a) => a.getAttribute("href")));
    check(`menu-reaches-every-function ${at}`, ["practice", "break", "reset", "library", "exams", "my-nepsis", "diary", "community", "premium"].every((p) => links.includes(p)), links.join());
    await page.context().close();
  });
  await step("timer", async () => {
    const page = await open(screen, "practice.html");
    await page.context().route("**/functions/v1/focus-timer", (route) => route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, json: { ok: true, active: true, remaining_seconds: 1500 } }));
    await page.locator('.growth-quick__choice[data-minutes="25"]').click();
    await page.locator("#stage-25.is-running").waitFor();
    await page.waitForTimeout(1200);
    const t = await page.evaluate(() => {
      const time = document.querySelector("#stage-25 [data-time]").getBoundingClientRect(), ring = document.querySelector("#stage-25 .ring").getBoundingClientRect(), pause = document.querySelector("#stage-25 [data-start]").getBoundingClientRect();
      return { timeInRing: time.left >= ring.left && time.right <= ring.right && time.top >= ring.top && time.bottom <= ring.bottom, pauseOnScreen: pause.bottom <= innerHeight && pause.top > 0, clear: pause.top >= ring.bottom - 2 || pause.left >= ring.right, side: document.documentElement.scrollWidth - innerWidth };
    });
    check(`REGRESSION running-timer-digits-inside-and-pause-in-reach ${at}`, t.timeInRing && t.pauseOnScreen && t.clear && t.side <= 0, JSON.stringify(t));
    await page.context().close();
  });
  await step("reduced motion and keyboard", async () => {
    const page = await open(screen, "index.html");
    await page.keyboard.press("Tab");
    check(`skip-link-first ${at}`, await page.evaluate(() => document.activeElement.getAttribute("href")?.startsWith("#")));
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      const ring = await page.evaluate(() => { const el = document.activeElement; return [el, ...el.parentElement.children].some((e) => { const s = getComputedStyle(e); return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2; }); });
      check(`visible-focus-ring stop ${i} ${at}`, ring);
    }
    await page.context().close();
  });
}));

await browser.close();
if (failures.length) {
  console.error(`GUARDRAILS FAILED (${failures.length}):`);
  for (const f of failures) {
    console.error(" ✗ " + f);
    if (process.env.GITHUB_ACTIONS) console.log(`::error title=Guardrails::${f.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A")}`);
  }
  process.exit(1);
}
console.log(`GUARDRAILS GREEN: ${PAGES.length} pages, phone and computer, Greek and German.`);
