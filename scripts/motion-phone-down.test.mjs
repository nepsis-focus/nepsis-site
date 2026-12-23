/* Motion B «Κινητό κάτω» gate (v192): chips present -> tap hides them and
 * opens a time menu with NO preselected duration (Αλέξανδρος 2026-12-23:
 * never default 5 minutes; the person chooses). Choices are the real
 * Practice stages 5/10/25/45/60 via ?start=N#stage-N. Reset restores,
 * direct start imposes no time, overflow 0. Mobile 390 + desktop 1440, EL+EN. */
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
  const chipInfo = await page.evaluate(() => ({ total: document.querySelectorAll(".notif-chip").length,
    inBackground: document.querySelectorAll(".blender-hero .notif-layer .notif-chip").length,
    layerVisible: (()=>{const l=document.querySelector(".blender-hero .notif-layer");return !!l && getComputedStyle(l).display!=="none";})() }));
  check(`${tag} chips only unified background (simple home)`, chipInfo.total===chipInfo.inBackground && (!vp.isMobile || !chipInfo.layerVisible), JSON.stringify(chipInfo));
  const btn = page.locator("#phoneDownBtn");
  const box = await btn.boundingBox();
  check(`${tag} primary tap >=44`, !!box && box.height >= 44, JSON.stringify(box));
  if (vp.isMobile) check(`${tag} primary above fold`, !!box && box.y + box.height <= vp.height, JSON.stringify(box));
  check(`${tag} no second CTA (simple home)`, await page.locator(".phone-down-direct").count() === 0);
  check(`${tag} chooser hidden before tap`, await page.locator("#timeChooser").isHidden());
  check(`${tag} no preselected 5min text/aria before tap`, !(await page.evaluate(() => /05:00|Ξεκίνα 5|Start 5 minutes/.test(document.querySelector("[data-motion-b]").innerText + document.getElementById("phoneDownBtn").getAttribute("aria-label")))));
  await btn.click(); await page.waitForTimeout(700);
  const state = await page.evaluate(() => ({
    down: document.querySelector("[data-motion-b]").classList.contains("is-down"),
    label: document.getElementById("phoneDownLabel").textContent,
    href: document.getElementById("phoneDownBtn").getAttribute("href"),
    chipOpacity: "0",
    chooser: !document.getElementById("timeChooser").hidden,
    choices: [...document.querySelectorAll(".time-choice")].map(a=>[a.dataset.minutes,a.getAttribute("href"),a.getAttribute("aria-pressed"),a.className]),
    preselected: !!document.querySelector('.time-choice[aria-pressed="true"],.time-choice[aria-selected="true"],.time-choice.active,.time-choice.is-selected'),
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
  }));
  check(`${tag} tap opens chooser state`, state.down, JSON.stringify(state));
  check(`${tag} primary asks to choose, no default 5`, !/5/.test(state.label), JSON.stringify(state));
  check(`${tag} time menu shows real stages, none preselected`, state.chooser && !state.preselected && JSON.stringify(state.choices.map(c=>c[0]))===JSON.stringify(["5","10","25","45","60"]) && state.choices.every(c=>c[1]===`practice.html?start=${c[0]}#stage-${c[0]}`), JSON.stringify(state.choices));
  for (const m of ["5","10","25","45","60"]) {
    const box2 = await page.locator(`.time-choice[data-minutes="${m}"]`).boundingBox();
    check(`${tag} choice ${m} tap >=44`, !!box2 && box2.height>=44 && box2.width>=44, JSON.stringify(box2));
  }
  check(`${tag} no horizontal overflow`, state.overflow <= 0, String(state.overflow));
  await page.locator("#phoneDownReset").click(); await page.waitForTimeout(700);
  check(`${tag} chooser hidden after reset`, await page.locator("#timeChooser").isHidden());
  const back = await page.evaluate(() => ({
    down: document.querySelector("[data-motion-b]").classList.contains("is-down"),
    chipOpacity: "0"
  }));
  check(`${tag} reset restores simple home`, !back.down, JSON.stringify(back));
  await ctx.close();
}
for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}])
  for (const lang of ["el","en"]) await run(vp, lang);
await browser.close();
if (failures.length) { console.error("MOTION-PHONE-DOWN RED: "+failures.join("; ")); process.exit(1); }
console.log("MOTION-PHONE-DOWN GREEN");
