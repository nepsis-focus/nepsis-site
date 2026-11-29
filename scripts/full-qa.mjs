#!/usr/bin/env node
/* Full visual + behaviour QA for the Nepsis site (all 22 visitor-facing pages).

   Not part of CI (it takes several minutes). Run it by hand against a local
   static server or a deployed preview:

     python3 -m http.server 4173 &
     npm install --no-save playwright && npx playwright install chromium
     BASE=http://127.0.0.1:4173 node scripts/full-qa.mjs
     BASE=https://<preview>.workers.dev OUT=./qa-out node scripts/full-qa.mjs

   Env: BASE, OUT, PAGES=a,b, WIDTHS=1280,390,320, LANGS=el,en, SHOTS=0,
        CONCURRENCY=4, SECTIONS=matrix,links,behaviour,dialogs,copy,deploy,
        CHROME_PATH=/usr/bin/google-chrome, CLEAN=1 (clean URLs, auto for https).
   Exit code 0 only when every check passes.

   What it checks (see the summary printed at the end):
   - matrix: every page x width x language: console, network, horizontal
     scroll, layout shift, EL/EN text audit (text, placeholders, aria, title,
     alt), colours (#D97706 only on Whop, no dark/navy, #FFFDF8, page tint),
     images, button size on phones, fixed elements (dock, launcher, header)
     never covering a link/button/key text at the top, the end, or anywhere
     during a down+up scroll sweep, keyboard focus, drawer open/close, drawer
     dedupe and language switch, runtime EL<->EN switch.
   - links: every internal link/anchor resolves, the right target, clean URLs.
   - behaviour: timer, pause breathing, coach, community gate, Google sign-in,
     Whop links, LAUNCH100, newsletter iframe, welcome splash, first-visit consent.
   - dialogs: every button/summary clicked; any dialog opened is audited and closed.
   - copy: no community "waitlist / coming soon / draft" wording in any page, script string, meta tag or EL/EN attribute.
   - deploy: service worker version and cache, 404 status, clean-URL redirects. */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const env = process.env;
const BASE = (env.BASE || env.SITE_URL || "http://127.0.0.1:4173").replace(/\/+$/, "");
const ORIGIN = new URL(BASE).origin;
const CLEAN = env.CLEAN ? env.CLEAN === "1" : BASE.startsWith("https://");
const OUT = path.resolve(env.OUT || path.join(ROOT, "design-qa", "full-qa"));
const SHOTS = env.SHOTS !== "0";
const CONC = Number(env.CONCURRENCY || 4);
const WIDTHS = (env.WIDTHS || "1280,390,320").split(",").map(Number);
const LANGS = (env.LANGS || "el,en").split(",");
const SECTIONS = new Set((env.SECTIONS || "matrix,links,behaviour,dialogs,copy,deploy").split(","));
const ALL_PAGES = ["index", "practice", "coach", "library", "diary", "exams", "community", "premium", "premium-success", "reset", "my-nepsis", "about", "how", "faq", "research", "privacy", "terms", "community-rules", "desktop", "404", "tips/ai-in-studying", "tips/check-the-source", "tips/no-mobile-internet"];
const PAGES = (env.PAGES || ALL_PAGES.join(",")).split(",");
const HEIGHT = { 1280: 800, 390: 844, 320: 740 };
const SW_VERSION = (fs.readFileSync(path.join(ROOT, "sw.js"), "utf8").match(/CACHE_VERSION\s*=\s*['"]([^'"]+)['"]/) || [])[1];

// Expected page tint (--wp-tint) per page.
const TINT = {
  practice: "#FFE6CF", coach: "#ECE5F8", library: "#E1EEDA", diary: "#F4EADB", community: "#FBE1DC", "community-rules": "#FBE1DC",
  exams: "#FFF0B8", reset: "#D9F0E6", premium: "#FDEBD3", "premium-success": "#FDEBD3", "my-nepsis": "#FFF1E3",
  about: "#F7EFE4", how: "#F7EFE4", faq: "#F7EFE4", research: "#F7EFE4", privacy: "#F7EFE4", terms: "#F7EFE4", desktop: "#F7EFE4", 404: "#F7EFE4",
  "tips/ai-in-studying": "#E1EEDA", "tips/check-the-source": "#E1EEDA", "tips/no-mobile-internet": "#E1EEDA",
};
const WHOP_OK = new Set(["https://whop.com/nepsis-focus", "https://whop.com/hub"]);

const pageUrl = (p) => BASE + (p === "index" ? (CLEAN ? "/" : "/index.html") : CLEAN ? "/" + p : "/" + p + ".html");
const slug = (s) => String(s).replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");

// ---------------------------------------------------------------- results
const stats = {}; // category -> {total, fail}
const failures = []; // {cat, ctx, msg}
const infos = []; // non-failing notes
function check(cat, ok, ctx, msg) {
  const s = (stats[cat] ||= { total: 0, fail: 0 });
  s.total++;
  if (!ok) { s.fail++; failures.push({ cat, ctx, msg: String(msg).slice(0, 600) }); }
  return ok;
}
const info = (cat, ctx, msg) => infos.push({ cat, ctx, msg: String(msg).slice(0, 400) });

// ------------------------------------------------- in-page helper library
function qaInit() {
  if (window.__qa) return;
  const q = (window.__qa = {});
  q.cls = 0;
  q.clsSrc = [];
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.hadRecentInput) continue;
        q.cls += e.value;
        if (e.value > 0.01) q.clsSrc.push(e.value.toFixed(3) + " " + (e.sources || []).map((s) => (s.node && s.node.tagName ? s.node.tagName.toLowerCase() + (s.node.className && typeof s.node.className === "string" ? "." + s.node.className.split(" ")[0] : "") : "?")).join(",") + " @" + Math.round(e.startTime) + "ms");
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch (_) {}
  q.rendered = (el) => {
    if (!el || !el.isConnected) return false;
    try { if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true })) return false; } catch (_) {}
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  q.desc = (el) => {
    if (!el || !el.tagName) return String(el);
    let s = el.tagName.toLowerCase();
    if (el.id) s += "#" + el.id;
    const c = typeof el.className === "string" ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3).join(".") : "";
    if (c) s += "." + c;
    const t = (el.textContent || el.getAttribute("aria-label") || el.value || "").replace(/\s+/g, " ").trim().slice(0, 40);
    return t ? s + " «" + t + "»" : s;
  };
  q.fixedLike = (el) => {
    for (let n = el; n && n.nodeType === 1 && n !== document.documentElement; n = n.parentElement) {
      const p = getComputedStyle(n).position;
      if (p === "fixed" || p === "sticky") return n;
    }
    return null;
  };
  q.firstRect = (el) => { const rs = el.getClientRects(); return rs.length ? rs[0] : el.getBoundingClientRect(); };
  q.overlap = (a, b) => a.bottom > b.top + 1 && a.top < b.bottom - 1 && a.right > b.left + 1 && a.left < b.right - 1;
  q.fixedList = () => {
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      const cs = getComputedStyle(el);
      if (cs.position !== "fixed" && cs.position !== "sticky") continue;
      if (cs.pointerEvents === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05 || cs.display === "none") continue;
      if (el.closest("[inert]")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (r.right <= 0 || r.left >= innerWidth || r.bottom <= 0 || r.top >= innerHeight) continue;
      out.push({ el, r, d: q.desc(el), hdr: el.matches("header, [role=banner], nav") || !!el.querySelector(":scope > nav, :scope > .nav") && r.top <= 1 });
    }
    return out;
  };
  q.clipped = (el, r) => {
    for (let n = el.parentElement; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
      if (n === document.body) continue;
      const nr = n.getBoundingClientRect();
      const ix = Math.max(0, Math.min(r.right, nr.right) - Math.max(r.left, nr.left));
      const iy = Math.max(0, Math.min(r.bottom, nr.bottom) - Math.max(r.top, nr.top));
      if (ix * iy < r.width * r.height * 0.9) return true;
      // an element that sticks out of an overflow-clipping ancestor is cut off by it (marquees, carousels)
      if (cs.overflowX !== "visible" && (r.right > nr.right + 1 || r.left < nr.left - 1)) return true;
    }
    return false;
  };
  const TARGETS = "a[href], button, input:not([type=hidden]), select, textarea, summary, label, [role=button], h1, h2, h3, h4, p, legend";
  q.state = {};
  let seq = 0;
  q.idOf = (el) => (el.__qid ||= ++seq);
  // One scroll stop: every link/button/key text fully inside the viewport is
  // compared with every visible fixed/sticky element.
  q.scanStop = (skipHeader) => {
    const vw = document.documentElement.clientWidth, vh = innerHeight;
    const fixed = q.fixedList().filter((f) => !(skipHeader && f.hdr));
    const covered = [];
    for (const el of document.querySelectorAll(TARGETS)) {
      if (!q.rendered(el) || q.fixedLike(el)) continue;
      if (el.closest("[aria-hidden='true'], [inert], .sr-only, .skip-link")) continue;
      const r = q.firstRect(el);
      if (r.width < 4 || r.height < 4) continue;
      if (r.left < -1 || r.right > vw + 1 || r.top < 0 || r.bottom > vh) continue;
      if (q.clipped(el, r)) continue;
      const st = (q.state[q.idOf(el)] ||= { d: q.desc(el), seen: 0, clean: 0, cover: "", y: 0 });
      q.els[q.idOf(el)] = el;
      st.seen++;
      const cov = fixed.filter((f) => !f.el.contains(el) && !el.contains(f.el) && q.overlap(r, f.r));
      if (cov.length) { st.cover = cov.map((c) => c.d).join(" + "); st.y = Math.round(scrollY); covered.push(st.d + " ← " + st.cover); }
      else st.clean++;
    }
    return covered;
  };
  q.neverClean = () => Object.values(q.state).filter((s) => s.seen > 0 && s.clean === 0).map((s) => s.d + " ← " + s.cover + " @y" + s.y);
  q.resetState = () => { q.state = {}; q.els = {}; };
  q.els = {};
  // Tall cards can fall between two scroll stops. For every element that was never clean, centre it
  // (as a visitor scrolling to it would) and test again: it only fails if it cannot be freed.
  q.recheckNever = async () => {
    document.documentElement.style.scrollBehavior = "auto";
    const bad = Object.entries(q.state).filter(([, s]) => s.seen > 0 && s.clean === 0).slice(0, 25);
    for (const [id] of bad) {
      const el = q.els[id];
      if (!el || !el.isConnected) continue;
      for (const block of ["center", "start", "end"]) {
        el.scrollIntoView({ block, behavior: "instant" });
        await new Promise((r) => setTimeout(r, 330));
        const vw = document.documentElement.clientWidth, vh = innerHeight;
        const r = q.firstRect(el);
        if (r.top < 0 || r.bottom > vh || r.left < -1 || r.right > vw + 1) continue;
        const cov = q.fixedList().filter((f) => !f.el.contains(el) && !el.contains(f.el) && q.overlap(r, f.r));
        if (!cov.length) { q.state[id].clean++; break; }
      }
    }
  };
  // ---------------------------------------------------------- text audit
  const GREEK = /[\u0370-\u03FF\u1F00-\u1FFF]/;
  const ALLOW_GREEK = new Set(["ΕΛ"]);
  const ALLOW_LATIN = new Set(["nepsis", "nepsis+", "coach", "ai", "whop", "google", "premium", "newsletter", "launch100", "email", "pdf", "faq", "url", "posthog", "brevo", "supabase", "gemini", "youtube", "tiktok", "instagram", "gdpr", "ok", "pwa", "ssl", "https", "wi-fi", "wifi", "zen", "hello", "browser", "server", "tag", "tags", "smartphone", "smartphones", "backup", "pew", "research", "center", "yougov", "eurostat", "al"]);
  // English words that must never appear in Greek UI text (stop words + the UI vocabulary of this site).
  const ENG = new Set(("the and of to for with your you you're is are an in on by from this that it be or at as not we our can will have has what how why when where who which there their them they all any more new get use used using if but than about into out up down over again still just only also very each every other some such here " +
    "tap click open close menu home settings sign log login logout language back next previous start stop pause resume reset send save cancel delete edit add remove search loading error try continue done finish guest mode tag timer internet browser server forum smart revision focus stages study session sessions welcome thank thanks analytics privacy terms policy " +
    "co-working coworking smartphone working today week weekly free monthly annual yearly plan join read more learn quiz library diary community exams stage challenge progress account sync offline online share copy link download upload select choose enter password message").split(/\s+/));
  const GREEKLANG = (el) => { const l = el.closest("[lang]"); return l ? (l.getAttribute("lang") || "").slice(0, 2).toLowerCase() : ""; };
  q.audit = (root, lang) => {
    const out = [];
    root = root || document.body;
    const test = (t, where, kind) => {
      t = t.replace(/\s+/g, " ").trim();
      if (!t) return;
      if (lang === "en") {
        if (GREEK.test(t) && !ALLOW_GREEK.has(t)) out.push({ lang, kind, where, text: t.slice(0, 90) });
      } else {
        const words = (t.replace(/\b\w+(?:[_.]\w+)+\b/g, " ").match(/[A-Za-z][A-Za-z’'\-]*/g) || []).map((w) => w.toLowerCase().replace(/[’'-]+$/g, ""));
        const left = words.filter((w) => ENG.has(w) && !ALLOW_LATIN.has(w));
        if (left.length) out.push({ lang, kind, where, text: t.slice(0, 90) });
      }
    };
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const p = n.parentElement;
      if (!p || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TITLE)$/.test(p.tagName)) continue;
      if (p.closest("svg, code, pre")) continue;
      if (!q.rendered(p)) continue;
      { const gl = GREEKLANG(p); if (gl && gl !== lang) continue; }
      test(n.nodeValue, q.desc(p), "text");
    }
    for (const el of root.querySelectorAll("[placeholder],[aria-label],[title],[alt],input[type=button],input[type=submit]")) {
      if (el.closest("svg") || (!q.rendered(el) && !el.closest("#drawer, .drawer, [role=dialog], .modal"))) continue;
      { const gl = GREEKLANG(el); if (gl && gl !== lang) continue; }
      for (const a of ["placeholder", "aria-label", "title", "alt"]) { const v = el.getAttribute(a); if (v) test(v, q.desc(el) + " [" + a + "]", a); }
      if (/^(button|submit)$/.test(el.type || "") && el.tagName === "INPUT") test(el.value || "", q.desc(el) + " [value]", "value");
    }
    if (root === document.body) test(document.title || "", "document.title", "title");
    return out;
  };
  // --------------------------------------------------------------- colours
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const parse = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  // navy: blue hue (195°-250°), clearly saturated and dark; purple (the coach accent) and ink are not navy.
  const navy = (c) => {
    const r = c.r / 255, g = c.g / 255, b = c.b / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 0.18 || mx === r) return false;
    let h = mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
    if (h < 0) h += 360;
    return h >= 195 && h <= 250 && mx < 0.7;
  };
  q.colors = () => {
    const issues = [];
    const seen = new Set();
    const add = (k, d) => { const key = k + d; if (!seen.has(key) && issues.length < 30) { seen.add(key); issues.push({ kind: k, d }); } };
    for (const el of document.querySelectorAll("body *")) {
      if (/^(SCRIPT|STYLE|NOSCRIPT|IMG|VIDEO|CANVAS|IFRAME)$/.test(el.tagName)) continue;
      if (!q.rendered(el)) continue;
      const cs = getComputedStyle(el);
      const inSvg = !!el.closest("svg");
      const whop = !!el.closest("a[href*='whop.com'], [class*='whop']");
      for (const prop of ["color", "backgroundColor", "borderTopColor", "borderBottomColor", "borderLeftColor", "borderRightColor", "fill", "stroke"]) {
        const v = cs[prop];
        if (!v || v === "none") continue;
        const c = parse(v);
        if (!c || c.a < 0.6) continue;
        if (c.r === 217 && c.g === 119 && c.b === 6 && !whop) add("amber-D97706-not-whop", q.desc(el) + " " + prop);
        if (prop === "backgroundColor" && !inSvg) {
          const r = el.getBoundingClientRect();
          const area = r.width * r.height;
          const L = lum([c.r, c.g, c.b]);
          const mx = Math.max(c.r, c.g, c.b);
          if (area >= 3000 && mx < 120) add("dark-surface", q.desc(el) + " " + v + " " + Math.round(r.width) + "x" + Math.round(r.height));
          if (area >= 3000 && navy(c) && mx < 190) add("navy-surface", q.desc(el) + " " + v);
        } else if (prop === "color" && navy(c) && lum([c.r, c.g, c.b]) < 0.2) {
          add("navy-text", q.desc(el) + " " + v);
        }
      }
    }
    const bg = (el) => getComputedStyle(el).backgroundColor;
    const theme = [...document.querySelectorAll("meta[name=theme-color]")].map((m) => m.content);
    return { issues, body: bg(document.body), html: bg(document.documentElement), tint: getComputedStyle(document.body).getPropertyValue("--wp-tint").trim(), theme, hasHead: !!document.querySelector(".wp-head"), colorScheme: getComputedStyle(document.documentElement).colorScheme };
  };
  q.imgs = () => [...document.images].filter((i) => q.rendered(i) || i.loading === "lazy").map((i) => ({ src: i.currentSrc || i.src, ok: i.complete && i.naturalWidth > 0, d: q.desc(i) })).filter((i) => !i.ok);
  q.sizes = (minH) => {
    const out = [];
    const SEL = "button, [role=button], input[type=submit], input[type=button], summary, a.btn, a[class*='btn'], a[class*='button'], a[class*='cta'], .cc-launcher";
    for (const el of document.querySelectorAll(SEL)) {
      if (!q.rendered(el)) continue;
      if (el.closest("[aria-hidden='true'], [inert], .sr-only")) continue;
      if (el.matches("[class*='close']") && el.closest("#drawer")) { /* still must be big enough */ }
      const r = el.getBoundingClientRect();
      if (r.right < 0 || r.left > innerWidth) continue;
      if (r.height < minH - 0.5 || r.width < 24) out.push(q.desc(el) + " " + Math.round(r.width) + "x" + Math.round(r.height));
    }
    return out;
  };
  q.overflowX = () => {
    const vw = document.documentElement.clientWidth;
    const bad = [];
    if (document.documentElement.scrollWidth > vw + 1) bad.push("page scrollWidth " + document.documentElement.scrollWidth + " > " + vw);
    for (const el of document.querySelectorAll("body *")) {
      if (bad.length > 6) break;
      if (!q.rendered(el) || q.fixedLike(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > vw + 2 && r.left < vw && !q.clipped(el, r)) bad.push(q.desc(el) + " right=" + Math.round(r.right));
    }
    return bad;
  };
}

// --------------------------------------------------------------- plumbing
async function newCtx(browser, w, lang, opts = {}) {
  const mobile = w < 600;
  const ctx = await browser.newContext({
    viewport: { width: w, height: HEIGHT[w] || 800 },
    isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1,
    locale: lang === "en" ? "en-US" : "el-GR",
    colorScheme: opts.colorScheme || "light",
    serviceWorkers: opts.sw === false ? "block" : "allow",
  });
  const blocked = [];
  ctx.__blocked = blocked;
  await ctx.route("**/*", (route) => {
    const req = route.request();
    const m = req.method();
    if (m !== "GET" && m !== "HEAD" && m !== "OPTIONS") { blocked.push(m + " " + req.url().slice(0, 100)); return route.abort(); }
    return route.continue();
  });
  await ctx.addInitScript(qaInit);
  if (!opts.fresh) {
    await ctx.addInitScript((l) => {
      try {
        localStorage.setItem("nepsis-lang", l);
        localStorage.setItem("nepsis-welcome-seen", "1");
        sessionStorage.setItem("nepsis-welcome-seen", "1");
        localStorage.setItem("nepsis-analytics-consent-v1", "denied");
      } catch (_) {}
    }, lang);
  }
  return ctx;
}

function collect(pg) {
  const c = { console: [], errors: [], failed: [], bad: [], third: [] };
  const ours = (u) => !u || u.startsWith(ORIGIN) || u.startsWith("data:") || u.startsWith("blob:");
  pg.on("console", (m) => {
    if (m.type() !== "error" && m.type() !== "warning") return;
    const u = m.location().url || "";
    const rec = m.type() + ": " + m.text().slice(0, 200) + (u ? " @" + u.slice(0, 120) : "");
    (ours(u) ? c.console : c.third).push(rec);
  });
  pg.on("pageerror", (e) => {
    const st = String(e.stack || "");
    const urls = st.match(/https?:\/\/[^\s)]+/g) || [];
    (urls.length && urls.every((u) => !u.startsWith(ORIGIN)) ? c.third : c.errors).push(e.message.slice(0, 200));
  });
  pg.on("requestfailed", (r) => {
    const u = r.url();
    const why = r.failure() && r.failure().errorText;
    if (why === "net::ERR_ABORTED" && r.method() !== "GET") return;
    (ours(u) ? c.failed : c.third).push(r.method() + " " + u.slice(0, 120) + " " + why);
  });
  pg.on("response", (r) => {
    const u = r.url();
    if (r.status() >= 400) (ours(u) ? c.bad : c.third).push(r.status() + " " + u.slice(0, 120));
  });
  return c;
}

async function open(ctx, p, hash = "") {
  const pg = await ctx.newPage();
  const col = collect(pg);
  await pg.goto(pageUrl(p) + hash, { waitUntil: "load", timeout: 45000 }).catch((e) => col.errors.push("goto: " + e.message));
  await pg.waitForTimeout(900);
  // The home page opens with a full-screen «hello»; a visitor dismisses it with one tap.
  if (await pg.locator("#welcomeSplash").isVisible().catch(() => false)) { await pg.locator("#welcomeSplash").click({ timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(700); }
  await pg.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; window.scrollTo(0, 0); }).catch(() => {});
  await pg.waitForTimeout(250);
  return { pg, col };
}

async function shot(pg, name, quality = 70) {
  if (!SHOTS) return;
  const file = path.join(OUT, name + ".jpg");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await pg.screenshot({ path: file, type: "jpeg", quality }).catch(() => {});
}
async function shotPng(pg, name, opts = {}) {
  if (!SHOTS) return;
  const file = path.join(OUT, name + ".png");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await pg.screenshot({ path: file, ...opts }).catch(() => {});
}

async function scrollTo(pg, y, wait = 320) {
  await pg.evaluate((yy) => window.scrollTo({ top: yy, behavior: "instant" }), y);
  await pg.waitForTimeout(wait);
}
const docHeight = (pg) => pg.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));

async function pool(items, fn, n = CONC) {
  const queue = items.slice();
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => {
    while (queue.length) { const it = queue.shift(); try { await fn(it); } catch (e) { check("harness", false, JSON.stringify(it).slice(0, 80), "exception: " + e.message); } }
  }));
}

// ======================================================= matrix (section 1)
const MENU_BTN = '#menuBtn, .menu-btn, .nepsis-menu-button, button[aria-controls="drawer"]';
const CLOSE_BTN = '#drawer .close, #drawer .nepsis-drawer-close, #closeBtn, #drawer [aria-label*="ίσιμο"], #drawer [aria-label*="lose"]';

const drawerState = (pg) => pg.evaluate(() => {
  const d = document.getElementById("drawer");
  if (!d) return null;
  const r = d.getBoundingClientRect(), cs = getComputedStyle(d), vw = document.documentElement.clientWidth;
  const b = document.querySelector("#menuBtn, .menu-btn, .nepsis-menu-button");
  return { open: r.left < vw - 40 && r.right > 0 && r.width > 0 && cs.visibility !== "hidden", left: Math.round(r.left), vw, ariaHidden: d.getAttribute("aria-hidden"), expanded: b ? b.getAttribute("aria-expanded") : null, inert: !!d.inert };
});

async function menuButton(pg) {
  const loc = pg.locator(MENU_BTN);
  const n = await loc.count();
  for (let i = 0; i < n; i++) if (await loc.nth(i).isVisible()) return loc.nth(i);
  return null;
}

async function openDrawer(pg) {
  const b = await menuButton(pg);
  if (!b) return false;
  await b.click({ timeout: 4000 }).catch(() => {});
  await pg.waitForTimeout(550);
  return true;
}

async function drawerTests(pg, ctxName, page, w, lang, other) {
  const has = await pg.evaluate(() => !!document.getElementById("drawer"));
  if (!check("drawer", has, ctxName, "no #drawer on the page")) return;
  await scrollTo(pg, 0, 250);
  const opened = await openDrawer(pg);
  if (!check("drawer", opened, ctxName, "no visible menu button")) return;
  let st = await drawerState(pg);
  if (!check("drawer", !!st && st.open, ctxName, "menu button did not open the drawer " + JSON.stringify(st))) return;
  const rep = await pg.evaluate(() => {
    const d = document.getElementById("drawer");
    const vw = document.documentElement.clientWidth, vh = innerHeight;
    const norm = (h) => { try { const u = new URL(h, location.href); let p = u.pathname.split("/").pop() || "index.html"; if (p === "") p = "index.html"; let hs = u.hash === "#top" ? "" : u.hash; if (p === "practice.html" && (hs === "" || hs === "#stageGrid")) hs = ""; return p + hs; } catch (_) { return h; } };
    const links = [...d.querySelectorAll("a[href]")].filter((a) => !a.classList.contains("nav-drawer-brand") && a.getAttribute("href") !== "#" && getComputedStyle(a).display !== "none" && !a.hidden);
    const keys = links.map((a) => norm(a.getAttribute("href")));
    const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
    const tops = [...d.children].filter((c) => c.tagName === "A" && getComputedStyle(c).display !== "none" && !c.classList.contains("nav-drawer-brand"));
    const pads = [...new Set(tops.map((a) => { const cs = getComputedStyle(a); const r = a.getBoundingClientRect(); return Math.round(r.left - d.getBoundingClientRect().left) + "/" + cs.paddingLeft + "/" + cs.marginLeft; }))];
    const covered = [];
    for (const el of d.querySelectorAll("a[href], button, [data-lang], summary")) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || el.closest("[hidden], details:not([open]) > :not(summary)")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= vh) continue;
      const x = Math.min(vw - 2, Math.max(2, r.left + r.width / 2)), y = Math.min(vh - 2, Math.max(2, r.top + Math.min(r.height / 2, 20)));
      const t = document.elementFromPoint(x, y);
      if (t && !d.contains(t)) covered.push(window.__qa.desc(el) + " ← " + window.__qa.desc(t));
    }
    const over = [];
    for (const sel of ["#wcDock", ".wc-dock", ".cc-launcher", ".cc-panel", ".nepsis-consent-panel"]) {
      const el = document.querySelector(sel);
      if (!el || !window.__qa.rendered(el)) continue;
      const r = el.getBoundingClientRect();
      const t = document.elementFromPoint(Math.min(vw - 2, Math.max(2, r.left + r.width / 2)), Math.min(vh - 2, Math.max(2, r.top + r.height / 2)));
      const dr = d.getBoundingClientRect();
      if (window.__qa.overlap(r, dr) && t && el.contains(t)) over.push(sel + " is above the open drawer");
    }
    const langs = [...d.querySelectorAll("[data-lang]")];
    const lang = langs.find((l) => window.__qa.rendered(l));
    let langInView = false;
    if (lang) { const lr = lang.getBoundingClientRect(), dr = d.getBoundingClientRect(); langInView = lr.bottom > dr.top && lr.top < dr.bottom && lr.bottom <= vh + 1; }
    return { n: links.length, dupes, pads, covered, over, hasLang: langs.length >= 2, langInView, w: d.getBoundingClientRect().width, vw };
  });
  check("drawer", rep.n >= 6, ctxName, "drawer has only " + rep.n + " links");
  check("drawer", rep.dupes.length === 0, ctxName, "duplicate drawer links: " + rep.dupes.join(", "));
  check("drawer", rep.pads.length <= 1, ctxName, "top-level drawer links aligned differently: " + rep.pads.join(" | "));
  check("drawer", rep.covered.length === 0, ctxName, "drawer controls covered: " + rep.covered.join("; "));
  check("drawer", rep.over.length === 0, ctxName, rep.over.join("; "));
  check("drawer", rep.hasLang, ctxName, "drawer has no EL/EN switch");
  check("drawer", !rep.hasLang || rep.langInView, ctxName, "drawer EL/EN switch not in view");
  check("drawer", rep.w <= rep.vw, ctxName, "drawer wider than the viewport");
  const da = await pg.evaluate((l) => window.__qa.audit(document.getElementById("drawer"), l), lang);
  check("text-lang", da.length === 0, ctxName + " drawer", da.map((a) => a.kind + ": " + a.text).join(" | "));
  if (SHOTS && lang === "el") await shot(pg, `drawer/${slug(page)}-${w}`);

  // runtime language switch from inside the drawer
  if (rep.hasLang) {
    const btn = pg.locator(`#drawer [data-lang="${other}"]`).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click({ timeout: 3000 }).catch(() => {});
      await pg.waitForTimeout(500);
      const res = await pg.evaluate((o) => ({ lang: document.documentElement.lang, stored: localStorage.getItem("nepsis-lang"), active: [...document.querySelectorAll("[data-lang]")].filter((b) => b.classList.contains("active") || b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.lang + (b.closest("#drawer") ? "(drawer)" : "")) }), other);
      check("lang-switch", res.lang === other && res.stored === other, ctxName, "drawer switch to " + other + " gave html lang=" + res.lang + " stored=" + res.stored);
      check("lang-switch", res.active.every((a) => a.startsWith(other)), ctxName, "active language buttons after switch: " + res.active.join(","));
      const a2 = await pg.evaluate((o) => window.__qa.audit(document.body, o), other);
      check("text-lang", a2.length === 0, ctxName + " after runtime switch to " + other, a2.slice(0, 6).map((a) => a.kind + ": " + a.text + " (" + a.where + ")").join(" | "));
      await shot(pg, `lang-switch/${slug(page)}-${w}-${lang}-to-${other}`, 55);
    } else check("lang-switch", false, ctxName, "drawer language button " + other + " not visible");
  }

  // close: button, Escape, scrim
  const closed = async () => { const s = await drawerState(pg); return !s || !s.open; };
  const close = pg.locator(CLOSE_BTN).first();
  if (await close.isVisible().catch(() => false)) { await close.click({ timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(500); check("drawer", await closed(), ctxName, "close button did not close the drawer"); }
  else check("drawer", false, ctxName, "no visible close button in the open drawer");
  st = await drawerState(pg);
  check("drawer", !st || st.expanded === null || st.expanded === "false", ctxName, "aria-expanded not reset after close: " + (st && st.expanded));
  await openDrawer(pg);
  await pg.keyboard.press("Escape"); await pg.waitForTimeout(500);
  check("drawer", await closed(), ctxName, "Escape did not close the drawer");
  await openDrawer(pg);
  await pg.mouse.click(6, Math.round((HEIGHT[w] || 800) / 2)); await pg.waitForTimeout(500);
  check("drawer", await closed(), ctxName, "clicking the scrim did not close the drawer");
  if (!(await closed())) await pg.keyboard.press("Escape");
}

async function focusPass(pg, ctxName, n) {
  await scrollTo(pg, 0, 250);
  await pg.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  const seen = new Set();
  for (let i = 0; i < n; i++) {
    await pg.keyboard.press("Tab");
    await pg.waitForTimeout(120);
    const f = await pg.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const q = window.__qa, cs = getComputedStyle(el), r = el.getBoundingClientRect(), vw = document.documentElement.clientWidth;
      const d = q.desc(el);
      const hidden = !q.rendered(el) || r.right <= 0 || r.left >= vw;
      const fixed = q.fixedList().filter((x) => !x.el.contains(el) && !el.contains(x.el) && q.overlap(r, x.r)).map((x) => x.d);
      return { d, hidden, fixed, key: d + Math.round(r.top) };
    });
    if (!f) continue;
    if (seen.has(f.key)) break;
    seen.add(f.key);
    check("focus", !f.hidden, ctxName, "keyboard focus lands on a hidden/off-screen element: " + f.d);
    check("focus", f.fixed.length === 0, ctxName, "focused element covered by a fixed element: " + f.d + " ← " + f.fixed.join(", "));
  }
}

// Focus indicator: compare each focusable's style while focused vs not focused.
async function focusIndicators(pg, ctxName, max) {
  const bad = await pg.evaluate(async (limit) => {
    const q = window.__qa, bad = [];
    const els = [...document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, summary, [tabindex]:not([tabindex='-1'])")].filter((e) => q.rendered(e) && !e.closest("#drawer, [inert], [aria-hidden='true']")).slice(0, limit);
    const snap = (el) => { const s = getComputedStyle(el); return [s.outlineStyle + s.outlineWidth + s.outlineColor, s.boxShadow, s.backgroundColor, s.borderTopColor, s.color, s.textDecorationLine, s.transform, s.filter].join("|"); };
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || el.disabled || el.getAttribute("aria-disabled") === "true") continue;
      document.activeElement && document.activeElement.blur && document.activeElement.blur();
      await wait(40);
      const s0 = snap(el);
      el.focus({ focusVisible: true, preventScroll: true });
      await wait(260);
      const cs = getComputedStyle(el);
      const outline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0 && cs.outlineColor !== "rgba(0, 0, 0, 0)";
      const changed = snap(el) !== s0;
      if (!outline && !changed && !el.classList.contains("wc-app")) bad.push(q.desc(el));
    }
    document.activeElement && document.activeElement.blur && document.activeElement.blur();
    return bad;
  }, max);
  check("focus", bad.length === 0, ctxName, "no visible focus indicator: " + bad.slice(0, 6).join("; "));
}

async function matrixRun(browser, page, w, lang) {
  const other = lang === "el" ? "en" : "el";
  const ctxName = `${page}@${w}/${lang}`;
  const ctx = await newCtx(browser, w, lang);
  const { pg, col } = await open(ctx, page);
  const vh = HEIGHT[w] || 800;

  // ---- load health
  check("console", col.console.length === 0, ctxName, col.console.join(" | "));
  check("js-errors", col.errors.length === 0, ctxName, col.errors.join(" | "));
  check("network", col.failed.length === 0 && col.bad.filter((b) => !(page === "404" && /^404 /.test(b))).length === 0, ctxName, col.failed.concat(col.bad).join(" | "));
  if (col.third.length) info("third-party", ctxName, col.third.slice(0, 3).join(" | "));
  check("lang-attr", (await pg.evaluate(() => document.documentElement.lang)) === lang, ctxName, "html lang is not " + lang);
  const text0 = await pg.evaluate((l) => window.__qa.audit(document.body, l), lang);
  check("text-lang", text0.length === 0, ctxName, text0.slice(0, 8).map((a) => a.kind + ": «" + a.text + "» in " + a.where).join(" | "));
  const ov = await pg.evaluate(() => window.__qa.overflowX());
  check("overflow", ov.length === 0, ctxName + " top", ov.join("; "));

  // ---- first screen: nothing under the dock / launcher / header
  await pg.evaluate(() => window.__qa.resetState());
  const topCover = await pg.evaluate(() => window.__qa.scanStop());
  check("fixed-top", topCover.length === 0, ctxName, topCover.slice(0, 5).join("; "));
  await shot(pg, `matrix/${slug(page)}-${w}-${lang}-top`);

  // ---- sweep down then up
  const H = await docHeight(pg);
  const max = Math.max(0, H - vh);
  const step = Math.max(120, Math.round(vh * 0.35));
  const stops = [];
  for (let y = 0; y < max; y += step) stops.push(y);
  stops.push(max);
  const midY = stops[Math.floor(stops.length / 2)];
  let endCover = [], midShot = false;
  for (const y of stops) {
    await scrollTo(pg, y, 300);
    const c = await pg.evaluate((last) => window.__qa.scanStop(last), y === max);
    if (y === max) endCover = c;
    if (!midShot && y >= midY) { midShot = true; await shot(pg, `matrix/${slug(page)}-${w}-${lang}-mid`); }
    if (y === max) { const ovEnd = await pg.evaluate(() => window.__qa.overflowX()); check("overflow", ovEnd.length === 0, ctxName + " end", ovEnd.join("; ")); }
  }
  check("fixed-end", endCover.length === 0, ctxName, endCover.slice(0, 5).join("; "));
  await shot(pg, `matrix/${slug(page)}-${w}-${lang}-end`);
  for (const y of stops.slice().reverse()) { await scrollTo(pg, y, 300); await pg.evaluate(() => window.__qa.scanStop()); }
  await pg.evaluate(() => window.__qa.recheckNever());
  const never = await pg.evaluate(() => window.__qa.neverClean());
  check("fixed-sweep", never.length === 0, ctxName, never.slice(0, 6).join("; "));
  if (never.length) await shot(pg, `issues/sweep-${slug(page)}-${w}-${lang}`, 70);

  // ---- layout shift, images
  await scrollTo(pg, 0, 400);
  const cls = await pg.evaluate(() => ({ v: window.__qa.cls, src: window.__qa.clsSrc }));
  check("layout-shift", cls.v <= 0.1, ctxName, "CLS " + cls.v.toFixed(3) + " " + cls.src.slice(0, 4).join(" | "));
  const imgs = await pg.evaluate(() => window.__qa.imgs());
  check("images", imgs.length === 0, ctxName, imgs.map((i) => i.src).join(" | "));

  // ---- mobile tap size
  if (w < 600) {
    const small = await pg.evaluate(() => window.__qa.sizes(40));
    check("tap-size", small.length === 0, ctxName, small.slice(0, 8).join("; "));
  }

  // ---- colours / tint (el only, colours do not depend on language)
  if (lang === "el") {
    const col2 = await pg.evaluate(() => window.__qa.colors());
    check("colors", col2.issues.length === 0, ctxName, col2.issues.slice(0, 8).map((i) => i.kind + ": " + i.d).join(" | "));
    check("colors", col2.body === "rgb(255, 253, 248)", ctxName, "body background " + col2.body + " (want #FFFDF8)");
    check("colors", col2.html === "rgb(255, 253, 248)" || col2.html === "rgba(0, 0, 0, 0)", ctxName, "html background " + col2.html);
    check("colors", col2.theme.every((t) => /^#fff(d|f)f?[0-9a-f]*$/i.test(t) || /^#fffdf8$/i.test(t)), ctxName, "theme-color " + col2.theme.join(","));
    if (page !== "index") {
      const want = TINT[page];
      check("tint", !!want && col2.tint.toLowerCase() === want.toLowerCase(), ctxName, `tint ${col2.tint} want ${want}`);
      check("tint", col2.hasHead, ctxName, "no .wp-head");
    }
  }

  // ---- keyboard focus (el, desktop + phone)
  if (lang === "el" && w >= 390) {
    await focusPass(pg, ctxName, w >= 1000 ? 22 : 16);
    await focusIndicators(pg, ctxName, 40);
  }

  // ---- drawers and runtime language switch
  await drawerTests(pg, ctxName, page, w, lang, other);

  const lateErrors = col.console.length + col.errors.length;
  check("console", lateErrors === 0, ctxName + " (after interaction)", col.console.concat(col.errors).join(" | "));
  await ctx.close();
}

async function runMatrix(browser) {
  const jobs = [];
  for (const p of PAGES) for (const w of WIDTHS) for (const l of LANGS) jobs.push([p, w, l]);
  console.log(`matrix: ${jobs.length} runs`);
  let done = 0;
  await pool(jobs, async ([p, w, l]) => {
    await matrixRun(browser, p, w, l);
    if (++done % 12 === 0) console.log(`  matrix ${done}/${jobs.length}`);
  });
}

// Dark-mode request must still render the light design.
async function runDarkScheme(browser) {
  await pool(PAGES.map((p) => [p]), async ([p]) => {
    const ctx = await newCtx(browser, 390, "el", { colorScheme: "dark" });
    const { pg } = await open(ctx, p);
    const r = await pg.evaluate(() => ({ body: getComputedStyle(document.body).backgroundColor, text: getComputedStyle(document.body).color }));
    check("colors", r.body === "rgb(255, 253, 248)", `${p} (prefers-color-scheme: dark)`, `body ${r.body} text ${r.text}`);
    await ctx.close();
  });
}


// ======================================================== links (section 2)
async function runLinks(browser) {
  const ctx = await newCtx(browser, 1280, "el");
  const found = new Map(); // key abs-no-hash -> {from:Set, hashes:Map(hash -> Set(from))}
  const externals = new Map();
  const localOnly = [];
  for (const p of PAGES) {
    const { pg } = await open(ctx, p);
    const links = await pg.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => ({ href: a.href, raw: a.getAttribute("href"), text: (a.textContent || a.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 40), target: a.target, rel: a.rel, cls: a.className, inDock: !!a.closest("#wcDock") })));
    for (const l of links) {
      const where = `${p}: «${l.text}» → ${l.raw}`;
      check("links", !!l.raw && !/^javascript:/i.test(l.raw) && l.raw !== "", where, "empty or javascript: href");
      if (/^(mailto:|tel:)/i.test(l.href)) continue;
      let u;
      try { u = new URL(l.href); } catch (_) { check("links", false, where, "unparseable href"); continue; }
      if (u.origin === ORIGIN) {
        const key = u.pathname + u.search;
        const rec = found.get(key) || { from: new Set(), hashes: new Map() };
        rec.from.add(p);
        if (u.hash && u.hash !== "#" && u.hash !== "#top") { const s = rec.hashes.get(u.hash) || new Set(); s.add(p); rec.hashes.set(u.hash, s); }
        found.set(key, rec);
        if (l.raw === "#") localOnly.push(where);
      } else {
        const rec = externals.get(l.href) || { from: new Set(), target: l.target, rel: l.rel };
        rec.from.add(p);
        externals.set(l.href, rec);
        if (l.target === "_blank") check("links", /noopener/.test(l.rel), where, "target=_blank without rel=noopener");
        if (/whop\.com/.test(u.hostname)) check("whop", WHOP_OK.has(u.origin + u.pathname.replace(/\/$/, "")), where, "unexpected Whop URL " + l.href);
      }
    }
    await pg.close();
  }
  if (localOnly.length) info("links", "href=#", [...new Set(localOnly)].slice(0, 12).join(" | "));
  // every internal target resolves
  for (const [key, rec] of found) {
    const r = await ctx.request.get(BASE + key, { maxRedirects: 5 }).catch((e) => ({ status: () => 0, _e: e.message }));
    const st = r.status();
    const isMissingPage = /\/404(\.html)?$/.test(key);
    check("links", st === 200 || (isMissingPage && st === 404), `${key} (from ${[...rec.from].slice(0, 4).join(",")})`, "HTTP " + st);
  }
  console.log(`links: ${found.size} internal targets, ${externals.size} external`);
  // anchors: the target exists, and lands clear of header and dock
  const anchors = [];
  for (const [key, rec] of found) for (const [hash, from] of rec.hashes) anchors.push({ key, hash, from: [...from] });
  for (const a of anchors) {
    for (const w of [1280, 390]) {
      const c2 = await newCtx(browser, w, "el");
      const pg = await c2.newPage();
      const col = collect(pg);
      await pg.goto(BASE + a.key + a.hash, { waitUntil: "load" }).catch(() => {});
      await pg.waitForTimeout(900);
      if (await pg.locator("#welcomeSplash").isVisible().catch(() => false)) { await pg.locator("#welcomeSplash").click({ timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(600); }
      await pg.waitForTimeout(1800);
      const r = await pg.evaluate((hash) => {
        const id = decodeURIComponent(hash.slice(1));
        const el = document.getElementById(id) || document.querySelector(`[name="${id}"]`);
        if (!el) return { missing: true };
        const q = window.__qa, vh = innerHeight;
        const rendered = q.rendered(el);
        const rect = el.getBoundingClientRect();
        const fixed = q.fixedList().filter((f) => !f.el.contains(el) && !el.contains(f.el));
        const hdr = fixed.filter((f) => f.hdr && f.r.top <= 2).reduce((m, f) => Math.max(m, f.r.bottom), 0);
        const dialog = !!document.querySelector("[role=dialog]:not([hidden]), .modal.open, .sub-modal.open, .acc-modal.open, .sub-modal[aria-hidden=false], .scrim.open");
        const reachable = [...document.querySelectorAll("a[href*=\"" + hash + "\"]")].some((a) => q.rendered(a));
        const covers = dialog ? [] : fixed.filter((f) => !f.hdr && q.overlap({ top: rect.top, bottom: Math.min(rect.bottom, rect.top + 60), left: rect.left, right: rect.right }, f.r)).map((f) => f.d);
        return { missing: false, rendered, reachable, top: Math.round(rect.top), hdr: Math.round(hdr), vh, covers, dialog, d: q.desc(el) };
      }, a.hash);
      const name = `${a.key}${a.hash}@${w}`;
      if (r.missing) check("anchors", false, name, "target id not found (linked from " + a.from.join(",") + ")");
      else if (!r.rendered) check("anchors", r.dialog || !r.reachable, name, "target is hidden and no dialog opened: " + r.d);
      else {
        check("anchors", r.top >= r.hdr - 2 && r.top < r.vh - 20, name, `target ${r.d} at y=${r.top}, header bottom ${r.hdr}, viewport ${r.vh}`);
        check("anchors", r.covers.length === 0, name, "target covered by " + r.covers.join(", "));
      }
      check("console", col.console.length + col.errors.length === 0, name, col.console.concat(col.errors).join(" | "));
      await c2.close();
    }
  }
  // external links: informational status only (third parties may block bots)
  for (const [href, rec] of externals) {
    const r = await ctx.request.get(href, { timeout: 9000, maxRedirects: 4 }).catch((e) => null);
    if (!r) info("external", href, "no response from " + [...rec.from].join(","));
    else if (r.status() >= 400) info("external", href, "HTTP " + r.status() + " from " + [...rec.from].join(","));
  }
  // real clicks on the dock tiles and every drawer link, from a few pages
  for (const p of PAGES.filter((x) => ["index", "practice", "premium-success", "reset", "community", "coach"].includes(x))) {
    const c3 = await newCtx(browser, 390, "el");
    const { pg } = await open(c3, p);
    const hrefs = await pg.evaluate(() => [...document.querySelectorAll("#drawer a[href], #wcDock a[href]")].map((a) => a.getAttribute("href")).filter((h) => h && !h.startsWith("#") && !h.startsWith("http") && h !== "javascript:void(0)"));
    for (const h of [...new Set(hrefs)]) {
      const pg2 = await c3.newPage();
      const col2 = collect(pg2);
      await pg2.goto(pageUrl(p), { waitUntil: "load" }).catch(() => {});
      await pg2.waitForTimeout(700);
      if (await pg2.locator("#welcomeSplash").isVisible().catch(() => false)) { await pg2.locator("#welcomeSplash").click({ timeout: 3000 }).catch(() => {}); await pg2.waitForTimeout(600); }
      // on inner pages the dock rests at the fold; a visitor scrolls and it returns on the way up
      await pg2.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; window.scrollTo(0, 900); });
      await pg2.waitForTimeout(350);
      await pg2.evaluate(() => window.scrollTo(0, 700));
      await pg2.waitForTimeout(450);
      const link = pg2.locator(`#wcDock a[href="${h}"], #drawer a[href="${h}"]`).first();
      const inDrawer = await pg2.locator(`#drawer a[href="${h}"]`).count();
      const inDock = await pg2.locator(`#wcDock a[href="${h}"]`).count();
      if (inDock && await pg2.locator(`#wcDock a[href="${h}"]`).first().isVisible().catch(() => false)) await pg2.locator(`#wcDock a[href="${h}"]`).first().click({ timeout: 4000 }).catch(() => {});
      else {
        await openDrawer(pg2);
        // a link inside a closed menu group: open the group first, as a visitor would
        await pg2.locator(`#drawer a[href="${h}"]`).first().evaluate((a) => { const d = a.closest("details"); if (d && !d.open) d.querySelector("summary").click(); }).catch(() => {});
        await pg2.waitForTimeout(300);
        await pg2.locator(`#drawer a[href="${h}"]`).first().click({ timeout: 4000 }).catch(() => {});
      }
      await pg2.waitForTimeout(900);
      const here = await pg2.evaluate(() => ({ path: location.pathname + location.hash, title: document.title, h1: (document.querySelector("h1") || {}).textContent }));
      const want = new URL(h, pageUrl(p)).pathname.replace(/\.html$/, "").replace(/\/index$/, "/");
      const got = here.path.replace(/#.*/, "").replace(/\.html$/, "").replace(/\/index$/, "/");
      check("links-click", got === want || got === want.replace(/\/$/, "") || (want === "/" && got === "/") , `${p} click ${h} (${inDock ? "dock" : inDrawer ? "drawer" : "?"})`, `landed on ${here.path} «${here.title}»`);
      check("links-click", !/404|not found|δεν βρέθηκε/i.test(here.title), `${p} click ${h}`, "landed on a 404: " + here.title);
      await pg2.close();
    }
    await c3.close();
  }
  await ctx.close();
}

// ===================================================== behaviour (section 3)
async function mockTimer(ctx) {
  let started = false, left = 300;
  await ctx.route(/\/functions\/v1\/focus-timer/, async (route) => {
    const req = route.request();
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, OPTIONS" };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    let body = {};
    try { body = JSON.parse(req.postData() || "{}"); } catch (_) {}
    if (body.action === "start") { started = true; left = (body.stage_minutes || 5) * 60; }
    if (body.action === "pause") { started = false; left = Math.max(0, left - 3); }
    return route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify({ ok: true, session_id: "qa-session", active: started, completed: false, remaining_seconds: left }) });
  });
}

async function runBehaviour(browser) {
  // ---- practice: timer starts, counts and stops (server check mocked)
  for (const w of [1280, 390]) {
    const ctx = await newCtx(browser, w, "el");
    await mockTimer(ctx);
    const { pg, col } = await open(ctx, "practice");
    const name = `practice@${w}`;
    const btn = pg.locator("#stage-5 .start");
    await btn.scrollIntoViewIfNeeded();
    const t0 = await pg.locator("#stage-5 [data-time]").innerText();
    await btn.click({ timeout: 5000 }).catch((e) => check("timer", false, name, "start button not clickable: " + e.message.split("\n")[0]));
    await pg.waitForTimeout(2600);
    const t1 = await pg.locator("#stage-5 [data-time]").innerText();
    const label = (await btn.innerText().catch(() => "")).trim();
    check("timer", t0 === "05:00" && t1 !== t0 && /^0[0-4]:/.test(t1), name, `timer ${t0} → ${t1} after start`);
    check("timer", label !== "▷ Έναρξη" && label.length > 0, name, "start button label did not change while running: " + label);
    await shot(pg, `behaviour/practice-timer-running-${w}`);
    await btn.click({ timeout: 5000 }).catch(() => {});
    await pg.waitForTimeout(700);
    const p1 = await pg.locator("#stage-5 [data-time]").innerText();
    await pg.waitForTimeout(1800);
    const p2 = await pg.locator("#stage-5 [data-time]").innerText();
    check("timer", p1 === p2, name, `timer kept running after pause (${p1} → ${p2})`);
    const msg = (await pg.locator("#stage-5 [data-msg]").innerText().catch(() => "")).trim();
    check("timer", !/Δεν μπορέσαμε|could not reach/i.test(msg), name, "timer error message: " + msg);
    check("console", col.console.length + col.errors.length === 0, name + " timer", col.console.concat(col.errors).join(" | "));
    await ctx.close();
  }
  // ---- pause breathing, both languages
  for (const lang of ["el", "en"]) {
    const ctx = await newCtx(browser, 390, lang);
    const { pg, col } = await open(ctx, "reset");
    const name = `reset/${lang}`;
    const phase0 = (await pg.locator("#phase").innerText()).trim();
    await pg.locator("#start").click({ timeout: 4000 }).catch(() => {});
    await pg.waitForTimeout(2300);
    const phase1 = (await pg.locator("#phase").innerText()).trim();
    const orb = await pg.locator("#orb").getAttribute("class");
    const timer1 = (await pg.locator("#timer").innerText()).trim();
    check("breathing", phase1 !== phase0 && timer1 !== "02:00" && /inhale/.test(orb || ""), name, `phase «${phase0}»→«${phase1}», timer ${timer1}, orb ${orb}`);
    await shot(pg, `behaviour/reset-breathing-${lang}`);
    await pg.locator("#reset").click({ timeout: 4000 }).catch(() => {});
    await pg.waitForTimeout(400);
    check("breathing", (await pg.locator("#timer").innerText()).trim() === "02:00" && (await pg.locator("#phase").innerText()).trim() === phase0, name, "Reset did not restore the start state");
    check("console", col.console.length + col.errors.length === 0, name + " breathing", col.console.concat(col.errors).join(" | "));
    await ctx.close();
  }
  // ---- coach: page UI, launcher panel
  for (const w of [1280, 390]) {
    const ctx = await newCtx(browser, w, "el");
    const { pg, col } = await open(ctx, "coach");
    const name = `coach@${w}`;
    const ui = await pg.evaluate(() => ({ h1: !!document.querySelector("h1"), chat: !!document.querySelector("#coachInput, #chatTitle, .coach-chat-card, form"), input: window.__qa.rendered(document.querySelector("#coachInput")), send: window.__qa.rendered(document.querySelector("#coachSend")), launcher: !!document.querySelector(".cc-launcher") }));
    check("coach", ui.h1 && ui.chat && ui.input && ui.send, name, "coach UI missing: " + JSON.stringify(ui));
    await pg.locator("#coachInput").fill("test").catch(() => {});
    check("coach", (await pg.locator("#coachInput").inputValue().catch(() => "")) === "test", name, "coach input does not accept text");
    // launcher shows on scroll up
    const docH = await docHeight(pg);
    await scrollTo(pg, Math.max(0, docH), 350); await scrollTo(pg, Math.max(0, docH - 300), 500);
    const launcher = pg.locator(".cc-launcher");
    if (await launcher.count()) {
      await launcher.first().click({ timeout: 4000 }).catch((e) => check("coach", false, name, "launcher not clickable: " + e.message.split("\n")[0]));
      await pg.waitForTimeout(500);
      const panel = await pg.evaluate(() => { const p = document.querySelector(".cc-panel"); return p ? { vis: window.__qa.rendered(p), r: p.getBoundingClientRect().toJSON(), vw: document.documentElement.clientWidth, vh: innerHeight, input: !!p.querySelector("textarea, input") } : null; });
      check("coach", !!panel && panel.vis && panel.input && panel.r.left >= -1 && panel.r.right <= panel.vw + 1 && panel.r.top >= -1 && panel.r.bottom <= panel.vh + 1, name, "launcher panel " + JSON.stringify(panel));
      await shot(pg, `behaviour/coach-launcher-panel-${w}`);
      await pg.keyboard.press("Escape"); await pg.waitForTimeout(300);
    } else info("coach", name, "no launcher on this page (coach page itself)");
    check("console", col.console.length + col.errors.length === 0, name + " coach", col.console.concat(col.errors).join(" | "));
    await ctx.close();
  }
  // ---- community gate + Google sign-in buttons
  for (const lang of ["el", "en"]) {
    const ctx = await newCtx(browser, 390, lang);
    const { pg } = await open(ctx, "community");
    const r = await pg.evaluate(() => { const b = document.getElementById("communitySignIn"); const g = document.getElementById("communityGate"); return { btn: !!b && window.__qa.rendered(b), text: b ? b.textContent.trim() : "", gate: !!g && window.__qa.rendered(g), h: b ? Math.round(b.getBoundingClientRect().height) : 0 }; });
    check("community", r.btn && r.gate && /Google/.test(r.text) && r.h >= 40, `community/${lang}`, "gate/sign-in: " + JSON.stringify(r));
    await ctx.close();
  }
  for (const [page, sel] of [["my-nepsis", "#googleSignIn"]]) {
    const ctx = await newCtx(browser, 390, "el");
    const { pg } = await open(ctx, page);
    const vis = await pg.evaluate((s) => { const b = document.querySelector(s); return !!b && /Google/.test(b.textContent); }, sel);
    check("google-signin", vis, `${page} ${sel}`, "Google sign-in button missing");
    await ctx.close();
  }
  {
    const ctx = await newCtx(browser, 1280, "el");
    const { pg } = await open(ctx, "practice");
    await pg.locator("#accBtn").click({ timeout: 4000 }).catch(() => {});
    await pg.waitForTimeout(700);
    const g = await pg.evaluate(() => [...document.querySelectorAll("button, a")].some((b) => window.__qa.rendered(b) && /Google/.test(b.textContent)));
    check("google-signin", g, "practice account dialog", "no visible «Continue with Google» button after Sign in");
    await shotPng(pg, "behaviour/practice-account-dialog-1280");
    await ctx.close();
  }
  // ---- premium: LAUNCH100, Whop links, home Nepsis+ colour
  for (const lang of ["el", "en"]) {
    const ctx = await newCtx(browser, 1280, lang);
    const { pg } = await open(ctx, "premium");
    const r = await pg.evaluate(() => ({ code: (document.body.innerText.match(/LAUNCH100/g) || []).length, whop: [...document.querySelectorAll("a[href*='whop.com']")].map((a) => ({ h: a.href, t: a.target, bg: getComputedStyle(a).backgroundColor })) }));
    check("launch-code", r.code >= 1, `premium/${lang}`, "LAUNCH100 not visible on the page");
    check("whop", r.whop.length >= 2 && r.whop.every((a) => a.h === "https://whop.com/nepsis-focus" && a.t === "_blank" && a.bg === "rgb(217, 119, 6)"), `premium/${lang}`, "Whop buttons: " + JSON.stringify(r.whop));
    await ctx.close();
  }
  {
    const ctx = await newCtx(browser, 1280, "el");
    const { pg } = await open(ctx, "index");
    const r = await pg.evaluate(() => [...document.querySelectorAll("a[href='premium.html'], a[href*='premium']")].map((a) => ({ d: window.__qa.desc(a), bg: getComputedStyle(a).backgroundColor, cls: a.className })));
    const btn = r.filter((a) => /wh-btn/.test(a.cls));
    check("home-plus", btn.length >= 1 && btn.every((a) => a.bg === "rgb(184, 80, 26)" && !/whop/.test(a.cls)), "home «Δες το Nepsis+»", JSON.stringify(btn));
    const dock = await pg.evaluate(() => { const d = document.getElementById("wcDock"); return { has: !!d, away: document.documentElement.classList.contains("wc-dock-away"), op: d ? getComputedStyle(d).opacity : null }; });
    check("dock-fold", dock.has && !dock.away && Number(dock.op) > 0.9, "home dock at the top", JSON.stringify(dock));
    await ctx.close();
  }
  // ---- dock at the fold on inner pages: hidden at y=0, back after scrolling up
  for (const p of ["practice", "reset", "diary", "library", "premium", "exams"]) {
    const ctx = await newCtx(browser, 390, "el");
    const { pg } = await open(ctx, p);
    const top = await pg.evaluate(() => ({ away: document.documentElement.classList.contains("wc-dock-away"), op: getComputedStyle(document.getElementById("wcDock") || document.body).opacity }));
    await scrollTo(pg, 1200, 500); await scrollTo(pg, 900, 700);
    const up = await pg.evaluate(() => { const d = document.getElementById("wcDock"); return d ? Number(getComputedStyle(d).opacity) : -1; });
    check("dock-fold", up > 0.9, `${p}@390`, `dock not shown again on scroll up (opacity ${up}); at top ${JSON.stringify(top)}`);
    await ctx.close();
  }
  // ---- newsletter iframe
  {
    const ctx = await newCtx(browser, 1280, "el");
    const { pg } = await open(ctx, "practice", "#newsletter");
    await pg.waitForTimeout(2500);
    const f = await pg.evaluate(() => { const i = document.querySelector("iframe.sub-frame, iframe[src*='sibforms']"); if (!i) return null; const r = i.getBoundingClientRect(); return { src: i.src, w: Math.round(r.width), h: Math.round(r.height), vis: window.__qa.rendered(i) }; });
    check("newsletter", !!f && /sibforms\.com/.test(f.src), "practice #newsletter", "newsletter iframe missing " + JSON.stringify(f));
    check("newsletter", !!f && f.vis && f.w > 200 && f.h > 150, "practice #newsletter", "newsletter iframe not visible/sized " + JSON.stringify(f));
    const fr = pg.frames().find((x) => /sibforms/.test(x.url()));
    if (fr) { const txt = await fr.evaluate(() => document.body && document.body.innerText.length).catch(() => -1); check("newsletter", txt > 20, "practice #newsletter", "iframe loaded but has no content (" + txt + " chars)"); }
    else info("newsletter", "practice", "iframe frame not attached (no network to sibforms?)");
    await shot(pg, "behaviour/newsletter-1280");
    await ctx.close();
  }
  // ---- first visit: welcome splash and consent panel dismiss cleanly
  for (const w of [1280, 390]) for (const lang of ["el", "en"]) {
    const ctx = await newCtx(browser, w, lang, { fresh: true });
    await ctx.addInitScript((l) => { try { if (!localStorage.getItem("nepsis-lang")) localStorage.setItem("nepsis-lang", l); } catch (_) {} }, lang);
    const pg = await ctx.newPage();
    const col = collect(pg);
    await pg.goto(pageUrl("index"), { waitUntil: "load" });
    await pg.waitForTimeout(1500);
    const name = `first-visit ${w}/${lang}`;
    const splash = pg.locator("#welcomeSplash");
    if (await splash.isVisible().catch(() => false)) {
      const a = await pg.evaluate((l) => window.__qa.audit(document.getElementById("welcomeSplash"), l), lang);
      check("text-lang", a.length === 0, name + " splash", a.map((x) => x.text).join(" | "));
      await shot(pg, `behaviour/first-visit-splash-${w}-${lang}`);
      await splash.click({ timeout: 4000 }).catch(() => {});
      await pg.waitForTimeout(900);
      check("first-visit", !(await splash.isVisible().catch(() => false)), name, "welcome splash did not dismiss on click");
    } else info("first-visit", name, "no welcome splash shown");
    const consent = pg.locator(".nepsis-consent-panel:not([hidden])");
    if (await consent.count() && await consent.first().isVisible().catch(() => false)) {
      const a = await pg.evaluate((l) => window.__qa.audit(document.querySelector(".nepsis-consent-panel"), l), lang);
      check("text-lang", a.length === 0, name + " consent panel", a.map((x) => x.text + " (" + x.where + ")").join(" | "));
      const sizes = await pg.evaluate(() => [...document.querySelectorAll(".nepsis-consent-panel button")].map((b) => window.__qa.desc(b) + " " + Math.round(b.getBoundingClientRect().height)).filter((s) => +s.split(" ").pop() < 40));
      if (w < 600) check("tap-size", sizes.length === 0, name + " consent buttons", sizes.join("; "));
      await shot(pg, `behaviour/first-visit-consent-${w}-${lang}`);
      const btns = consent.first().locator("button");
      const n = await btns.count();
      let clicked = false;
      for (let i = 0; i < n && !clicked; i++) { const t = (await btns.nth(i).innerText()).trim(); if (/απόρριψη|μόνο τα απαραίτητα|decline|reject|necessary|deny/i.test(t)) { await btns.nth(i).click().catch(() => {}); clicked = true; } }
      if (!clicked && n) await btns.last().click().catch(() => {});
      await pg.waitForTimeout(700);
      check("first-visit", !(await consent.first().isVisible().catch(() => false)), name, "consent panel did not close");
    } else info("first-visit", name, "no consent panel shown");
    check("console", col.console.length + col.errors.length === 0, name, col.console.concat(col.errors).join(" | "));
    await ctx.close();
  }
  // ---- coach label (reflection) clears the dock at the end of the page
  {
    const ctx = await newCtx(browser, 1280, "el");
    const { pg } = await open(ctx, "coach");
    await pg.evaluate(() => { const s = document.getElementById("coachReflection"); if (s) { s.hidden = false; s.removeAttribute("hidden"); } });
    await scrollTo(pg, await docHeight(pg), 600);
    const r = await pg.evaluate(() => { const l = document.querySelector("#coachReflection label"); const d = document.getElementById("wcDock"); if (!l || !d) return null; const lr = l.getBoundingClientRect(), dr = d.getBoundingClientRect(); return { gap: Math.round(dr.top - lr.bottom), dockOp: getComputedStyle(d).opacity }; });
    check("coach-label", !!r && r.gap >= 12, "coach «Μία σύντομη σκέψη» at 1280", JSON.stringify(r));
    await ctx.close();
  }
}


// ======================================================== dialogs (section 4)
const OVERLAY_SEL = "[role=dialog], [aria-modal=true], dialog[open], .modal.open, .sub-modal.open, .acc-modal.open, .cc-panel.open, .nepsis-consent-panel, .welcome-splash, #welcomeSplash";
const SKIP_CLICK = /google|sign.?out|αποσύνδ|διαγραφ|delete account|διαγράψ/i;

async function dialogsRun(browser, page, w, lang) {
  const ctxName = `${page}@${w}/${lang} clicks`;
  const ctx = await newCtx(browser, w, lang);
  const { pg, col } = await open(ctx, page);
  const tag = () => pg.evaluate(() => {
    let i = 0;
    const out = [];
    for (const el of document.querySelectorAll("main button, main summary, main [role=button], section button, section summary, form button, .room button, footer button, button.nepsis-analytics-link, header button:not(#menuBtn):not(.menu-btn), .wp-room button")) {
      if (el.closest("#drawer, #wcDock, .cc-panel, [aria-hidden='true']") || !window.__qa.rendered(el)) continue;
      if (el.dataset.qaClicked) continue;
      el.dataset.qaIdx = String(++i);
      out.push({ i, d: window.__qa.desc(el), type: el.type || "" });
      if (out.length >= 45) break;
    }
    return out;
  });
  let list = await tag();
  let clicks = 0, blocked = 0;
  const seen = new Set();
  while (list.length && clicks < 45) {
    const it = list.shift();
    if (seen.has(it.d)) continue;
    seen.add(it.d);
    if (SKIP_CLICK.test(it.d)) continue;
    const el = pg.locator(`[data-qa-idx="${it.i}"]`).first();
    if (!(await el.count()) || !(await el.isVisible().catch(() => false))) continue;
    await el.evaluate((e) => { e.dataset.qaClicked = "1"; }).catch(() => {});
    const before = pg.url();
    clicks++;
    const err = await el.click({ timeout: 2500 }).then(() => null).catch((e) => e.message.split("\n")[0]);
    if (err) {
      // "intercepts pointer events" means something fixed is on top of it
      const covered = /intercept/i.test(err);
      check("click-covered", !covered, ctxName, `${it.d}: ${err}`);
      if (!covered) info("dialogs", ctxName, `${it.d}: ${err}`);
      continue;
    }
    await pg.waitForTimeout(380);
    if (pg.url() !== before && new URL(pg.url()).origin !== ORIGIN) { await pg.goBack().catch(() => {}); await pg.waitForTimeout(500); list = await tag(); continue; }
    const ov = await pg.evaluate((sel) => {
      const q = window.__qa, vw = document.documentElement.clientWidth, vh = innerHeight;
      return [...document.querySelectorAll(sel)].filter((e) => q.rendered(e) && !e.matches(".nepsis-consent-panel, #welcomeSplash")).map((e) => { const r = e.getBoundingClientRect(); return { d: q.desc(e), in: r.left >= -1 && r.right <= vw + 1, tall: r.height > vh + 4, w: Math.round(r.width) }; });
    }, OVERLAY_SEL);
    if (ov.length) {
      blocked++;
      const a = await pg.evaluate(([s, l]) => [...document.querySelectorAll(s)].filter((e) => window.__qa.rendered(e)).flatMap((e) => window.__qa.audit(e, l)), [OVERLAY_SEL, lang]);
      check("text-lang", a.length === 0, ctxName + " dialog from " + it.d, a.slice(0, 5).map((x) => x.kind + ": " + x.text).join(" | "));
      check("dialogs", ov.every((o) => o.in), ctxName, "dialog wider than viewport: " + JSON.stringify(ov));
      if (blocked <= 2) await shot(pg, `dialogs/${slug(page)}-${w}-${lang}-${blocked}`);
      await pg.keyboard.press("Escape");
      await pg.waitForTimeout(500);
      let still = await pg.evaluate((sel) => [...document.querySelectorAll(sel)].some((e) => window.__qa.rendered(e) && !e.matches(".nepsis-consent-panel, #welcomeSplash")), OVERLAY_SEL);
      if (still) {
        const cl = pg.locator('[role=dialog] [aria-label*="ίσιμο"], [role=dialog] [aria-label*="lose"], .modal.open .modal-close, .sub-modal.open .sub-close, .acc-modal.open [class*="close"], [role=dialog] button:has-text("✕")').first();
        if (await cl.count()) { await cl.click({ timeout: 2000 }).catch(() => {}); await pg.waitForTimeout(500); }
        still = await pg.evaluate((sel) => [...document.querySelectorAll(sel)].some((e) => window.__qa.rendered(e) && !e.matches(".nepsis-consent-panel, #welcomeSplash")), OVERLAY_SEL);
      }
      check("dialogs", !still, ctxName, "dialog opened by " + it.d + " could not be closed with Escape or its close button");
      if (still) { await pg.goto(pageUrl(page), { waitUntil: "load" }).catch(() => {}); await pg.waitForTimeout(700); }
    }
    if (pg.url() !== before && new URL(pg.url()).origin === ORIGIN && pg.url().split("#")[0] !== before.split("#")[0]) {
      info("dialogs", ctxName, `${it.d} navigated to ${pg.url()}`);
      await pg.goBack().catch(() => {}); await pg.waitForTimeout(600);
      list = await tag();
    }
  }
  // after everything was clicked: whatever is visible now (toasts, errors, opened details) is in the right language
  // the clicks may include the EL/EN buttons, so audit in whatever language the page ended up in
  const finLang = await pg.evaluate(() => (document.documentElement.lang === "en" ? "en" : "el"));
  const fin = await pg.evaluate((l) => window.__qa.audit(document.body, l), finLang);
  check("text-lang", fin.length === 0, ctxName + " final", "html lang=" + finLang + "; " + fin.slice(0, 6).map((x) => x.kind + ": " + x.text + " (" + x.where + ")").join(" | "));
  const ov = await pg.evaluate(() => window.__qa.overflowX());
  check("overflow", ov.length === 0, ctxName, ov.join("; "));
  check("console", col.console.length + col.errors.length === 0, ctxName, col.console.concat(col.errors).join(" | "));
  if (clicks) info("dialogs", ctxName, `${clicks} controls clicked, ${blocked} dialogs opened`);
  await shot(pg, `dialogs/${slug(page)}-${w}-${lang}-final`, 55);
  await ctx.close();
  return clicks;
}

async function runDialogs(browser) {
  const jobs = [];
  for (const p of PAGES) { jobs.push([p, 390, "el"]); jobs.push([p, 1280, "en"]); }
  let total = 0;
  await pool(jobs, async ([p, w, l]) => { total += await dialogsRun(browser, p, w, l); });
  console.log(`dialogs: ${total} controls clicked`);
  check("dialogs", total > 40, "coverage", "only " + total + " controls were clicked");
}

// ============================================ community copy (no "waitlist")
// The community is live, so no page, script string, meta tag or EL/EN attribute may call it
// "coming soon", a waitlist, a draft or "not available yet". Newsletter wording is unaffected:
// a segment only counts when it talks about the community AND about waiting/soon.
const COMMUNITY_RX = /κοινότητ|community|communities/i;
const WAITING_RX = /waitlist|wait list|waiting list|coming soon|will launch|launches soon|not available yet|not yet available|under design|σύντομα|λίστα αναμονής|αναμονής|έρχεται σύντομα|δεν είναι ακόμη διαθέσιμ|δεν είναι ακόμα διαθέσιμ|υπό σχεδιασμό|προσχέδιο|draft/i;
async function runCopy() {
  const segs = (text) => {
    const out = [];
    for (const m of text.matchAll(/(?:data-(?:el|en)|content|aria-label|title|alt|placeholder)="([^"]*)"|>([^<>]{12,})</g)) out.push(m[1] ?? m[2]);
    for (const m of text.matchAll(/(["'`])((?:\\.|(?!\1)[^\\\n]){12,}?)\1/g)) out.push(m[2]);
    return out;
  };
  const files = new Map(); // url -> text
  const get = async (u) => { try { const r = await fetch(u); return r.ok ? await r.text() : null; } catch { return null; } };
  const scripts = new Set();
  for (const p of PAGES) {
    const html = await get(pageUrl(p));
    check("copy", html != null, p, "page not fetchable for the copy scan");
    if (html == null) continue;
    files.set(pageUrl(p), html);
    for (const m of html.matchAll(/<script[^>]+src="([^"]+)"/g)) scripts.add(new URL(m[1], pageUrl(p)).href);
  }
  for (const u of scripts) { if (!new URL(u).host || new URL(u).origin !== new URL(BASE).origin) continue; const js = await get(u); if (js != null) files.set(u, js); }
  for (const extra of ["/tips.json", "/manifest.json"]) { const x = await get(BASE + extra); if (x != null) files.set(BASE + extra, x); }
  let n = 0;
  for (const [u, text] of files) {
    for (const s of segs(text)) {
      if (!COMMUNITY_RX.test(s)) continue;
      n++;
      check("copy", !WAITING_RX.test(s), u.replace(BASE, ""), "community copy still says waitlist/soon/draft: «" + s.slice(0, 160) + "»");
    }
  }
  check("copy", n > 10, "coverage", "only " + n + " community segments were scanned");
  const premium = files.get(pageUrl("premium")) || "";
  check("copy", /href="community\.html"/.test(premium), "premium", "premium must link to community.html");
  const rules = files.get(pageUrl("community-rules")) || "";
  check("copy", /href="community\.html"/.test(rules), "community-rules", "community-rules must link to community.html");
}

// ========================================================= deploy (section 5)
async function runDeploy(browser) {
  // service worker: file, precache list, install and update path
  const swText = await (await fetch(BASE + "/sw.js")).text();
  check("sw", swText.includes(SW_VERSION), "sw.js", "deployed sw.js does not contain " + SW_VERSION);
  const core = [...swText.matchAll(/asset\('([^']+)'\)/g)].map((m) => m[1]);
  for (const a of core) {
    const r = await fetch(new URL(a, BASE + "/").href);
    check("sw", r.status === 200, "precache " + a, "HTTP " + r.status + " (one missing file makes cache.addAll fail for all)");
  }
  const ctx = await newCtx(browser, 1280, "el", { sw: true });
  const old = swText.replace(SW_VERSION, "nepsis-v0-old");
  let serveOld = true;
  await ctx.route(/\/sw\.js(\?.*)?$/, (route) => route.fulfill({ status: 200, contentType: "text/javascript", headers: { "cache-control": "no-cache" }, body: serveOld ? old : swText }));
  // the inner pages register the worker (it then controls every page in scope, the home page included)
  const { pg } = await open(ctx, "practice");
  const keys1 = await pg.evaluate(async () => { const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error("service worker not ready after 20s")), 20000))]); await new Promise((r) => setTimeout(r, 1200)); return { keys: await caches.keys(), scope: reg.scope, ctl: !!navigator.serviceWorker.controller }; }).catch((e) => ({ keys: [], err: e.message.split("\n")[0] }));
  check("sw", keys1.keys.includes("nepsis-static-nepsis-v0-old"), "sw install (old)", JSON.stringify(keys1));
  serveOld = false;
  await pg.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); await reg.update(); }).catch(() => {});
  const keys3 = await pg.evaluate(async (v) => {
    const t0 = Date.now();
    while (Date.now() - t0 < 12000) { const k = await caches.keys(); if (k.includes("nepsis-static-" + v) && !k.includes("nepsis-static-nepsis-v0-old")) return { keys: k, ms: Date.now() - t0 }; await new Promise((r) => setTimeout(r, 300)); }
    return { keys: await caches.keys(), ms: -1 };
  }, SW_VERSION);
  check("sw", keys3.ms >= 0, "sw update → " + SW_VERSION, "update did not install the new cache / remove the old one: " + JSON.stringify(keys3));
  const urls = await pg.evaluate(async (v) => { const c = await caches.open("nepsis-static-" + v); return (await c.keys()).length; }, SW_VERSION).catch(() => 0);
  check("sw", urls >= core.length - 2, "sw precache size", `${urls} entries cached for ${core.length} listed`);
  await ctx.close();
  // 404 and clean URLs
  const miss = await fetch(BASE + "/this-page-does-not-exist-qa", { redirect: "manual" });
  check("deploy", miss.status === 404, "unknown path", "HTTP " + miss.status);
  const body = await miss.text();
  if (CLEAN) {
    const styledMiss = /<html/i.test(body) && /Nepsis/.test(body);
    // /404 itself must be the styled page (clean URL or 404.html).
    const page404 = await fetch(BASE + "/404", { redirect: "follow" });
    const body404 = await page404.text();
    const styled404 = /<html/i.test(body404) && /Nepsis/.test(body404);
    check("deploy", styled404, "404 page", "styled 404.html was not served at /404 (HTTP " + page404.status + ")");
    if (styledMiss) check("deploy", true, "unknown path", "styled 404");
    else if (/^\s*Not found\s*$/i.test(body) && styled404) {
      // Cloudflare assets-only previews ignore not_found_handling and return a
      // bare "Not found" body. Production honours 404.html.
      // https://github.com/cloudflare/developer-platform/issues/118
      info("deploy", "unknown path", "preview returns bare 'Not found' (Cloudflare preview bug #118); production and /404 serve the styled page");
    } else {
      check("deploy", false, "unknown path", "no styled 404 page returned");
    }
  }
  if (CLEAN) {
    for (const p of PAGES) {
      const file = p === "index" ? "/index.html" : "/" + p + ".html";
      const want = p === "index" ? "/" : "/" + p;
      const r = await fetch(BASE + file, { redirect: "manual" });
      const loc = r.headers.get("location") || "";
      const locPath = loc ? new URL(loc, BASE).pathname : "";
      check("clean-urls", r.status >= 300 && r.status < 400 && locPath === want, `${file}`, `HTTP ${r.status} → ${loc || "(no redirect)"} (want ${want})`);
      const c = await fetch(BASE + want, { redirect: "manual" });
      check("clean-urls", p === "404" ? c.status === 404 || c.status === 200 : c.status === 200, want, "HTTP " + c.status);
    }
  } else info("clean-urls", "local", "static server has no clean URLs; run against the preview to check redirects");
}

// ================================================================== main
async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: env.CHROME_PATH || (fs.existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined) });
  const t0 = Date.now();
  console.log(`full-qa: ${BASE} (clean urls: ${CLEAN}) sw=${SW_VERSION} pages=${PAGES.length} widths=${WIDTHS} langs=${LANGS}`);
  if (SECTIONS.has("matrix")) { await runMatrix(browser); await runDarkScheme(browser); }
  if (SECTIONS.has("links")) await runLinks(browser);
  if (SECTIONS.has("behaviour")) await runBehaviour(browser);
  if (SECTIONS.has("dialogs")) await runDialogs(browser);
  if (SECTIONS.has("copy")) await runCopy();
  if (SECTIONS.has("deploy")) await runDeploy(browser);
  await browser.close();
  report(t0);
}

function report(t0) {
  const rows = Object.entries(stats).sort();
  const total = rows.reduce((a, [, s]) => a + s.total, 0), fail = rows.reduce((a, [, s]) => a + s.fail, 0);
  console.log("\n================ FULL QA SUMMARY ================");
  for (const [cat, s] of rows) console.log(`${s.fail ? "FAIL" : "ok  "} ${cat.padEnd(14)} ${String(s.total - s.fail).padStart(5)}/${s.total}`);
  console.log(`TOTAL ${total - fail}/${total} checks passed, ${fail} failed, ${Math.round((Date.now() - t0) / 1000)}s`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ base: BASE, sw: SW_VERSION, stats, failures, infos }, null, 2));
  const lines = failures.map((f) => `[${f.cat}] ${f.ctx}: ${f.msg}`);
  fs.writeFileSync(path.join(OUT, "failures.txt"), lines.join("\n") + "\n");
  if (failures.length) { console.log("\nFAILURES (" + failures.length + "), full list in " + path.join(OUT, "failures.txt")); for (const l of lines.slice(0, 60)) console.log(" - " + l); }
  if (infos.length) console.log("\n" + infos.length + " info notes (third-party etc.) in report.json");
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
