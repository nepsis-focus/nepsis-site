/* No white boxes, no square frames (Alexandros 2026-12-19).
 * Library «Δοκίμασέ το» white boxes with invisible text + square timer
 * panel with a line around it. Scans main pages mobile+desktop for
 * visible light surfaces (caramel brand buttons/tags and QR tiles are
 * the only allowed light surfaces) and checks the timer panel is
 * rounded with no folder line and the stages heading fully visible. */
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
  await ctx.addInitScript(()=>{try{localStorage.setItem("nepsis-lang","el");localStorage.setItem("nepsis-analytics-consent-v1","denied");localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){}});
  const page = await ctx.newPage(); page._ctx = ctx;
  await page.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.pathname.includes("/functions/v1/focus-timer")) {
      let body = {}; try { body = JSON.parse(r.request().postData()||"{}"); } catch(e){}
      return r.fulfill({status:200, contentType:"application/json", body:JSON.stringify({ok:true, completed:false, active:body.action!=="pause", remaining_seconds:65, session_id:"test-session"})});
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
const lightScan = () => {
  const lum = c => { const m=c.match(/[\d.]+/g); if(!m) return 0; const [r,g,b,a=1]=m.map(Number); if(a<0.5) return 0; const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
  const allowed = e => e.closest(".wc-qr,.fz-qr,.orb,.wp-room .orb") ||
    /rgb\(251, 186, 114\)|rgb\(240, 154, 74\)/.test(getComputedStyle(e).backgroundColor);
  const out=[];
  for (const e of document.querySelectorAll("main *")) {
    const r=e.getBoundingClientRect(); if(r.width<60||r.height<24) continue;
    const cs=getComputedStyle(e); if(cs.display==="none"||cs.visibility==="hidden"||parseFloat(cs.opacity)<0.5) continue;
    if (allowed(e)) continue;
    const lightBg = lum(cs.backgroundColor)>0.55;
    const lightGrad = cs.backgroundImage!=="none" && [...cs.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].some(m=>lum(m[0])>0.8);
    if(lightBg||lightGrad) out.push(`${e.tagName.toLowerCase()}.${String(e.className).split(/\s+/).join(".")} bg=${cs.backgroundColor}`);
  }
  return [...new Set(out)].slice(0,10);
};
const pages = ["index","practice","library","coach","my-nepsis","diary","break","community","faq","contact","exams","focus-zone","card","premium","desktop","reset","more","research","about","how"];
for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}]) {
  for (const p of pages) {
    const page = await newPage(vp);
    await page.goto(`${base}/${p}.html`, {waitUntil:"load"}); await page.waitForTimeout(1300);
    const hits = await page.evaluate(lightScan);
    check(`${vp.name} ${p} no white boxes`, hits.length===0, hits.join(" | "));
    const outlines = await page.evaluate(() => {
      // Alexandros 2026-12-22: «πολλά σύνορα/κουτάκια» — NO decorative border
      // on ANY visible element (the old card/eyebrow-only selector missed
      // pills, filters, list items, sections: 676 bordered elements).
      const out=[];
      for(const e of document.querySelectorAll("main *, header *, footer *")){
        if(e.closest("svg") || e.classList.contains("nepsis-oauth-spinner")) continue;
        const r=e.getBoundingClientRect(); if(r.width<40||r.height<16) continue;
        const cs=getComputedStyle(e); if(cs.display==="none"||cs.visibility==="hidden"||parseFloat(cs.opacity)<0.5) continue;
        const bw=Math.max(...[cs.borderTopWidth,cs.borderRightWidth,cs.borderBottomWidth,cs.borderLeftWidth].map(parseFloat));
        const alpha=parseFloat((cs.borderTopColor.match(/[\d.]+/g)||[])[3]??1);
        if(bw>0&&alpha>0.05) out.push(`${e.tagName.toLowerCase()}.${String(e.className).split(/\s+/).join(".")}`);
      }
      return [...new Set(out)].slice(0,8);
    });
    check(`${vp.name} ${p} no outline frames`, outlines.length===0, outlines.join(" | "));
    if (p !== "index") {
      const back = await page.evaluate(() => {
        const b = document.querySelector("[data-nepsis-back]");
        if (!b) return null;
        const r = b.getBoundingClientRect();
        return { visible: getComputedStyle(b).display !== "none" && r.width >= 44 && r.height >= 44, href: b.getAttribute("href") };
      });
      check(`${vp.name} ${p} back arrow visible`, !!back && back.visible, JSON.stringify(back));
    }
    await page._ctx.close();
  }
  // Timer panel: start a session, panel rounded, no folder line, heading visible
  const page = await newPage(vp);
  await page.goto(`${base}/practice.html`, {waitUntil:"load"}); await page.waitForTimeout(1600);
  const headOp = await page.evaluate(()=>{const h=document.querySelector("#stages .head h1");let op=1;for(let a=h;a;a=a.parentElement)op*=parseFloat(getComputedStyle(a).opacity||1);return op;});
  check(`${vp.name} stages heading fully visible`, headOp>0.95, String(headOp));
  await page.locator("#practicePlanSummary").click(); await page.waitForTimeout(300);
  await page.locator("#flowReadyYes").click(); await page.waitForTimeout(600);
  await page.locator("#flowToRatio").click(); await page.waitForTimeout(600);
  await page.locator("#flowToConfirm").click(); await page.waitForTimeout(600);
  await page.locator("#customStart").scrollIntoViewIfNeeded(); await page.locator("#customStart").click(); await page.waitForTimeout(1600);
  const panel = await page.evaluate(()=>{
    const s=document.querySelector("#stageGrid > .stage.is-running")||document.querySelector("#stageGrid > .stage");
    if(!s) return null; const cs=getComputedStyle(s);
    const tab=document.querySelector(".stage-folder-tab");
    return {radius:parseFloat(cs.borderTopLeftRadius), tab:tab?getComputedStyle(tab).display:"none", w:s.getBoundingClientRect().width};
  });
  check(`${vp.name} timer panel rounded, no square frame/line`, !!panel && panel.radius>=28 && panel.tab==="none", JSON.stringify(panel));
  await page._ctx.close();
}
await browser.close();
if (failures.length) { console.error("NO-WHITE-BOXES RED: "+failures.join("; ")); process.exit(1); }
console.log("NO-WHITE-BOXES GREEN");
