/* Nepsis guardrails — Αλέξανδρος' standing rules, enforced in code.
 *
 * Every change must keep ALL of these green on mobile AND desktop:
 *  - no horizontal overflow / sideways clipping on any page
 *  - no modal/panel overlapping or showing content through it
 *  - every control tappable (>=44px, not covered by pill/decor/backdrop)
 *  - modals scrollable with every action reachable
 *  - bottom pill never covers footer/content; no huge empty gaps
 *  - readable contrast (no white low-contrast footer box)
 *  - fields >=16px so iOS Safari never focus-zooms the page sideways
 *  - no mobile zoom (2026-12-13): viewport locks scale, touch-action manipulation
 * Named regressions below map 1:1 to his 2026-12-12 phone screenshots.
 * A red check blocks merge until fixed green. See AGENTS.md.
 */
import { chromium } from "playwright";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const PAGES = [
  "index.html", "practice.html", "coach.html", "my-nepsis.html", "premium.html",
  "library.html", "community.html", "contact.html", "about.html", "how.html",
  "faq.html", "exams.html", "card.html", "focus-zone.html", "break.html", "diary.html", "desktop.html",
  "privacy.html", "terms.html", "community-rules.html", "focus-rooms.html",
  "premium-success.html", "reset.html", "404.html", "more.html",
  "tips/index.html", "tips/ai-in-studying.html", "tips/phone-in-another-room.html", "tips/active-recall.html", "tips/sound-not-sight.html", "tips/laptop-escape.html"
];
const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "desktop", width: 1440, height: 900, isMobile: false, hasTouch: false }
];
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

async function newPage(vp, lang = "en") {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.isMobile, hasTouch: vp.hasTouch
  });
  await ctx.addInitScript(l => {
    try {
      localStorage.setItem("nepsis-lang", l);
      localStorage.setItem("nepsis-analytics-consent-v1", "denied");
    } catch (e) {}
  }, lang);
  const page = await ctx.newPage();
  // Hermetic: only this site's own assets; third parties must not flake CI.
  await page.route("**/*", route => {
    const u = route.request().url();
    if (u.startsWith(base) || u.startsWith("data:") || u.startsWith("blob:")) {
      if (u.includes("/sw.js")) return route.abort();
      return route.continue();
    }
    return route.abort();
  });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message.slice(0, 200)));
  page._errors = errors;
  page._ctx = ctx;
  return page;
}
async function goto(page, path) {
  const resp = await page.goto(`${base}/${path}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(250);
  const splash = page.locator("#welcomeSplash:visible");
  if (await splash.count()) { await splash.first().click().catch(() => {}); await page.waitForTimeout(150); }
  return resp?.status();
}


/* Page sweeps in parallel (2026-12-23): sequential 30 pages x 2
   viewports made this gate 421s in CI and browser-smoke timed out.
   Same checks, 6 pages at a time. */
async function parallelLimit(items, width, fn) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, async () => {
    while (next < items.length) await fn(items[next++]);
  }));
}

/* ---------- every page, mobile + desktop ---------- */
await parallelLimit(VIEWPORTS.flatMap(vp => PAGES.map(path => [vp, path])), 3, async ([vp, path]) => {

    const page = await newPage(vp);
    const status = await goto(page, path);
    check(`[${vp.name}] ${path} loads`, status === 200, `HTTP ${status}`);
    const d = await page.evaluate(() => {
      const vw = innerWidth;
      const vis = e => {
        const s = getComputedStyle(e), r = e.getBoundingClientRect();
        return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0;
      };
      const clipped = [];
      for (const e of document.querySelectorAll("body *")) {
        if (!vis(e)) continue;
        const r = e.getBoundingClientRect();
        if ((r.left < -2 || r.right > vw + 2) && r.width <= vw * 1.6) {
          let a = e.parentElement, byAncestor = false;
          while (a && a !== document.body) {
            const as = getComputedStyle(a), ar = a.getBoundingClientRect();
            if ((as.overflowX === "hidden" || as.overflowX === "clip") && ar.left >= -2 && ar.right <= vw + 2) { byAncestor = true; break; }
            a = a.parentElement;
          }
          if (byAncestor) continue;
          const txt = (e.innerText || "").trim();
          if (txt || /^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName)) {
            clipped.push(`${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]} "${txt.slice(0, 30)}" [${Math.round(r.left)}..${Math.round(r.right)}]`);
            if (clipped.length >= 4) break;
          }
        }
      }
      const smallFields = [...document.querySelectorAll("input,select,textarea")]
        .filter(e => vis(e) && !["checkbox", "radio", "range", "hidden", "file"].includes(e.type))
        .filter(e => parseFloat(getComputedStyle(e).fontSize) < 16)
        .map(e => `${e.tagName.toLowerCase()}#${e.id} ${getComputedStyle(e).fontSize}`);
      const pill = document.querySelector(".nepsis-top-nav");
      let pillInfo = null;
      if (pill && vis(pill)) {
        const r = pill.getBoundingClientRect();
        const items = [...pill.querySelectorAll("a,button")].filter(vis);
        pillInfo = {
          h: Math.round(r.height), w: Math.round(r.width),
          l: Math.round(r.left), r: Math.round(r.right),
          t: Math.round(r.top), b: Math.round(r.bottom), vh: innerHeight,
          text: pill.innerText.trim(), open: pill.dataset.open,
          visibleItems: items.length,
          bodyPadL: parseFloat(getComputedStyle(document.body).paddingLeft) || 0,
          fonts: [...new Set(items.map(e => getComputedStyle(e).fontSize))],
          minItemH: Math.min(...items.map(e => e.getBoundingClientRect().height)),
          minItemW: Math.min(...items.map(e => e.getBoundingClientRect().width))
        };
      }
      const footer = document.querySelector("footer");
      let footerInfo = null;
      if (footer) {
        const wrap = footer.querySelector(".wrap");
        const fr = footer.getBoundingClientRect();
        const prev = document.querySelector("main");
        footerInfo = {
          bg: getComputedStyle(footer).backgroundColor,
          wrapBg: wrap ? getComputedStyle(wrap).backgroundColor : null,
          wrapColor: wrap ? getComputedStyle(wrap).color : null,
          gapAbove: prev ? Math.round(fr.top - prev.getBoundingClientRect().bottom) : 0
        };
      }
      // Small home pill must never cover page content (hero included).
      const navCovered = [];
      if (pill && vis(pill)) {
        const nr = pill.getBoundingClientRect();
        for (const e of document.querySelectorAll("main h1,main h2,main p,main a,main button,main input,main select,main .eyebrow,main [class*='eyebrow'],main [class*='kicker'],header a,header button")) {
          if (!vis(e) || e.closest(".nepsis-top-nav")) continue;
          if (!(e.innerText || "").trim() && e.tagName !== "INPUT") continue;
          const r = e.getBoundingClientRect();
          const ix = Math.min(nr.right, r.right) - Math.max(nr.left, r.left);
          const iy = Math.min(nr.bottom, r.bottom) - Math.max(nr.top, r.top);
          if (ix > 4 && iy > 4) navCovered.push(`${e.tagName.toLowerCase()} "${(e.innerText || "").trim().slice(0, 28)}"`);
          if (navCovered.length >= 3) break;
        }
      }
      const viewportMeta = document.querySelector('meta[name="viewport"]')?.content || "";
      return {
        vw, scrollW: document.documentElement.scrollWidth, clipped, smallFields, pillInfo, footerInfo, navCovered,
        viewportMeta, bodyTouchAction: getComputedStyle(document.body).touchAction
      };
    });
    check(`[${vp.name}] ${path} no-horizontal-overflow`, d.scrollW <= d.vw + 1, `scrollWidth ${d.scrollW} > ${d.vw}`);
    check(`REGRESSION no-sideways-clipping [${vp.name}] ${path}`, d.clipped.length === 0, d.clipped.join("; "));
    check(`[${vp.name}] ${path} fields-16px-no-ios-zoom`, d.smallFields.length === 0, d.smallFields.join("; "));
    check(`REGRESSION top-nav-never-covers-content [${vp.name}] ${path}`, (d.navCovered || []).length === 0, (d.navCovered || []).join("; "));
    check(`REGRESSION no-mobile-zoom [${vp.name}] ${path}`,
      /maximum-scale=1/.test(d.viewportMeta) && /user-scalable=no/.test(d.viewportMeta) && d.bodyTouchAction === "manipulation",
      `viewport "${d.viewportMeta}", touch-action ${d.bodyTouchAction}`);
    if (d.pillInfo) {
      // Αλέξανδρος 2026-12-15 («Ναι, έτσι κάντο»): no vertical bar, no
      // left gutter shrinking the page — closed, only a small «Αρχική»
      // pill top-left beside the logo; page stays full width.
      check(`REGRESSION home-pill-small-closed [${vp.name}] ${path}`,
        d.pillInfo.open === "false" && d.pillInfo.visibleItems === 1 &&
        /Αρχή|Start/.test(d.pillInfo.text) &&
        d.pillInfo.h >= 44 && d.pillInfo.h <= 48 && d.pillInfo.w <= 140 &&
        d.pillInfo.l >= 0 && d.pillInfo.l <= 160 &&
        d.pillInfo.t >= 0 && d.pillInfo.t <= 44 && d.pillInfo.bodyPadL === 0,
        `nav ${d.pillInfo.w}x${d.pillInfo.h} at [${d.pillInfo.l}..${d.pillInfo.r}]x[${d.pillInfo.t}..${d.pillInfo.b}] open=${d.pillInfo.open} items=${d.pillInfo.visibleItems} bodyPadL=${d.pillInfo.bodyPadL} text="${d.pillInfo.text}"`);
      check(`REGRESSION pill-menu-same-size [${vp.name}] ${path}`, d.pillInfo.fonts.length === 1, `font sizes ${d.pillInfo.fonts.join(",")}`);
      check(`[${vp.name}] ${path} pill-items-tappable`, d.pillInfo.minItemH >= 44 && d.pillInfo.minItemW >= 44, `min item ${Math.round(d.pillInfo.minItemW)}x${Math.round(d.pillInfo.minItemH)}px`);
      check(`[${vp.name}] ${path} pill-inside-viewport`, d.pillInfo.l >= 0 && d.pillInfo.r <= d.vw, `[${d.pillInfo.l}..${d.pillInfo.r}]`);
    }
    if (d.footerInfo) {
      check(`REGRESSION footer-no-white-box [${vp.name}] ${path}`,
        !/rgb\(255, 255, 255\)|rgba\(255, 255, 255, 1\)/.test(d.footerInfo.wrapBg || ""),
        `footer .wrap background ${d.footerInfo.wrapBg} on footer ${d.footerInfo.bg}`);
      check(`REGRESSION no-huge-empty-gap-above-footer [${vp.name}] ${path}`,
        d.footerInfo.gapAbove <= 96, `gap ${d.footerInfo.gapAbove}px`);
    }
    // Pill must not cover footer/last content when scrolled to the very bottom.
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    const covered = await page.evaluate(() => {
      const pill = document.querySelector(".v11-pill");
      if (!pill || getComputedStyle(pill).display === "none") return [];
      const pr = pill.getBoundingClientRect(), out = [];
      for (const e of document.querySelectorAll("footer a,footer button")) {
        const r = e.getBoundingClientRect(), s = getComputedStyle(e);
        if (s.display === "none" || r.width === 0) continue;
        if (r.bottom > pr.top && r.top < pr.bottom && r.right > pr.left && r.left < pr.right) {
          const top = document.elementFromPoint((r.left + r.right) / 2, Math.min(Math.max((r.top + r.bottom) / 2, 0), innerHeight - 1));
          if (top?.closest?.(".v11-pill")) out.push((e.innerText || "").trim().slice(0, 30));
        }
      }
      return out;
    });
    check(`REGRESSION pill-not-covering-footer-buttons [${vp.name}] ${path}`, covered.length === 0, covered.join(", "));
    const bottomPillVisible = await page.evaluate(() => {
      const pill = document.querySelector(".v11-pill");
      return !!pill && getComputedStyle(pill).display !== "none" &&
        pill.getBoundingClientRect().width > 0;
    });
    check(`REGRESSION no-bottom-pill-anywhere [${vp.name}] ${path}`, !bottomPillVisible);
    check(`[${vp.name}] ${path} no-page-errors`, page._errors.length === 0, page._errors.join("; "));
    await page._ctx.close();
});


/* ---------- key pages in Greek too (long words must wrap) ---------- */
await parallelLimit(VIEWPORTS.flatMap(vp => ["index.html", "practice.html", "community.html", "contact.html", "premium.html", "coach.html"].map(path => [vp, path])), 3, async ([vp, path]) => {

    const page = await newPage(vp, "el");
    await goto(page, path);
    const d = await page.evaluate(() => ({ vw: innerWidth, scrollW: document.documentElement.scrollWidth }));
    check(`[el ${vp.name}] ${path} no-horizontal-overflow`, d.scrollW <= d.vw + 1, `scrollWidth ${d.scrollW} > ${d.vw}`);
    await page._ctx.close();
});


/* ---------- interactions: menu, language, sounds, coach, voice, account ---------- */
async function rectOf(page, sel) {
  return page.evaluate(s => {
    const e = document.querySelector(s);
    if (!e) return null;
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    const cx = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1);
    const cy = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1);
    const top = document.elementFromPoint(cx, cy);
    return {
      l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height,
      bg: cs.backgroundColor, display: cs.display, hidden: e.hidden,
      scrollH: e.scrollHeight, clientH: e.clientHeight, vw: innerWidth, vh: innerHeight,
      centerInside: top ? (e.contains(top) || top === e) : false
    };
  }, sel);
}
const opaque = bg => {
  if (bg === "transparent") return false;
  const m = bg.match(/rgba\([^)]*,\s*([0-9.]+)\)/);
  return !m || parseFloat(m[1]) >= 0.9;
};

async function tap(page, sel, name) {
  try { await page.click(sel, { timeout: 6000 }); return true; }
  catch (e) { check(name, false, String(e.message || e).split("\n")[0].slice(0, 160)); return false; }
}
/* Main menu is exactly 4 paths; Περισσότερα opens more.html. */
async function openGeneralMenu(page, vp) {
  // v200: side menu lists every function directly; Περισσότερα collector
  // page is reached by its own address.
  await goto(page, "more.html");
}
for (const vp of VIEWPORTS) {
  // Simple home + home house (Αλέξανδρος 2026-12-24): house always on
  // top beside the menu lines, one tap to Αρχική; menu lines open the
  // side menu with every function; Escape / outside tap closes.
  {
    const page = await newPage(vp);
    await goto(page, "index.html");
    await page.waitForSelector(".np-home-toggle", { timeout: 10000 });
    const closed = await page.evaluate(() => {
      const house = document.querySelector(".np-home-toggle");
      const r = house.getBoundingClientRect();
      return { houseH: r.height, houseTop: r.top, label: house.getAttribute("aria-label"),
        menuOpen: document.querySelector(".np-side")?.classList.contains("open"),
        oldPillVisible: [...document.querySelectorAll(".nepsis-home-pill")].some(e => e.getBoundingClientRect().height > 0) };
    });
    check(`REGRESSION home-house-always-on-top [${vp.name}]`,
      closed.houseH >= 44 && closed.houseTop <= 24 && /Αρχική|Home/.test(closed.label || "") &&
      !closed.menuOpen && !closed.oldPillVisible,
      JSON.stringify(closed));
    await tap(page, ".np-menu-toggle", `[${vp.name}] tap menu lines`);
    await page.waitForTimeout(500);
    const opened = await page.evaluate(() => {
      const panel = document.querySelector(".np-side.open");
      const items = panel ? [...panel.querySelectorAll("a.np-link,button.np-link")].filter(e=>e.getBoundingClientRect().height>0) : [];
      const r = panel ? panel.getBoundingClientRect() : null;
      return { items: items.length, panelRect: r ? { l: r.left, r: r.right } : null, vw: innerWidth };
    });
    check(`REGRESSION menu-lines-open-functions [${vp.name}]`,
      opened.items >= 5 && opened.panelRect && opened.panelRect.l >= -1 && opened.panelRect.r <= opened.vw + 1,
      JSON.stringify(opened));
    await page.keyboard.press("Escape");
    check(`REGRESSION menu-escape-closes [${vp.name}]`,
      await page.waitForFunction(() => !document.querySelector(".np-side.open"), { timeout: 4000 }).then(() => true).catch(() => false));
    await tap(page, ".np-menu-toggle", `[${vp.name}] tap menu lines again`);
    await page.waitForTimeout(500);
    await page.mouse.click(vp.width - 12, vp.height - 12);
    check(`REGRESSION menu-outside-closes [${vp.name}]`,
      await page.waitForFunction(() => !document.querySelector(".np-side.open"), { timeout: 4000 }).then(() => true).catch(() => false));
    await tap(page, ".np-menu-toggle", `[${vp.name}] tap menu lines third`);
    await page.waitForTimeout(500);
    await page.locator(".np-side.open a[data-key='stages']").scrollIntoViewIfNeeded().catch(() => {});
    await tap(page, ".np-side.open a[data-key='stages']", `[${vp.name}] tap menu practice`);
    await page.waitForURL(/practice(\.html)?(\?|#|$)/, { timeout: 8000 }).catch(() => {});
    check(`REGRESSION menu-navigates [${vp.name}]`,
      /practice(\.html)?(\?|#|$)/.test(page.url()), page.url());
    // House takes him straight back to Αρχική from inside a function.
    await tap(page, ".np-home-toggle", `[${vp.name}] tap home house`);
    await page.waitForTimeout(800);
    check(`REGRESSION home-house-goes-home [${vp.name}]`,
      /\/(index\.html)?$/.test(new URL(page.url()).pathname), page.url());
    await page._ctx.close();
  }
  // Nav simplification + Daily Card (2026-12-17): 4 paths, card check persists.
  {
    const page = await newPage(vp, "el");
    await goto(page, "practice.html");
    await page.locator("#practiceIntention > summary").click();
    await page.waitForSelector(".daily-card__btn", { timeout: 8000 }).catch(() => {});
    const before = await page.evaluate(() => ({
      card: !!document.querySelector(".daily-card"),
      pill: [...document.querySelectorAll(".v11-pill a")].map(a => a.textContent.trim()),
      drawer: [...document.querySelectorAll("#drawer a")].map(a => a.textContent.trim())
    }));
    await tap(page, ".daily-card__btn", `[${vp.name}] tap daily card`);
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => {
      const d = JSON.parse(localStorage.getItem("nepsis-daily-card") || "{}");
      return { dates: Object.keys(d.dates || {}), done: document.querySelector(".daily-card")?.classList.contains("is-done") };
    });
    check(`nav4-daily-card [${vp.name}]`,
      before.card && before.pill.length === 0 && after.done && after.dates.length === 1,
      JSON.stringify({ before, after }));
    await page._ctx.close();
  }
  // Micro-interactions (2026-12-14): heading second line follows, timer
  // digits stagger in, menu icon swaps, checkbox is custom-drawn.
  {
    const page = await newPage(vp);
    await goto(page, "index.html");
    await page.waitForSelector(".np-home-toggle", { timeout: 10000 });
    const micro = await page.evaluate(() => {
      // Simple home v194: no h1 em; the H1 itself must be clear, no blur.
      const em = document.querySelector("h1 em") || document.querySelector("h1"), cs = getComputedStyle(em);
      return { emAnim: cs.animationName, emOpacity: parseFloat(cs.opacity), emFilter: cs.filter,
        icon: document.querySelector(".np-menu-toggle svg, .np-menu-toggle") ? "svg" : "" };
    });
    // Reveal/blur fallback (2026-12-20): titles are clear at once, never
    // left blurred by an unfinished heading animation.
    check(`micro heading-clear-no-blur [${vp.name}]`,
      micro.emAnim === "none" && micro.emOpacity > 0.9 && micro.emFilter === "none", JSON.stringify(micro));
    check(`micro menu-icon-present [${vp.name}]`, micro.icon === "svg", JSON.stringify(micro));
    await goto(page, "practice.html");
    await page.waitForTimeout(600);
    const prac = await page.evaluate(() => ({
      digitAnim: getComputedStyle(document.querySelector(".odo-digit")).animationName,
      label: document.querySelector("[data-intention-label]")?.textContent || ""
    }));
    check(`micro timer-digits-stagger [${vp.name}]`, prac.digitAnim === "v11-digit-in", JSON.stringify(prac));
    check(`micro one-thing-label [${vp.name}]`, /\u0395\u039d\u0391|ONE/.test(prac.label), prac.label);
    await page._ctx.close();
  }
  // REGRESSION 2026-12-16 (photo): old bottom pill reappeared ONLY in
  // Stages while the timer ran (zen-active display:flex beat the home
  // pill's display:none), digits rolled outside their box, and the ring
  // kept aspect-ratio 1 leaving a huge blank gap. Timer running, both
  // viewports: no bottom pill anywhere, home pill only, digits clipped
  // inside a fixed 1em box mid-second-change, ring height = digits.
  {
    const page = await newPage(vp);
    await page.route("**/functions/v1/focus-timer", route => route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ ok: true, active: true, remaining_seconds: 299 })
    }));
    await goto(page, "practice.html?custom=1&coachStart=5&customTotal=5&customBlock=25&customBreak=5&customRemaining=5#stage-5");
    // The dial session auto-starts on arrival (one-click handoff); only
    // click Start if it is not already running, or the click would pause it.
    const alreadyRunning = await page.waitForFunction(
      () => document.querySelector(".stage.is-running"), { timeout: 6000 }
    ).then(() => true).catch(() => false);
    if (!alreadyRunning) await page.locator("[data-start]:visible").first().click();
    await page.waitForTimeout(1400); // across a second change, mid-roll
    const t = await page.evaluate(() => {
      const pill = document.querySelector(".v11-pill");
      // v179: back arrow replaces the duplicate home pill on sub-pages.
      const home = document.querySelector(".nav-home-back");
      const time = document.querySelector(".stage.is-running [data-time]");
      const ring = document.querySelector(".stage.is-running .ring");
      const digits = [...document.querySelectorAll(".stage.is-running .odo-digit")].map(d => {
        const r = d.getBoundingClientRect(), cs = getComputedStyle(d);
        const cell = d.querySelector(".odo-strip > span");
        return { h: r.height, w: r.width, overflow: cs.overflow,
          cellH: cell ? cell.getBoundingClientRect().height : 0,
          font: parseFloat(getComputedStyle(time).fontSize) };
      });
      return {
        zen: document.body.classList.contains("zen-active"),
        pillDisplay: pill ? getComputedStyle(pill).display : "absent",
        homeVisible: !!home && getComputedStyle(home).display !== "none" &&
          home.getBoundingClientRect().width > 0,
        time: time?.getAttribute("aria-label"),
        ringH: ring ? ring.getBoundingClientRect().height : 0,
        timeH: time ? time.getBoundingClientRect().height : 0,
        digits, scrollW: document.documentElement.scrollWidth, vw: innerWidth
      };
    });
    check(`REGRESSION stages-running-no-bottom-pill [${vp.name}]`,
      t.zen && (t.pillDisplay === "none" || t.pillDisplay === "absent") && t.homeVisible, JSON.stringify(t)); // v207: no bottom menu at all
    check(`REGRESSION stages-timer-digits-inside-box [${vp.name}]`,
      t.digits.length === 4 && t.digits.every(d =>
        d.overflow === "hidden" && Math.abs(d.h - d.font) <= 2 &&
        Math.abs(d.cellH - d.font) <= 2 && d.w > 0),
      JSON.stringify(t.digits));
    check(`REGRESSION stages-ring-no-blank-gap [${vp.name}]`,
      t.ringH > 0 && t.ringH <= t.timeH + 48 && t.scrollW <= t.vw + 1,
      `ring ${Math.round(t.ringH)}px time ${Math.round(t.timeH)}px scrollW ${t.scrollW}/${t.vw}`);
    await page._ctx.close();
  }
  // REGRESSION 2026-12-18 (daily check): a stale completed saved session
  // of the same duration (60') instantly "completed" a brand-new custom
  // 60/20 plan («Το έκανες. 60 λεπτά…» with no timer run). A custom block
  // start must drop stale credentials and start fresh server-verified.
  {
    const page = await newPage(vp);
    await page.addInitScript(() => {
      try {
        localStorage.setItem("nepsis-timer-session-custom:60", JSON.stringify({
          session_id: "00000000-0000-4000-8000-000000000099", token: "a".repeat(64)
        }));
      } catch (e) {}
    });
    await page.route("**/functions/v1/focus-timer", async route => {
      const body = JSON.parse(route.request().postData() || "{}");
      const stale = body.session_id === "00000000-0000-4000-8000-000000000099";
      await route.fulfill({
        status: 200, contentType: "application/json",
        body: JSON.stringify(stale
          ? { ok: true, completed: true, active: false, remaining_seconds: 0, session_id: body.session_id }
          : { ok: true, completed: false, active: true, remaining_seconds: 3599, session_id: "00000000-0000-4000-8000-000000000100" })
      });
    });
    await goto(page, "practice.html?custom=1&coachStart=60&customTotal=60&customBlock=60&customBreak=20&customRemaining=60#stage-60");
    const running60 = await page.waitForFunction(
      () => document.querySelector(".stage.is-running"), { timeout: 6000 }
    ).then(() => true).catch(() => false);
    await page.waitForTimeout(1200);
    const t60 = await page.evaluate(() => ({
      overlay: document.querySelector("#customSessionOverlay")?.innerText || "",
      time: document.querySelector(".stage.is-running [data-time]")?.getAttribute("aria-label") || "",
      completedParam: location.search.includes("customCompleted=1")
    }));
    check(`REGRESSION custom-60-stale-completed-not-instant [${vp.name}]`,
      running60 && !t60.overlay && !t60.completedParam && /^59:/.test(t60.time),
      JSON.stringify({ running60, ...t60 }));
    await page._ctx.close();
  }
  // Stages flow 3 screens (Αλέξανδρος 2026-12-16): ready -> free time
  // (one dial) -> own study/break ratio -> plan confirmation -> timer.
  {
    const page = await newPage(vp);
    await goto(page, "practice.html#customStage");
    await page.locator("#flowReadyYes").scrollIntoViewIfNeeded();
    const step1 = await page.locator("[data-flow-step='1']").isVisible();
    await page.locator("#flowReadyYes").click();
    await page.waitForTimeout(400);
    const step2 = await page.locator("[data-flow-step='2']").isVisible();
    const dialVisible = await page.locator("#customDial").isVisible().catch(() => false);
    await page.locator('[data-free-minutes="240"]').click();
    await page.locator("#flowToRatio").click();
    await page.waitForTimeout(400);
    const step3 = await page.locator("[data-flow-step='3']").isVisible();
    await page.locator('[data-custom-pattern="60"]').click();
    await page.locator("#flowToConfirm").click();
    await page.waitForTimeout(400);
    const summary = (await page.locator("#flowPlanSummary").textContent()) || "";
    const plan = (await page.locator("#customPlanPreview").textContent()) || "";
    const intentionVisible = await page.locator("#customIntention").isVisible();
    check(`stages-flow-3-screens [${vp.name}]`,
      step1 && step2 && step3 && dialVisible && intentionVisible &&
      /60/.test(plan) && /20/.test(plan) && summary.length > 10,
      JSON.stringify({ step1, step2, step3, dialVisible, intentionVisible, summary, plan }));
    await page._ctx.close();
  }
  // Retention copy + tomorrow plan (Αλέξανδρος 2026-12-17): catchy simple
  // words, one action per screen, session end rewards first then books a
  // small tomorrow 10' tied to an existing cue. No guilt, no streak.
  {
    const page = await newPage(vp, "el");
    await goto(page, "practice.html#customStage");
    const step1Text = await page.locator("[data-flow-step='1']").innerText();
    await page.locator("#flowReadyYes").click();
    await page.waitForTimeout(400);
    const step2Text = await page.locator("[data-flow-step='2']").innerText();
    check(`retention-copy-stages [${vp.name}]`,
      /πρώτο βήμα/.test(step1Text) && /δίνεις στον εαυτό σου/.test(step2Text),
      JSON.stringify({ step1Text: step1Text.slice(0, 120), step2Text: step2Text.slice(0, 120) }));
    // Stages = only the flow (Αλέξανδρος 2026-12-17): nothing confusing
    // under the flow card — no 1-2-3-4 guide, quiz, progress, calendar,
    // music or extra cards; Bot bubble never covers this page.
    await page.waitForTimeout(3400);
    const belowFlow = await page.evaluate(() => {
      const sels = ["#rbFirstSession", "#stages .notify-row", "#stages .break-option",
        "#stages #challenge", "#stages #progress", "#stages #calendar", "#stages #quiz",
        "#stages #knowledge", "#stages #windowsTimer", ".v11-bot__bubble"];
      return sels.filter(s => {
        const el = document.querySelector(s);
        return el && getComputedStyle(el).display !== "none" && el.getBoundingClientRect().height > 0;
      });
    });
    check(`stages-only-flow [${vp.name}]`, belowFlow.length === 0, JSON.stringify(belowFlow));
    await goto(page, "practice.html?custom=1&customCompleted=1&customTotal=40");
    await page.waitForTimeout(600);
    const overlayText = await page.locator("#customSessionOverlay").innerText().catch(() => "");
    await page.locator("#tomorrowPlanBtn").click();
    await page.waitForTimeout(300);
    const saved = await page.evaluate(() => localStorage.getItem("nepsis-tomorrow-plan"));
    const btnText = await page.locator("#tomorrowPlanBtn").innerText();
    check(`retention-tomorrow-plan [${vp.name}]`,
      /Το έκανες/.test(overlayText) && /αύριο/i.test(overlayText) &&
      !!saved && /after-coffee/.test(saved) && /Κλεισμένο/.test(btnText),
      JSON.stringify({ overlayText: overlayText.slice(0, 160), saved, btnText }));
    await page._ctx.close();
  }
  // More collector + language selector (home)
  {
    const page = await newPage(vp);
    await goto(page, "index.html");
    await openGeneralMenu(page, vp);
    await page.waitForTimeout(450);
    const grouped = await page.evaluate(() => {
      const cards = [...document.querySelectorAll(".more-card")];
      const hrefs = cards.map(a => a.getAttribute("href") || "");
      return { count: cards.length, hrefs,
        heights: cards.map(a => Math.round(a.getBoundingClientRect().height)),
        icons: document.querySelectorAll(".more-card .more-ic svg").length,
        hasMusic: !!document.querySelector("#moreMusic"),
        hasBot: hrefs.some(h => h === "https://t.me/nepsis_start_bot") };
    });
    check(`REGRESSION more-collector-cards [${vp.name}]`,
      grouped.count >= 20 && grouped.icons >= grouped.count && grouped.heights.every(h => h >= 44), JSON.stringify(grouped));
    const wantHrefs = ["focus-zone", "t.me/nepsis_start_bot", "reset", "break",
      "diary", "card", "exams",
      "library", "how", "research", "faq", "community",
      "premium", "desktop", "contact", "tips/"];
    check(`REGRESSION more-all-links-present [${vp.name}]`,
      wantHrefs.every(h => grouped.hrefs.some(x => x.includes(h))) && grouped.hasMusic && grouped.hasBot,
      JSON.stringify(grouped.hrefs));
    await goto(page, "index.html");
    const langBtn = page.locator(".nepsis-lang-btn").first();
    if (await langBtn.count()) {
      await langBtn.click();
      await page.waitForTimeout(400);
      const ls = await rectOf(page, ".nepsis-lang-sheet");
      const opts = await page.evaluate(() =>
        [...document.querySelectorAll(".nepsis-lang-option")].map(e => e.getBoundingClientRect().height));
      check(`[${vp.name}] language-sheet-7-options-inside-viewport`,
        ls && ls.l >= 0 && ls.r <= ls.vw && opts.length === 7, `options ${opts.length}, ${JSON.stringify(ls)}`);
      check(`[${vp.name}] language-options-tappable`, opts.every(h => h >= 44), opts.join(","));
      await page.keyboard.press("Escape").catch(() => {});
      await page.mouse.click(5, Math.floor(vp.height / 2)).catch(() => {});
    }
    await page._ctx.close();
  }
  // Exam plan merge (2026-12-21, Αλέξανδρος): UniStudents sign-in removed
  // completely. students.html redirects to exams.html, manual courses from
  // the old Students page migrate, priorities/hours/today block + four
  // tabs Σήμερα/Έλεγχος/Επανάληψη/Mock tap, mobile + desktop separately.
  {
    const page = await newPage(vp, "el");
    await page.addInitScript(() => {
      localStorage.setItem("nepsis-course-focus", JSON.stringify({ courses: [
        { id: "dm", name: "Ψηφιακό Μάρκετινγκ", ects: 6, examDate: "" },
        { id: "st", name: "Στατιστική", ects: 5, examDate: "" }
      ] }));
      localStorage.setItem("nepsis-study-plan", JSON.stringify({
        hoursPerDay: 2, items: [{ course: { id: "dm", name: "Ψηφιακό Μάρκετινγκ" }, est: { low: 10, high: 16, mid: 13 } }]
      }));
    });
    await goto(page, "students.html");
    await page.waitForTimeout(900);
    const examPath = new URL(page.url()).pathname;
    check(`REGRESSION exam-plan-students-redirects [${vp.name}]`,
      /(?:^|\/)exams(?:\.html)?\/?$/.test(examPath), page.url());
    check(`REGRESSION exam-plan-manual-migrated [${vp.name}]`,
      await page.evaluate(() => document.body.textContent.includes("Ψηφιακό Μάρκετινγκ") &&
        document.querySelector("#planToday")?.textContent.includes("Ψηφιακό Μάρκετινγκ")));
    check(`REGRESSION exam-plan-no-university-signin [${vp.name}]`,
      await page.evaluate(() => !document.querySelector("#uniUniversity,#uniUsername,#uniPassword,.uni-connect") &&
        !document.body.textContent.includes("UniStudents")));
    const tabs = page.locator("[data-plan-tab]");
    check(`REGRESSION exam-plan-four-tabs [${vp.name}]`, await tabs.count() === 4, `tabs ${await tabs.count()}`);
    const tabHeights = await page.evaluate(() => [...document.querySelectorAll("[data-plan-tab]")].map(e => Math.round(e.getBoundingClientRect().height)));
    check(`REGRESSION exam-plan-tabs-tappable [${vp.name}]`, tabHeights.every(h => h >= 44), tabHeights.join(","));
    await tabs.nth(1).scrollIntoViewIfNeeded(); await tabs.nth(1).click(); await page.waitForTimeout(300);
    check(`REGRESSION exam-plan-check-tab [${vp.name}]`,
      await page.evaluate(() => document.querySelector("#planTabPanel")?.textContent.includes("Έλεγχος 3 λεπτών")));
    await tabs.nth(3).click(); await page.waitForTimeout(300);
    check(`REGRESSION exam-plan-mock-tab [${vp.name}]`,
      await page.evaluate(() => /Mock|Δοκιμαστική/.test(document.querySelector("#planTabPanel")?.textContent || "")));
    check(`REGRESSION exam-plan-no-overflow [${vp.name}]`,
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await goto(page, "my-nepsis.html");
    await page.waitForTimeout(500);
    check(`REGRESSION my-nepsis-exam-plan-link [${vp.name}]`,
      await page.evaluate(() => !!document.querySelector('a[href="exams"]') &&
        !document.querySelector('a[href="students"]')));
    await page._ctx.close();
  }
  // REGRESSION: Focus sounds must not overlap the Get-in-touch email form.
  {
    const page = await newPage(vp);
    await goto(page, "contact.html");
    await openGeneralMenu(page, vp);
    await page.waitForTimeout(400);
    await tap(page, "#moreMusic", `[${vp.name}] tap #moreMusic`);
    await page.waitForTimeout(600);
    const panel = await rectOf(page, ".nepsis-ambient-panel");
    check(`REGRESSION sounds-panel-opaque-sheet [${vp.name}]`,
      panel && !panel.hidden && panel.h > 200 && opaque(panel.bg),
      JSON.stringify(panel));
    check(`REGRESSION sounds-panel-inside-viewport [${vp.name}]`,
      panel && panel.l >= 0 && panel.r <= panel.vw && panel.t >= 0 && panel.b <= panel.vh + 1,
      JSON.stringify(panel));
    const pick = await rectOf(page, ".nepsis-ambient-pick");
    check(`REGRESSION sounds-picks-tappable-not-over-form [${vp.name}]`,
      pick && pick.h >= 44 && pick.centerInside, JSON.stringify(pick));
    const close = await rectOf(page, ".nepsis-ambient-close");
    check(`[${vp.name}] sounds-close-tappable`, close && close.h >= 44 && close.centerInside, JSON.stringify(close));
    await tap(page, ".nepsis-ambient-close", `[${vp.name}] tap .nepsis-ambient-close`);
    await page.waitForTimeout(300);
    check(`[${vp.name}] sounds-panel-closes`,
      await page.evaluate(() => document.getElementById("nepsisAmbientPanel").hidden));
    await page._ctx.close();
  }
  // REGRESSION: Get-in-touch form must not lose the message (2026-12-15).
  // The islands StaticPage re-render dropped the form listener, submit did
  // a native GET reload and the message vanished. Submit must stay on the
  // page, show the honest mailto status, and reason buttons set the topic.
  {
    const page = await newPage(vp);
    await goto(page, "contact.html");
    await page.waitForTimeout(900);
    const reason = page.locator('.v11-reason[data-topic="Πρόβλημα / bug"]');
    await reason.scrollIntoViewIfNeeded();
    await reason.click();
    await page.waitForTimeout(300);
    check(`REGRESSION contact-reason-sets-topic [${vp.name}]`,
      await page.evaluate(() => document.getElementById("v11Topic").value === "Πρόβλημα / bug"));
    await page.fill("#v11Name", "Test User");
    await page.fill("#v11Email", "test@example.com");
    await page.fill("#v11Msg", "Guardrail contact test ελληνικά");
    await page.click("#v11ContactForm button[type=submit]");
    await page.waitForTimeout(700);
    const st = await page.evaluate(() => {
      const s = document.querySelector(".v11-send-sheet");
      const q = (id) => { const a = s && s.querySelector(`a[data-choice="${id}"]`);
        return a ? { href: a.getAttribute("href"), h: a.getBoundingClientRect().height } : null; };
      return {
        url: location.href,
        visible: !!(s && (s.offsetWidth || s.offsetHeight)),
        sheetRect: s ? (()=>{const r=s.getBoundingClientRect();return{l:r.left,r:r.right,t:r.top,b:r.bottom,vw:innerWidth,vh:innerHeight}})() : null,
        submitCount: document.querySelectorAll("#v11ContactForm button[type=submit]").length,
        inlineChoices: document.querySelectorAll("#v11ContactStatus a[data-choice]").length,
        text: s ? s.textContent : "",
        gmail: q("gmail"), outlook: q("outlook"), app: q("app"),
        copy: !!(s && s.querySelector("button.v11-contact-copy")),
        overflow: document.documentElement.scrollWidth - innerWidth,
        msgKept: document.getElementById("v11Msg").value
      };
    });
    check(`REGRESSION contact-submit-no-reload [${vp.name}]`,
      !st.url.includes("message=") && st.msgKept === "Guardrail contact test ελληνικά", st.url);
    check(`REGRESSION contact-status-honest-mailto [${vp.name}]`,
      st.visible && /Gmail/.test(st.text) && /Outlook/.test(st.text) && st.copy,
      JSON.stringify(st).slice(0, 240));
    // Chooser: Gmail / Outlook / device app, all prefilled + encoded (2026-12-15).
    const dec = (x) => { try { return decodeURIComponent(x.href); } catch { return ""; } };
    check(`REGRESSION contact-chooser-gmail [${vp.name}]`,
      !!st.gmail && st.gmail.href.startsWith("https://mail.google.com/mail/?view=cm")
        && dec(st.gmail).includes("to=nepsis.corp@gmail.com")
        && dec(st.gmail).includes("Guardrail contact test ελληνικά") && st.gmail.h >= 56,
      JSON.stringify(st.gmail).slice(0, 240));
    check(`REGRESSION contact-chooser-outlook [${vp.name}]`,
      !!st.outlook && st.outlook.href.startsWith("https://outlook.live.com/mail/0/deeplink/compose")
        && dec(st.outlook).includes("Guardrail contact test ελληνικά") && st.outlook.h >= 56,
      JSON.stringify(st.outlook).slice(0, 240));
    check(`REGRESSION contact-chooser-device-app [${vp.name}]`,
      !!st.app && st.app.href.startsWith("mailto:nepsis.corp@gmail.com")
        && dec(st.app).includes("Guardrail contact test ελληνικά") && st.app.h >= 56
        && st.overflow <= 0,
      JSON.stringify(st.app).slice(0, 240));
    // One «Στείλε email» button opens a sheet/window chooser (2026-12-15).
    check(`REGRESSION contact-one-send-button-sheet [${vp.name}]`,
      st.submitCount === 1 && st.visible && st.inlineChoices === 0
        && !!st.sheetRect && st.sheetRect.l >= 0 && st.sheetRect.r <= st.sheetRect.vw
        && st.sheetRect.b <= st.sheetRect.vh + 1
        && (vp.name === "desktop" ? st.sheetRect.t > 40 : st.sheetRect.b >= st.sheetRect.vh - 2),
      JSON.stringify(st.sheetRect));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(450);
    check(`REGRESSION contact-sheet-closes-escape [${vp.name}]`,
      await page.evaluate(() => !document.querySelector(".v11-send-sheet")
        && document.getElementById("v11Msg").value === "Guardrail contact test ελληνικά"));
    await page.click("#v11ContactForm button[type=submit]");
    await page.waitForTimeout(600);
    await page.click(".v11-send-close");
    await page.waitForTimeout(450);
    check(`REGRESSION contact-sheet-reopens-closes-x [${vp.name}]`,
      await page.evaluate(() => !document.querySelector(".v11-send-sheet")));
    await page._ctx.close();
  }
  // Telegram bots only: no AI Coach chat panel anywhere (2026-12-17).
  {
    const page = await newPage(vp);
    await goto(page, "coach.html");
    const bots = await page.evaluate(() => ({
      text: document.body.innerText,
      botLinks: [...document.querySelectorAll('a[href="https://t.me/nepsis_start_bot"]')].length,
      coachForm: !!document.querySelector("#coachInput,#coachConsent,.cc-panel")
    }));
    check(`telegram-bots-page [${vp.name}]`, bots.botLinks >= 2 && !bots.coachForm && !/AI Coach/.test(bots.text), JSON.stringify(bots).slice(0,200));
    await page._ctx.close();
  }
  // REGRESSION: voice-intention dialog tappable, centred, scrollable, reachable.
  {
    const page = await newPage(vp);
    await goto(page, "practice.html");
    await page.locator("#practiceIntention > summary").click();
    const entry = page.locator("#voiceIntentionEntry");
    await entry.scrollIntoViewIfNeeded();
    await entry.click();
    // Wait for the rise animation to actually finish (fixed sleeps flake
    // under load and measure the card mid-transform, below the viewport).
    await page.waitForFunction(() => {
      const c = document.querySelector(".vi-card");
      return c && c.getAnimations().every(a => a.playState === "finished");
    }, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(150);
    const card = await rectOf(page, ".vi-card");
    check(`REGRESSION voice-card-centred-not-stuck-left [${vp.name}]`,
      card && card.l >= 8 && card.r <= card.vw - 8, JSON.stringify(card));
    check(`[${vp.name}] voice-card-inside-viewport`,
      card && card.t >= 0 && card.b <= card.vh + 1, JSON.stringify(card));
    const close = await rectOf(page, ".vi-close");
    check(`REGRESSION voice-close-tappable [${vp.name}]`,
      close && close.w >= 44 && close.h >= 44 && close.centerInside, JSON.stringify(close));
    check(`[${vp.name}] pill-hidden-under-voice-modal`,
      await page.evaluate(() => getComputedStyle(document.querySelector(".nepsis-top-nav")).display === "none"));
    // Scroll the card to the bottom: Start must become reachable + tappable.
    await page.evaluate(() => { const c = document.querySelector(".vi-card"); c.scrollTop = c.scrollHeight; });
    await page.waitForTimeout(350);
    const start = await rectOf(page, ".vi-start");
    check(`REGRESSION voice-start-reachable-after-scroll [${vp.name}]`,
      start && start.t >= 0 && start.b <= start.vh + 1 && start.centerInside, JSON.stringify(start));
    const ai = await page.evaluate(() => {
      const e = document.querySelector(".vi-ai");
      if (!e) return null;
      e.scrollIntoView({ block: "center" });
      const r = e.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { h: r.height, inside: top ? (e.contains(top) || top === e) : false };
    });
    await page.waitForTimeout(250);
    check(`[${vp.name}] voice-ai-button-tappable`, !ai || (ai.h >= 44 && ai.inside), JSON.stringify(ai));
    await page.evaluate(() => { const c = document.querySelector(".vi-card"); c.scrollTop = 0; });
    await page.waitForTimeout(250);
    await tap(page, ".vi-close", `[${vp.name}] tap .vi-close`);
    await page.waitForTimeout(400);
    check(`[${vp.name}] voice-dialog-closes`,
      await page.evaluate(() => document.querySelector(".vi-modal").hidden));
    await page._ctx.close();
  }
  // Newsletter: premium custom Brevo form (never the plain iframe again).
  for (const path of ["practice.html#newsletter", "tips/phone-in-another-room.html#newsletter", "tips/active-recall.html#newsletter", "tips/sound-not-sight.html#newsletter", "tips/laptop-escape.html#newsletter"]) {
    const page = await newPage(vp, "el");
    await goto(page, path);
    await page.locator("[data-newsletter-form]").scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    const form = await page.evaluate(() => {
      const f = document.querySelector("[data-newsletter-form]");
      const input = f?.querySelector('input[name="EMAIL"]');
      const button = f?.querySelector('button[type="submit"]');
      const card = f?.closest(".np-newsletter-card");
      const ir = input?.getBoundingClientRect(), br = button?.getBoundingClientRect(), cr = card?.getBoundingClientRect();
      return {
        exists: !!f, iframe: !!document.querySelector(".sub-frame"),
        actionOk: !!f && f.action.includes(".sibforms.com/serve/"),
        honeypot: !!f?.querySelector('input[name="email_address_check"]'),
        locale: !!f?.querySelector('input[name="locale"]'),
        inputH: ir?.height || 0, buttonH: br?.height || 0,
        inputFont: input ? parseFloat(getComputedStyle(input).fontSize) : 0,
        cardL: cr?.left || -1, cardR: cr?.right || 9999, vw: innerWidth
      };
    });
    check(`[${vp.name}] newsletter-custom-form ${path}`,
      form.exists && !form.iframe && form.actionOk && form.honeypot && form.locale, JSON.stringify(form));
    check(`[${vp.name}] newsletter-controls-tappable ${path}`,
      form.inputH >= 44 && form.buttonH >= 44 && form.inputFont >= 16 && form.cardL >= 0 && form.cardR <= form.vw + 1,
      JSON.stringify(form));
    await page.fill('[data-newsletter-form] input[name="EMAIL"]', "not-an-email");
    await page.click('[data-newsletter-form] button[type="submit"]');
    await page.waitForTimeout(250);
    check(`[${vp.name}] newsletter-invalid-email-state ${path}`,
      await page.evaluate(() => {
        const st = document.querySelector("[data-newsletter-status]");
        return !!st && !st.hidden && st.classList.contains("is-error") && st.textContent.trim().length > 0;
      }));
    await page._ctx.close();
  }
  // Article measurement (2026-12-21): signup + CTA -> timer attribution,
  // UTM whitelist, consent gate. Brevo submit is mocked; nothing real is sent.
  {
    const page = await newPage(vp, "el");
    await page.addInitScript(() => {
      // Persist captured events across the article -> practice navigation,
      // which resets window state (article_cta_clicked fires at click).
      try { window.__nepsisEvents = JSON.parse(sessionStorage.getItem("nepsis-test-events") || "[]"); }
      catch (e) { window.__nepsisEvents = []; }
      // Mock Brevo in-page: a routed cross-origin response without CORS
      // headers is blocked by the browser before the form can read it.
      const realFetch = window.fetch.bind(window);
      window.fetch = (input, init) => {
        const url = typeof input === "string" ? input : input.url;
        if (url.includes(".sibforms.com/")) {
          return Promise.resolve(new Response(JSON.stringify({ success: true }),
            { status: 200, headers: { "Content-Type": "application/json" } }));
        }
        return realFetch(input, init);
      };
      window.addEventListener("nepsis:analytics", e => {
        window.__nepsisEvents.push(e.detail);
        try { sessionStorage.setItem("nepsis-test-events", JSON.stringify(window.__nepsisEvents)); } catch (err) {}
      });
      // newPage() forces consent=denied on every navigation; this later init
      // script restores granted once the test opts in via sessionStorage.
      try {
        if (sessionStorage.getItem("nepsis-test-granted") === "1") {
          localStorage.setItem("nepsis-analytics-consent-v1", "granted");
        }
      } catch (e) {}
    });
    await page.route("**/*.sibforms.com/**", route => route.fulfill({
      status: 200, contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ success: true })
    }));
    await goto(page, "tips/sound-not-sight.html");
    await page.evaluate(() => document.querySelector(".tip-action a").click());
    // CTA navigates; wait for the new page before reading sessionStorage
    // (fixed waits raced the navigation and destroyed the evaluate context).
    await page.waitForURL(/practice(\.html)?(\?|#|$)/, { timeout: 15000 }).catch(() => {});
    await page.waitForLoadState("domcontentloaded").catch(() => {});
    check(`[${vp.name}] article-cta-no-attribution-without-consent`,
      await page.waitForFunction(() => !sessionStorage.getItem("nepsis-article-source-v1"), null, { timeout: 5000 }).then(() => true).catch(() => false));
    await page.evaluate(() => {
      sessionStorage.setItem("nepsis-test-granted", "1");
      localStorage.setItem("nepsis-analytics-consent-v1", "granted");
    });
    await goto(page, "tips/sound-not-sight.html?utm_source=brevo&utm_medium=email&utm_campaign=newsletter-2026-12-23&utm_term=drop-me");
    await page.locator("[data-newsletter-form]").scrollIntoViewIfNeeded();
    await page.fill('[data-newsletter-form] input[name="EMAIL"]', "nepsis.corp@gmail.com");
    await page.click('[data-newsletter-form] button[type="submit"]');
    await page.waitForFunction(() =>
      window.__nepsisEvents.some(e => e.name === "newsletter_signup_submitted"),
      null, { timeout: 5000 }).catch(() => {});
    const signup = await page.evaluate(() =>
      window.__nepsisEvents.find(e => e.name === "newsletter_signup_submitted"));
    check(`[${vp.name}] newsletter-signup-event-slug-utm-no-pii`,
      !!signup && signup.properties.section === "sound-not-sight" &&
      signup.properties.utm_source === "brevo" && signup.properties.utm_medium === "email" &&
      signup.properties.utm_campaign === "newsletter-2026-12-23" &&
      !("utm_term" in signup.properties) && !JSON.stringify(signup).includes("@"),
      JSON.stringify(signup));
    await page.evaluate(() => document.querySelector(".tip-action a").click());
    await page.waitForURL(/practice(\.html)?(\?|#|$)/, { timeout: 15000 }).catch(() => {});
    await page.waitForFunction(() => window.nepsisAnalytics && window.__nepsisEvents, null, { timeout: 15000 }).catch(() => {});
    const flow = await page.evaluate(() => {
      window.nepsisAnalytics.track("timer_started", { stage: 25, duration: 25 });
      window.nepsisAnalytics.track("timer_started", { stage: 25, duration: 25 });
      return window.__nepsisEvents.filter(e =>
        e.name === "article_cta_clicked" || e.name === "timer_started");
    });
    check(`[${vp.name}] article-cta-and-timer-attribution-once`,
      flow.length === 3 && flow[0].name === "article_cta_clicked" &&
      flow[0].properties.section === "sound-not-sight" &&
      flow[1].properties.item_id === "sound-not-sight" &&
      flow[1].properties.utm_campaign === "newsletter-2026-12-23" &&
      !flow[2].properties.item_id,
      JSON.stringify(flow));
    await page._ctx.close();
  }
  // Break games (Αλέξανδρος 2026-12-15: «τα παιχνίδια γιατί δεν παίζουν;»
  // on phone AND desktop). The islands shell re-renders <main> from
  // serialized markup; if break.js is not re-run afterwards the ten cards
  // look right but have no click handlers. Tap every card for real.
  {
    const page = await newPage(vp);
    // Clean URL regression (2026-12-15): Cloudflare Pages 308-redirects
    // /break.html to /break, so real users land on /break. Serve the same
    // file at the clean URL (local static server cannot) and tap there;
    // testing only break.html missed dead games on the preview.
    await page.route(`${base}/break`, async route => {
      const resp = await route.fetch({ url: `${base}/break.html` });
      await route.fulfill({ response: resp });
    });
    await goto(page, "break");
    await page.waitForTimeout(600);
    const cards = page.locator(".break-card");
    check(`REGRESSION break-clean-url-ten-cards [${vp.name}]`,
      await cards.count() === 10, `cards=${await cards.count()}`);
    await tap(page, '[data-difficulty="2"]', `[${vp.name}] tap break difficulty`);
    check(`REGRESSION break-difficulty-tappable [${vp.name}]`,
      await page.evaluate(() =>
        document.querySelector('[data-difficulty="2"]').classList.contains("on")));
    const started = [];
    for (let i = 0; i < 10; i += 1) {
      await cards.nth(i).scrollIntoViewIfNeeded().catch(() => {});
      await cards.nth(i).click({ timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(350);
      started.push(await page.evaluate(() => {
        const stage = document.getElementById("breakStage");
        const play = document.getElementById("breakPlay");
        return !stage.hidden && play.children.length > 0 &&
          document.getElementById("breakTitle").textContent.trim().length > 0;
      }));
      await tap(page, "#breakBack", `[${vp.name}] tap break back ${i}`);
      await page.waitForTimeout(250);
    }
    check(`REGRESSION break-games-all-start [${vp.name}]`,
      started.every(Boolean), started.map((s, i) => `${i}:${s}`).join(" "));
    // Καμάρες Δύσκολο 7×7 (Αλέξανδρος 2026-12-15: «στο δύσκολο οι καμάρες
    // δεν είναι μέσα στο κουτάκι, είναι λίγο έξω»): global button
    // min-height:44px + aspect-ratio:1 forced cells ≥44px, last column
    // overflowed the stage card on mobile. Board + every cell must stay
    // inside the stage card and the viewport, difficulty still hard here.
    await cards.nth(5).scrollIntoViewIfNeeded().catch(() => {});
    await cards.nth(5).click({ timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(450);
    const archesFit = await page.evaluate(() => {
      const stage = document.getElementById("breakStage").getBoundingClientRect();
      const board = document.querySelector(".break-board--arches");
      if (!board) return { ok: false, why: "no board" };
      const b = board.getBoundingClientRect();
      const cells = [...board.querySelectorAll(".break-bcell")];
      const maxR = Math.max(...cells.map(c => c.getBoundingClientRect().right));
      const minL = Math.min(...cells.map(c => c.getBoundingClientRect().left));
      return {
        ok: cells.length === 49 && b.left >= stage.left - 1 && b.right <= stage.right + 1 &&
          minL >= stage.left - 1 && maxR <= stage.right + 1 && maxR <= innerWidth + 1,
        cells: cells.length, boardL: Math.round(b.left), boardR: Math.round(b.right),
        cellMinL: Math.round(minL), cellMaxR: Math.round(maxR),
        stageL: Math.round(stage.left), stageR: Math.round(stage.right), vw: innerWidth
      };
    });
    check(`REGRESSION break-arches-hard-fits-stage [${vp.name}]`,
      archesFit.ok, JSON.stringify(archesFit));
    await tap(page, "#breakBack", `[${vp.name}] tap break back arches-hard`);
    await page.waitForTimeout(250);
    check(`REGRESSION break-back-returns [${vp.name}]`,
      await page.evaluate(() =>
        !document.getElementById("breakHome").hidden &&
        document.getElementById("breakStage").hidden &&
        document.querySelectorAll(".break-card").length === 10));
    await page._ctx.close();
  }
  // Library article folder (2026-12-15): v11.js inserted the folder
  // before the React StaticPage re-render replaced <main>, so it vanished
  // (or survived serialized without its listener) and the article grid
  // stayed display:none with no way to open it. Clean URL, real tap.
  {
    const page = await newPage(vp);
    await page.route(`${base}/library`, async route => {
      const resp = await route.fetch({ url: `${base}/library.html` });
      await route.fulfill({ response: resp });
    });
    await goto(page, "library");
    await page.waitForTimeout(900);
    check(`REGRESSION library-folder-exists [${vp.name}]`,
      await page.locator(".v11-folder").count() === 1);
    /* 2026-12-19 daily pair 3 (approved preview): 13 cards open
       immediately, no folder tap needed to see them. */
    const lib = await page.evaluate(() => ({
      open: true,
      visible: [...document.querySelectorAll("article.card[data-save-id]")]
        .filter(c => { const r = c.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !c.hidden; }).length,
      saveBtns: document.querySelectorAll(".save-article").length,
      whop: document.querySelectorAll(".whop-upsell").length
    }));
    check(`REGRESSION library-folder-opens-cards [${vp.name}]`,
      lib.open && lib.visible === 13 && lib.saveBtns === 13 && lib.whop === 1,
      JSON.stringify(lib));
    await page._ctx.close();
  }
  // Account / sign-in modal (my-nepsis)
  {
    const page = await newPage(vp);
    await goto(page, "my-nepsis.html");
    const btn = page.locator("#accountBtn:visible, #accBtn:visible, .v11-profile:visible").first();
    if (await btn.count()) {
      const bb = await btn.boundingBox();
      check(`[${vp.name}] sign-in-button-not-clipped`, bb && bb.width >= 44 && bb.height >= 44,
        JSON.stringify(bb));
      await btn.click().catch(() => {});
      await page.waitForTimeout(700);
      const modal = await rectOf(page, ".acc-modal.open .acc-card, .acc-card");
      if (modal && modal.display !== "none" && modal.h > 0) {
        check(`[${vp.name}] account-card-inside-viewport`,
          modal.l >= 0 && modal.r <= modal.vw && modal.b <= modal.vh + 1, JSON.stringify(modal));
      }
    }
    await page._ctx.close();
  }
}

/* Responsive system (Αλέξανδρος 2026-12-15): phone and desktop adapt
   separately. Header one row on phone, no blank band over the cap,
   page heights cannot silently balloon again, zero overflow. */
await parallelLimit(VIEWPORTS.flatMap(vp => PAGES.map(path => [vp, path])), 3, async ([vp, path]) => {

    const page = await newPage(vp);
    await goto(page, path);
    const d = await page.evaluate(() => {
      const rects = [];
      for (const e of document.querySelectorAll("body *")) {
        const s = getComputedStyle(e), r = e.getBoundingClientRect();
        if (s.display === "none" || s.visibility === "hidden" || !r.width || !r.height) continue;
        const txt = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
          || /^(IMG|SVG|BUTTON|A|INPUT|SELECT|TEXTAREA|CANVAS|VIDEO)$/.test(e.tagName);
        if (txt) rects.push([r.top + scrollY, r.bottom + scrollY]);
      }
      rects.sort((a, b) => a[0] - b[0]);
      let maxGap = 0, curEnd = 0;
      for (const [t, b] of rects) {
        if (t > curEnd && curEnd > 0) maxGap = Math.max(maxGap, t - curEnd);
        curEnd = Math.max(curEnd, b);
      }
      const header = document.querySelector("body > header, header.site-header, header.top, header.page-head");
      return {
        h: Math.round(document.documentElement.scrollHeight),
        maxGap: Math.round(maxGap),
        headerH: header ? Math.round(header.getBoundingClientRect().height) : 0,
        overflow: document.documentElement.scrollWidth - innerWidth
      };
    });
    const gapCap = vp.name === "mobile" ? 200 : 250;
    check(`responsive-blank-band [${vp.name}] ${path}`, d.maxGap <= gapCap, `gap ${d.maxGap}px > ${gapCap}`);
    check(`responsive-no-overflow [${vp.name}] ${path}`, d.overflow <= 2, `overflow ${d.overflow}px`);
    if (vp.name === "mobile" && d.headerH)
      check(`responsive-header-one-row [mobile] ${path}`, d.headerH <= 72, `header ${d.headerH}px`);
    const caps = { "practice.html": 7300, "my-nepsis.html": 11200, "library.html": 10200 /* 13 cards open immediately, approved 2026-12-19 */, "premium.html": 7800 /* 15 workbook cards + status + book-vs-plus section, approved 2026-12-23 */ };
    if (vp.name === "mobile" && caps[path])
      check(`responsive-page-height [mobile] ${path}`, d.h <= caps[path], `height ${d.h}px > ${caps[path]}`);
    await page._ctx.close();
});


/* ---------- Simple home: no bot filler (v191) ---------- */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  // Simple home v194 hides the bot (one action); Practice hides the bubble
  // (one action), so widget/bubble checks run on About, menu check on Practice.
  await goto(page, "index.html");
  check(`bot-widget-hidden-simple-home [${vp.name}]`,
    await page.evaluate(() => { const b = document.querySelector(".v11-bot"); return !b || getComputedStyle(b).display === "none"; }));
  await goto(page, "about.html");
  const bot = await page.evaluate(() => {
    const btn = document.querySelector(".v11-bot__btn");
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return {
      href: btn.href, w: Math.round(r.width), h: Math.round(r.height),
      right: Math.round(innerWidth - r.right), bottom: Math.round(innerHeight - r.bottom),
      bubbleHidden: document.querySelector(".v11-bot__bubble").hidden
    };
  });
  check(`bot-widget-icon [${vp.name}]`,
    bot && bot.href === "https://t.me/nepsis_start_bot" && bot.w >= 44 && bot.h >= 44 &&
    bot.right >= 0 && bot.right <= 24 && bot.bottom >= 80 && bot.bottom <= 110 && bot.bubbleHidden, // v180 Steve: bot sits above the bottom pill (96px), not in the corner under it
    JSON.stringify(bot));
  // Bubble appears once after ~3s, then closes itself. Wait for it
  // (install prompt can hide the widget by design on its own timer).
  await page.evaluate(() => {
    try { localStorage.setItem("nepsis-pwa-install-dismissed-until", String(Date.now() + 86400000)); } catch (e) {}
    document.querySelectorAll(".np-install-prompt").forEach(n => n.remove());
  });
  await page.waitForFunction(
    () => { const b = document.querySelector(".v11-bot__bubble"); return b && !b.hidden; },
    { timeout: 9000 }).catch(() => {});
  const bubbleText = await page.locator(".v11-bot__bubble").textContent().catch(() => "");
  // v168: bubble shows on desktop only; on mobile it covered content.
  check(`bot-widget-bubble-once [${vp.name}]`,
    vp.name === "mobile"
      ? !(await page.locator(".v11-bot__bubble").isVisible())
      : (await page.locator(".v11-bot__bubble").isVisible()) && /Θες πλάνο για σήμερα;/.test(bubbleText || ""),
    bubbleText || "no bubble");
  await page.waitForTimeout(7000);
  check(`bot-widget-bubble-autocloses [${vp.name}]`,
    await page.evaluate(() => document.querySelector(".v11-bot__bubble").hidden));
  // Remembered: reload does not pop it again.
  await goto(page, "practice.html");
  await page.waitForTimeout(3400);
  check(`bot-widget-bubble-remembered [${vp.name}]`,
    await page.evaluate(() => document.querySelector(".v11-bot__bubble").hidden));
  // Menu open hides the widget; closing brings the icon back.
  // (Dismiss the PWA install prompt first: it also hides the widget,
  // by design, and appears on its own timer during the long waits.)
  await page.evaluate(() => {
    try { localStorage.setItem("nepsis-pwa-install-dismissed-until", String(Date.now() + 86400000)); } catch (e) {}
    document.querySelectorAll(".np-install-prompt").forEach(n => n.remove());
  });
  await tap(page, ".np-menu-toggle", `[${vp.name}] tap menu toggle bot`);
  await page.waitForTimeout(600);
  check(`bot-widget-hidden-under-menu [${vp.name}]`,
    await page.evaluate(() => getComputedStyle(document.querySelector(".v11-bot")).display === "none"));
  await page.keyboard.press("Escape");
  check(`bot-widget-back-after-menu [${vp.name}]`,
    await page.waitForFunction(() => {
      const b = document.querySelector(".v11-bot__btn");
      return b && getComputedStyle(document.querySelector(".v11-bot")).display !== "none";
    }, { timeout: 4000 }).then(() => true).catch(() => false));
  check(`bot-widget-no-js-errors [${vp.name}]`, page._errors.length === 0, page._errors.join("; "));
  await page._ctx.close();
}

/* ---------- Focus Zone: start, pickup warning, return, credits ---------- */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  await goto(page, "focus-zone.html");
  check(`focus-zone-loads [${vp.name}]`, await page.locator("#fzStart").isVisible());
  check(`focus-zone-card [${vp.name}]`, (await page.locator(".fz-stamp").count()) === 10);
  check(`focus-zone-ritual [${vp.name}]`, (await page.locator(".fz-ritual li").count()) === 3 && /Κινητό κάτω\. Χρόνος πίσω\./.test(await page.locator(".fz-ritual").textContent() || ""));
  await page.locator("#fzStart").click();
  await page.waitForTimeout(600);
  check(`focus-zone-zen [${vp.name}]`, await page.locator("#fzZen").isVisible());
  await page.evaluate(() => window.__fz && window.__fz.distract("pickup"));
  await page.waitForTimeout(400);
  const warn = await page.locator("#fzSheetTitle").textContent().catch(() => "");
  check(`focus-zone-pickup-warning [${vp.name}]`, /Άσε το κινητό κάτω/.test(warn || ""), warn || "no sheet");
  const st = await page.evaluate(() => window.__fz.session());
  check(`focus-zone-chance-and-penalty [${vp.name}]`, st && st.chancesLeft === 2 && st.penaltyCredits === 2, JSON.stringify(st));
  await page.locator("#fzSheetBtn").click();
  await page.waitForTimeout(300);
  const st2 = await page.evaluate(() => window.__fz.session());
  check(`focus-zone-return-resumes [${vp.name}]`, st2 && st2.phase === "running");
  check(`focus-zone-no-js-errors [${vp.name}]`, page._errors.length === 0, page._errors.join("; "));
  await page._ctx.close();
}

/* ---------- Reset 2 λεπτών guide (FAQ) ---------- */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  await goto(page, "faq.html#reset-2");
  check(`reset2-guide-visible [${vp.name}]`, await page.locator("#reset-2").isVisible());
  check(`reset2-steps [${vp.name}]`, (await page.locator(".reset-steps li").count()) === 4);
  const hook = await page.locator(".reset-hook").textContent().catch(() => "");
  check(`reset2-hook [${vp.name}]`, /αντίχειρας/.test(hook || ""), hook || "no hook");
  /* Daily pair 6 (2026-12-24): guides carry no repeated start CTA;
     exactly one «Ξεκίνα» (no preset time) at the end of the FAQ. */
  check(`reset2-no-repeated-cta [${vp.name}]`, (await page.locator(".reset-cta").count()) === 0);
  const cta = await page.locator(".faq-start-cta").boundingBox();
  check(`faq-one-start-cta-tappable [${vp.name}]`, (await page.locator('main a[href="practice#stageGrid"]').count()) === 1 && !!cta && cta.height >= 44, cta ? `${Math.round(cta.height)}px` : "no cta");
  check(`reset2-no-js-errors [${vp.name}]`, page._errors.length === 0, page._errors.join("; "));
  await page._ctx.close();
}

/* ---------- Ξεκίνα όταν δεν μπορείς (FAQ, κάτω από Reset) ---------- */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  await goto(page, "faq.html#start-when-cant");
  check(`start-when-cant-visible [${vp.name}]`, await page.locator("#start-when-cant").isVisible());
  check(`start-when-cant-cards [${vp.name}]`, (await page.locator(".swc-card").count()) === 5);
  check(`start-when-cant-checklist [${vp.name}]`, (await page.locator(".swc-checklist li").count()) === 4);
  const hook = await page.locator(".swc-hook").textContent().catch(() => "");
  check(`start-when-cant-hook [${vp.name}]`, /όρεξη/.test(hook || ""), hook || "no hook");
  check(`start-when-cant-no-repeated-cta [${vp.name}]`, (await page.locator(".swc-cta").count()) === 0);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(`start-when-cant-overflow [${vp.name}]`, ov <= 0, `${ov}px`);
  check(`start-when-cant-no-js-errors [${vp.name}]`, page._errors.length === 0, page._errors.join("; "));
  await page._ctx.close();
}



/* ---------- Πακέτο A 18/12: Τι δουλεύει πραγματικά (FAQ) ---------- */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  await goto(page, "faq.html#what-works");
  check(`package-a-what-works-visible [${vp.name}]`, await page.locator("#what-works").isVisible());
  check(`package-a-what-works-cards [${vp.name}]`, (await page.locator(".ww-card").count()) === 5);
  const hook = await page.locator(".ww-hook").textContent().catch(() => "");
  check(`package-a-what-works-hook [${vp.name}]`, /άλλη εφαρμογή/.test(hook || ""), hook || "no hook");
  check(`package-a-what-works-no-repeated-cta [${vp.name}]`, (await page.locator(".ww-cta").count()) === 0);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(`package-a-what-works-overflow [${vp.name}]`, ov <= 0, `${ov}px`);
  check(`package-a-what-works-no-js-errors [${vp.name}]`, page._errors.length === 0, page._errors.join("; "));
  await page._ctx.close();
}

/* ---------- Πακέτο A 19/12: Πρωί και σπίτι (FAQ) ---------- */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  await goto(page, "faq.html#morning-home");
  check(`package-a-morning-home-visible [${vp.name}]`, await page.locator("#morning-home").isVisible());
  check(`package-a-morning-home-cards [${vp.name}]`, (await page.locator(".mh-card").count()) === 5);
  check(`package-a-morning-home-previous-intact [${vp.name}]`, (await page.locator(".ww-card").count()) === 5);
  const hook = await page.locator(".mh-hook").textContent().catch(() => "");
  check(`package-a-morning-home-hook [${vp.name}]`, /ίδιο εχθρό/.test(hook || ""), hook || "no hook");
  check(`package-a-morning-home-no-repeated-cta [${vp.name}]`, (await page.locator(".mh-cta").count()) === 0);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(`package-a-morning-home-overflow [${vp.name}]`, ov <= 0, `${ov}px`);
  check(`package-a-morning-home-no-js-errors [${vp.name}]`, page._errors.length === 0, page._errors.join("; "));
  await page._ctx.close();
}

/* ---------- Πακέτο A 20/12: Πρόοδος χωρίς μηδενισμό (FAQ) ---------- */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  await goto(page, "faq.html#gentle-progress");
  check(`package-a-gentle-progress-visible [${vp.name}]`, await page.locator("#gentle-progress").isVisible());
  check(`package-a-gentle-progress-cards [${vp.name}]`, (await page.locator(".gp-card").count()) === 6);
  check(`package-a-gentle-progress-previous-intact [${vp.name}]`, (await page.locator(".mh-card").count()) === 5);
  const hook = await page.locator(".gp-hook").textContent().catch(() => "");
  check(`package-a-gentle-progress-hook [${vp.name}]`, /δεν σε τιμωρεί/.test(hook || ""), hook || "no hook");
  check(`package-a-gentle-progress-no-repeated-cta [${vp.name}]`, (await page.locator(".gp-cta").count()) === 0);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(`package-a-gentle-progress-overflow [${vp.name}]`, ov <= 0, `${ov}px`);
  check(`package-a-gentle-progress-no-js-errors [${vp.name}]`, page._errors.length === 0, page._errors.join("; "));
  await page._ctx.close();
}

/* ---------- Πακέτο A 21/12: Γιορτές ελαφριά (FAQ) ---------- */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  await goto(page, "faq.html#holidays-light");
  check(`package-a-holidays-light-visible [${vp.name}]`, await page.locator("#holidays-light").isVisible());
  check(`package-a-holidays-light-cards [${vp.name}]`, (await page.locator(".hl-card").count()) === 4);
  check(`package-a-holidays-light-previous-intact [${vp.name}]`, (await page.locator(".gp-card").count()) === 6);
  const hook = await page.locator(".hl-hook").textContent().catch(() => "");
  check(`package-a-holidays-light-hook [${vp.name}]`, /Γράψε, διάλεξε λίγα, ξεκουράσου/.test(hook || ""), hook || "no hook");
  check(`package-a-holidays-light-no-repeated-cta [${vp.name}]`, (await page.locator(".hl-cta").count()) === 0);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(`package-a-holidays-light-overflow [${vp.name}]`, ov <= 0, `${ov}px`);
  check(`package-a-holidays-light-no-js-errors [${vp.name}]`, page._errors.length === 0, page._errors.join("; "));
  await page._ctx.close();
}

/* ---------- Πακέτο A 22/12: ανάκληση, όχι ξαναδιάβασμα ---------- */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  await goto(page, "exams.html#recall-guide");
  check(`package-a-recall-exams-visible [${vp.name}]`, await page.locator("#recall-guide").isVisible());
  check(`package-a-recall-exams-cards [${vp.name}]`, (await page.locator("#recall-guide .rc-card").count()) === 2);
  check(`package-a-recall-exams-steps [${vp.name}]`, (await page.locator("#recall-guide .rc-steps li").count()) === 4);
  await page.evaluate(() => document.querySelector("#recall-guide .rc-cta")?.scrollIntoView());
  await page.waitForTimeout(1800);
  const cta = await page.evaluate(() => {
    const e = document.querySelector("#recall-guide .rc-cta");
    if (!e) return { height: 0, debug: "missing" };
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return { height: r.height, width: r.width, debug: `${cs.display}/${cs.visibility}/${cs.opacity} ${Math.round(r.width)}x${Math.round(r.height)}` };
  });
  check(`package-a-recall-exams-cta-tappable [${vp.name}]`, cta.height >= 44, cta.debug);
  await goto(page, "faq.html#recall-not-reread");
  check(`package-a-recall-faq-visible [${vp.name}]`, await page.locator("#recall-not-reread").isVisible());
  check(`package-a-recall-faq-cards [${vp.name}]`, (await page.locator("#recall-not-reread .rc-card").count()) === 2);
  check(`package-a-recall-previous-intact [${vp.name}]`, (await page.locator(".hl-card").count()) === 4);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check(`package-a-recall-overflow [${vp.name}]`, ov <= 0, `${ov}px`);
  check(`package-a-recall-no-js-errors [${vp.name}]`, page._errors.length === 0, page._errors.join("; "));
  await page._ctx.close();
}

/* ---------- Focus Zone PC: no camera road, QR/code pairing ---------- */
{
  const page = await newPage(VIEWPORTS[1], "el");
  await goto(page, "focus-zone.html");
  check("focus-pc-no-camera-default", await page.locator("#fzPair").isVisible());
  check("focus-pc-qr-rendered", await page.locator("#fzQr svg").count() === 1);
  const code = await page.evaluate(() => window.__fz && window.__fz.pairCode());
  check("focus-pc-pair-code", typeof code === "string" && code.length === 8, String(code));
  check("focus-pc-camera-optional-tab", await page.locator('[data-pc-view="camera"]').isVisible());
  await page.locator('[data-pc-view="camera"]').click();
  await page.waitForTimeout(300);
  check("focus-pc-camera-view-optional", await page.locator("#fzCameraBtn").isVisible());
  await page.locator('[data-pc-view="pair"]').click();
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__fz.simulatePhone("phone-ready"));
  await page.waitForTimeout(200);
  check("focus-pc-phone-ready-status", /συνδέθηκε/.test(await page.locator("#fzPairStatus").textContent() || ""));
  await page.locator("#fzStart").click();
  await page.waitForTimeout(700);
  check("focus-pc-fullscreen-zen", await page.locator("#fzZen").isVisible());
  await page.evaluate(() => window.__fz.simulatePhone("phone-pickup"));
  await page.waitForTimeout(400);
  check("focus-pc-phone-pickup-warning", /Άσε το κινητό κάτω/.test(await page.locator("#fzSheetTitle").textContent() || ""));
  await page.evaluate(() => window.__fz.simulatePhone("phone-down"));
  await page.waitForTimeout(300);
  const st = await page.evaluate(() => window.__fz.session());
  check("focus-pc-phone-down-resumes", st && st.phase === "running" && st.chancesLeft === 2, JSON.stringify(st));
  check("focus-pc-no-js-errors", page._errors.length === 0, page._errors.join("; "));
  await page._ctx.close();
  const phone = await newPage(VIEWPORTS[0], "el");
  await goto(phone, "focus-zone.html?pair=ABCD2345&role=phone");
  check("focus-phone-companion", await phone.locator("#fzCompanion").isVisible());
  check("focus-phone-companion-code", (await phone.locator("#fzCompanionCode").inputValue()) === "ABCD2345");
  check("focus-phone-companion-no-errors", phone._errors.length === 0, phone._errors.join("; "));
  await phone._ctx.close();
}

/* ---------- Hero positioning 2026-12-22: start what you keep putting off ---------- */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  await goto(page, "index.html");
  const hero = await page.evaluate(() => {
    const h = document.querySelector("#heroTitle");
    const cta = document.querySelector(".wh-btn");
    return { text: ((h ? h.textContent : "") + " " + (document.querySelector(".wh-lead")?.textContent || "")).replace(/\s+/g, " ").trim(),
             ctaH: cta ? cta.getBoundingClientRect().height : 0,
             ov: document.documentElement.scrollWidth - innerWidth };
  });
  check(`hero-positioning-title [${vp.name}]`, /Πόση ώρα θες;/.test(hero.text), hero.text);
  check(`hero-positioning-sub [${vp.name}]`, /Πάτα ώρα\. Ξεκινά αμέσως\./.test(hero.text), hero.text);
  check(`hero-positioning-cta-tappable [${vp.name}]`, hero.ctaH >= 44, `${Math.round(hero.ctaH)}px`);
  check(`hero-positioning-overflow [${vp.name}]`, hero.ov <= 0, `${hero.ov}px`);
  check(`hero-positioning-no-js-errors [${vp.name}]`, page._errors.length === 0, page._errors.join("; "));
  await page._ctx.close();
}

/* ---------- Brandy night design: more red, less white, same structure ---------- */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  await goto(page, "index.html");
  const brandy = await page.evaluate(() => {
    const cs = getComputedStyle(document.body);
    const link = document.querySelector('link[href*="brandy-night.css"]');
    return { bg: cs.backgroundColor, color: cs.color, link: !!link };
  });
  check(`brandy-night-loaded [${vp.name}]`, brandy.link, JSON.stringify(brandy));
  check(`brandy-night-dark-scene [${vp.name}]`, /rgb\(43, 13, 3\)|rgba\(43, 13, 3/.test(brandy.bg) || brandy.bg === "rgba(0, 0, 0, 0)", brandy.bg);
  check(`brandy-night-no-js-errors [${vp.name}]`, page._errors.length === 0, page._errors.join("; "));
  await page._ctx.close();
}

/* ---------- Brandy screenshot fix 2026-12-17 22:10 (Alexandros) ----------
   No square frames around card inner text, sign-in pill never clipped or
   overlapping the language pill, no cream letters on white cards. */
{
  const page = await newPage(VIEWPORTS[0], "el");
  await goto(page, "practice.html");
  const r = await page.evaluate(() => {
    const border = (sel) => {
      const el = document.querySelector(sel);
      return el ? getComputedStyle(el).borderTopWidth : "missing";
    };
    const acc = document.querySelector("#accBtn");
    const lang = document.querySelector(".nepsis-lang-btn");
    const ar = acc && acc.getBoundingClientRect();
    const lr = lang && lang.getBoundingClientRect();
    return {
      eyebrowBorder: border(".daily-card__eyebrow"),
      textBorder: border(".daily-card__text"),
      accW: ar ? ar.width : 0,
      accX: ar ? Math.round(ar.x) : 0, accRight: ar ? Math.round(ar.right) : 0,
      langX: lr ? Math.round(lr.x) : 0, langRight: lr ? Math.round(lr.right) : 0, langW: lr ? Math.round(lr.width) : 0,
      overlap: !!(ar && lr && Math.min(ar.right, lr.right) > Math.max(ar.left, lr.left) + 1),
      accText: acc ? acc.textContent.trim() : ""
    };
  });
  check("brandy-daily-card-no-square-frames", r.eyebrowBorder === "0px" && r.textBorder === "0px", JSON.stringify(r));
  check("brandy-signin-pill-readable", r.accW > 60 && !r.overlap, JSON.stringify(r));
  await page._ctx.close();

  const mine = await newPage(VIEWPORTS[0], "el");
  await goto(mine, "my-nepsis.html");
  const dark = await mine.evaluate(() => {
    const lum = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return -1;
      const m = getComputedStyle(el).backgroundColor.match(/\d+/g);
      return m ? (Number(m[0]) + Number(m[1]) + Number(m[2])) / 3 : -1;
    };
    return { welcome: lum(".welcome"), toolPanel: lum(".tool-panel") };
  });
  check("brandy-welcome-card-dark", dark.welcome >= 0 && dark.welcome < 110, JSON.stringify(dark));
  check("brandy-tool-panel-dark", dark.toolPanel >= 0 && dark.toolPanel < 110, JSON.stringify(dark));
  await mine._ctx.close();

  const focus = await newPage(VIEWPORTS[0], "el");
  await goto(focus, "focus-zone.html");
  const ritual = await focus.evaluate(() => {
    const el = document.querySelector(".fz-ritual li");
    if (!el) return -1;
    const m = getComputedStyle(el).backgroundColor.match(/\d+/g);
    return m ? (Number(m[0]) + Number(m[1]) + Number(m[2])) / 3 : -1;
  });
  check("brandy-ritual-step-dark", ritual >= 0 && ritual < 110, String(ritual));
  await focus._ctx.close();
}

/* ---------- White-card fix 2026-12-18 01:40 (Alexandros profile screenshot) ----------
   brandy-no-invisible-letters runs inside the loop below (same page loads):
   visible text contrast vs its real surface, backgroundImage gradient stops
   included — checking backgroundColor alone missed white gradient cards with
   cream text. Ratio < 2.0 = invisible letters, red blocks merge. */
/* ---------- Square-frame fix 2026-12-17 23:43 (Alexandros) ----------
   No rectangular frame hugging a pill anywhere (wh-note regression),
   signed-in badge never overlaps the header on phones. */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  for (const p of PAGES) {
    await goto(page, p);
    const hits = await page.evaluate(() => {
      const out = [];
      const rad = (el) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
      document.querySelectorAll("body *").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width < 40 || r.height < 18 || r.height > 140) return;
        const s = getComputedStyle(el);
        const bordered = (parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== "none") ||
          (s.boxShadow && s.boxShadow !== "none");
        if (!bordered || rad(el) > 8) return;
        const kids = [...el.children].filter((k) => {
          const kr = k.getBoundingClientRect();
          return kr.width > 30 && kr.height > 14;
        });
        if (!kids.length || kids.length > 3) return;
        const k = kids.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
        const kr = k.getBoundingClientRect();
        if (rad(k) < Math.min(kr.height / 2 - 2, 16)) return;
        if (kr.width < r.width * 0.55 || kr.height < r.height * 0.5) return;
        out.push(el.tagName.toLowerCase() + "." + String(el.className).split(" ").join("."));
      });
      return out;
    });
    check(`no-square-frame-around-pill ${p} [${vp.name}]`, hits.length === 0, hits.join(","));
    const invisible = await page.evaluate(() => {
      const parse = (s) => { const m = s && s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const q = m[1].split(",").map(Number); return { r: q[0], g: q[1], b: q[2], a: q.length > 3 ? q[3] : 1 }; };
      const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
      const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
      const bgsOf = (el) => {
        const layers = []; let node = el;
        while (node && node !== document.documentElement) {
          const cs = getComputedStyle(node);
          const stops = [...cs.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map((m) => parse(m[0])).filter((c) => c && c.a > 0.05);
          const col = parse(cs.backgroundColor);
          if (stops.length) layers.push(stops); else if (col && col.a > 0.05) layers.push([col]);
          if (layers.length && layers[layers.length - 1].every((c) => c.a >= 0.98)) break;
          node = node.parentElement;
        }
        let results = [{ r: 43, g: 13, b: 3, a: 1 }];
        for (let i = layers.length - 1; i >= 0; i--) {
          const next = [];
          for (const baseC of results) for (const stop of layers[i]) next.push(stop.a >= 0.98 ? { ...stop, a: 1 } : over(stop, baseC));
          results = next.slice(0, 24);
        }
        return results;
      };
      const out = [];
      document.querySelectorAll("body *").forEach((el) => {
        if (el.closest("svg,script,style,noscript")) return;
        const tag = el.tagName.toLowerCase();
        if (["input", "textarea", "select", "option", "img", "br", "hr"].includes(tag)) return;
        let text = "";
        for (const n of el.childNodes) if (n.nodeType === 3) text += n.textContent.trim() + " ";
        text = text.trim();
        if (text.length < 2 || !/[\p{L}\p{N}]/u.test(text)) return;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) return;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) < 0.35) return;
        if (cs.webkitBackgroundClip === "text" || cs.backgroundClip === "text") return;
        const fill = cs.webkitTextFillColor;
        const fg = parse(fill && fill !== "rgba(0, 0, 0, 0)" ? fill : cs.color);
        if (!fg || fg.a < 0.35) return;
        let worst = 99;
        for (const bg of bgsOf(el)) worst = Math.min(worst, ratio(fg.a < 1 ? over(fg, bg) : fg, bg));
        if (worst < 2.0) out.push(`${tag}.${String(el.className).split(" ")[0]} "${text.slice(0, 24)}" ${worst.toFixed(2)}`);
      });
      return [...new Set(out)].slice(0, 8);
    });
    check(`brandy-no-invisible-letters ${p} [${vp.name}]`, invisible.length === 0, invisible.join(" | "));
  }
  await page._ctx.close();
}
{
  const page = await newPage(VIEWPORTS[0], "el");
  await goto(page, "index.html");
  const badge = await page.evaluate(() => {
    const btn = document.getElementById("accountBtn") || document.getElementById("accBtn");
    if (!btn) return { missing: true };
    btn.dataset.nepsisSignedIn = "true";
    const b = document.createElement("span");
    b.id = "nepsis-auth-state";
    b.className = "nepsis-auth-state";
    b.innerHTML = '<span class="nepsis-auth-state-mark">✓</span><span class="nepsis-auth-state-label">Συνδεδεμένος</span>';
    btn.insertAdjacentElement("afterend", b);
    const st = document.createElement("style");
    st.textContent = ".nepsis-auth-state{display:inline-flex;align-items:center;gap:6px;padding:7px 10px;border-radius:999px}";
    document.head.appendChild(st);
    const r = b.getBoundingClientRect();
    return { display: getComputedStyle(b).display, w: r.width, h: r.height };
  });
  check("auth-badge-hidden-mobile", badge.display === "none" && badge.w === 0, JSON.stringify(badge));
  await page._ctx.close();
}

/* ---------- Google Wallet Generic pass (2026-12-18) ----------
   Button tappable on card page, no placeholder issuer/secret text in
   the page, signing stays server-side. */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  await goto(page, "card.html");
  const r = await page.evaluate(() => {
    const btn = document.getElementById("googleWalletBtn");
    if (!btn) return { missing: true };
    btn.scrollIntoView({ block: "center", behavior: "instant" }); window.scrollBy(0, btn.getBoundingClientRect().top - innerHeight / 2);
    const rect = btn.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return {
      label: btn.textContent.trim(),
      h: rect.height,
      tappable: hit === btn || btn.contains(hit),
      placeholder: document.documentElement.innerHTML.includes("REPLACE_WITH_"),
    };
  });
  check(`google-wallet-button [${vp.name}]`,
    !r.missing && r.label === "Add to Google Wallet" && r.h >= 44 && r.tappable && !r.placeholder,
    JSON.stringify(r));
  await page._ctx.close();
}

/* Heavy-audit fix pack v168: no blurred focus words, premium price/button
   one line mobile, bot bubble never covers mobile content, tap >=44. */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  await goto(page, "index.html"); await page.waitForTimeout(600);
  const home = await page.evaluate(() => ({
    blurred: [...document.querySelectorAll(".focus-word")].filter(e => getComputedStyle(e).filter.includes("blur") && getComputedStyle(e).filter !== "blur(0px)").length,
    bubbleVisible: (() => { const b = document.querySelector(".v11-bot__bubble"); return !!b && !b.hidden && getComputedStyle(b).display !== "none"; })(),
  }));
  check(`heavy-audit-home [${vp.name}]`, home.blurred === 0 && (vp.name !== "mobile" || !home.bubbleVisible), JSON.stringify(home));
  await goto(page, "premium.html");
  const prem = await page.evaluate(() => [...document.querySelectorAll(".wp-plan__price,.wp-btn--whop")].slice(0,4).map(e => Math.round(e.getBoundingClientRect().height)));
  check(`heavy-audit-premium [${vp.name}]`, prem.every(h => h >= 34 && h <= 60), JSON.stringify(prem));
  await goto(page, "library.html");
  const tap = await page.evaluate(() => { const a = document.querySelector(".read-more"); return a ? Math.round(a.getBoundingClientRect().height) : 0; });
  check(`heavy-audit-tap [${vp.name}]`, tap >= 44, String(tap));
  await page._ctx.close();
}


/* Package 1-2-3 v204 (Αλέξανδρος 2026-12-25): Coach/FAQ hero clear from
   first moment with no big gap and centred copy; no tofu glyph icons
   (language chevron, practice, exams); open menu logo whole with house
   and menu lines hidden and X clear of the logo. Desktop + mobile. */
for (const vp of VIEWPORTS) {
  const page = await newPage(vp, "el");
  for (const path of ["coach.html", "faq.html"]) {
    await goto(page, path);
    const hero = await page.evaluate(() => {
      const head = document.querySelector(".wp-head");
      const copy = head?.querySelector(".wp-head__copy");
      if (!head || !copy) return { missing: true };
      const cs = getComputedStyle(copy), r = head.getBoundingClientRect(), cr = copy.getBoundingClientRect();
      return { opacity: parseFloat(cs.opacity), filter: cs.filter,
        top: Math.round(r.top), height: Math.round(r.height),
        centred: Math.abs((cr.left + cr.right) / 2 - (r.left + r.right) / 2) <= 24,
        align: getComputedStyle(copy).textAlign };
    });
    check(`REGRESSION hero-clear-centred ${path} [${vp.name}]`,
      !hero.missing && hero.opacity > 0.95 && hero.filter === "none" &&
      hero.top <= 220 && hero.centred && hero.align === "center",
      JSON.stringify(hero));
  }
  for (const path of ["practice.html", "exams.html", "index.html"]) {
    await goto(page, path);
    await page.waitForTimeout(400);
    const icons = await page.evaluate(() => {
      const lang = document.querySelector(".nepsis-lang-btn");
      return {
        langSvg: !!lang?.querySelector("svg"),
        tofu: /[\u2304\u25b7\u2715]/.test(document.body.innerText || ""),
      };
    });
    check(`REGRESSION no-tofu-icons ${path} [${vp.name}]`,
      icons.langSvg && !icons.tofu, JSON.stringify(icons));
  }
  await goto(page, "index.html");
  await page.waitForSelector(".np-home-toggle", { timeout: 10000 });
  await tap(page, ".np-menu-toggle", `[${vp.name}] tap menu lines v204`);
  await page.waitForTimeout(500);
  const menu = await page.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null;
      const b = e.getBoundingClientRect(), cs = getComputedStyle(e);
      return { l: b.left, t: b.top, r: b.right, b: b.bottom, vis: cs.visibility, op: parseFloat(cs.opacity) }; };
    const brand = r(".np-side__brand"), close = r(".np-side__close");
    const overlap = brand && close && brand.l < close.r && close.l < brand.r && brand.t < close.b && close.t < brand.b;
    return { brand, close, overlap, home: r(".np-home-toggle"), toggle: r(".np-menu-toggle"),
      closeSvg: !!document.querySelector(".np-side__close svg") };
  });
  check(`REGRESSION menu-logo-whole [${vp.name}]`,
    !!menu.brand && !!menu.close && !menu.overlap && menu.closeSvg &&
    menu.home && (menu.home.vis === "hidden" || menu.home.op === 0) &&
    menu.toggle && (menu.toggle.vis === "hidden" || menu.toggle.op === 0),
    JSON.stringify(menu));
  await page.keyboard.press("Escape");
  await page._ctx.close();
}

await browser.close();
if (failures.length) {
  console.error(`GUARDRAILS FAILED (${failures.length}):`);
  for (const f of failures) {
    console.error(" ✗ " + f);
    /* GitHub annotation: failing check visible in the checks UI even
       when workflow logs are not accessible. */
    if (process.env.GITHUB_ACTIONS) console.log(`::error title=Guardrails::${f.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A")}`);
  }
  process.exit(1);
}
console.log("GUARDRAILS GREEN: all pages mobile+desktop, menu/language/sounds/telegram-bots/voice/account interactions OK.");

/* CI rerun 2026-12-18: verify browser-smoke after contrast guardrail. */
