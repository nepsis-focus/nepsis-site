/* Analytics funnel consent gate (v194): hero intent + book pop-up value
 * events fire once per action only after consent, with allowlisted
 * properties and no PII. Mobile 390 + desktop 1440, EL+EN. */
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = "http://nepsis.local";
const mime = {".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};
const failures = [];
const check = (n, ok, d="") => { console.log((ok?"PASS ":"FAIL ")+n+(d?" — "+d:"")); if(!ok) failures.push(n); };

const analytics = fs.readFileSync(path.join(repo, "assets/js/analytics.js"), "utf8");
for (const event of ["hero_cta_clicked","book_popup_viewed","book_popup_clicked","book_popup_dismissed"])
  check(`allowlist ${event}`, analytics.includes(`"${event}"`));
check("property allowlist unchanged", analytics.includes('const ALLOWED_PROPERTIES = new Set(["stage","duration","result","section","item_id","utm_source","utm_medium","utm_campaign"]);'));
check("consent gate before events", analytics.includes('if(readConsent()!=="granted") return false;'));

const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||undefined, args:["--no-sandbox"]});
async function run(vp, lang, consent){
  const ctx = await browser.newContext({viewport:{width:vp.width,height:vp.height}, isMobile:vp.isMobile, hasTouch:vp.hasTouch});
  await ctx.addInitScript(({l,c})=>{
    try{localStorage.setItem("nepsis-lang",l);localStorage.setItem("nepsis-analytics-consent-v1",c);localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){}
  }, {l:lang,c:consent});
  const page = await ctx.newPage();
  await page.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.origin !== base) return r.abort();
    let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    const f = path.join(repo, p);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({status:200, contentType:mime[path.extname(f)]||"application/octet-stream", body:fs.readFileSync(f)});
    return r.fulfill({status:404, body:"nf"});
  });
  await page.goto(`${base}/index.html`, {waitUntil:"load"}); await page.waitForTimeout(900);
  await page.evaluate(()=>{
    window.__funnel=[];
    window.addEventListener("nepsis:analytics",e=>window.__funnel.push({name:e.detail.name,properties:e.detail.properties}));
    document.addEventListener("click",e=>{ if(e.target.closest(".phone-down-direct,[data-book-popup-book],[data-book-popup-plus]")) e.preventDefault(); });
  });
  const tag = `${vp.name} ${lang} ${consent}`;
  await page.locator("#phoneDownBtn").click(); await page.waitForTimeout(250);
  await page.locator("#phoneDownBtn").click(); await page.waitForTimeout(150);
  await page.evaluate(()=>document.querySelector(".phone-down-direct").click());
  await page.evaluate(()=>{
    window.nepsisBookPopup={config:{title:"The Last Train at 11:47"}};
    const scrim=document.createElement("div"); scrim.setAttribute("data-book-popup-scrim","");
    const sheet=document.createElement("div"); sheet.id="bookPopupSheet"; sheet.hidden=false;
    sheet.innerHTML='<button type="button" data-book-popup-close>×</button><a data-book-popup-book href="https://example.invalid/book">book</a><a data-book-popup-plus href="https://example.invalid/plus">plus</a>';
    document.body.append(scrim,sheet); document.body.classList.add("book-popup-open");
  });
  await page.waitForTimeout(250);
  await page.evaluate(()=>document.querySelector("[data-book-popup-plus]").click());
  await page.evaluate(()=>document.querySelector("[data-book-popup-close]").click());
  await page.evaluate(()=>{document.body.classList.remove("book-popup-open");document.getElementById("bookPopupSheet").hidden=true;});
  await page.waitForTimeout(150);
  const events = await page.evaluate(()=>window.__funnel);
  const names = events.map(e=>e.name);
  if (consent === "denied") {
    check(`${tag} zero funnel events without consent`, names.length===0, JSON.stringify(events));
  } else {
    check(`${tag} hero phone_down once`, names.filter(n=>n==="hero_cta_clicked").length===2, JSON.stringify(events));
    check(`${tag} hero props`, JSON.stringify(events.filter(e=>e.name==="hero_cta_clicked").map(e=>e.properties))===JSON.stringify([{section:"home",item_id:"phone_down"},{section:"home",item_id:"direct_start"}]), JSON.stringify(events));
    check(`${tag} book viewed/clicked/dismissed once`, ["book_popup_viewed","book_popup_clicked","book_popup_dismissed"].every(n=>names.filter(x=>x===n).length===1), JSON.stringify(events));
    const book = events.filter(e=>e.name.startsWith("book_popup_"));
    check(`${tag} book props slug+result only`, book.every(e=>e.properties.item_id==="the-last-train-at-11-47") && book.find(e=>e.name==="book_popup_clicked")?.properties.result==="plus", JSON.stringify(book));
    check(`${tag} no PII properties`, events.every(e=>Object.keys(e.properties).every(k=>["stage","duration","result","section","item_id","utm_source","utm_medium","utm_campaign"].includes(k))), JSON.stringify(events));
  }
  const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  check(`${tag} no horizontal overflow`, overflow<=0, String(overflow));
  if (process.env.SCREENSHOT_DIR && consent==="granted" && lang==="el") {
    fs.mkdirSync(process.env.SCREENSHOT_DIR,{recursive:true});
    await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,`index-${vp.name}.png`),fullPage:false});
  }
  await ctx.close();
}
for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}])
  for (const lang of ["el","en"]) { await run(vp,lang,"granted"); await run(vp,lang,"denied"); }
await browser.close();
if (failures.length) { console.error("ANALYTICS-FUNNEL-CONSENT RED: "+failures.join("; ")); process.exit(1); }
console.log("ANALYTICS-FUNNEL-CONSENT GREEN");
