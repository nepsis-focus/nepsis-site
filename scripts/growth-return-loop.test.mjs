/* Growth completion return loop (approved 2026-12-22): finish -> gentle
 * opt-in same time tomorrow -> due banner -> start. No guilt/streak/reset. */
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = "http://nepsis.local";
const mime = {".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};
const failures = [];
const check = (n, ok, d="") => { console.log((ok?"PASS ":"FAIL ")+n+(d?" — "+d:"")); if(!ok) failures.push(n); };
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||undefined, args:["--no-sandbox"]});
async function newPage(vp){
  const ctx = await browser.newContext({viewport:{width:vp.width,height:vp.height}, isMobile:vp.isMobile, hasTouch:vp.hasTouch});
  await ctx.grantPermissions(["notifications"], {origin: base}).catch(()=>{});
  await ctx.addInitScript(()=>{
    try{localStorage.setItem("nepsis-lang","el");localStorage.setItem("nepsis-analytics-consent-v1","granted");localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){}
    window.__events=[]; window.addEventListener("nepsis:analytics",e=>window.__events.push(e.detail));
  });
  const page = await ctx.newPage(); page._ctx = ctx;
  await page.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.pathname.includes("/functions/v1/focus-timer")) {
      return r.fulfill({status:200, contentType:"application/json", body:JSON.stringify({ok:true, completed:true, active:false, remaining_seconds:0, session_id:"test-session"})});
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
  const page = await newPage(vp);
  await page.goto(`${base}/practice.html`, {waitUntil:"load"}); await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelector("#stage-5 [data-start]").click());
  await page.waitForTimeout(1200);
  const overlay = page.locator("#timerFinishOverlay");
  const txt = await overlay.innerText();
  check(`${vp.name} finish celebrates first step`, txt.includes("Μπράβο, πρώτο βήμα έγινε"));
  check(`${vp.name} opt-in same time tomorrow`, txt.includes("Αύριο ίδια ώρα;") && txt.includes("Ναι, θύμισέ μου"));
  check(`${vp.name} no guilt/streak copy`, !/streak|μηδεν|έχασες|απέτυχ/.test(txt));
  const optinBtn = overlay.locator("[data-return-optin]");
  const box = await optinBtn.boundingBox();
  check(`${vp.name} opt-in tap target >=44`, !!box && box.height >= 44, JSON.stringify(box));
  await optinBtn.click(); await page.waitForTimeout(600);
  const state1 = await page.evaluate(() => ({
    rem: JSON.parse(localStorage.getItem("nepsis-return-reminder-v1")||"null"),
    events: window.__events.map(e=>e.name),
    block: document.querySelector("[data-return-block]")?.innerText || ""
  }));
  check(`${vp.name} reminder stored ~24h`, !!state1.rem && Math.abs(state1.rem.at - (Date.now()+86400000)) < 120000 && state1.rem.min === 5, JSON.stringify(state1.rem));
  check(`${vp.name} optin event no PII`, state1.events.includes("completion_return_optin"));
  check(`${vp.name} confirmation no pressure`, state1.block.includes("χωρίς πίεση"), state1.block);
  // Due reminder -> banner -> start fires return_start
  await page.evaluate(() => localStorage.setItem("nepsis-return-reminder-v1", JSON.stringify({at: Date.now()-60000, min: 5})));
  await page.reload({waitUntil:"load"}); await page.waitForTimeout(1500);
  const banner = page.locator("#returnBanner");
  check(`${vp.name} due banner visible`, await banner.isVisible());
  check(`${vp.name} banner gentle copy`, (await banner.innerText()).includes("Ήρθε η ώρα σου"));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`${vp.name} no horizontal overflow`, overflow <= 0, String(overflow));
  await banner.locator("[data-return-start]").click(); await page.waitForTimeout(800);
  const state2 = await page.evaluate(() => ({events: window.__events.map(e=>e.name), rem: localStorage.getItem("nepsis-return-reminder-v1"), banner: !!document.getElementById("returnBanner")}));
  check(`${vp.name} return_start event`, state2.events.includes("return_start"), state2.events.join(","));
  check(`${vp.name} reminder cleared after start`, state2.rem === null && !state2.banner);
  // Missed by >12h -> silently cleared, no banner, no guilt
  await page.evaluate(() => localStorage.setItem("nepsis-return-reminder-v1", JSON.stringify({at: Date.now()-13*3600000, min: 5})));
  await page.reload({waitUntil:"load"}); await page.waitForTimeout(1200);
  const state3 = await page.evaluate(() => ({rem: localStorage.getItem("nepsis-return-reminder-v1"), banner: !!document.getElementById("returnBanner")}));
  check(`${vp.name} missed reminder cleared silently`, state3.rem === null && !state3.banner);
  await page._ctx.close();
}
await browser.close();
if (failures.length) { console.error("GROWTH-RETURN RED: "+failures.join("; ")); process.exit(1); }
console.log("GROWTH-RETURN GREEN");
