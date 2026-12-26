/* Nepsis+ workbooks gate (22/12/2026): status card 3 states, 15 workbooks
   with progress, locked for free, CTA >=44px, overflow 0, prices unchanged. */
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = "http://nepsis.local";
const mime = {".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};
const failures = [];
const check = (n, ok, d="") => { console.log((ok?"PASS ":"FAIL ")+n+(d?" — "+d:"")); if(!ok) failures.push(n); };
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||undefined, args:["--no-sandbox"]});
for (const vp of [{name:"mobile",width:390,height:844},{name:"desktop",width:1440,height:900}]) {
  const ctx = await browser.newContext({viewport:{width:vp.width,height:vp.height}});
  await ctx.addInitScript(()=>{try{localStorage.setItem("nepsis-lang","el");localStorage.setItem("nepsis-analytics-consent-v1","denied");}catch(e){}});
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
  await page.goto(`${base}/premium.html#workbooks`, {waitUntil:"load"}); await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
  const r = await page.evaluate(() => ({
    card: !!document.getElementById("plusStatus"),
    tabs: document.querySelectorAll("[data-plus-state]").length,
    books: document.querySelectorAll(".wp-workbooks__list li").length,
    bars: document.querySelectorAll(".wb-bar").length,
    lockedBtns: [...document.querySelectorAll(".wb-btn")].filter(b=>b.disabled).length,
    overflow: document.documentElement.scrollWidth - innerWidth,
    ctaH: document.querySelector("[data-plus-cta]")?.getBoundingClientRect().height || 0,
    tabH: Math.min(...[...document.querySelectorAll("[data-plus-state]")].map(b=>b.getBoundingClientRect().height)),
    prices: document.body.innerText.includes("€6,99") && document.body.innerText.includes("€49,99") && !document.body.innerText.includes("€29,99"),
    title: document.querySelector("[data-plus-title]")?.textContent || ""
  }));
  check(`${vp.name} status card + 3 states`, r.card && r.tabs===3, JSON.stringify(r));
  check(`${vp.name} 15 workbooks + progress, locked free`, r.books===15 && r.bars===15 && r.lockedBtns===15);
  check(`${vp.name} overflow 0, CTA/tab >=44, prices same`, r.overflow<=0 && r.ctaH>=44 && r.tabH>=44 && r.prices);
  await page.click('[data-plus-state="active"]'); await page.waitForTimeout(300);
  const act = await page.evaluate(() => ({
    title: document.querySelector("[data-plus-title]").textContent,
    enabled: [...document.querySelectorAll(".wb-btn")].filter(b=>!b.disabled).length
  }));
  check(`${vp.name} active state unlocks`, act.title.includes("ενεργό") && act.enabled===15, JSON.stringify(act));
  await page.click(".wp-workbooks__list li .wb-btn"); await page.waitForTimeout(300);
  const pct = await page.evaluate(() => document.querySelector(".wb-pct").textContent);
  check(`${vp.name} progress marks 25%`, pct==="25%", pct);
  await page.click('[data-plus-state="other"]'); await page.waitForTimeout(300);
  const oth = await page.evaluate(() => document.querySelector("[data-plus-title]").textContent);
  check(`${vp.name} other-email state`, oth.includes("άλλο email"), oth);
  await ctx.close();
}
await browser.close();
if (failures.length) { console.log("PLUS-WORKBOOKS RED:", failures.join(", ")); process.exit(1); }
console.log("PLUS-WORKBOOKS GREEN");

