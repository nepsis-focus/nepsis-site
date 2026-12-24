/* Steve Schoger gate — Practice (Εξάσκηση) function first, v197 simple:
 * durations are the one start path in the first viewport, none preselected;
 * plan/extras/intention closed behind one quiet tap; no marketing hero;
 * no competing .btn-primary visible first; no overflow/frames.
 * Mobile 390 + desktop 1440, EL + EN. */
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = "http://nepsis.local";
const mime = {".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};
const failures = [];
const check = (n, ok, d="") => { console.log((ok?"PASS ":"FAIL ")+n+(d?" — "+d:"")); if(!ok) failures.push(n); };
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||undefined, args:["--no-sandbox"]});
for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}]) {
  for (const lang of ["el","en"]) {
    const ctx = await browser.newContext({viewport:{width:vp.width,height:vp.height}, isMobile:vp.isMobile, hasTouch:vp.hasTouch});
    await ctx.addInitScript(l=>{try{localStorage.setItem("nepsis-lang",l);localStorage.setItem("nepsis-analytics-consent-v1","denied");localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){}}, lang);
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
    await page.goto(base+"/practice.html", {waitUntil:"domcontentloaded", timeout:30000});
    await page.waitForTimeout(1600);
    const m = await page.evaluate(() => {
      const top = s => { const e=document.querySelector(s); if(!e) return null; const b=e.getBoundingClientRect(); return Math.round(b.top+scrollY); };
      const primaries = [...document.querySelectorAll(".btn-primary")]
        .filter(e=>{const b=e.getBoundingClientRect(); return e.checkVisibility() && b.height>0 && b.top<innerHeight && b.bottom>0;})
        .map(e=>e.id||e.textContent.trim().slice(0,24));
      const borderOf = s => { const e=document.querySelector(s); if(!e) return "missing"; const cs=getComputedStyle(e);
        return [cs.borderTopWidth,cs.borderRightWidth,cs.borderBottomWidth,cs.borderLeftWidth,cs.outlineStyle].join("/"); };
      return {
        stages: top("#stages"), growth: top(".growth-quick"), hero: top("#globe"),
        planOpen: document.getElementById("practicePlan")?.open ?? null,
        extrasOpen: document.getElementById("practiceExtras")?.open ?? null,
        intentionOpen: document.getElementById("practiceIntention")?.open ?? null,
        choices: [...document.querySelectorAll(".growth-quick__choice")].map(e=>({m:e.dataset.minutes,h:Math.round(e.getBoundingClientRect().height),pre:e.classList.contains("active")||e.getAttribute("aria-pressed")==="true",r:parseFloat(getComputedStyle(e).borderRadius)})),
        overflow: document.documentElement.scrollWidth - innerWidth,
        primaries, vh: innerHeight,
        customBorder: borderOf("#customStage"), dailyBorder: borderOf("#dailyCard .daily-card"),
        subPrimary: document.querySelector("#subBtn")?.classList.contains("btn-primary") ?? null,
        build: document.querySelector(".v11-build")?.textContent || null
      };
    });
    const tag = `practice ${vp.name} ${lang}`;
    check(`${tag}: durations in first viewport`, m.growth !== null && m.growth < m.vh, `growth=${m.growth} vh=${m.vh}`);
    check(`${tag}: no marketing hero`, m.hero === null, `hero=${m.hero}`);
    check(`${tag}: plan/extras/intention closed`, m.planOpen===false && m.extrasOpen===false && m.intentionOpen===false, JSON.stringify(m));
    check(`${tag}: 5 round durations, none preselected, tap>=56`, m.choices.length===5 && m.choices.every(c=>!c.pre && c.h>=56 && c.r>=28), JSON.stringify(m.choices));
    check(`${tag}: no competing primary in first viewport`, m.primaries.length === 0, JSON.stringify(m.primaries));
    check(`${tag}: no horizontal overflow`, m.overflow <= 0, `overflow=${m.overflow}`);
    check(`${tag}: no border/outline frame on timer/Daily cards`,
      /^(0px\/){4}none$/.test(m.customBorder) && /^(0px\/){4}none$/.test(m.dailyBorder),
      `custom=${m.customBorder} daily=${m.dailyBorder}`);
    await ctx.close();
  }
}
await browser.close();
if (failures.length) { console.error(`STEVE-PRACTICE-FIRST RED: ${failures.length} failure(s)`); process.exit(1); }
console.log("STEVE-PRACTICE-FIRST GREEN");
