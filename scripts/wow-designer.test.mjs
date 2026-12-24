/* Wow designer gate (v198, Αλέξανδρος 2026-12-23): every button/control
 * round, no square/white box anywhere, ONE same Brandy-night background,
 * letters orange/caramel on red/brandy. All pages, mobile 390 + desktop
 * 1440, EL+EN. QR interior is the only light surface allowed (scanning). */
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = "http://nepsis.local";
const mime = {".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};
const PAGES = ["index.html","practice.html","coach.html","my-nepsis.html","premium.html","library.html","more.html","exams.html","break.html","community.html","focus-zone.html","focus-rooms.html","faq.html","how.html","about.html","contact.html","diary.html","reset.html","desktop.html","card.html","privacy.html","terms.html","community-rules.html","premium-success.html","tips/index.html","tips/phone-in-another-room.html","tips/active-recall.html","tips/sound-not-sight.html","tips/ai-in-studying.html","tips/check-the-source.html","tips/no-mobile-internet.html"];
const failures = [];
const check = (n, ok, d="") => { console.log((ok?"PASS ":"FAIL ")+n+(d?" — "+d:"")); if(!ok) failures.push(n); };
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||undefined, args:["--no-sandbox"]});
async function run(vp, lang){
  const ctx = await browser.newContext({viewport:{width:vp.width,height:vp.height}, isMobile:vp.isMobile, hasTouch:vp.hasTouch});
  await ctx.addInitScript((l)=>{
    try{localStorage.setItem("nepsis-lang",l);localStorage.setItem("nepsis-analytics-consent-v1","denied");localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){}
  }, lang);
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
  for (const p of PAGES) {
    await page.goto(`${base}/${p}`, {waitUntil:"load"}); await page.waitForTimeout(450);
    const r = await page.evaluate(() => {
      const rgb = s => { const m = s.match(/[\d.]+/g); return m ? m.slice(0,3).map(Number) : [0,0,0]; };
      const orange = c => { const [r,g,b] = rgb(c); return r > 200 && g > 90 && g < 215 && b < 175 && r > g && g > b; };
      const light = c => { const [r,g,b] = rgb(c); return r > 235 && g > 225 && b > 205; };
      const vis = el => { const s = getComputedStyle(el), b = el.getBoundingClientRect();
        return s.display !== "none" && s.visibility !== "hidden" && b.width > 0 && b.height > 0; };
      const square = [], white = [];
      document.querySelectorAll("button,input,select,textarea,[role='button']").forEach(el => {
        if (!vis(el)) return;
        const s = getComputedStyle(el), rad = parseFloat(s.borderTopLeftRadius) || 0;
        const h = el.getBoundingClientRect().height;
        if (rad < Math.min(20, h/2 - 1)) square.push((el.textContent||el.tagName).trim().slice(0,30)+":"+rad);
        if (light(s.backgroundColor)) white.push((el.textContent||el.tagName).trim().slice(0,30));
      });
      document.querySelectorAll(".np-newsletter-row").forEach(el => {
        if (vis(el) && light(getComputedStyle(el).backgroundColor)) white.push("newsletter-row");
      });
      const h1 = document.querySelector("h1");
      return {
        htmlBg: getComputedStyle(document.documentElement).backgroundColor,
        bodyColor: getComputedStyle(document.body).color,
        h1Color: h1 ? getComputedStyle(h1).color : null,
        bodyOrange: orange(getComputedStyle(document.body).color),
        h1Orange: h1 ? orange(getComputedStyle(h1).color) : true,
        square, white,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
      };
    });
    const tag = `${vp.name} ${lang} ${p}`;
    check(`${tag} same brandy bg`, r.htmlBg === "rgb(43, 13, 3)", r.htmlBg);
    check(`${tag} orange letters`, r.bodyOrange && r.h1Orange, `${r.bodyColor} / ${r.h1Color}`);
    check(`${tag} no square controls`, r.square.length === 0, r.square.join(","));
    check(`${tag} no white controls/rows`, r.white.length === 0, r.white.join(","));
    check(`${tag} overflow 0`, r.overflow <= 0, String(r.overflow));
  }
  await ctx.close();
}
await run({name:"mobile390",width:390,height:844,isMobile:true,hasTouch:true}, "el");
await run({name:"desktop1440",width:1440,height:900,isMobile:false,hasTouch:false}, "en");
await browser.close();
console.log(failures.length ? `WOW-DESIGNER RED ${failures.length}` : "WOW-DESIGNER GREEN");
process.exit(failures.length ? 1 : 0);
