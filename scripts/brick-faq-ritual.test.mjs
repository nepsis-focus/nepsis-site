/* Brick FAQ ritual gate (v197): #phone-down-ritual EL+EN, anchor chooser
 * with NONE preselected, phone flips on tap, honest no-locking copy,
 * one primary, wow rule (round controls, no white boxes, orange on
 * brandy), step-0 card on Focus Zone, overflow 0. Mobile 390 + desktop. */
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
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.origin !== base) return r.abort();
    let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    if (!path.extname(p) && fs.existsSync(path.join(repo, p + ".html"))) p += ".html"; // SEO extensionless URLs
    const f = path.join(repo, p);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({status:200, contentType:mime[path.extname(f)]||"application/octet-stream", body:fs.readFileSync(f)});
    return r.fulfill({status:404, body:"nf"});
  });
  const tag = `${vp.name} ${lang}`;
  await page.goto(`${base}/faq.html#phone-down-ritual`, {waitUntil:"load"}); await page.waitForTimeout(900);
  const s = await page.evaluate(() => {
    const g = document.getElementById("phone-down-ritual");
    if (!g) return null;
    const anchors = [...g.querySelectorAll(".brick-anchor")];
    const cta = g.querySelector(".brick-cta");
    const cs = getComputedStyle(cta);
    const white = [...g.querySelectorAll("*")].some(el => {
      const b = getComputedStyle(el).backgroundColor;
      return b === "rgb(255, 255, 255)" || b === "rgb(255, 253, 248)";
    });
    return {
      title: g.querySelector("h2").textContent,
      text: g.innerText,
      anchors: anchors.length,
      preselected: anchors.some(a => a.getAttribute("aria-pressed") === "true"),
      anchorRadius: anchors.length ? getComputedStyle(anchors[0]).borderRadius : "",
      ctaRadius: cs.borderRadius, ctaColor: cs.color,
      ctaH: cta.getBoundingClientRect().height,
      white,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  });
  check(`${tag} section present`, !!s);
  if (s) {
    check(`${tag} title`, lang==="el" ? /Δεν θες συσκευή/.test(s.title) : /No device needed/.test(s.title), s.title);
    check(`${tag} honest no-locking`, lang==="el" ? /δεν κλειδώνει εφαρμογές/.test(s.text) : /does not lock apps/.test(s.text));
    check(`${tag} no blocking claim`, !/κλειδώνει τις εφαρμογές σου|locks your apps/.test(s.text));
    check(`${tag} 4 anchors none preselected`, s.anchors===4 && !s.preselected, JSON.stringify(s));
    check(`${tag} wow round controls`, parseFloat(s.anchorRadius)>=24 && parseFloat(s.ctaRadius)>=24, `${s.anchorRadius}/${s.ctaRadius}`);
    check(`${tag} wow no white box`, !s.white);
    check(`${tag} cta tap >=44`, s.ctaH>=44, String(s.ctaH));
    check(`${tag} overflow 0`, s.overflow<=0, String(s.overflow));
    await page.locator(".brick-anchor").first().click(); await page.waitForTimeout(300);
    check(`${tag} anchor selects on tap`, await page.evaluate(() =>
      document.querySelectorAll('.brick-anchor[aria-pressed="true"]').length===1));
    await page.locator("#brickFlipBtn").click(); await page.waitForTimeout(800);
    const down = await page.evaluate(() => ({
      isDown: document.getElementById("phone-down-ritual").classList.contains("is-down"),
      status: document.getElementById("brickStatus").textContent
    }));
    check(`${tag} phone flips + status`, down.isDown && (lang==="el" ? /Έγινε/.test(down.status) : /Done/.test(down.status)), JSON.stringify(down));
  }
  await page.goto(`${base}/focus-zone.html`, {waitUntil:"load"}); await page.waitForTimeout(700);
  const step0 = page.locator(".brick-step0");
  check(`${tag} focus step0 card -> anchor`, await step0.count()===1 &&
    (await step0.getAttribute("href"))==="faq#phone-down-ritual");
  const b0 = await step0.boundingBox();
  check(`${tag} step0 tap >=44`, !!b0 && b0.height>=44, JSON.stringify(b0));
  check(`${tag} no js errors`, errors.length===0, errors.join("; "));
  await ctx.close();
}
for (const vp of [{name:"mobile390",width:390,height:844,isMobile:true,hasTouch:true},
                  {name:"desktop1440",width:1440,height:1000,isMobile:false,hasTouch:false}])
  for (const lang of ["el","en"]) await run(vp, lang);
await browser.close();
if (failures.length) { console.error("BRICK-FAQ-RITUAL RED:", failures.join(", ")); process.exit(1); }
console.log("BRICK-FAQ-RITUAL GREEN");
