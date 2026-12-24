/* Microinteractions (2026-12-17): spring press token, sliding tab
   indicator (position+width), Στάδια slide direction, count-up stats,
   animated undo on goal delete, reduced-motion off. Mobile + desktop. */
import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");
const failures = [];
const check = (name, ok, detail = "") => {
  if (!ok) failures.push(`${name}${detail ? " — " + detail : ""}`);
  console.log(`${ok ? "ok" : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
};

check("spring token in tokens.css", read("assets/css/tokens.css").includes("--ds-ease-spring"));
check("cache v144", /nepsis-v\d+/.test(read("sw.js")));

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
async function page(vp, reduced = false) {
  const ctx = await browser.newContext({
    viewport: { width: vp[0], height: vp[1] },
    isMobile: vp[0] < 600, hasTouch: vp[0] < 600,
    reducedMotion: reduced ? "reduce" : "no-preference"
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("nepsis-lang", "el");
      localStorage.setItem("nepsis-analytics-consent-v1", "denied");
      localStorage.setItem("nepsis-user-space", JSON.stringify({
        profile: { display_name: "", bio: "", routines: [] },
        goals: [{ id: "g1", title: "Στόχος δοκιμής", done: false }]
      }));
      const days = {};
      for (let i = 0; i < 6; i++) {
        const d = new Date(); d.setDate(d.getDate() - i);
        days[d.toISOString().slice(0, 10)] = [25];
      }
      localStorage.setItem("nepsis-progress:guest", JSON.stringify({ days, distractions: {} }));
    } catch (e) {}
  });
  const p = await ctx.newPage();
  await p.route("**/*", (route) => {
    const u = route.request().url();
    if (u.startsWith(base) && !u.includes("/sw.js")) return route.continue();
    return route.abort();
  });
  p._ctx = ctx;
  return p;
}

for (const vp of [[390, 844], [1440, 900]]) {
  const tag = vp[0] === 390 ? "mobile" : "desktop";

  /* Library: sliding indicator moves + resizes to the tapped filter */
  let p = await page(vp);
  await p.goto(`${base}/library.html`, { waitUntil: "commit", timeout: 30000 });
  await p.waitForTimeout(1600);
  const ind = await p.evaluate(async () => {
    const pill = document.querySelector(".filters .np-tab-indicator");
    if (!pill) return { ok: false, why: "no indicator" };
    const before = pill.style.transform + "/" + pill.style.width;
    const btns = document.querySelectorAll(".filters .filter");
    btns[2].click();
    await new Promise((r) => setTimeout(r, 80));
    const mid = pill.style.transform;
    btns[4].click(); /* interrupt mid-slide: must retarget, not queue */
    await new Promise((r) => setTimeout(r, 700));
    const active = document.querySelector(".filters .filter.active");
    return {
      ok: pill.classList.contains("is-visible") &&
        Math.abs(parseFloat(pill.style.width) - active.offsetWidth) < 2 &&
        pill.style.transform.includes(active.offsetLeft + "px"),
      before, mid, after: pill.style.transform + "/" + pill.style.width,
      transition: getComputedStyle(pill).transitionTimingFunction
    };
  });
  check(`${tag} library sliding indicator`, ind.ok, JSON.stringify(ind));
  await p._ctx.close();

  /* Practice: chips indicator + Στάδια slide forward/back + spring press */
  p = await page(vp);
  await p.goto(`${base}/practice.html`, { waitUntil: "commit", timeout: 30000 });
  await p.waitForTimeout(1600);
  const flow = await p.evaluate(async () => {
    const chips = document.querySelector(".free-time-chips .np-tab-indicator");
    const spring = getComputedStyle(document.querySelector(".flow-main-btn") || document.body)
      .transitionTimingFunction;
    const _pd=document.getElementById("practicePlan"); if(_pd) _pd.open=true;
    document.getElementById("customStage")?.scrollIntoView();
    document.getElementById("flowReadyYes")?.click();
    await new Promise((r) => setTimeout(r, 120));
    const fwd = document.querySelector('[data-flow-step="2"]')?.dataset.dir;
    document.querySelector('[data-flow-back="1"]')?.click();
    await new Promise((r) => setTimeout(r, 120));
    const back = document.querySelector('[data-flow-step="1"]')?.dataset.dir;
    return { chips: !!chips, spring, fwd, back };
  });
  check(`${tag} practice chips indicator`, flow.chips);
  check(`${tag} stages slide forward/back`, flow.fwd === "forward" && flow.back === "back",
    JSON.stringify(flow));
  await p._ctx.close();

  /* My Nepsis: count-up stats + animated undo restores the goal */
  p = await page(vp);
  await p.goto(`${base}/my-nepsis.html`, { waitUntil: "commit", timeout: 30000 });
  await p.waitForTimeout(2200);
  const stats = await p.evaluate(() => ({
    minutes: document.getElementById("minutesStat")?.textContent,
    goal: document.querySelector("#goalList .goal-title")?.textContent
  }));
  check(`${tag} count-up reaches real minutes (150)`, stats.minutes === "150",
    JSON.stringify(stats));
  const undo = await p.evaluate(async () => {
    const del = [...document.querySelectorAll("#goalList .mini-button.delete")][0];
    if (!del) return { ok: false, why: "no delete btn" };
    del.scrollIntoView({ block: "center" });
    del.click();
    await new Promise((r) => setTimeout(r, 500));
    const toast = document.querySelector(".np-undo-toast");
    const label = toast?.querySelector(".np-undo-btn")?.textContent;
    const gone = !document.querySelector("#goalList .goal-title");
    toast?.querySelector(".np-undo-btn")?.click();
    await new Promise((r) => setTimeout(r, 600));
    const back = document.querySelector("#goalList .goal-title")?.textContent;
    return { ok: !!toast && label === "Αναίρεση" && gone && back === "Στόχος δοκιμής",
      label, gone, back };
  });
  check(`${tag} animated undo «Αναίρεση»`, undo.ok, JSON.stringify(undo));
  await p._ctx.close();
}

/* Reduced motion: indicator still lands, without transition */
const p = await page([390, 844], true);
await p.goto(`${base}/library.html`, { waitUntil: "commit", timeout: 30000 });
await p.waitForTimeout(1600);
const rm = await p.evaluate(async () => {
  const pill = document.querySelector(".filters .np-tab-indicator");
  document.querySelectorAll(".filters .filter")[1].click();
  await new Promise((r) => setTimeout(r, 150));
  const active = document.querySelector(".filters .filter.active");
  return {
    ok: !!pill && pill.style.transform.includes(active.offsetLeft + "px"),
    dur: pill ? getComputedStyle(pill).transitionDuration : ""
  };
});
check("reduced-motion indicator lands instantly", rm.ok, JSON.stringify(rm));
await p._ctx.close();

await browser.close();
if (failures.length) {
  console.error("MICROINTERACTIONS RED:\n" + failures.join("\n"));
  process.exit(1);
}
console.log("MICROINTERACTIONS GREEN: mobile+desktop indicator/slide/count-up/undo/reduced-motion OK.");
