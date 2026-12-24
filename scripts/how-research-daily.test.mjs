/* Daily pair 5 gate (2026-12-22): How/About + Research.
 * Regressions: hero permanently blurred, step cards/sections invisible
 * (reveal trap, huge gap), no main action on first screen, pale final
 * CTA; Research different width/footer, clipped mail link, no Terms,
 * no start CTA (dead end); white language menu with clipped labels,
 * transparent stats dialog with near-invisible dismiss. */
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = "http://nepsis.local";
const shots = process.env.SHOTS_DIR || "";
const mime = {".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};
const failures = [];
const check = (n, ok, d="") => { console.log((ok?"PASS ":"FAIL ")+n+(d?" — "+d:"")); if(!ok) failures.push(n); };
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||undefined, args:["--no-sandbox"]});
async function newPage(vp, consent){
  const ctx = await browser.newContext({viewport:{width:vp.width,height:vp.height}, isMobile:vp.isMobile, hasTouch:vp.hasTouch});
  await ctx.addInitScript(c=>{try{localStorage.setItem("nepsis-lang","el");if(c)localStorage.setItem("nepsis-analytics-consent-v1","denied");localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){}}, consent);
  const page = await ctx.newPage(); page._ctx = ctx; page._errors = [];
  page.on("pageerror", e => page._errors.push(String(e).slice(0,200)));
  await ctx.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.origin !== base) return r.abort();
    let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    if (!path.extname(p) && fs.existsSync(path.join(repo, p + ".html"))) p += ".html"; // SEO extensionless URLs
    const f = path.join(repo, p);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({status:200, contentType:mime[path.extname(f)]||"application/octet-stream", body:fs.readFileSync(f)});
    return r.fulfill({status:404, body:"nf"});
  });
  return page;
}
const visScan = () => {
  const out = [];
  for (const e of document.querySelectorAll("main section, main .info-card, main .research-panel, main .cta")) {
    const r = e.getBoundingClientRect(); if (r.height < 20) continue;
    const cs = getComputedStyle(e);
    if (parseFloat(cs.opacity) < 0.95 || /blur\((?!0)/.test(cs.filter)) out.push(`${e.className} op=${cs.opacity} f=${cs.filter}`);
  }
  const h1 = document.querySelector("h1"); const hcs = h1 && getComputedStyle(h1);
  return { hidden: out.slice(0,6), h1op: hcs && hcs.opacity, h1filter: hcs && hcs.filter,
    overflowX: document.documentElement.scrollWidth - innerWidth };
};
for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}]) {
  for (const name of ["how","about","research"]) {
    const page = await newPage(vp, true);
    await page.goto(`${base}/${name}.html`, {waitUntil:"load"}); await page.waitForTimeout(1200);
    const top = await page.evaluate(visScan);
    const cta = await page.evaluate(() => {
      const a = document.querySelector("main .daily-hero-cta");
      if (!a) return null; const r = a.getBoundingClientRect();
      return { text:a.textContent.trim(), href:a.getAttribute("href"), top:Math.round(r.top), h:Math.round(r.height), vh:innerHeight };
    });
    check(`${vp.name} ${name} hero CTA first screen`, !!cta && cta.top < cta.vh && cta.h >= 48, JSON.stringify(cta));
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(900);
    const bottom = await page.evaluate(visScan);
    check(`${vp.name} ${name} content visible no blur`, !top.hidden.length && !bottom.hidden.length && top.h1op==="1" && !/blur\((?!0)/.test(top.h1filter||""), JSON.stringify({top,bottom}));
    check(`${vp.name} ${name} no overflowX`, bottom.overflowX <= 0, String(bottom.overflowX));
    const foot = await page.evaluate(() => [...document.querySelectorAll("footer a")].map(a=>a.getAttribute("href")));
    check(`${vp.name} ${name} footer privacy+terms`, foot.some(h=>/(^|\/)privacy$/.test(h)) && foot.some(h=>/(^|\/)terms$/.test(h)), foot.join(","));
    if (name === "research") {
      const end = await page.evaluate(() => {
        const a = document.querySelector("main .daily-final-cta");
        const mail = [...document.querySelectorAll("footer a")].find(x=>/Κάτι δεν/.test(x.textContent));
        const mr = mail && mail.getBoundingClientRect();
        return { cta: a && a.textContent.trim(), mailRight: mr && Math.round(mr.right), vw: innerWidth };
      });
      check(`${vp.name} research final CTA + mail not clipped`, !!end.cta && end.mailRight <= end.vw, JSON.stringify(end));
    }
    if (shots) {
      await page.evaluate(() => scrollTo(0,0)); await page.waitForTimeout(300);
      await page.screenshot({path:`${shots}/${name}-${vp.name}-top.png`});
      await page.screenshot({path:`${shots}/${name}-${vp.name}-full.png`, fullPage:true});
    }
    check(`${vp.name} ${name} no page errors`, page._errors.length===0, page._errors.join(" | "));
    await page._ctx.close();
  }
  /* common: language menu + stats dialog */
  const page = await newPage(vp, false);
  await page.goto(`${base}/how.html`, {waitUntil:"load"}); await page.waitForTimeout(1500);
  const dlg = await page.evaluate(() => {
    const p = document.querySelector(".nepsis-consent-panel"); if (!p) return null;
    const cs = getComputedStyle(p);
    const btns = [...p.querySelectorAll("button")].map(b=>({t:b.textContent.trim(), c:getComputedStyle(b).color, bg:getComputedStyle(b).backgroundColor}));
    return { bg: cs.backgroundColor, bgImg: cs.backgroundImage, btns };
  });
  const lum = c => { const m=String(c).match(/[\d.]+/g); if(!m) return 0; const [r,g,b,a=1]=m.map(Number); if(a<0.85) return -1; const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
  check(`${vp.name} stats dialog opaque dark`, !!dlg && ((lum(dlg.bg)>=0&&lum(dlg.bg)<0.2)||/rgba\(87, 31, 10/.test(dlg.bgImg||"")) && dlg.btns.some(b=>b.t==="Απόρριψη"&&lum(b.c)>0.5), JSON.stringify(dlg));
  if (shots) await page.screenshot({path:`${shots}/consent-${vp.name}.png`});
  await page.evaluate(() => { const b=[...document.querySelectorAll("button")].find(x=>/Ελληνικά|ΕΛ/.test(x.textContent) && x.closest("header")); b && b.click(); });
  await page.waitForTimeout(700);
  const menu = await page.evaluate(() => {
    const els = [...document.querySelectorAll("body *")].filter(e=>/Português/.test(e.textContent||"") && e.children.length<3);
    const e = els[els.length-1]; if (!e) return null;
    let bg = ""; for (let a=e; a && !bg; a=a.parentElement) { const c=getComputedStyle(a).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)/.test(c)) bg=c; }
    const r = e.getBoundingClientRect();
    return { bg, right:Math.round(r.right), vw:innerWidth, text:e.textContent.trim().slice(0,40) };
  });
  check(`${vp.name} language menu dark, label fits`, !!menu && lum(menu.bg) >= 0 && lum(menu.bg) < 0.2 && menu.right <= menu.vw, JSON.stringify(menu));
  if (shots) await page.screenshot({path:`${shots}/langmenu-${vp.name}.png`});
  await page._ctx.close();
}
await browser.close();
console.log(failures.length ? `RED ${failures.length}: ${failures.join("; ")}` : "GREEN how-research daily gate");
process.exit(failures.length ? 1 : 0);
