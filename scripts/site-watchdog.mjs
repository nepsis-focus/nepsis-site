import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
process.on("unhandledRejection", e => { console.log(`::error title=Watchdog crash::${String(e && e.stack || e).slice(0,900)}`); process.exit(1); });
process.on("uncaughtException", e => { console.log(`::error title=Watchdog crash::${String(e && e.stack || e).slice(0,900)}`); process.exit(1); });

/* Canonical domain (2026-12-20): old live hosts redirect to nepsis.dev,
   so a watchdog pointed at an old host would only check the redirect.
   Normalise to the canonical host; localhost/PR previews stay as given. */
if (/^https:\/\/(nepsis-focus\.github\.io\/nepsis-site|nepsis-site\.pages\.dev|nepsis-site\.nepsis-corp\.workers\.dev|www\.nepsis\.dev)\/?$/.test(process.env.SITE_URL || "")) {
  process.env.SITE_URL = "https://nepsis.dev";
}

/* Guardrails gate (AGENTS.md): Αλέξανδρος' standing rules run FIRST, on
   every PR, via this CI step — the GitHub App cannot edit workflow files
   (no `workflows` permission), so the gate lives here until it can move
   to its own workflow step. A red guardrail stops this check. */
let gatesPromise = null;
if (!process.env.NEPSIS_GUARDRAILS_DONE) {
  /* Secret-scan gate, same reason as guardrails below: the GitHub App
     cannot add the gitleaks workflow (403). Ready workflow file:
     docs/security/secret-scan-workflow.yml. */
  const secretScan = fileURLToPath(new URL("./secret-scan.mjs", import.meta.url));
  const scanCode = await new Promise(resolve => {
    const child = execFile(process.execPath, [secretScan], {
      maxBuffer: 16 * 1024 * 1024
    }, err => resolve(err ? (err.code ?? 1) : 0));
    child.stdout.pipe(process.stdout);
    child.stderr.pipe(process.stderr);
  });
  if (scanCode !== 0) {
    console.error("SECRET SCAN RED — remove and rotate the secret before anything else.");
    process.exit(scanCode);
  }
  /* Pre-publish audit gate (2026-12-17, 3/5): broken links/anchors,
     alt text, ορθογραφία, meta — πριν τα guardrails, γιατί είναι
     στατικό και γρήγορο. docs/automations-signup-analytics-audit.md */
  const audit = fileURLToPath(new URL("./pre-publish-audit.mjs", import.meta.url));
  const auditCode = await new Promise(resolve => {
    const child = execFile(process.execPath, [audit], {
      maxBuffer: 16 * 1024 * 1024
    }, err => resolve(err ? (err.code ?? 1) : 0));
    child.stdout.pipe(process.stdout);
    child.stderr.pipe(process.stderr);
  });
  if (auditCode !== 0) {
    console.error("PRE-PUBLISH AUDIT RED — broken link/alt/meta, fix until green (AGENTS.md).");
    process.exit(auditCode);
  }
  /* Browser gates run in parallel (2026-12-19): sequential gates pushed
     browser-smoke past its 10-minute CI timeout (workflow files cannot
     be edited by the GitHub App). Same gates, same red-blocks-merge. */
  const runGate = (file, env = {}) => new Promise(resolve => {
    let out = "";
    const child = execFile(process.execPath, [file], {
      env: { ...process.env, NEPSIS_GUARDRAILS_DONE: "1", ...env },
      maxBuffer: 16 * 1024 * 1024
    }, err => resolve({ code: err ? (err.code ?? 1) : 0, out }));
    child.stdout.on("data", d => { out += d; });
    child.stderr.on("data", d => { out += d; });
  });
  const gates = [
    ["GUARDRAILS RED — fix until green before anything else (AGENTS.md).", "./guardrails-browser.test.mjs", {}],
    ["MOTION-PHONE-DOWN RED — Motion B phone-down hero gate.", "./motion-phone-down.test.mjs", {}],
    ["BOOK-POPUP-AFTER-FOCUS RED — book only after finished stage gate.", "./book-popup-after-focus.test.mjs", {}],
    ["CONTRAST RED — letters must be visible before anything else.", "./contrast-practice-reset.test.mjs", {}],
    ["COACH/LIBRARY/TIMER RED — daily pair 3 gate.", "./coach-library-timer-daily.test.mjs", {}],
    ["NO-WHITE-BOXES RED — white card or square frame gate.", "./no-white-boxes.test.mjs", {}],
    ["BREAK/COMMUNITY RED — daily pair 4 gate.", "./break-community-daily.test.mjs", {}],
    ["HOW/RESEARCH RED — daily pair 5 gate.", "./how-research-daily.test.mjs", {}],
    ["FAQ/CONTACT RED — daily pair 6 gate.", "./faq-contact-daily.test.mjs", {}],
    ["EXAMS RED — daily pair 7 gate.", "./exams-daily.test.mjs", {}],
    ["TIMER-FINISH RED — finish/break screen gate.", "./timer-finish-break.test.mjs", {}],
    ["STEVE-PRACTICE-FIRST RED — Practice function-first gate (v184).", "./steve-practice-first.test.mjs", {}],
    ["POLISH CHECKLIST RED — docs/design-polish-checklist.md", "./polish-checklist.test.mjs",
      { SITE_URL: process.env.SITE_URL || "http://127.0.0.1:4173" }],
    ["PLUS-WORKBOOKS RED — status card/workbooks gate.", "./plus-workbooks.test.mjs", {}],
    ["CANONICAL RED — old hosts must redirect to nepsis.dev.", "./canonical-redirect.test.mjs", {}],
    ["GROWTH-RETURN RED — completion return loop gate.", "./growth-return-loop.test.mjs", {}],
    ["ARTICLE PLUS RED — quiet Nepsis+ line / Premium tracking gate.", "./article-plus.test.mjs", {}],
    ["DUNFORD META RED — positioning title/meta/English OG gate.", "./dunford-meta.test.mjs", {}],
    ["SEO PHONE25 RED — one-tap 25 deep link / FAQ gate.", "./seo-phone25.test.mjs", {}],
    ["PREMIUM BOOK-VS-PLUS RED — small book vs Nepsis+ gate.", "./premium-book-vs-plus.test.mjs", {}],
    ["WHOLE-SITE V192 RED — Blender scenes/pixels/fonts/unified hero gate.", "./whole-site-v191.test.mjs", {}],
    ["PACKAGE-A RED — tired studying gate.", "./package-a-tired-studying.test.mjs", {}],
    ["HOME-SIMPLE RED — one screen/one action/menu v2 gate.", "./home-simple-one-screen.test.mjs", {}],
    ["PRACTICE-SIMPLE RED — one start path/quiet secondary gate.", "./practice-simple.test.mjs", {}],
    ["ANALYTICS-FUNNEL-CONSENT RED — consent-only funnel gate.", "./analytics-funnel-consent.test.mjs", {}],
    ["GROWTH-EXP-A RED — two-tap ring gate.", "./growth-exp-a-two-tap.test.mjs", {}],
    ["BRICK-FAQ-RITUAL RED — phone-down ritual gate.", "./brick-faq-ritual.test.mjs", {}],
    ["WOW-DESIGNER RED — round/no-white/orange gate.", "./wow-designer.test.mjs", {}],
    ["MOBILE-FIRST RED — separate mobile/desktop gate.", "./mobile-first.test.mjs", {}],
    ["SEO-EXTENSIONLESS RED — extensionless sitemap/canonical/links gate.", "./seo-extensionless-urls.test.mjs", {}],
    ["NO-BOTTOM-MENU RED — no bottom menu anywhere gate (v207).", "./no-bottom-menu.test.mjs", {}],
    ["UI-REVIEW5 RED — hero line/consent delay/CTA/lang/zoom gate (v208).", "./ui-review5.test.mjs", {}],
    ["FIX5-DAILY RED — decorative overlap/menu/pause/floating gate (v209).", "./fix5-daily.test.mjs", {}]
  ];
  /* All gates parallel (2026-12-21): cap 4 was slower overall and
     browser-smoke still hit its 10-minute timeout on PR #367;
     routes below now run viewports in parallel too. */
  const results = new Array(gates.length);
  /* Two phases (2026-12-23): 9 parallel Chromium gates thrash the
     4-vCPU CI runner and browser-smoke hits its 10-minute timeout with
     the heavy gates still running. Heavy gates first at 4 parallel,
     then the light gates at 9. Same gates, same red-blocks-merge. */
  const heavy = new Set(["./guardrails-browser.test.mjs", "./book-popup-after-focus.test.mjs",
    "./coach-library-timer-daily.test.mjs", "./polish-checklist.test.mjs",
    "./no-white-boxes.test.mjs", "./break-community-daily.test.mjs",
    "./plus-workbooks.test.mjs", "./growth-return-loop.test.mjs"]);
  const runPhase = async (indices, width) => {
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(width, indices.length) }, async () => {
      while (next < indices.length) {
        const i = indices[next++];
        const started = Date.now();
        results[i] = await runGate(fileURLToPath(new URL(gates[i][1], import.meta.url)), gates[i][2]);
        if (process.env.GITHUB_ACTIONS) {
          console.log(`Gate done ${gates[i][1]} exit ${results[i].code} ${Math.round((Date.now() - started) / 1000)}s`);
          if (results[i].code !== 0) console.log(`::error title=Gate failed ${gates[i][1]}::${results[i].out.trim().split("\n").slice(-6).join(" | ").slice(0, 900)}`);
        }
      }
    }));
  };
  const heavyIdx = gates.map((g, i) => i).filter(i => heavy.has(gates[i][1]));
  const lightIdx = gates.map((g, i) => i).filter(i => !heavy.has(gates[i][1]));
  /* Gates overlap the route sweep below (2026-12-23): sequential
     gates+routes exceeded the 10-minute CI job timeout. Same gates,
     same red-blocks-merge; checked after routes, before the report. */
  gatesPromise = runPhase([...heavyIdx, ...lightIdx], 5).then(() => {
    for (let i = 0; i < gates.length; i++) {
      process.stdout.write(results[i].out);
      console.log(`Browser gate ${results[i].code === 0 ? "PASS" : "FAIL"} ${gates[i][1]} exit ${results[i].code}`);
      if (results[i].code !== 0) {
        console.error(gates[i][0]);
        if (process.env.GITHUB_ACTIONS) console.log(`::error title=Browser gate::${gates[i][0]}`);
        process.exit(results[i].code);
      }
    }
  });
}

const base = (process.env.SITE_URL || "https://nepsis.dev").replace(/\/$/, "");
const routes = [
  "/", "/practice.html", "/focus-rooms.html", "/coach.html", "/my-nepsis.html", "/reset.html", "/library.html",
  "/tips/no-mobile-internet.html", "/tips/check-the-source.html", "/tips/ai-in-studying.html", "/tips/phone-in-another-room.html", "/tips/active-recall.html", "/tips/sound-not-sight.html", "/tips/laptop-escape.html",
  "/diary.html", "/about.html", "/how.html", "/faq.html", "/exams.html", "/privacy.html",
  "/terms.html", "/premium.html", "/desktop.html"
];
const viewports = [
  { name: "desktop", width: 1440, height: 1000, isMobile: false, hasTouch: false },
  { name: "mobile-390", width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: "mobile-320", width: 320, height: 740, isMobile: true, hasTouch: true }
];
const failures = [];
const warnings = [];
const results = [];
const checkedLinks = new Set();
const siteOrigin = new URL(base).origin;
function isCrossOrigin(url) {
  if (!url) return false;
  try { return new URL(url).origin !== siteOrigin; } catch { return false; }
}
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });

try {
  /* Viewports in parallel (2026-12-21): sequential 63 page loads pushed
     browser-smoke to its 10-minute CI timeout. Same checks per viewport. */
  await Promise.all(viewports.map(async (viewport) => {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      isMobile: viewport.isMobile,
      hasTouch: viewport.hasTouch
    });
    // Treat the checks as a returning visitor who has already answered the analytics prompt.
    // The first-visit consent panel covers the bottom of narrow screens and is not part of the guest-flow check.
    await context.addInitScript(() => {
      try { localStorage.setItem("nepsis-analytics-consent-v1", "denied"); } catch (error) {}
    });

    let nextRoute = 0;
    await Promise.all(Array.from({ length: 2 }, async () => { while (nextRoute < routes.length) { const route = routes[nextRoute++];
      const url = base + route;
      const page = await context.newPage();
      await page.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      const pageErrors = [];
      const consoleErrors = [];

      page.on("pageerror", error => pageErrors.push(error.message));
      page.on("console", message => {
        if (message.type() === "error") consoleErrors.push({ text: message.text(), url: message.location()?.url || "" });
      });

      let status = null;
      let title = "";
      let internalLinks = [];
      let documentWidth = null;

      try {
        const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
        status = response?.status() ?? null;
        await page.locator("body").waitFor({ state: "visible", timeout: 30000 });
        await page.waitForTimeout(200);
        // The home page opens with a deliberate full-screen "hello" that any tap closes.
        // Close it the way a visitor would, then check the page underneath.
        if (await page.locator("#welcomeSplash:visible").count()) {
          await page.click("#welcomeSplash");
          await page.waitForTimeout(250);
        }
        if (route === "/focus-rooms.html") await page.locator(".dc-join").first().waitFor({ state: "visible", timeout: 8000 });
        title = await page.title();

        if (!response || status >= 400) failures.push(`${viewport.name} ${route}: HTTP ${status ?? "no response"}`);
        if (!(await page.locator("body").innerText()).trim()) failures.push(`${viewport.name} ${route}: empty page body`);
        if (!title.trim()) failures.push(`${viewport.name} ${route}: missing document title`);

        const layout = await page.evaluate(() => {
          const drawer = document.getElementById("drawer");
          const drawerIsClosed = drawer && !drawer.classList.contains("open");
          const previousDisplay = drawer?.style.display;
          if (drawerIsClosed) drawer.style.display = "none";

          const viewportWidth = document.documentElement.clientWidth;
          const documentWidth = document.documentElement.scrollWidth;
          const overflowElements = Array.from(document.querySelectorAll("body *")).map(el => {
            const rect = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            return {
              tag: el.tagName.toLowerCase(),
              id: el.id || "",
              className: typeof el.className === "string" ? el.className : "",
              left: Math.round(rect.left),
              right: Math.round(rect.right),
              width: Math.round(rect.width),
              scrollWidth: el.scrollWidth,
              overflowX: style.overflowX,
              position: style.position
            };
          }).filter(el => el.width > 0 && (el.right > viewportWidth + 2 || el.left < -2))
            .sort((a, b) => (b.right - viewportWidth) - (a.right - viewportWidth))
            .slice(0, 12);

          if (drawerIsClosed) drawer.style.display = previousDisplay || "";
          return { viewportWidth, documentWidth, overflowElements };
        });
        documentWidth = layout.documentWidth;
        if (layout.documentWidth > layout.viewportWidth + 2) {
          failures.push(`${viewport.name} ${route}: horizontal overflow (${layout.documentWidth}px content in ${layout.viewportWidth}px viewport); elements: ${JSON.stringify(layout.overflowElements)}`);
        }

        const overlays = await page.evaluate(() => {
          const selectors = ".scrim, .acc-scrim, .acc-modal, .sub-modal, .account, .nepsis-menu-scrim, .focus-nudge-scrim";
          const stuck = Array.from(document.querySelectorAll(selectors)).filter((el) => {
            if (el.classList.contains("open")) return false;
            if (el.classList.contains("focus-nudge-scrim") && document.body.classList.contains("nudge-visible")) return false;
            const style = getComputedStyle(el);
            return style.display !== "none" && style.pointerEvents !== "none";
          }).map((el) => el.id || el.className);
          // Prefer a visible header control (the left-menu toggle is always there) — Sign in may be hidden on narrow widths.
          const button = [".np-menu-toggle", "#accBtn", "#accountBtn", "#menuBtn"].map((sel) => document.querySelector(sel)).find((el) => {
            if (!el) return false;
            const style = getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            return style.display !== "none" && style.visibility !== "hidden" && rect.width > 1 && rect.height > 1;
          }) || null;
          let hitsControl = true;
          if (button) {
            const rect = button.getBoundingClientRect();
            const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + Math.min(rect.height / 2, 12));
            hitsControl = !!top && (top === button || button.contains(top));
          }
          return { stuck, hitsControl, hasButton: !!button };
        });
        if (overlays.stuck.length) {
          failures.push(`${viewport.name} ${route}: closed overlay still captures pointer events: ${overlays.stuck.join(", ")}`);
        }
        if (overlays.hasButton && !overlays.hitsControl) {
          failures.push(`${viewport.name} ${route}: header control is covered by another layer`);
        }

        for (const message of pageErrors) failures.push(`${viewport.name} ${route}: JavaScript exception: ${message}`);
        for (const item of consoleErrors) {
          if (/favicon/i.test(item.text)) continue;
          // Resources served by another origin (CDNs, analytics) can be blocked or down without the
          // Nepsis site being broken. They are reported as warnings; same-origin errors fail the check.
          if (isCrossOrigin(item.url)) {
            warnings.push(`${viewport.name} ${route}: external resource error: ${item.text} (${item.url})`);
          } else {
            failures.push(`${viewport.name} ${route}: console error: ${item.text}${item.url ? " (" + item.url + ")" : ""}`);
          }
        }

        internalLinks = await page.locator("a[href]").evaluateAll(anchors =>
          anchors.map(anchor => anchor.href)
            .filter(href => {
              try {
                const target = new URL(href);
                return target.origin === location.origin &&
                  target.pathname.startsWith(new URL(location.href).pathname.replace(/[^/]*$/, ""));
              } catch {
                return false;
              }
            })
        );

        // Internal destinations are checked separately by the repository link audit.
        // Avoid issuing repeated preview HTTP requests here; Netlify can reset concurrent requests.
        
        if (route === "/coach.html") {
          if (!(await page.locator('a[href="https://t.me/nepsis_start_bot"]').first().isVisible())) failures.push(`${viewport.name}: Telegram Bot link is not visible`);
          if (await page.locator("#coachInput").count()) failures.push(`${viewport.name}: AI Coach input must be gone`);
        }

        if (route === "/practice.html") {
          // Practice simple v197: durations first; plan behind one quiet
          // tap. Open it, then the dial/free-time flow must work as before;
          // preset cards stay hidden until a timer actually runs.
          await page.locator("#practicePlanSummary").click();
          await page.waitForTimeout(300);
          await page.locator("#flowReadyYes").click().catch(() => {});
          await page.waitForTimeout(400);
          if (!(await page.locator("#customDial").isVisible())) {
            failures.push(viewport.name + ": circular dial is not visible on practice page");
          }
          if (!(await page.locator("[data-free-minutes]").first().isVisible())) {
            failures.push(viewport.name + ": free-time choices are not visible on practice page");
          }
          const visibleStages = await page.locator("#stageGrid .stage:visible").count();
          if (visibleStages !== 0) {
            failures.push(viewport.name + ": " + visibleStages + " preset stage cards visible before a timer runs");
          }

          // Functional smoke checks for the guest flow (no account needed).
          await page.evaluate(() => { const d=document.getElementById("practiceExtras"); if(d) d.open=true; });
          await page.waitForTimeout(300);
          const quizText = (await page.locator("#quiz").innerText()).trim();
          if (quizText.length < 20) failures.push(`${viewport.name}: quiz rendered no content`);
          const calendarText = (await page.locator("#calendar").innerText()).trim();
          if (calendarText.length < 20) failures.push(`${viewport.name}: calendar rendered no content`);
          await page.evaluate(() => { const d=document.getElementById("practiceExtras"); if(d) d.open=false; });

          // Mock the server timer so the check exercises the page wiring only and writes nothing to the database.
          await page.route("**/functions/v1/focus-timer", (route) => route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ ok: true, active: true, remaining_seconds: 300, session_id: "00000000-0000-4000-8000-000000000001", token: "watchdog-mock", state: "running" })
          }));
          const firstTime = page.locator("#stageGrid .stage.is-selected [data-time] .time-sr").first();
          try {
            await page.locator("#flowToRatio").click({ timeout: 15000 });
            await page.locator("#flowToConfirm").click({ timeout: 15000 });
            await page.locator("#customStart").click({ timeout: 15000 });
            await page.waitForLoadState("domcontentloaded");
            // #customStart already starts the timer. A second Start click on
            // the stage pauses/freezes it, so the check must not click again.
            const timeBefore = (await firstTime.textContent())?.trim();
            if (await page.locator("dialog.study-prep[open]").count()) failures.push(`${viewport.name}: prep dialog appeared before timer start`);
            await page.waitForTimeout(2500);
            const timeAfter = (await firstTime.textContent())?.trim();
            if (timeAfter === timeBefore) failures.push(`${viewport.name}: focus timer did not count after Start (still ${timeAfter})`);
          } catch (clickError) {
            failures.push(`${viewport.name}: focus timer Start could not be used: ${clickError.message.split("\n")[0]}`);
          }
        }

                        results.push({
          viewport: viewport.name, route, status, title,
          jsErrors: pageErrors.length, consoleErrors: consoleErrors.length,
          internalLinks: internalLinks.length, documentWidth
        });
      } catch (error) {
        failures.push(`${viewport.name} ${route}: navigation/check failed: ${error.message}`);
        results.push({ viewport: viewport.name, route, status, title, error: error.message });
      } finally {
        await page.close();
      }
    } }));

    await context.close();
  }));
} finally {
  await browser.close();
}

if (gatesPromise) await gatesPromise;
const report = {
  checkedAt: new Date().toISOString(),
  base,
  viewports: viewports.map(({ name, width, height }) => ({ name, width, height })),
  pagesChecked: results.length,
  pages: results,
  failures,
  warnings
};
await writeFile("nepsis-watchdog-report.json", JSON.stringify(report, null, 2), "utf8");

if (process.env.GITHUB_ACTIONS) for (const f of failures) console.log(`::error title=Watchdog route::${f}`);
console.log("NEPSIS RESPONSIVE HEALTH REPORT");
console.log(JSON.stringify(report, null, 2));

const isLocalCheck = /^(127\.0\.0\.1|localhost)$/.test(new URL(base).hostname);
if (failures.length && !process.env.NEPSIS_WATCHDOG_RETRIED && !isLocalCheck) {
  // On push this check can race the GitHub Pages deploy and inspect a
  // half-updated site. Wait for the deploy to settle and retry once;
  // only a second failure counts as unhealthy. A local PR check serves
  // the exact tree, so retrying there only burns the job timeout.
  console.error("Site watchdog first pass FAILED with " + failures.length + " problem(s); retrying once in 60s.");
  await new Promise(resolve => setTimeout(resolve, 60000));
  const retryCode = await new Promise(resolve => {
    const child = execFile(process.execPath, [process.argv[1]], {
      // Guardrails already ran green before this pass; do not rerun them.
      env: { ...process.env, NEPSIS_WATCHDOG_RETRIED: "1", NEPSIS_GUARDRAILS_DONE: "1" }
    }, error => resolve(error ? (error.code ?? 1) : 0));
    child.stdout?.pipe(process.stdout);
    child.stderr?.pipe(process.stderr);
  });
  process.exitCode = retryCode;
} else if (failures.length) {
  console.error("Site watchdog FAILED with " + failures.length + " problem(s):");
  for (const failure of failures) console.error(" - " + failure);
  process.exitCode = 1;
} else {
  console.log("\nAll " + routes.length + " site pages passed desktop, 390px, and 320px browser health checks.");
}
if (warnings.length) console.warn(warnings.length + " external resource warning(s); not counted as failures.");
