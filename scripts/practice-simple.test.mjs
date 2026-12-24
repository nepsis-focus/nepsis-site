/* Practice simple v197 (Αλέξανδρος: όλο το site απλό, μία ενέργεια).
 * Locks: durations are the one start path (round, none preselected,
 * tap starts the timer immediately); plan/extras/intention closed
 * behind one quiet tap each with functions intact; no marketing hero,
 * discovery, calculator, compare or FAQ section on the page (one quiet
 * end row: FAQ + newsletter); overflow 0. Mobile 390 + desktop 1440,
 * EL + EN. Timer server is mocked — wiring only, nothing written. */
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = "http://nepsis.local";
const mime = {".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};
const failures = [];
const check = (n, ok, d="") => { console.log((ok?"PASS ":"FAIL ")+n+(d?" — "+d:"")); if(!ok) failures.push(n); };
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||undefined, args:["--no-sandbox"]});
async function run(vp, lang){
  const ctx = await browser.newContext({viewport:{width:vp.width,height:vp.height}, isMobile:vp.isMobile, hasTouch:vp.hasTouch});
  await ctx.addInitScript((l)=>{ try{localStorage.setItem("nepsis-lang",l);localStorage.setItem("nepsis-analytics-consent-v1","denied");localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){} }, lang);
  const page = await ctx.newPage();
  await page.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.pathname.includes("/functions/v1/focus-timer")) return r.fulfill({status:200, contentType:"application/json",
      body:JSON.stringify({ok:true, active:true, remaining_seconds:300, session_id:"00000000-0000-4000-8000-000000000001", token:"practice-simple-mock", state:"running"})});
    if (u.origin !== base) return r.abort();
    let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    if (!path.extname(p) && fs.existsSync(path.join(repo, p + ".html"))) p += ".html";
    const f = path.join(repo, p);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({status:200, contentType:mime[path.extname(f)]||"application/octet-stream", body:fs.readFileSync(f)});
    return r.fulfill({status:404, body:"nf"});
  });
  await page.goto(`${base}/practice.html`, {waitUntil:"load"}); await page.waitForTimeout(1400);
  const tag = `${vp.name} ${lang}`;
  const st = await page.evaluate(() => ({
    fillers: document.querySelectorAll("#globe,.home-discovery,#about,#how,#faq,#calcMin").length,
    closed: ["practicePlan","practiceExtras","practiceIntention"].map(id=>document.getElementById(id)?.open),
    hidden: ["practicePlan","practiceExtras","practiceIntention"].map(id => {
      const details = document.getElementById(id);
      return [...details.children].filter(child => child.tagName !== "SUMMARY").every(child => !child.checkVisibility());
    }),
    choices: [...document.querySelectorAll(".growth-quick__choice")].map(e=>({m:e.dataset.minutes,h:Math.round(e.getBoundingClientRect().height),r:parseFloat(getComputedStyle(e).borderRadius),pre:e.classList.contains("active")||e.getAttribute("aria-pressed")==="true"})),
    primariesFirst: [...document.querySelectorAll("main .btn-primary")].filter(e=>e.checkVisibility()&&e.getBoundingClientRect().top<innerHeight).length,
    endLinks: [...document.querySelectorAll(".practice-end__link")].map(a=>a.getAttribute("href")),
    height: document.documentElement.scrollHeight,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    footer: document.querySelector("footer")?.innerText || ""
  }));
  check(`${tag} no marketing/discovery/calc/faq sections`, st.fillers === 0, JSON.stringify(st.fillers));
  check(`${tag} secondary sections closed`, st.closed.every(v=>v===false), JSON.stringify(st.closed));
  check(`${tag} collapsed content stays hidden`, st.hidden.every(Boolean), JSON.stringify(st.hidden));
  check(`${tag} durations round/none preselected/tap>=56`, st.choices.length===5 && st.choices.every(c=>!c.pre&&c.h>=56&&c.r>=28), JSON.stringify(st.choices));
  check(`${tag} no competing primary first screen`, st.primariesFirst === 0, String(st.primariesFirst));
  check(`${tag} one quiet end row`, st.endLinks.join() === "faq,#newsletter", st.endLinks.join());
  check(`${tag} overflow 0`, st.overflow <= 0, String(st.overflow));
  if (vp.isMobile) check(`${tag} near one screen`, st.height <= 1500, String(st.height));
  check(`${tag} footer v199`, /v199/.test(st.footer), st.footer.slice(-60));
  // Secondary functions still there behind their quiet taps.
  await page.locator("#practicePlanSummary").click(); await page.waitForTimeout(400);
  check(`${tag} plan wizard opens`, await page.locator("#flowReadyYes").isVisible());
  await page.evaluate(() => { document.getElementById("practiceExtras").open = true; document.getElementById("practiceIntention").open = true; });
  await page.waitForTimeout(500);
  const extras = await page.evaluate(() => ({
    breakLink: document.querySelector(".break-option a")?.checkVisibility() ?? false,
    challenge: document.getElementById("challenge")?.checkVisibility() ?? false,
    calendar: document.getElementById("calendar")?.checkVisibility() ?? false,
    quiz: document.getElementById("quiz")?.checkVisibility() ?? false,
    knowledge: document.getElementById("knowledge")?.checkVisibility() ?? false,
    music: document.querySelectorAll("#musicPicks button").length,
    progress: (document.getElementById("progress")?.innerText || "").trim().length,
    intentionOpen: document.getElementById("practiceIntention")?.open ?? false,
    dailyCard: !!document.getElementById("dailyCard"),
    voice: document.getElementById("voiceIntentionEntry")?.checkVisibility() ?? false
  }));
  check(`${tag} extras functions intact`, extras.breakLink && extras.challenge && extras.calendar && extras.quiz && extras.knowledge && extras.music===4 && extras.progress>10 && extras.intentionOpen && extras.dailyCard && extras.voice, JSON.stringify(extras));
  await page.evaluate(() => { for (const id of ["practicePlan","practiceExtras","practiceIntention"]) document.getElementById(id).open = false; });
  await page.waitForTimeout(300);
  await page.evaluate(() => { location.hash = "#challenge"; });
  await page.waitForTimeout(120);
  check(`${tag} challenge deep link opens extras`, await page.locator("#challenge").isVisible());
  await page.evaluate(() => { location.hash = "#voiceIntentionEntry"; });
  await page.waitForTimeout(120);
  check(`${tag} intention deep link opens intention`, await page.locator("#voiceIntentionEntry").isVisible());
  await page.evaluate(() => { for (const id of ["practicePlan","practiceExtras","practiceIntention"]) document.getElementById(id).open = false; });
  // Tap a duration: timer starts immediately, no second Start.
  await page.locator('.growth-quick__choice[data-minutes="5"]').click();
  await page.waitForTimeout(1800);
  const timer = await page.evaluate(() => {
    const card = document.getElementById("stage-5");
    return { visible: !!card && card.checkVisibility(), label: card?.querySelector("[data-start]")?.textContent || "",
             time: card?.querySelector("[data-time]")?.textContent || "" };
  });
  check(`${tag} tap duration starts timer (pause offered)`, timer.visible && /Παύση|Pause/.test(timer.label), JSON.stringify(timer));
  // Pause, then resume.
  await page.locator('#stage-5 [data-start]').click(); await page.waitForTimeout(900);
  const paused = await page.locator('#stage-5 [data-start]').textContent();
  check(`${tag} pause works`, /Συνέχεια|Resume/.test(paused||""), paused||"");
  await page.locator('#stage-5 [data-start]').click(); await page.waitForTimeout(900);
  const resumed = await page.locator('#stage-5 [data-start]').textContent();
  check(`${tag} resume works`, /Παύση|Pause/.test(resumed||""), resumed||"");
  await ctx.close();
}
for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}])
  for (const lang of ["el","en"]) await run(vp, lang);
await browser.close();
if (failures.length) { console.error("PRACTICE-SIMPLE RED: "+failures.join("; ")); process.exit(1); }
console.log("PRACTICE-SIMPLE GREEN");
