/* Motion B «Κινητό κάτω» gate (v188): chips present -> tap hides them,
 * primary becomes 5-minute deep link, reset restores, direct start stays,
 * overflow 0. Mobile 390 + desktop 1440, EL + EN. */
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
  await ctx.addInitScript((l)=>{
    try{localStorage.setItem("nepsis-lang",l);localStorage.setItem("nepsis-analytics-consent-v1","granted");localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){}
  }, lang);
  const page = await ctx.newPage();
  await page.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.origin !== base) return r.abort();
    let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    const f = path.join(repo, p);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({status:200, contentType:mime[path.extname(f)]||"application/octet-stream", body:fs.readFileSync(f)});
    return r.fulfill({status:404, body:"nf"});
  });
  await page.goto(`${base}/index.html`, {waitUntil:"load"}); await page.waitForTimeout(1200);
  const tag = `${vp.name} ${lang}`;
  const chips = page.locator(".notif-chip");
  check(`${tag} 3 chips present`, await chips.count() === 3);
  const btn = page.locator("#phoneDownBtn");
  const box = await btn.boundingBox();
  check(`${tag} primary tap >=44`, !!box && box.height >= 44, JSON.stringify(box));
  if (vp.isMobile) check(`${tag} primary above fold`, !!box && box.y + box.height <= vp.height, JSON.stringify(box));
  check(`${tag} direct start quiet link`, await page.locator(".phone-down-direct").count() === 1);
  await btn.click(); await page.waitForTimeout(700);
  const state = await page.evaluate(() => ({
    down: document.querySelector("[data-motion-b]").classList.contains("is-down"),
    label: document.getElementById("phoneDownLabel").textContent,
    href: document.getElementById("phoneDownBtn").getAttribute("href"),
    chipOpacity: getComputedStyle(document.querySelector(".notif-chip")).opacity,
    ready: !document.getElementById("timerReady").hidden,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
  }));
  check(`${tag} chips leave on tap`, state.down && state.chipOpacity === "0", JSON.stringify(state));
  check(`${tag} primary becomes 5-min start`, /5/.test(state.label) && state.href.includes("start=5"), JSON.stringify(state));
  check(`${tag} timer ready chip shows`, state.ready);
  check(`${tag} no horizontal overflow`, state.overflow <= 0, String(state.overflow));
  await page.locator("#phoneDownReset").click(); await page.waitForTimeout(700);
  const back = await page.evaluate(() => ({
    down: document.querySelector("[data-motion-b]").classList.contains("is-down"),
    chipOpacity: getComputedStyle(document.querySelector(".notif-chip")).opacity
  }));
  check(`${tag} reset restores chips`, !back.down && back.chipOpacity === "1", JSON.stringify(back));
  await ctx.close();
}
for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}])
  for (const lang of ["el","en"]) await run(vp, lang);
await browser.close();
if (failures.length) { console.error("MOTION-PHONE-DOWN RED: "+failures.join("; ")); process.exit(1); }
console.log("MOTION-PHONE-DOWN GREEN");
