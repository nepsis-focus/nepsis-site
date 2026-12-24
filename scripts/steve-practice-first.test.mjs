/* Steve Schoger v184 gate — Practice (Εξάσκηση) function first.
 * Locks: timer/stages before Daily Card, intention and hero; the timer
 * flow visible in the first mobile viewport; exactly one dominant
 * primary (.btn-primary) in the first viewport; no horizontal overflow;
 * no border/outline frame on the timer card or Daily Card.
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
        .filter(e=>{const b=e.getBoundingClientRect(); return b.height>0 && b.top<innerHeight && b.bottom>0;})
        .map(e=>e.id||e.textContent.trim().slice(0,24));
      const borderOf = s => { const e=document.querySelector(s); if(!e) return "missing"; const cs=getComputedStyle(e);
        return [cs.borderTopWidth,cs.borderRightWidth,cs.borderBottomWidth,cs.borderLeftWidth,cs.outlineStyle].join("/"); };
      return {
        stages: top("#stages"), custom: top("#customStage"), flowYes: top("#flowReadyYes"),
        daily: top("#dailyCard"), vi: top(".vi-entry-section"), hero: top("#globe"),
        overflow: document.documentElement.scrollWidth - innerWidth,
        primaries, vh: innerHeight,
        customBorder: borderOf("#customStage"), dailyBorder: borderOf("#dailyCard .daily-card"),
        subPrimary: document.querySelector("#subBtn")?.classList.contains("btn-primary") ?? null,
        build: document.querySelector(".v11-build")?.textContent || null
      };
    });
    const tag = `practice ${vp.name} ${lang}`;
    check(`${tag}: timer/stages before Daily Card`, m.stages !== null && m.daily !== null && m.stages < m.daily, `stages=${m.stages} daily=${m.daily}`);
    check(`${tag}: timer/stages before intention`, m.vi !== null && m.stages < m.vi, `stages=${m.stages} vi=${m.vi}`);
    check(`${tag}: timer/stages before hero`, m.hero !== null && m.stages < m.hero, `stages=${m.stages} hero=${m.hero}`);
    check(`${tag}: timer flow in first viewport`, m.custom !== null && m.custom < m.vh && m.flowYes !== null && m.flowYes < m.vh, `custom=${m.custom} flowYes=${m.flowYes} vh=${m.vh}`);
    check(`${tag}: exactly one primary in first viewport`, m.primaries.length === 1 && m.primaries[0] === "flowReadyYes", JSON.stringify(m.primaries));
    check(`${tag}: hero start link is not primary`, m.subPrimary === false);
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
