/* Growth Experiment A v2 gate (v195 provisional): Home one primary
 * «Διάλεξε χρόνο και ξεκίνα» -> chooser 5/10/25/60, NONE preselected ->
 * duration tap starts timer immediately (no second Start, no 3 questions).
 * Plan stays quiet secondary. Practice quick durations on top.
 * Events consent-only, once per action, no PII. Mobile 390 + desktop
 * 1440, EL+EN, granted + denied. */
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = "http://nepsis.local";
const mime = {".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};
const failures = [];
const check = (n, ok, d="") => { console.log((ok?"PASS ":"FAIL ")+n+(d?" — "+d:"")); if(!ok) failures.push(n); };
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||undefined, args:["--no-sandbox"]});
async function run(vp, lang, consent){
  const ctx = await browser.newContext({viewport:{width:vp.width,height:vp.height}, isMobile:vp.isMobile, hasTouch:vp.hasTouch});
  await ctx.addInitScript(([l,c])=>{
    try{localStorage.setItem("nepsis-lang",l);localStorage.setItem("nepsis-analytics-consent-v1",c);localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){}
    window.__events=[]; window.addEventListener("nepsis:analytics",e=>window.__events.push(e.detail));
  }, [lang,consent]);
  const page = await ctx.newPage();
  await page.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.pathname.includes("/functions/v1/focus-timer")) {
      let mins=10; try{mins=JSON.parse(r.request().postData()||"{}").stage_minutes||10}catch(e){}
      return r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({ok:true,active:true,remaining_seconds:mins*60,session_id:"00000000-0000-4000-8000-000000000001",token:"growth-mock",state:"running"})});
    }
    if (u.origin !== base) return r.abort();
    let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    if (!path.extname(p) && fs.existsSync(path.join(repo, p + ".html"))) p += ".html"; // SEO extensionless URLs if (!path.extname(p) && fs.existsSync(path.join(repo,p+".html"))) p += ".html";
    const f = path.join(repo, p);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({status:200, contentType:mime[path.extname(f)]||"application/octet-stream", body:fs.readFileSync(f)});
    return r.fulfill({status:404, body:"nf"});
  });
  const tag = `${vp.name} ${lang} ${consent}`;
  await page.goto(`${base}/index.html`, {waitUntil:"load"}); await page.waitForTimeout(900);
  if (await page.locator("#welcomeSplash:visible").count()) { await page.click("#welcomeSplash"); await page.waitForTimeout(250); }
  const primary = await page.locator("#phoneDownLabel").innerText();
  check(`${tag} primary choose-time`, lang==="el" ? primary.includes("Βάλε το κινητό κάτω") : primary.includes("Put your phone down"), primary);
  check(`${tag} no second competing CTA`, await page.locator(".phone-down-direct").count()===0);
  check(`${tag} chooser hidden, none preselected`, await page.locator("#timeChooser").isHidden() &&
    await page.locator('.time-choice[aria-pressed="true"],.time-choice.active,.time-choice.is-selected').count()===0);
  await page.locator("#phoneDownBtn").click(); await page.waitForTimeout(500);
  const choices = await page.evaluate(()=>[...document.querySelectorAll(".time-choice")].map(a=>[a.dataset.minutes,a.getAttribute("href")]));
  check(`${tag} choices 5/10/25/45/60 growthStart extensionless`, JSON.stringify(choices)===JSON.stringify([["5","practice?growthStart=5#stage-5"],["10","practice?growthStart=10#stage-10"],["25","practice?growthStart=25#stage-25"],["45","practice?growthStart=45#stage-45"],["60","practice?growthStart=60#stage-60"]]), JSON.stringify(choices));
  for (const m of ["5","10","25","45","60"]) { const b=await page.locator(`.time-choice[data-minutes="${m}"]`).boundingBox(); check(`${tag} choice ${m} tap>=44`, !!b&&b.height>=44&&b.width>=44); }
  check(`${tag} overflow 0`, await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0);
  // reset -> chooser_closed, then reopen and tap 10' = timer starts, no 2nd step
  await page.locator("#phoneDownReset").click(); await page.waitForTimeout(300);
  await page.locator("#phoneDownBtn").click(); await page.waitForTimeout(400);
  await Promise.all([page.waitForURL(/practice(\.html)?\?growthStart=10/), page.locator('.time-choice[data-minutes="10"]').click()]);
  await page.waitForTimeout(2200);
  const st = await page.evaluate(()=>({
    url: location.pathname+location.search,
    time: document.querySelector("#stage-10 [data-time] .time-sr")?.textContent?.trim(),
    selected: document.querySelector("#stage-10")?.classList.contains("is-selected"),
    quick: [...document.querySelectorAll(".growth-quick__choice")].map(a=>a.dataset.minutes),
    quickTop: document.querySelector(".growth-quick")?.getBoundingClientRect().top+scrollY,
    customTop: document.getElementById("customStage")?.getBoundingClientRect().top+scrollY,
    events: window.__events||[],
    overflow: document.documentElement.scrollWidth-innerWidth
  }));
  check(`${tag} duration tap landed practice`, st.url.includes("growthStart=10"), st.url);
  check(`${tag} timer running immediately`, st.selected && !!st.time && st.time!=="10:00", JSON.stringify(st.time));
  check(`${tag} practice quick durations above plan`, JSON.stringify(st.quick)===JSON.stringify(["5","10","25","45","60"]) && st.quickTop<st.customTop, JSON.stringify(st.quick));
  check(`${tag} practice overflow 0`, st.overflow<=0, String(st.overflow));
  const names = st.events.map(e=>e.name);
  if (consent==="granted") {
    // home events were on previous page; practice timer_started must fire once
    check(`${tag} timer_started once`, names.filter(n=>n==="timer_started").length===1, names.join(","));
    check(`${tag} no PII props`, st.events.every(e=>Object.keys(e.properties).every(k=>["stage","duration","result","section","item_id","utm_source","utm_medium","utm_campaign"].includes(k))), JSON.stringify(st.events));
  } else {
    check(`${tag} denied = zero events`, st.events.length===0, names.join(","));
  }
  await ctx.close();
}
for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}])
  for (const lang of ["el","en"]) for (const consent of ["granted","denied"]) await run(vp, lang, consent);
await browser.close();
if (failures.length) { console.error("GROWTH-EXP-A RED: "+failures.join("; ")); process.exit(1); }
console.log("GROWTH-EXP-A GREEN");
