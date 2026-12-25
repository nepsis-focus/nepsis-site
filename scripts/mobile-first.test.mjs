/* Mobile-first gate v194: TWO separate designs.
   Mobile 390: one column, body>=16, primary>=56 full-width-ish, tap>=48,
   overflow 0. Desktop 1440: separate layout (hero 2 cols / more 3 cols,
   smaller icons). EL+EN, home/practice/more. */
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
  await ctx.addInitScript((l)=>{ try{localStorage.setItem("nepsis-lang",l);localStorage.setItem("nepsis-analytics-consent-v1","granted");localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){} }, lang);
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
  for (const route of ["index.html","practice.html","more.html","my-nepsis.html","premium.html","library.html","exams.html","faq.html","coach.html","community.html","how.html","about.html","break.html","focus-zone.html","contact.html","diary.html","card.html","privacy.html","terms.html","reset.html","tips/index.html"]) {
    await page.goto(`${base}/${route}`, {waitUntil:"load"}); await page.waitForTimeout(900);
    if (route === "practice.html") { await page.evaluate(() => { document.querySelectorAll("details").forEach(d => d.open = true); }); await page.waitForTimeout(300); }
    const tag = `${vp.name} ${lang} ${route}`;
    const s = await page.evaluate(() => {
      const cs = getComputedStyle(document.body);
      const primary = document.querySelector(".wh-btn");
      const pb = primary ? primary.getBoundingClientRect() : null;
      const grid = document.querySelector(".more-grid");
      const cols = grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : null;
      const icon = document.querySelector(".more-ic");
      const ib = icon ? icon.getBoundingClientRect() : null;
      const hero = document.querySelector(".wh-hero__grid");
      const heroCols = hero ? getComputedStyle(hero).gridTemplateColumns.split(" ").length : null;
      const visual = document.querySelector(".blender-hero");
      const visualStyle = visual ? getComputedStyle(visual) : null;
      const visualBox = visual ? visual.getBoundingClientRect() : null;
      const h1Font = parseFloat(getComputedStyle(document.querySelector("h1")).fontSize);
      return { bodyFont: parseFloat(cs.fontSize), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        primaryH: pb?.height ?? null, primaryW: pb?.width ?? null, cols, iconW: ib?.width ?? null, heroCols,
        visualVisible: !!visualStyle && visualStyle.display !== "none" && visualBox.width > 0 && visualBox.height > 0,
        visualPosition: visualStyle?.position ?? null, h1Font,
        mf: !!document.querySelector('link[href*="mobile-first.css"]'),
        sunset: /radial-gradient/.test(getComputedStyle(document.body).backgroundImage),
        h1Text: (document.querySelector("h1")?.innerText||"").replace(/\s+/g," ").trim(),
        h1Align: document.querySelector("h1") ? getComputedStyle(document.querySelector("h1")).textAlign : null,
        calCols: (()=>{const c=document.querySelector(".cal-grid,.calendar");return c?getComputedStyle(c).gridTemplateColumns.split(" ").length:null})(),
        calH: (()=>{const c=document.querySelector(".cal-grid,.calendar");return c?c.getBoundingClientRect().height:null})(),
        backH: (()=>{const b=document.querySelector(".nav-home-back");return b?b.getBoundingClientRect().height:null})(),
        home: (()=>{const h=document.querySelector(".np-home-toggle");if(!h)return null;const r=h.getBoundingClientRect();return {w:r.width,h:r.height,top:r.top,href:h.getAttribute("href"),label:h.getAttribute("aria-label")}})(),
        push: document.querySelectorAll(".study-push-trigger").length,
        headerClip: (()=>{let worst=0;document.querySelectorAll("header button,header a").forEach(e=>{const r=e.getBoundingClientRect();if(r.width)worst=Math.max(worst,r.right-innerWidth)});return worst})(),
        homeBackOverlap: (()=>{const h=document.querySelector(".np-home-toggle"),b=document.querySelector(".nav-home-back");if(!h||!b)return 0;const a=h.getBoundingClientRect(),c=b.getBoundingClientRect();return Math.max(0,Math.min(a.right,c.right)-Math.max(a.left,c.left))})() };
    });
    check(`${tag} mobile-first css loaded`, s.mf);
    check(`${tag} whole-site sunset light v205`, s.sunset);
    const plain={"index.html":"Πόση ώρα θες;","practice.html":"Ξεκίνα τώρα","more.html":"Τι ψάχνεις;","my-nepsis.html":"Σήμερα κάνε αυτό","premium.html":"Θες όλα μέσα;","library.html":"Διάβασε κάτι μικρό","exams.html":"Σήμερα διαβάζεις αυτό","faq.html":"Τι θες να μάθεις;","coach.html":"Τι σε δυσκολεύει;","community.html":"Διάβασε μαζί","how.html":"Πώς δουλεύει;","about.html":"Τι είναι το Nepsis;","break.html":"Κάνε παύση","focus-zone.html":"Κινητό ανάποδα","contact.html":"Γράψε μας","card.html":"Δείξε την πρόοδό σου","reset.html":"Μικρή παύση"};
    if (lang==="el" && plain[route]) check(`${tag} plain title centred v205`, s.h1Text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()===plain[route].normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase(), s.h1Text);
    check(`${tag} body font >=16`, s.bodyFont >= 16, String(s.bodyFont));
    check(`${tag} overflow 0`, s.overflow <= 0, String(s.overflow));
    check(`${tag} home house always on top`, !!s.home && s.home.h >= 44 && s.home.top <= 24, JSON.stringify(s.home));
    check(`${tag} no push button`, s.push === 0, String(s.push));
    check(`${tag} header nothing clipped right`, s.headerClip <= 1, String(s.headerClip));
    check(`${tag} house/back no overlap`, s.homeBackOverlap <= 0, String(s.homeBackOverlap));
    if (route !== "index.html") check(`${tag} back arrow always visible >=44`, s.backH >= 44, String(s.backH));
    if (route === "index.html" && vp.isMobile) {
      check(`${tag} hero one column (mobile design)`, s.heroCols === 1, JSON.stringify(s));
      check(`${tag} primary >=56 thumb zone`, s.primaryH >= 56 && s.primaryW >= 300, JSON.stringify(s));
    }
    if (route === "index.html" && !vp.isMobile) {
      check(`${tag} simple home desktop own design: two centred columns and visual v205`, s.heroCols === 2 && s.visualVisible, JSON.stringify(s));
      check(`${tag} desktop title uses its own readable scale`, s.h1Font >= 48 && s.h1Font <= 80, `${s.h1Font}px`);
      check(`${tag} desktop primary remains a single compact action`, s.primaryW < 600, JSON.stringify(s));
    }
    if ((route === "practice.html" || route === "my-nepsis.html") && vp.isMobile) {
      check(`${tag} calendar 7 cols month one screen`, s.calCols === 7 && s.calH <= 420, JSON.stringify(s));
      check(`${tag} back control thumb-size >=48`, s.backH >= 48, String(s.backH));
    }
    if (route === "more.html" && vp.isMobile) {
      check(`${tag} more 2 cols large icons (mobile)`, s.cols === 2 && s.iconW >= 64, JSON.stringify(s));
    }
    if (route === "more.html" && !vp.isMobile) {
      check(`${tag} more 3 cols smaller icons (desktop)`, s.cols === 3 && s.iconW <= 56, JSON.stringify(s));
    }
  }
  await ctx.close();
}
for (const lang of ["el","en"]) {
  await run({name:"mobile390",width:390,height:844,isMobile:true,hasTouch:true}, lang);
  await run({name:"desktop1440",width:1440,height:1000,isMobile:false,hasTouch:false}, lang);
}
await browser.close();
if (failures.length) { console.error("MOBILE-FIRST RED:", failures.join("; ")); process.exit(1); }
console.log("MOBILE-FIRST GREEN");
