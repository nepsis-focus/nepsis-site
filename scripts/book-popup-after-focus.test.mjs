/* Book pop-up after focus (Alexandros 2026-12-23): no sale up front,
   sheet only after a finished stage + finish screen closed, max
   1/session + 1/week, quiet own-tap choice on Premium/Library. */
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = "http://nepsis.local";
const mime = {".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};
const failures = [];
const check = (n, ok, d="") => { console.log((ok?"PASS ":"FAIL ")+n+(d?" — "+d:"")); if(!ok) failures.push(n); };
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||undefined, args:["--no-sandbox"]});
async function newPage(vp, lang="el"){
  const ctx = await browser.newContext({viewport:{width:vp.width,height:vp.height}, isMobile:vp.isMobile, hasTouch:vp.hasTouch});
  await ctx.addInitScript((l)=>{
    try{localStorage.setItem("nepsis-lang",l);localStorage.setItem("nepsis-analytics-consent-v1","granted");localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){}
  }, lang);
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
  // Homepage: no book sale up front
  await page.goto(`${base}/index.html`, {waitUntil:"load"}); await page.waitForTimeout(1200);
  check(`${vp.name} no book popup on homepage`, await page.locator("#bookPopupSheet").count() === 0);
  // Practice: finish a stage -> finish screen first, sheet only after close
  await page.goto(`${base}/practice.html`, {waitUntil:"load"}); await page.waitForTimeout(1500);
  check(`${vp.name} no sheet before finish`, !(await page.locator("html.book-popup-open").count()));
  await page.evaluate(() => document.querySelector("#stage-5 [data-start]").click());
  await page.waitForTimeout(1500);
  const overlay = page.locator("#timerFinishOverlay");
  check(`${vp.name} finish screen first`, await overlay.isVisible());
  check(`${vp.name} sheet waits behind finish`, !(await page.locator("html.book-popup-open").count()));
  await overlay.locator("[data-finish-close]").click();
  // It opens after a quiet moment, on the next painted frame. A busy CI computer can paint that frame late.
  await page.waitForFunction(() => document.documentElement.classList.contains("book-popup-open"), null, {timeout:10000}).catch(() => {});
  await page.waitForTimeout(700);
  const sheet = page.locator("#bookPopupSheet");
  check(`${vp.name} sheet opens after finish closed`, await page.locator("html.book-popup-open").count() === 1 && await sheet.isVisible());
  const txt = await sheet.innerText();
  check(`${vp.name} prices 5 / 6,99`, txt.includes("€5/μήνα") && txt.includes("€6,99"), txt.slice(0,120));
  check(`${vp.name} weekly 15-20 pages`, txt.includes("15–20") && txt.includes("κάθε εβδομάδα"));
  const hrefs = await sheet.evaluate(el => [...el.querySelectorAll("a")].map(a => a.href));
  check(`${vp.name} whop links`, hrefs.some(h=>h.includes("nepsis-books")) && hrefs.some(h=>h==="https://whop.com/nepsis-focus"), hrefs.join(","));
  const box = await sheet.locator("[data-book-popup-plus]").boundingBox();
  check(`${vp.name} plus tap >=44`, !!box && box.height >= 44, JSON.stringify(box));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`${vp.name} no horizontal overflow`, overflow <= 0, String(overflow));
  // Esc closes; same session never again
  await page.keyboard.press("Escape"); await page.waitForTimeout(700);
  check(`${vp.name} Esc closes`, !(await page.locator("html.book-popup-open").count()));
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("nepsis:session-completed",{detail:{minutes:5}})));
  await page.waitForTimeout(2200);
  check(`${vp.name} max 1 per session`, !(await page.locator("html.book-popup-open").count()));
  // Quiet own-tap choice on Premium + Library
  for (const route of ["premium.html","library.html"]) {
    await page.goto(`${base}/${route}`, {waitUntil:"load"}); await page.waitForTimeout(1300);
    const quiet = page.locator("[data-book-popup-quiet]");
    check(`${vp.name} quiet choice ${route}`, await quiet.count() === 1);
    await quiet.scrollIntoViewIfNeeded(); await quiet.click(); await page.waitForTimeout(700);
    check(`${vp.name} quiet opens sheet ${route}`, await page.locator("html.book-popup-open").count() === 1);
    await page.mouse.click(5,5); await page.waitForTimeout(700);
    check(`${vp.name} scrim closes ${route}`, !(await page.locator("html.book-popup-open").count()));
  }
  await page._ctx.close();
}
// EN copy
{
  const page = await newPage({name:"mobile",width:390,height:844,isMobile:true,hasTouch:true}, "en");
  await page.goto(`${base}/premium.html`, {waitUntil:"load"}); await page.waitForTimeout(1300);
  await page.locator("[data-book-popup-quiet]").click(); await page.waitForTimeout(700);
  const txt = await page.locator("#bookPopupSheet").innerText();
  check("en prices/copy", txt.includes("€5/month") && txt.includes("€6.99") && txt.includes("every week"), txt.slice(0,120));
  await page._ctx.close();
}
await browser.close();
if (failures.length) { console.error("BOOK-POPUP-AFTER-FOCUS RED: "+failures.join("; ")); process.exit(1); }
console.log("BOOK-POPUP-AFTER-FOCUS GREEN");
