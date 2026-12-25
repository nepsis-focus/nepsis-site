/* Simple home v194 (Αλέξανδρος 2026-12-23): whole site simple, no fillers.
 * Home = ring + one sentence + one button; tap -> durations, none preselected.
 * No eyebrow/steps/icons/blender card/second CTA/price/social footer. */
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
  await ctx.addInitScript((l)=>{ try{localStorage.setItem("nepsis-lang",l);localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){} }, lang);
  const page = await ctx.newPage();
  await page.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.origin !== base) return r.abort();
    let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    if (!path.extname(p) && fs.existsSync(path.join(repo, p + ".html"))) p += ".html"; // SEO extensionless URLs
    const f = path.join(repo, p);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({status:200, contentType:mime[path.extname(f)]||"application/octet-stream", body:fs.readFileSync(f)});
    return r.fulfill({status:404, body:"nf"});
  });
  await page.goto(`${base}/index.html`, {waitUntil:"load"}); await page.waitForTimeout(1000);
  const tag = `${vp.name} ${lang}`;
  const st = await page.evaluate(() => ({
    fillers: document.querySelectorAll(".wh-eyebrow,.wh-steps,.blender-icons,.phone-down-direct,.footer-social,.wh-promise").length,
    ring: !!document.querySelector(".home-ring"),
    primary: document.querySelectorAll("#phoneDownBtn").length,
    chooserHidden: document.getElementById("timeChooser").hidden,
    footer: document.querySelector("footer").innerText,
    height: document.documentElement.scrollHeight,
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    h1: document.getElementById("heroTitle").innerText,
    lead: document.querySelector(".wh-lead").innerText,
    heroBg: getComputedStyle(document.querySelector(".wh-hero")).backgroundImage,
    values: (()=>{const v=document.querySelector(".home-values"); if(!v) return null; const r=v.getBoundingClientRect(); return {display:getComputedStyle(v).display, cx:Math.round(r.left+r.width/2), vw:innerWidth};})()
  }));
  check(`${tag} simple words v205`, /Πόση ώρα θες;|How long do you want\?/.test(st.h1) && /Πάτα ώρα|Tap a time/.test(st.lead), st.h1+" / "+st.lead);
  check(`${tag} sunset bg v205`, /radial-gradient/.test(st.heroBg), st.heroBg.slice(0,80));
  if (vp.isMobile) check(`${tag} no boxes mobile v205`, !!st.values && st.values.display==="none", JSON.stringify(st.values));
  else check(`${tag} boxes centred desktop v205`, !!st.values && st.values.display!=="none" && Math.abs(st.values.cx-st.values.vw/2)<=24, JSON.stringify(st.values));
  check(`${tag} no fillers (blender scene = unified bg only, v192 kept)`, st.fillers === 0, JSON.stringify(st));
  check(`${tag} ring + one primary + chooser hidden`, st.ring && st.primary === 1 && st.chooserHidden);
  check(`${tag} footer no price/social`, !/6,99|6\.99|Instagram|TikTok/.test(st.footer), st.footer);
  check(`${tag} overflow 0`, st.overflow <= 0, String(st.overflow));
  if (vp.isMobile) check(`${tag} near one screen`, st.height <= vp.height * 1.45, `${st.height}/${vp.height}`);
  await page.locator("#phoneDownBtn").click(); await page.waitForTimeout(500);
  const ch = await page.evaluate(() => [...document.querySelectorAll(".time-choice")].map(a=>({m:a.dataset.minutes,href:a.getAttribute("href"),r:getComputedStyle(a).borderRadius,pre:a.classList.contains("active")||a.getAttribute("aria-pressed")==="true"})));
  check(`${tag} durations none preselected, round`, ch.length===5 && ch.every(c=>!c.pre && parseFloat(c.r)>=30), JSON.stringify(ch));
  await page.locator(".np-menu-toggle").first().click(); await page.waitForTimeout(600);
  const menu = await page.evaluate(() => { const el=document.querySelector(".np-side.open"); if(!el) return null; const cs=getComputedStyle(el); const lab=el.querySelector(".wc-label"); const tile=el.querySelector(".wc-tile"); return {bg:cs.backgroundImage+" "+cs.backgroundColor, opacity:cs.opacity, label:lab?getComputedStyle(lab).color:"", tileR:tile?getComputedStyle(tile).borderRadius:"", w:el.getBoundingClientRect().width}; });
  check(`${tag} menu opaque brandy orange`, !!menu && menu.opacity==="1" && /rgb\(43, 13, 3\)|rgb\(58, 20, 4\)|rgb\(87, 31, 10\)/.test(menu.bg) && !/255, 255, 255/.test(menu.bg) && menu.label==="rgb(255, 208, 154)" && parseFloat(menu.tileR)>=20, JSON.stringify(menu));
  const mv2 = await page.evaluate(() => { const el=document.querySelector(".np-side.open"); const vis=(n)=>!!n && getComputedStyle(n).display!=="none" && n.getBoundingClientRect().height>0;
    return { links:[...el.querySelectorAll(".np-side__list .wc-app")].filter(vis).length,
      counts:[...el.querySelectorAll(".np-side__count")].map(n=>n.textContent.trim()+":"+vis(n)),
      hints:[...el.querySelectorAll(".np-side__hint")].filter(vis).length,
      labelPx:parseFloat(getComputedStyle(el.querySelector(".wc-label")).fontSize),
      rowH:el.querySelector(".wc-app").getBoundingClientRect().height }; });
  if (vp.isMobile) check(`${tag} menu v2 mobile all 16 open + categories`, mv2.links===16 && mv2.hints===3 && mv2.counts.join()==="5:true,7:true,4:true" && mv2.labelPx>=17 && mv2.rowH>=56, JSON.stringify(mv2));
  else check(`${tag} menu desktop unchanged hints hidden`, mv2.hints===0 && mv2.counts.every(c=>c.endsWith(":false")), JSON.stringify(mv2));
  await ctx.close();
}
for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}])
  for (const lang of ["el","en"]) await run(vp, lang);
await browser.close();
if (failures.length) { console.error("HOME-SIMPLE RED: "+failures.join("; ")); process.exit(1); }
console.log("HOME-SIMPLE GREEN");
