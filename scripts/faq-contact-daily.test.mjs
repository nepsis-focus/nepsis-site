/* Daily pair 6 gate (2026-12-24): FAQ + Contact.
 * Regressions from 23-24/12 audit: FAQ questions buried after guides with
 * no index, six «Ξεκίνα 10 λεπτά» + final «πέντε λεπτά» (preselected
 * duration, repeats), blurred hero, English leftovers in Greek text;
 * Contact double topic choice (cards + dropdown), English H1, emoji
 * icons, narrow off-centre desktop column, low-contrast fields without
 * *, dishonest «Στείλε email» button, invalid email with no error
 * message, first letter of message clipped by rounding, poorer footer. */
import { chromium } from "playwright";
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const base = "http://nepsis.local";
const shots = process.env.SHOTS_DIR || "";
const mime = {".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};
const failures = []; let passed = 0;
const check = (n, ok, d="") => { console.log((ok?"PASS ":"FAIL ")+n+(d?" — "+d:"")); if(ok) passed++; else failures.push(n); };
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH||undefined, args:["--no-sandbox"]});
async function newPage(vp, lang="el"){
  const ctx = await browser.newContext({viewport:{width:vp.width,height:vp.height}, isMobile:vp.isMobile, hasTouch:vp.hasTouch});
  await ctx.addInitScript(l=>{try{localStorage.setItem("nepsis-lang",l);localStorage.setItem("nepsis-analytics-consent-v1","denied");localStorage.setItem("nepsis-pwa-install-dismissed-until",String(Date.now()+86400000));}catch(e){}}, lang);
  const page = await ctx.newPage(); page._ctx = ctx; page._errors = [];
  page.on("pageerror", e => page._errors.push(String(e).slice(0,200)));
  await ctx.route("**/*", async r => {
    const u = new URL(r.request().url());
    if (u.origin !== base) return r.abort();
    let p = decodeURIComponent(u.pathname); if (p.endsWith("/")) p += "index.html";
    if (!path.extname(p) && fs.existsSync(path.join(repo, p + ".html"))) p += ".html";
    const f = path.join(repo, p);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return r.fulfill({status:200, contentType:mime[path.extname(f)]||"application/octet-stream", body:fs.readFileSync(f)});
    return r.fulfill({status:404, body:"nf"});
  });
  return page;
}
const lum = c => { const m=String(c).match(/[\d.]+/g); if(!m) return 0; const [r,g,b,a=1]=m.map(Number); if(a<0.85) return -1; const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
const contrast = (fg,bg) => { const a=lum(fg),b=lum(bg); if(a<0||b<0) return 0; return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05); };
let tappedPhone = 0, tappedDesktop = 0, shotCount = 0;
async function shoot(page, name){
  if(!shots) return;
  fs.mkdirSync(shots,{recursive:true});
  await page.evaluate(()=>scrollTo(0,0)); await page.waitForTimeout(350);
  await page.screenshot({path:`${shots}/${name}-top.png`}); shotCount++;
  await page.screenshot({path:`${shots}/${name}-full.png`, fullPage:true}); shotCount++;
}
for (const vp of [{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true},{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false}]) {
  const tap = () => { if(vp.name==="mobile") tappedPhone++; else tappedDesktop++; };
  /* ---------- FAQ ---------- */
  {
    const page = await newPage(vp);
    await page.goto(`${base}/faq.html`, {waitUntil:"load"}); await page.waitForTimeout(1200);
    const st = await page.evaluate(() => {
      const idx = document.querySelector(".faq-index");
      const ir = idx && idx.getBoundingClientRect();
      const ctas = [...document.querySelectorAll('main a[href="practice#stageGrid"]')].filter(a=>a.offsetParent!==null||a.getBoundingClientRect().height>0);
      const h1 = document.querySelector("h1"); const hcs = h1 && getComputedStyle(h1);
      const text = document.querySelector("main").innerText;
      return {
        indexTop: ir ? Math.round(ir.top + scrollY) : null,
        indexLinks: idx ? [...idx.querySelectorAll("a")].map(a=>a.getAttribute("href")) : [],
        ctaCount: ctas.length, ctaTexts: ctas.map(a=>a.textContent.trim()),
        h1op: hcs && hcs.opacity, h1filter: hcs && hcs.filter,
        overflowX: document.documentElement.scrollWidth - innerWidth,
        details: document.querySelectorAll("main details").length,
        english: ["Ξεκίνα 10 λεπτά","Start 10 minutes","πέντε λεπτά","Brain dump","Checklist","Allowlist","body doubling","study rooms","fried","Get in touch"].filter(w=>text.includes(w)),
        tofu: /[�▯]/.test(text),
        foot: [...document.querySelectorAll("footer a")].map(a=>a.getAttribute("href")),
      };
    });
    check(`${vp.name} faq index high + anchors`, st.indexTop !== null && st.indexTop < vp.height && st.indexLinks.length >= 4, JSON.stringify(st.indexLinks)+" top="+st.indexTop);
    check(`${vp.name} faq exactly one start CTA, no preset time`, st.ctaCount === 1 && !/\d+\s*λεπτ/.test(st.ctaTexts.join(" ")), JSON.stringify(st.ctaTexts));
    check(`${vp.name} faq hero clear, no blur`, st.h1op === "1" && !/blur\((?!0)/.test(st.h1filter||""), `op=${st.h1op} f=${st.h1filter}`);
    check(`${vp.name} faq no english leftovers/tofu (EL)`, st.english.length === 0 && !st.tofu, st.english.join(","));
    check(`${vp.name} faq accordions present`, st.details >= 19, String(st.details));
    check(`${vp.name} faq no overflowX`, st.overflowX <= 0, String(st.overflowX));
    check(`${vp.name} faq footer full`, ["privacy","terms","research","community-rules","contact"].every(h=>st.foot.some(x=>x===h||x.endsWith("/"+h))), st.foot.join(","));
    /* tap index anchor -> questions, open an accordion */
    const anchor = page.locator('.faq-index a[href="#faq-questions"]');
    if (await anchor.count()) { await anchor.first().click(); tap();
      await page.waitForFunction(()=>{const e=document.getElementById("faq-questions");if(!e)return false;const t=e.getBoundingClientRect().top;return t>-80&&t<innerHeight;},null,{timeout:8000}).catch(()=>{}); }
    const landed = await page.evaluate(() => { const e=document.getElementById("faq-questions"); if(!e) return null; const r=e.getBoundingClientRect(); return Math.round(r.top); });
    check(`${vp.name} faq index anchor lands on questions`, landed !== null && landed > -80 && landed < vp.height, String(landed));
    const det = page.locator("#faq-questions details").first();
    if (await det.count()) { await det.locator("summary").click(); tap(); await page.waitForTimeout(400); }
    check(`${vp.name} faq accordion opens`, await page.evaluate(()=>{const d=document.querySelector("#faq-questions details");return !!(d&&d.open&&d.querySelector("p").getBoundingClientRect().height>0);}));
    await page.evaluate(()=>scrollTo(0,document.body.scrollHeight)); await page.waitForTimeout(600);
    await shoot(page, `faq-${vp.name}`);
    check(`${vp.name} faq no page errors`, page._errors.length===0, page._errors.join(" | "));
    await page._ctx.close();
  }
  /* ---------- Contact ---------- */
  {
    const page = await newPage(vp);
    await page.goto(`${base}/contact.html`, {waitUntil:"load"}); await page.waitForTimeout(1200);
    const st = await page.evaluate(() => {
      const main = document.querySelector("main.v11-contact");
      const mr = main && main.getBoundingClientRect();
      const fields = ["v11Name","v11Email","v11Msg"].map(id=>{
        const e=document.getElementById(id); if(!e) return null;
        const cs=getComputedStyle(e); const lab=e.closest("label");
        return {id, color:cs.color, bg:cs.backgroundColor, radius:parseFloat(cs.borderRadius), padL:parseFloat(cs.paddingLeft),
          label: lab?lab.innerText.trim().slice(0,40):"", required:e.required};
      });
      const text = document.body.innerText;
      return {
        h1: document.querySelector("h1")?.innerText.trim(),
        selects: document.querySelectorAll("main select").length,
        reasons: document.querySelectorAll(".v11-reason").length,
        reasonSvg: document.querySelectorAll(".v11-reason svg").length,
        emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(document.querySelector(".v11-reasons")?.innerText||""),
        mainLeft: mr?Math.round(mr.left):null, mainRight: mr?Math.round(innerWidth-mr.right):null, mainW: mr?Math.round(mr.width):null, vw: innerWidth,
        fields, overflowX: document.documentElement.scrollWidth - innerWidth,
        submit: document.querySelector("#v11ContactForm button[type=submit]")?.innerText.trim(),
        foot: [...document.querySelectorAll("footer a")].map(a=>a.getAttribute("href")),
        getInTouch: /Get in touch/.test(text),
      };
    });
    check(`${vp.name} contact Greek H1, no Get in touch`, !!st.h1 && /Επικοινωνία|Γράψε μας/.test(st.h1) && !st.getInTouch, st.h1);
    check(`${vp.name} contact one topic choice (cards, no dropdown)`, st.selects === 0 && st.reasons === 4, `selects=${st.selects} reasons=${st.reasons}`);
    check(`${vp.name} contact Lucide icons, no emoji`, st.reasonSvg >= 4 && !st.emoji, `svg=${st.reasonSvg} emoji=${st.emoji}`);
    if (vp.name === "desktop") {
      check(`desktop contact centred column`, Math.abs(st.mainLeft-st.mainRight) <= 60 && st.mainW >= 760, `l=${st.mainLeft} r=${st.mainRight} w=${st.mainW}`);
      const cols = await page.evaluate(()=>{const h=document.querySelector("main h1").getBoundingClientRect();const f=document.querySelector(".v11-form").getBoundingClientRect();return {h1Left:Math.round(h.left),formLeft:Math.round(f.left),formW:Math.round(f.width)};});
      check(`desktop contact two columns, no empty half`, cols.formLeft > cols.h1Left + 300 && cols.formW >= 380, JSON.stringify(cols));
    }
    check(`${vp.name} contact fields readable + * + required`, st.fields.every(f=>f && f.required && f.label.includes("*") && contrast(f.color,f.bg) >= 4.5), JSON.stringify(st.fields));
    check(`${vp.name} contact message first letter not clipped`, st.fields.every(f=>f && f.padL >= 16), JSON.stringify(st.fields.map(f=>f&&[f.radius,f.padL])));
    check(`${vp.name} contact honest submit text`, !!st.submit && !/^Στείλε email$/.test(st.submit) && /email/.test(st.submit), st.submit);
    check(`${vp.name} contact footer like FAQ`, ["privacy","terms","research","community-rules"].every(h=>st.foot.some(x=>x===h||x.endsWith("/"+h))), st.foot.join(","));
    check(`${vp.name} contact no overflowX`, st.overflowX <= 0, String(st.overflowX));
    /* topic tap sets hidden topic */
    const reason = page.locator('.v11-reason[data-topic="Πρόβλημα / bug"]');
    await reason.scrollIntoViewIfNeeded(); await reason.click(); tap(); await page.waitForTimeout(400);
    check(`${vp.name} contact topic tap sets topic`, await page.evaluate(()=>document.getElementById("v11Topic")?.value==="Πρόβλημα / bug"));
    /* invalid email -> visible error, no send sheet */
    await page.fill("#v11Name","Test"); await page.fill("#v11Email","not-an-email"); await page.fill("#v11Msg","Γεια");
    await page.click("#v11ContactForm button[type=submit]"); tap(); await page.waitForTimeout(600);
    const err = await page.evaluate(() => {
      const e=document.querySelector(".v11-field-error"); const r=e&&e.getBoundingClientRect();
      return { text:e?e.innerText.trim():"", visible:!!(r&&r.height>0), sheet:!!document.querySelector(".v11-send-sheet"),
        aria: document.getElementById("v11Email")?.getAttribute("aria-invalid") };
    });
    check(`${vp.name} contact invalid email error visible, no sheet`, err.visible && /email/.test(err.text) && !err.sheet && err.aria==="true", JSON.stringify(err));
    /* valid -> chooser sheet (no actual send), close with Escape */
    await page.fill("#v11Email","test@example.com");
    await page.click("#v11ContactForm button[type=submit]"); tap(); await page.waitForTimeout(700);
    check(`${vp.name} contact valid opens chooser`, await page.evaluate(()=>!!document.querySelector(".v11-send-sheet")));
    await page.keyboard.press("Escape"); tap(); await page.waitForTimeout(450);
    check(`${vp.name} contact chooser closes`, await page.evaluate(()=>!document.querySelector(".v11-send-sheet")));
    await page.evaluate(()=>scrollTo(0,document.body.scrollHeight)); await page.waitForTimeout(500);
    await shoot(page, `contact-${vp.name}`);
    check(`${vp.name} contact no page errors`, page._errors.length===0, page._errors.join(" | "));
    await page._ctx.close();
  }
  /* ---------- EN sanity ---------- */
  {
    const page = await newPage(vp, "en");
    await page.goto(`${base}/contact.html`, {waitUntil:"load"}); await page.waitForTimeout(1000);
    const h1 = await page.evaluate(()=>document.querySelector("h1")?.innerText.trim());
    check(`${vp.name} contact EN H1 English`, /touch|Write to us|Contact/i.test(h1||""), h1);
    await page.goto(`${base}/faq.html`, {waitUntil:"load"}); await page.waitForTimeout(1000);
    const en = await page.evaluate(()=>{const a=[...document.querySelectorAll('main a[href="practice#stageGrid"]')];return {n:a.length,t:a.map(x=>x.textContent.trim())};});
    check(`${vp.name} faq EN one CTA no preset`, en.n===1 && !/10 minutes|five minutes/i.test(en.t.join(" ")), JSON.stringify(en));
    await page._ctx.close();
  }
}
await browser.close();
console.log(`LEDGER passed=${passed} failed=${failures.length} screenshots=${shotCount} tappedPhone=${tappedPhone} tappedDesktop=${tappedDesktop}`);
console.log(failures.length ? `RED ${failures.length}: ${failures.join("; ")}` : "GREEN faq-contact daily gate");
process.exit(failures.length ? 1 : 0);
