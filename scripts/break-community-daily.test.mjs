/* Daily pair 4 gate (2026-12-21): Break games + Community/Discord.
 * Regressions from the 20-21/12 audits: cream title/instructions on a
 * cream/white game stage (unreadable, white box), emoji card icons,
 * Medium default for new users, no duration, hero filling the first
 * phone screen, footer without Privacy/Terms; Community with no final
 * Discord CTA, six dead-end cards, orphan desktop grid, off-palette
 * hero art. Opens and taps all ten games, mobile 390 + desktop 1440. */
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
  await ctx.addInitScript(()=>{try{localStorage.setItem("nepsis-lang","el");localStorage.setItem("nepsis-analytics-consent-v1","denied");localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));localStorage.removeItem("nepsis-break-difficulty");}catch(e){}});
  const page = await ctx.newPage(); page._ctx = ctx; page._errors = [];
  page.on("pageerror", e => page._errors.push(String(e).slice(0,200)));
  await ctx.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.hostname === "discord.gg") return r.fulfill({status:200, contentType:"text/html", body:"<title>Discord invite</title>"});
    if (u.origin !== base) return r.abort();
    let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    if (!path.extname(p) && fs.existsSync(path.join(repo, p + ".html"))) p += ".html"; // SEO extensionless URLs
    const f = path.join(repo, p);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({status:200, contentType:mime[path.extname(f)]||"application/octet-stream", body:fs.readFileSync(f)});
    return r.fulfill({status:404, body:"nf"});
  });
  return page;
}
/* Contrast of an element's text against its real surface (worst
 * gradient stop of the nearest opaque ancestor background). */
const contrastOf = (sel) => {
  const el = document.querySelector(sel); if (!el) return null;
  const parse = c => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : null; };
  const lum = ([r,g,b]) => { const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
  const fg = parse(getComputedStyle(el).color); if (!fg) return null;
  let bgs = [];
  for (let a = el; a && !bgs.length; a = a.parentElement) {
    const cs = getComputedStyle(a);
    const stops = [...cs.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map(m=>parse(m[0])).filter(c=>c && (c[3]===undefined||c[3]>0.85));
    if (stops.length) bgs = stops;
    else { const bg = parse(cs.backgroundColor); if (bg && (bg[3]===undefined||bg[3]>0.85)) bgs = [bg]; }
  }
  if (!bgs.length) bgs = [[43,13,3]];
  const ratio = bg => { const [hi,lo] = [lum(fg),lum(bg)].sort((x,y)=>y-x); return (hi+0.05)/(lo+0.05); };
  return Math.min(...bgs.map(ratio));
};
const lightScan = (rootSel) => {
  const lum = c => { const m=c.match(/[\d.]+/g); if(!m) return 0; const [r,g,b,a=1]=m.map(Number); if(a<0.5) return 0; const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
  const out=[];
  for (const e of document.querySelectorAll(rootSel+" *")) {
    const r=e.getBoundingClientRect(); if(r.width<60||r.height<24) continue;
    const cs=getComputedStyle(e); if(cs.display==="none"||cs.visibility==="hidden"||parseFloat(cs.opacity)<0.5) continue;
    if (/rgb\(251, 186, 114\)|rgb\(240, 154, 74\)/.test(cs.backgroundColor)) continue;
    const lightBg = lum(cs.backgroundColor)>0.55;
    const lightGrad = cs.backgroundImage!=="none" && [...cs.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].some(m=>lum(m[0])>0.8);
    if(lightBg||lightGrad) out.push(`${e.tagName.toLowerCase()}.${String(e.className).split(/\s+/).join(".")} bg=${cs.backgroundColor}`);
  }
  return [...new Set(out)].slice(0,8);
};

for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}]) {
  /* ---- Break games ---- */
  const page = await newPage(vp);
  await page.goto(`${base}/break.html`, {waitUntil:"load"}); await page.waitForTimeout(1400);
  const home = await page.evaluate(() => ({
    cards: document.querySelectorAll(".break-card").length,
    diffOn: document.querySelector("[data-difficulty].on")?.textContent.trim(),
    emojiIcons: [...document.querySelectorAll(".break-icon")].filter(e=>!e.querySelector("svg")).length,
    duration: [...document.querySelectorAll(".break-card small")].filter(e=>/2 λεπτά/.test(e.textContent)).length,
    levelShown: [...document.querySelectorAll(".break-card small")].filter(e=>/Επίπεδο/.test(e.textContent)).length,
    heroH: Math.round(document.querySelector(".break-hero").getBoundingClientRect().height),
    firstCardTop: Math.round(document.querySelector(".break-card").getBoundingClientRect().top + scrollY),
    footerLinks: [...document.querySelectorAll("footer a")].map(a=>a.getAttribute("href")),
    overflowX: document.documentElement.scrollWidth - innerWidth,
  }));
  check(`${vp.name} break 10 cards`, home.cards===10, JSON.stringify(home.cards));
  check(`${vp.name} break Easy default for new user`, home.diffOn==="Εύκολο", home.diffOn);
  check(`${vp.name} break Lucide icons, no emoji`, home.emojiIcons===0, String(home.emojiIcons));
  check(`${vp.name} break duration on every card, no unexplained level`, home.duration===10 && home.levelShown===0, `duration=${home.duration} level=${home.levelShown}`);
  if (vp.name==="mobile") check(`mobile break first game reachable in first screen`, home.firstCardTop < 844, `hero=${home.heroH} firstCardTop=${home.firstCardTop}`);
  check(`${vp.name} break footer Privacy+Terms`, home.footerLinks.some(h=>/(^|\/)privacy$/.test(h)) && home.footerLinks.some(h=>/(^|\/)terms$/.test(h)), home.footerLinks.join(","));
  check(`${vp.name} break no horizontal overflow`, home.overflowX<=0, String(home.overflowX));
  const diffRatio = await page.evaluate(contrastOf, "[data-difficulty].on");
  check(`${vp.name} break selected difficulty readable`, diffRatio>=4.5, diffRatio?.toFixed(2));
  const homeLight = await page.evaluate(lightScan, "main");
  check(`${vp.name} break home no white boxes`, homeLight.length===0, homeLight.join(" | "));

  for (let i=0;i<10;i++) {
    await page.locator(".break-card").nth(i).scrollIntoViewIfNeeded();
    await page.locator(".break-card").nth(i).click(); await page.waitForTimeout(900);
    const st = await page.evaluate(() => ({
      visible: !document.getElementById("breakStage").hidden,
      title: document.getElementById("breakTitle").textContent,
      backRadius: parseFloat(getComputedStyle(document.getElementById("breakBack")).borderTopLeftRadius),
      playButtons: document.querySelectorAll("#breakPlay button").length,
    }));
    const titleRatio = await page.evaluate(contrastOf, "#breakTitle");
    const msgRatio = await page.evaluate(contrastOf, "#breakMsg");
    const stageLight = await page.evaluate(lightScan, "#breakStage");
    check(`${vp.name} game ${i+1} opens, title+instructions readable`, st.visible && titleRatio>=4.5 && msgRatio>=4.5,
      `${st.title} title=${titleRatio?.toFixed(2)} msg=${msgRatio?.toFixed(2)}`);
    check(`${vp.name} game ${i+1} no white box stage`, stageLight.length===0, stageLight.join(" | "));
    check(`${vp.name} game ${i+1} back is a pill, controls exist`, st.backRadius>=20 && st.playButtons>0, `radius=${st.backRadius} buttons=${st.playButtons}`);
    /* Tap a real control inside the game (first enabled play button). */
    const btn = page.locator("#breakPlay button:not([disabled])").first();
    if (await btn.count()) { try { await btn.click({timeout:3000}); await page.waitForTimeout(350); } catch(e) {} }
    await page.locator("#breakBack").click(); await page.waitForTimeout(300);
    const backHome = await page.evaluate(() => !document.getElementById("breakHome").hidden);
    check(`${vp.name} game ${i+1} back to all games`, backHome);
  }
  check(`${vp.name} break no page errors`, page._errors.length===0, page._errors.join(" | "));
  await page._ctx.close();

  /* ---- Community / Discord ---- */
  const cp = await newPage(vp);
  await cp.goto(`${base}/community.html`, {waitUntil:"load"}); await cp.waitForTimeout(1400);
  const cm = await cp.evaluate(() => {
    const cards = [...document.querySelectorAll(".dc-card")];
    const tops = [...new Set(cards.map(c=>Math.round(c.getBoundingClientRect().top)))];
    const steps = document.querySelector(".dc-steps");
    const final = document.querySelector(".dc-final a");
    return {
      cards: cards.length,
      cardLinks: cards.filter(c=>c.tagName==="A" && /discord\.gg\/aqcTJFuMac/.test(c.href)).length,
      rows: tops.length,
      firstRow: cards.filter(c=>Math.round(c.getBoundingClientRect().top)===tops[0]).length,
      finalCta: !!final && /discord\.gg\/aqcTJFuMac/.test(final.href),
      finalBelowSteps: !!final && !!steps && final.getBoundingClientRect().top > steps.getBoundingClientRect().top,
      heroFills: [...document.querySelectorAll(".cm-hero__art [fill]")].map(e=>e.getAttribute("fill")),
      overflowX: document.documentElement.scrollWidth - innerWidth,
    };
  });
  check(`${vp.name} community 6 cards, all tappable to Discord`, cm.cards===6 && cm.cardLinks===6, JSON.stringify(cm));
  if (vp.name==="desktop") check(`desktop community grid 3+3, no orphan gap`, cm.rows===2 && cm.firstRow===3, `rows=${cm.rows} firstRow=${cm.firstRow}`);
  check(`${vp.name} community final Discord CTA below steps`, cm.finalCta && cm.finalBelowSteps);
  check(`${vp.name} community hero art in palette`, !cm.heroFills.some(f=>/^#fff$/i.test(f)||/#E88F83|#F7B7AB/i.test(f)), cm.heroFills.join(","));
  check(`${vp.name} community no horizontal overflow`, cm.overflowX<=0, String(cm.overflowX));
  const cardRatio = await cp.evaluate(contrastOf, ".dc-card p");
  const stepsRatio = await cp.evaluate(contrastOf, ".dc-steps li");
  check(`${vp.name} community card+steps text readable`, cardRatio>=4.5 && stepsRatio>=4.5, `card=${cardRatio?.toFixed(2)} steps=${stepsRatio?.toFixed(2)}`);
  const ctaRatio = await cp.evaluate(contrastOf, ".dc-final .dc-join span");
  check(`${vp.name} community final CTA readable`, ctaRatio>=4.5, ctaRatio?.toFixed(2));
  const cmLight = await cp.evaluate(lightScan, "main");
  check(`${vp.name} community no white boxes`, cmLight.length===0, cmLight.join(" | "));
  /* Tap a card for real: it must try to open the Discord invite. */
  const popupPromise = cp.waitForEvent("popup", {timeout:4000}).catch(()=>null);
  await cp.locator(".dc-card").first().scrollIntoViewIfNeeded();
  await cp.locator(".dc-card").first().click();
  const popup = await popupPromise;
  check(`${vp.name} community card tap opens Discord invite`, !!popup && /discord\.gg/.test(popup.url()), popup?popup.url():"no popup");
  if (popup) await popup.close().catch(()=>{});
  check(`${vp.name} community no page errors`, cp._errors.length===0, cp._errors.join(" | "));
  await cp._ctx.close();
}
await browser.close();
if (failures.length) { console.error("BREAK-COMMUNITY RED: "+failures.join("; ")); process.exit(1); }
console.log("BREAK-COMMUNITY GREEN");
