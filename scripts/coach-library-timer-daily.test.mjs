/* Daily pair 3 (Coach + Library) + timer check, 2026-12-19.
 * Regressions: Coach final CTA hidden by scroll-reveal, no primary hero
 * button; Library cards hidden behind folder, deck cards open nothing,
 * wrong Saved empty state; timer Reset hidden while paused, paused label
 * said Start instead of Resume, busy label unexplained.
 * Reveal/blur fallback + push button (2026-12-20): sections must never
 * stay invisible/blurred after jump scroll, h1 never blurred, and the
 * «Χρειάζομαι ένα push» button must sit fully inside the viewport while
 * the timer runs (body.v11>* position:relative was clipping it left).
 * Serves the repo itself via route fulfilment; timer server is mocked. */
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
      const mins = Number(body.stage_minutes)||60;
      const resp = body.action==="complete"
        ? {ok:true, completed:true, active:false, remaining_seconds:0, session_id:"test-session"}
        : {ok:true, completed:false, active:body.action!=="pause", remaining_seconds:body.action==="start"?65:60, session_id:"test-session"};
      return r.fulfill({status:200, contentType:"application/json", body:JSON.stringify(resp)});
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
const opacityOf = (page, sel) => page.evaluate(s => { const e=document.querySelector(s); if(!e) return -1; let op=1; for(let a=e;a;a=a.parentElement) op*=parseFloat(getComputedStyle(a).opacity||1); const r=e.getBoundingClientRect(); return r.height>0?op:0; }, sel);

for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}]) {
  // Coach
  let page = await newPage(vp);
  await page.goto(`${base}/coach.html`, {waitUntil:"load"}); await page.waitForTimeout(1600);
  const heroBtn = page.locator(".wp-head a.btn-primary, .wp-head a.btn").first();
  check(`${vp.name} coach hero primary button`, await heroBtn.count()>0 && await heroBtn.isVisible() && (await heroBtn.getAttribute("href")||"").includes("t.me/nepsis_start_bot"));
  await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight)); await page.waitForTimeout(900);
  check(`${vp.name} coach final CTA visible after jump scroll`, await opacityOf(page,"section.cta") > 0.9, String(await opacityOf(page,"section.cta")));
  check(`${vp.name} coach no overflowX`, await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth) <= 0);
  await page._ctx.close();

  // Reveal/blur fallback on the pages Αλέξανδρος photographed blurry/faded
  for (const name of ["coach","community","premium","exams","privacy"]) {
    page = await newPage(vp);
    await page.goto(`${base}/${name}.html`, {waitUntil:"load"}); await page.waitForTimeout(2000);
    await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight)); await page.waitForTimeout(700);
    await page.evaluate(()=>scrollTo(0,0)); await page.waitForTimeout(700);
    const reveal = await page.evaluate(() => {
      const eff = e => { let op=1; const filters=[];
        for (let a=e;a;a=a.parentElement){ const cs=getComputedStyle(a); op*=parseFloat(cs.opacity||1);
          if (cs.filter && cs.filter!=="none" && !/^blur\(0(px)?\)$/.test(cs.filter)) filters.push(cs.filter); }
        return {op, filters}; };
      const h1 = document.querySelector("main h1, h1");
      const secs = [...new Set(document.querySelectorAll("main section, main .rv, main .alive-reveal"))]
        .filter(e => e.getBoundingClientRect().height > 0);
      const bad = secs.filter(e => { const r=eff(e); return r.op < 0.9 || r.filters.length; })
        .map(e => e.className.toString().slice(0,40));
      const hr = h1 ? eff(h1) : {op:0,filters:["missing"]};
      return { bad, h1op: hr.op, h1filters: hr.filters };
    });
    check(`${vp.name} ${name} reveal completes, title clear`, reveal.bad.length===0 && reveal.h1op>0.9 && reveal.h1filters.length===0, JSON.stringify(reveal));
    await page._ctx.close();
  }

  // Library
  page = await newPage(vp);
  await page.goto(`${base}/library.html`, {waitUntil:"load"}); await page.waitForTimeout(2200);
  const visibleCards = await page.evaluate(()=>[...document.querySelectorAll("article.card[data-save-id]")].filter(c=>!c.hidden&&getComputedStyle(c).display!=="none"&&c.getBoundingClientRect().height>0).length);
  check(`${vp.name} library cards visible without folder tap`, visibleCards >= 10, String(visibleCards));
  await page.locator(".alive-deck-read").first().waitFor({state:"visible", timeout:45000}).catch(()=>{});
  const readBtn = page.locator(".alive-deck-read").first();
  check(`${vp.name} library deck has read button`, await readBtn.count()>0 && await readBtn.isVisible());
  // Deck buttons must sit in their own row below the card — never over
  // the card, its tag or its title (Αλέξανδρος 2026-12-19 screenshot).
  const deckGeom = await page.evaluate(() => {
    const cards = [...document.querySelectorAll(".alive-deck-card")];
    const top = cards.find(c => getComputedStyle(c).zIndex === "10") || cards[0];
    const r = e => e ? e.getBoundingClientRect() : null;
    const card = r(top), tag = r(top?.querySelector(".alive-deck-tag")), title = r(top?.querySelector("h3"));
    const btns = [...document.querySelectorAll(".alive-deck-actions button")].map(r);
    const hit = (a,b) => a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    return { n: btns.length, belowCard: btns.every(b => card && b.top >= card.bottom - 1),
      hitsTagTitle: btns.some(b => hit(b, tag) || hit(b, title)),
      tappable: btns.every(b => b.height >= 44) };
  });
  check(`${vp.name} library deck buttons below card, no overlap`, deckGeom.n === 3 && deckGeom.belowCard && !deckGeom.hitsTagTitle && deckGeom.tappable, JSON.stringify(deckGeom));
  const hintBefore = await page.evaluate(() => document.querySelector(".alive-deck-hint")?.textContent || "");
  await page.locator(".alive-deck-next").first().scrollIntoViewIfNeeded();
  await page.locator(".alive-deck-next").first().click(); await page.waitForTimeout(700);
  const hintNext = await page.evaluate(() => document.querySelector(".alive-deck-hint")?.textContent || "");
  check(`${vp.name} library deck next button works`, hintNext !== hintBefore, `${hintBefore} -> ${hintNext}`);
  await page.locator(".alive-deck-back").first().click(); await page.waitForTimeout(700);
  const hintBack = await page.evaluate(() => document.querySelector(".alive-deck-hint")?.textContent || "");
  check(`${vp.name} library deck back button works`, hintBack === hintBefore, `${hintNext} -> ${hintBack}`);
  if (await readBtn.count()) { await readBtn.scrollIntoViewIfNeeded(); await readBtn.click(); await page.waitForTimeout(900);
    check(`${vp.name} library deck read opens card`, await page.evaluate(()=>!!document.querySelector("article.card.coach-library-highlight, article.card.deck-opened"))); }
  await page.evaluate(()=>scrollTo(0,0));
  await page.locator('[data-filter="saved"]').first().click(); await page.waitForTimeout(600);
  const emptyText = await page.evaluate(()=>document.getElementById("empty")?.textContent||"");
  check(`${vp.name} library saved empty state explains saving`, /αποθηκεύσει|Αποθήκευση/.test(emptyText), emptyText.slice(0,60));
  await page.locator('[data-filter="all"]').first().click(); await page.waitForTimeout(500);
  const saveBtn = page.locator("article.card .save-article").first();
  await saveBtn.scrollIntoViewIfNeeded(); await saveBtn.click(); await page.waitForTimeout(500);
  await page.evaluate(()=>scrollTo(0,0));
  await page.locator('[data-filter="saved"]').first().click(); await page.waitForTimeout(600);
  const savedVisible = await page.evaluate(()=>[...document.querySelectorAll("article.card[data-save-id]")].filter(c=>!c.hidden&&getComputedStyle(c).display!=="none"&&c.getBoundingClientRect().height>0).length);
  check(`${vp.name} library saved filter shows saved card`, savedVisible === 1, String(savedVisible));
  check(`${vp.name} library footer privacy+terms`, await page.evaluate(()=>!!document.querySelector('footer a[href="privacy"]') && !!document.querySelector('footer a[href="terms"]')));
  check(`${vp.name} library no overflowX`, await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth) <= 0);
  await page._ctx.close();

  // Timer
  page = await newPage(vp);
  await page.goto(`${base}/practice.html`, {waitUntil:"load"}); await page.waitForTimeout(1800);
  await page.locator("#practicePlanSummary").click(); await page.waitForTimeout(300);
  await page.locator("#flowReadyYes").click(); await page.waitForTimeout(700);
  await page.locator("#flowToRatio").click(); await page.waitForTimeout(700);
  await page.locator("#flowToConfirm").click(); await page.waitForTimeout(700);
  await page.locator("#customStart").scrollIntoViewIfNeeded(); await page.locator("#customStart").click(); await page.waitForTimeout(1600);
  const timeText = () => page.evaluate(()=>{const m=document.body.innerText.match(/\b\d{1,2}:\d{2}(?::\d{2})?\b/);return m?m[0]:null;});
  const t1 = await timeText();
  await page.waitForFunction((prev) => { const m = document.body.innerText.match(/\b\d{1,2}:\d{2}(?::\d{2})?\b/); return m && m[0] !== prev; }, t1, { timeout: 20000 }).catch(() => {});
  const t2 = await timeText();
  check(`${vp.name} timer counts down`, t1 && t2 && t1 !== t2, `${t1} -> ${t2}`);
  await page.locator(".study-push-trigger").waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
  const pushGeom = await page.evaluate(() => {
    const b = document.querySelector(".study-push-trigger");
    if (!b) return { found:false };
    const r = b.getBoundingClientRect();
    return { found:true, text:b.textContent, left:r.left, right:r.right, top:r.top, bottom:r.bottom,
      height:r.height, vw:innerWidth, vh:innerHeight, pos:getComputedStyle(b).position };
  });
  check(`${vp.name} push button fully inside viewport while timer runs`,
    pushGeom.found && pushGeom.pos==="fixed" && pushGeom.left>=8 && pushGeom.right<=pushGeom.vw-8 &&
    pushGeom.top>=0 && pushGeom.bottom<=pushGeom.vh && pushGeom.height>=44, JSON.stringify(pushGeom));
  if (pushGeom.found) { await page.locator(".study-push-trigger").click(); await page.waitForTimeout(700);
    check(`${vp.name} push button opens dialog`, await page.evaluate(()=>!!document.querySelector("dialog.study-push[open]")));
    await page.evaluate(()=>document.querySelector("dialog.study-push[open]")?.close()); await page.waitForTimeout(400); }
  const pauseBtn = page.locator("[data-start]").filter({hasText:/Παύση/}).first();
  check(`${vp.name} timer pause button visible`, await pauseBtn.count()>0 && await pauseBtn.isVisible());
  if (await pauseBtn.count()) { await pauseBtn.scrollIntoViewIfNeeded(); await pauseBtn.click(); await page.waitForTimeout(1200);
    const p1 = await timeText(); await page.waitForTimeout(2200); const p2 = await timeText();
    check(`${vp.name} timer paused time frozen`, p1 && p1 === p2, `${p1} -> ${p2}`);
    const resumeBtn = page.locator("[data-start]").filter({hasText:/Συνέχεια/}).first();
    check(`${vp.name} timer resume label while paused`, await resumeBtn.count()>0 && await resumeBtn.isVisible());
    const resetBtn = page.locator("[data-reset]").filter({hasText:/Επαναφορά/}).first();
    check(`${vp.name} timer reset visible while paused`, await resetBtn.count()>0 && await resetBtn.isVisible());
    if (await resetBtn.count() && await resetBtn.isVisible()) { await resetBtn.scrollIntoViewIfNeeded(); await resetBtn.click(); await page.waitForTimeout(1000);
      check(`${vp.name} timer reset restores start`, await page.evaluate(()=>[...document.querySelectorAll("[data-start]")].some(e=>/Έναρξη/.test(e.textContent)&&e.getBoundingClientRect().height>0))); }
  }
  check(`${vp.name} timer no overflowX`, await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth) <= 0);
  await page._ctx.close();
}
await browser.close();
if (failures.length) { console.error("FAILURES:", failures.join("; ")); process.exit(1); }
console.log("coach-library-timer daily test GREEN");
