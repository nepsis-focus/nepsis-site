/* Nepsis design polish checklist (2026-12-17, saved collection 2/5).
 * Permanent gate inside the 4 checks: docs/design-polish-checklist.md.
 * Static part always runs; browser part runs when SITE_URL is set
 * (CI watchdog serves the site first). Red = does not go live. */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p), "utf8");
function walk(dir, ext) {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const p = join(dir, name);
    return statSync(join(root, p)).isDirectory() ? walk(p, ext)
      : p.endsWith(ext) ? [p] : [];
  });
}

/* --- tinted shadows only, svh only, text floor 12px --- */
const cssFiles = walk("assets/css", ".css").filter((p) => p !== "assets/css/islands.css");
for (const file of cssFiles) {
  const css = read(file);
  assert.ok(!/box-shadow:[^;}]*rgba\(\s*0\s*,\s*0\s*,\s*0\s*,/.test(css),
    `${file}: black shadow — use a brandy/bronze tinted shadow token`);
  assert.ok(!/\b100vh\b/.test(css), `${file}: 100vh — use 100svh`);
  for (const m of css.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) {
    assert.ok(parseFloat(m[1]) >= 12, `${file}: font-size ${m[1]}px below 12px floor`);
  }
  for (const m of css.matchAll(/font-size:\s*(?:clamp\()?\s*(\.\d+|0\.\d+)rem/g)) {
    assert.ok(parseFloat(m[1]) >= 0.75, `${file}: font-size ${m[1]}rem below 12px floor`);
  }
}

/* --- tokens: eased gradient, focus ring, tinted shadows --- */
const tokens = read("assets/css/tokens.css");
assert.match(tokens, /--ds-gradient:[^;]*,[^;]*,[^;]*,/, "tokens: --ds-gradient needs eased multi-stops");
assert.ok(tokens.includes("--ds-focus-ring"), "tokens: --ds-focus-ring missing");
assert.ok(!/--ds-shadow-[a-z]+:[^;]*rgba\(\s*0\s*,/.test(tokens), "tokens: shadow not tinted");
const polish = read("assets/css/polish.css");
assert.match(polish, /:focus-visible/, "polish.css: global focus-visible ring missing");
assert.match(polish, /white-space:\s*nowrap/, "polish.css: button no-wrap rule missing");

/* --- meta / OG / Twitter / canonical on every page --- */
/* Real pages only: root *.html + tips/*.html. The index.html stub files are
   noindex redirect stubs (trailing-slash.test.mjs) — canonical only. */
const pages = readdirSync(root).filter((p) => p.endsWith(".html") && !p.startsWith("google"));
const tipPages = readdirSync(join(root, "tips"))
  .filter((p) => p.endsWith(".html")).map((p) => "tips/" + p);
for (const page of [...pages, ...tipPages]) {
  const html = read(page);
  for (const needle of ['name="description"', 'rel="canonical"',
    'property="og:title"', 'property="og:description"', 'property="og:image"',
    'property="og:url"', 'name="twitter:card"', 'name="twitter:title"',
    'name="twitter:description"', 'name="twitter:image"']) {
    assert.ok(html.includes(needle), `${page}: missing ${needle}`);
  }
}
console.log(`polish-checklist static: OK (${cssFiles.length} css, ${pages.length + tipPages.length} pages)`);

/* --- browser: wrapped buttons, focus ring, h-scroll, fps (mobile) --- */
if (!process.env.SITE_URL) {
  console.log("polish-checklist browser: skipped (no SITE_URL)");
  process.exit(0);
}
const { chromium } = await import("playwright");
const base = process.env.SITE_URL.replace(/\/$/, "");
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
const failures = [];
const check = (name, ok, detail = "") => { if (!ok) failures.push(`${name} ${detail}`); };

for (const vp of [{ name: "mobile", width: 390, height: 844 },
                  { name: "desktop", width: 1440, height: 900 }]) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.name === "mobile", hasTouch: vp.name === "mobile"
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("nepsis-lang", "el");
      localStorage.setItem("nepsis-analytics-consent-v1", "denied");
    } catch (e) {}
  });
  for (const path of ["index.html", "practice.html", "premium.html", "my-nepsis.html", "community.html"]) {
    const page = await ctx.newPage();
    await page.route("**/*", (r) =>
      r.request().url().startsWith(base) ? r.continue() : r.abort());
    await page.goto(`${base}/${path}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(650);
    const r = await page.evaluate(() => {
      const wrapped = [];
      document.querySelectorAll(".btn, .btn-primary, .primary, .tool-button, .coach-btn")
        .forEach((el) => {
          const s = getComputedStyle(el), rect = el.getBoundingClientRect();
          if (!el.checkVisibility() || !rect.width || s.display === "none") return; // closed <details> (v197)
          const lh = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.2;
          const inner = rect.height - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
          const txt = (el.innerText || "").trim().replace(/\s+/g, " ");
          if (txt && inner > lh * 1.7) wrapped.push(txt.slice(0, 40));
        });
      return { wrapped, hscroll: document.documentElement.scrollWidth - innerWidth };
    });
    check(`no-wrap ${path} [${vp.name}]`, r.wrapped.length === 0, r.wrapped.join(" | "));
    check(`no-hscroll ${path} [${vp.name}]`, r.hscroll <= 0, `+${r.hscroll}px`);
    await page.close();
  }
  await ctx.close();
}

/* focus ring visible on keyboard focus (desktop index) */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.route("**/*", (r) => r.request().url().startsWith(base) ? r.continue() : r.abort());
  await page.goto(`${base}/index.html`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(650);
  let ring = "";
  for (let i = 0; i < 12 && !ring; i++) {
    await page.keyboard.press("Tab");
    ring = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return "";
      const s = getComputedStyle(el);
      return (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) ||
        (s.boxShadow && s.boxShadow !== "none") ? `${el.tagName}.${el.className}` : "";
    });
  }
  check("focus-ring visible", Boolean(ring), "no outline/shadow on tab focus");
  await ctx.close();
}

/* fps / jank: mobile scroll, index + practice, avg >= 24fps */
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true
  });
  await ctx.addInitScript(() => {
    try { localStorage.setItem("nepsis-analytics-consent-v1", "denied"); } catch (e) {}
  });
  for (const path of ["index.html", "practice.html"]) {
    const page = await ctx.newPage();
    await page.route("**/*", (r) => r.request().url().startsWith(base) ? r.continue() : r.abort());
    await page.goto(`${base}/${path}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(800);
    const fps = await page.evaluate(() => new Promise((res) => {
      const frames = []; let last = performance.now(), y = 0;
      (function tick(t) {
        frames.push(t - last); last = t; y += 14; scrollTo(0, y);
        if (frames.length < 150) requestAnimationFrame(tick);
        else {
          frames.shift();
          const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
          res({ avgFps: Math.round(1000 / avg), long: frames.filter((f) => f > 50).length, n: frames.length });
        }
      })(performance.now());
    }));
    console.log(`polish fps mobile scroll ${path}: avg ${fps.avgFps}fps, long frames ${fps.long}/${fps.n}`);
    let best = fps.avgFps;
    if (best < 24) {
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(400);
      const again = await page.evaluate(() => new Promise((res) => {
        const frames = []; let last = performance.now(), y = 0;
        (function tick(t) {
          frames.push(t - last); last = t; y += 14; scrollTo(0, y);
          if (frames.length < 150) requestAnimationFrame(tick);
          else {
            frames.shift();
            const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
            res(Math.round(1000 / avg));
          }
        })(performance.now());
      }));
      console.log(`polish fps remeasure ${path}: avg ${again}fps`);
      best = Math.max(best, again);
    }
    check(`fps>=24 ${path}`, best >= 24, `avg ${best}fps`);
    await page.close();
  }
  await ctx.close();
}
await browser.close();
if (failures.length) {
  console.error("POLISH CHECKLIST RED:\n" + failures.map((f) => " - " + f).join("\n"));
  process.exit(1);
}
console.log("polish-checklist browser: OK");
