/* Daily pair 7 gate (2026-12-25): Exams only.
 * Brief: one first action «Βάλε ένα μάθημα» centred high, hours after the
 * first subject (none preselected), one instruction, one start button with
 * no time contradiction, «Το έκανα» locked with 0 subjects/topics, own
 * topic window instead of browser prompt, Greek date dd/mm/yyyy, Lucide
 * instead of tofu/?, clean fields, Όροι in footer, final button, Πίσω
 * goes where it says. Desktop 1440 first, mobile 390 its own layout. */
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
  const page = await ctx.newPage(); page._ctx = ctx; page._errors = []; page._dialogs = 0;
  page.on("pageerror", e => page._errors.push(String(e).slice(0,200)));
  page.on("dialog", async d => { page._dialogs++; await d.dismiss(); });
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
let tappedPhone = 0, tappedDesktop = 0, shotCount = 0;
async function shoot(page, name){
  if(!shots) return;
  fs.mkdirSync(shots,{recursive:true});
  await page.evaluate(()=>scrollTo(0,0)); await page.waitForTimeout(350);
  await page.screenshot({path:`${shots}/${name}-top.png`}); shotCount++;
  await page.screenshot({path:`${shots}/${name}-full.png`, fullPage:true}); shotCount++;
}
for (const vp of [{name:"desktop",width:1440,height:900,isMobile:false,hasTouch:false},{name:"mobile",width:390,height:844,isMobile:true,hasTouch:true}]) {
  const tap = () => { if(vp.name==="mobile") tappedPhone++; else tappedDesktop++; };
  const page = await newPage(vp);
  await page.goto(`${base}/exams.html`, {waitUntil:"load"}); await page.waitForTimeout(1200);
  const st = await page.evaluate(() => {
    const vis = e => !!e && e.getBoundingClientRect().height > 0 && getComputedStyle(e).display !== "none" && getComputedStyle(e).visibility !== "hidden";
    const heroBtn = document.querySelector("#heroAddSubject");
    const hr = heroBtn && heroBtn.getBoundingClientRect();
    const text = document.querySelector("main").innerText;
    return {
      heroText: heroBtn ? heroBtn.innerText.trim() : "",
      heroTop: hr ? Math.round(hr.top + scrollY) : null,
      heroCxOff: hr ? Math.round(Math.abs(hr.left + hr.width/2 - innerWidth/2)) : null,
      heroH: hr ? Math.round(hr.height) : 0,
      hoursVisible: vis(document.querySelector(".exam-plan-hours")),
      tabsVisible: vis(document.querySelector(".exam-plan-tabs")),
      doneVisible: [...document.querySelectorAll("[data-plan-done]")].some(vis),
      openSubjectVisible: vis(document.querySelector("#openSubject")),
      badTime: ["Έτοιμος για 5 λεπτά","Ξεκίνα 10 λεπτά","Start 10 minutes"].filter(w=>text.includes(w)),
      mockEl: /\bMock\b/.test(text),
      tofu: /[�▯↺]/.test(text),
      revisionSvg: document.querySelectorAll("#revisionList svg").length,
      foot: [...document.querySelectorAll("footer a")].map(a=>a.getAttribute("href")),
      finalCta: (()=>{const a=document.querySelector(".exams-final-cta");return a?{text:a.innerText.trim(),href:a.getAttribute("href")}:null;})(),
      back: document.querySelector(".nav-home-back")?.getAttribute("href") || "",
      overflowX: document.documentElement.scrollWidth - innerWidth,
    };
  });
  check(`${vp.name} exams one first action high+centred`, st.heroText === "Βάλε ένα μάθημα" && st.heroTop !== null && st.heroTop < vp.height && st.heroCxOff <= 90 && st.heroH >= 48, JSON.stringify(st));
  check(`${vp.name} exams hours/tabs after first subject`, !st.hoursVisible && !st.tabsVisible && !st.openSubjectVisible);
  check(`${vp.name} exams Το έκανα locked with 0 subjects`, !st.doneVisible);
  check(`${vp.name} exams no time contradiction / Mock EL / tofu`, st.badTime.length===0 && !st.mockEl && !st.tofu, st.badTime.join(","));
  check(`${vp.name} exams revision empty state Lucide svg`, st.revisionSvg >= 1, String(st.revisionSvg));
  check(`${vp.name} exams footer Όροι`, st.foot.some(h=>h==="terms"||h.endsWith("/terms")), st.foot.join(","));
  check(`${vp.name} exams final button, no preset minutes`, !!st.finalCta && /χρονόμετρο/.test(st.finalCta.text) && !/\d+\s*λεπτ/.test(st.finalCta.text) && /practice/.test(st.finalCta.href), JSON.stringify(st.finalCta));
  check(`${vp.name} exams Πίσω -> more`, /\/more$/.test(st.back), st.back);
  check(`${vp.name} exams no overflowX`, st.overflowX <= 0, String(st.overflowX));
  await shoot(page, `exams-${vp.name}-empty`);

  /* hero button opens subject modal, Greek date field */
  await page.click("#heroAddSubject"); tap(); await page.waitForTimeout(500);
  const modal = await page.evaluate(() => {
    const m = document.querySelector("#subjectModal");
    const d = document.querySelector("#subjectDate");
    const name = document.querySelector("#subjectName");
    const cs = name && getComputedStyle(name);
    return { open: m.classList.contains("open"), dateType: d.type, datePh: d.placeholder,
      padL: cs ? parseFloat(cs.paddingLeft) : 0, color: cs?.color, bg: cs?.backgroundColor };
  });
  check(`${vp.name} exams subject window + Greek date dd/mm/yyyy`, modal.open && modal.dateType === "text" && /ημέρα\/μήνας\/χρόνος|15\/02\/2027/.test(modal.datePh), JSON.stringify(modal));
  check(`${vp.name} exams fields clean padding`, modal.padL >= 16, JSON.stringify(modal));
  if (shots) { await page.screenshot({path:`${shots}/exams-${vp.name}-subject-modal.png`}); shotCount++; }
  await page.fill("#subjectName", "Βιολογία");
  await page.fill("#subjectDate", "15/02/2027");
  await page.fill("#subjectTopics", "Κεφάλαιο 3");
  await page.click("#subjectForm button[type=submit]"); tap(); await page.waitForTimeout(700);
  const after = await page.evaluate(() => {
    const vis = e => !!e && e.getBoundingClientRect().height > 0 && getComputedStyle(e).display !== "none";
    return {
      subject: document.querySelector("#subjectList")?.innerText.includes("Βιολογία"),
      modalClosed: !document.querySelector("#subjectModal").classList.contains("open"),
      hoursVisible: vis(document.querySelector(".exam-plan-hours")),
      preselected: document.querySelectorAll("#planHours .plan-chip.is-on").length,
      stored: JSON.parse(localStorage.getItem("nepsis-planner-v1")||"{}").subjects?.[0]?.date,
    };
  });
  check(`${vp.name} exams subject saved, Greek date stored ISO`, after.subject && after.modalClosed && after.stored === "2027-02-15", JSON.stringify(after));
  check(`${vp.name} exams hours appear, none preselected`, after.hoursVisible && after.preselected === 0, JSON.stringify(after));

  /* hours + priority -> today block, tabs work */
  await page.locator('[data-plan-hours="2"]').scrollIntoViewIfNeeded();
  await page.click('[data-plan-hours="2"]'); tap(); await page.waitForTimeout(400);
  await page.click('[data-plan-prio="Βιολογία"]'); tap(); await page.waitForTimeout(500);
  const block = await page.evaluate(() => document.querySelector("#planToday")?.innerText || "");
  check(`${vp.name} exams today block after hours+priority`, /Βιολογία/.test(block) && /120|60/.test(block), block.slice(0,120));
  await page.click('[data-plan-tab="review"]'); tap(); await page.waitForTimeout(400);
  const doneBtn = page.locator('[data-plan-done="review"]');
  check(`${vp.name} exams Το έκανα enabled with topic`, await doneBtn.count() === 1 && await doneBtn.isEnabled());
  await doneBtn.click(); tap(); await page.waitForTimeout(400);
  check(`${vp.name} exams Το έκανα records`, /Έγινε σήμερα/.test(await page.evaluate(()=>document.querySelector("#planTabPanel").innerText)));
  await page.click('[data-plan-tab="check"]'); tap(); await page.waitForTimeout(300);
  await page.click('[data-plan-tab="mock"]'); tap(); await page.waitForTimeout(300);
  check(`${vp.name} exams tabs check+δοκιμαστική`, /Δοκιμαστική/.test(await page.evaluate(()=>document.querySelector("#planTabPanel").innerText)));

  /* add topic: own window, no browser prompt */
  const addTopic = page.locator("[data-add]").first();
  await addTopic.scrollIntoViewIfNeeded(); await addTopic.click(); tap(); await page.waitForTimeout(500);
  check(`${vp.name} exams topic own window, no prompt`, await page.evaluate(()=>document.querySelector("#topicModal")?.classList.contains("open")) && page._dialogs === 0, `dialogs=${page._dialogs}`);
  if (shots) { await page.screenshot({path:`${shots}/exams-${vp.name}-topic-modal.png`}); shotCount++; }
  await page.fill("#topicName", "Κεφάλαιο 4");
  await page.click("#topicForm button[type=submit]"); tap(); await page.waitForTimeout(500);
  check(`${vp.name} exams topic added`, /Κεφάλαιο 4/.test(await page.evaluate(()=>document.querySelector("#subjectList").innerText)));
  /* revision add: same own window */
  await page.locator("#addRevision").scrollIntoViewIfNeeded();
  await page.click("#addRevision"); tap(); await page.waitForTimeout(500);
  await page.fill("#topicName", "Επανάληψη κεφαλαίου 3");
  await page.click("#topicForm button[type=submit]"); tap(); await page.waitForTimeout(500);
  check(`${vp.name} exams revision topic added, still no prompt`, /Επανάληψη κεφαλαίου 3/.test(await page.evaluate(()=>document.querySelector("#revisionList").innerText)) && page._dialogs === 0);
  const rows = await page.evaluate(() => {
    const r = document.querySelector(".topic-row"); const cs = r && getComputedStyle(r);
    const chip = document.querySelector('#planHours .plan-chip.is-on'); const ccs = chip && getComputedStyle(chip);
    return { rowBg: cs?.backgroundColor, rowColor: cs?.color, chipBg: ccs?.backgroundColor, chipText: chip?.innerText };
  });
  check(`${vp.name} exams topic rows dark readable, selected hour visible`, !!rows.rowBg && !/rgb\(25\d, 2[0-9]\d/.test(rows.rowBg) && rows.chipText === "2ω" && /251, 186, 114/.test(rows.chipBg||""), JSON.stringify(rows));
  check(`${vp.name} exams subject survives revision add`, /Βιολογία/.test(await page.evaluate(()=>document.querySelector("#subjectList").innerText)) && await page.evaluate(()=>JSON.parse(localStorage.getItem("nepsis-planner-v1")).subjects.length===1));
  /* Escape closes topic window */
  await page.click("#addRevision"); tap(); await page.waitForTimeout(400);
  await page.keyboard.press("Escape"); tap(); await page.waitForTimeout(400);
  check(`${vp.name} exams topic window Escape closes`, await page.evaluate(()=>!document.querySelector("#topicModal").classList.contains("open")));
  await page.evaluate(()=>scrollTo(0,document.body.scrollHeight)); await page.waitForTimeout(500);
  await shoot(page, `exams-${vp.name}-filled`);
  check(`${vp.name} exams no page errors`, page._errors.length===0, page._errors.join(" | "));
  await page._ctx.close();

  /* EN sanity */
  const en = await newPage(vp, "en");
  await en.goto(`${base}/exams.html`, {waitUntil:"load"}); await en.waitForTimeout(1000);
  const enSt = await en.evaluate(() => ({
    hero: document.querySelector("#heroAddSubject")?.innerText.trim() || "",
    mockTab: document.querySelector('[data-plan-tab="mock"]')?.innerText.trim() || "",
    final: document.querySelector(".exams-final-cta")?.innerText.trim() || "",
  }));
  check(`${vp.name} exams EN hero/final English`, /Add a subject/.test(enSt.hero) && /timer/i.test(enSt.final), JSON.stringify(enSt));
  await en._ctx.close();
}
console.log(`\nEXAMS DAILY: ${passed} passed, ${failures.length} failed; tapped phone=${tappedPhone} desktop=${tappedDesktop}; screenshots=${shotCount}`);
if (failures.length) { console.log("FAILURES: " + failures.join(" | ")); process.exit(1); }
await browser.close();
