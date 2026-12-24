/* Timer finish + break (Alexandros 2026-12-22): finishing a stage must show
 * a persistent finish/break screen, and a custom-plan break must never
 * auto-start the next block. */
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = "http://nepsis.local";
const mime = {".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};
const failures = [];
const check = (n, ok, d="") => { console.log((ok?"PASS ":"FAIL ")+n+(d?" — "+d:"")); if(!ok) failures.push(n); };
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||undefined, args:["--no-sandbox"]});
async function newPage(vp, timerBody){
  const ctx = await browser.newContext({viewport:{width:vp.width,height:vp.height}, isMobile:vp.isMobile, hasTouch:vp.hasTouch});
  await ctx.addInitScript(()=>{try{localStorage.setItem("nepsis-lang","el");localStorage.setItem("nepsis-analytics-consent-v1","denied");localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){}});
  const page = await ctx.newPage(); page._ctx = ctx;
  await page.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.pathname.includes("/functions/v1/focus-timer")) {
      return r.fulfill({status:200, contentType:"application/json", body:JSON.stringify(timerBody)});
    }
    if (u.origin !== base) return r.abort();
    let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    if (!path.extname(p) && fs.existsSync(path.join(repo, p + ".html"))) p += ".html"; // SEO extensionless URLs
    const f = path.join(repo, p);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({status:200, contentType:mime[path.extname(f)]||"application/octet-stream", body:fs.readFileSync(f)});
    return r.fulfill({status:404, body:"nf"});
  });
  return page;
}
for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}]) {
  // Standard stage finish -> persistent overlay with break choice
  const page = await newPage(vp, {ok:true, completed:true, active:false, remaining_seconds:0, session_id:"test-session"});
  await page.goto(`${base}/practice.html`, {waitUntil:"load"}); await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelector("#stage-5 [data-start]").click());
  await page.waitForTimeout(1200);
  const overlay = page.locator("#timerFinishOverlay");
  check(`${vp.name} finish overlay visible`, await overlay.isVisible());
  check(`${vp.name} finish says break`, (await overlay.innerText()).includes("διάλειμμα"));
  await overlay.locator("[data-finish-break]").click(); await page.waitForTimeout(400);
  check(`${vp.name} break countdown shown`, await overlay.locator("[data-break-count]").isVisible());
  await overlay.locator("[data-finish-close]").click(); await page.waitForTimeout(300);
  check(`${vp.name} overlay closes only by user`, !(await overlay.isVisible()));
  await page._ctx.close();
  // Custom break already over -> ready state, NO auto navigation/start
  const page2 = await newPage(vp, {ok:true, completed:false, active:true, remaining_seconds:3600, session_id:"test-session"});
  const until = Date.now() - 1000;
  await page2.goto(`${base}/practice.html?custom=1&customRemaining=60&customTotal=120&customBlock=60&customBreak=20&customBreakUntil=${until}#stage-60`, {waitUntil:"load"});
  await page2.waitForTimeout(2500);
  check(`${vp.name} custom break does not auto-navigate`, page2.url().includes("customBreakUntil"));
  const txt = await page2.locator("#customSessionOverlay").innerText().catch(()=> "");
  check(`${vp.name} custom break ready waits for tap`, txt.includes("Διάλειμμα τέλος") && txt.includes("επόμενο μπλοκ"), txt.slice(0,120));
  await page2._ctx.close();
  // Long custom timer: hours as hours (172:26 -> 2:52:26), no grey/white box
  const page3 = await newPage(vp, {ok:true, completed:false, active:true, remaining_seconds:10346, session_id:"test-session"});
  await page3.goto(`${base}/practice.html?custom=1&coachStart=180&customTotal=180&customBlock=180&customBreak=20&customRemaining=180#stage-180`, {waitUntil:"load"});
  await page3.waitForTimeout(2200);
  const long = await page3.evaluate(() => {
    const c = document.querySelector("#stage-180");
    if (!c) return null;
    const cs = getComputedStyle(c);
    return { time: c.querySelector("[data-time]").getAttribute("aria-label"),
             border: parseFloat(cs.borderTopWidth), bg: cs.backgroundColor };
  });
  check(`${vp.name} long timer shows hours`, !!long && /^2:52:\d\d$/.test(long.time), JSON.stringify(long));
  check(`${vp.name} custom stage no frame/grey box`, !!long && long.border === 0 && !/rgb\(2[0-9][0-9], 2[0-9][0-9], 2[0-9][0-9]\)/.test(long.bg), JSON.stringify(long));
  await page3._ctx.close();
}
await browser.close();
if (failures.length) { console.error("TIMER-FINISH RED: "+failures.join("; ")); process.exit(1); }
console.log("TIMER-FINISH GREEN");
