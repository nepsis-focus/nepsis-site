import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const LANGS = ["es", "it", "fr", "de", "pt"];

// Dictionary completeness: every English source string in data-en attributes
// must exist in every language dictionary.
const pages = ["index", "practice", "coach", "premium", "privacy", "terms", "community", "exams", "library", "diary", "my-nepsis", "about", "how", "faq", "desktop", "break", "reset", "404", "premium-success", "community-rules", "research", "contact"];
const sourceKeys = new Set();
for (const page of pages) {
  const html = await readFile(new URL("../" + page + ".html", import.meta.url), "utf8");
  for (const m of html.matchAll(/data-(?:en|placeholder-en|aria-en)="([^"]*)"/g)) {
    const value = m[1].replace(/&#10;/g, "\n").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
    if (value && /[A-Za-z]/.test(value)) sourceKeys.add(value);
  }
}
for (const lang of LANGS) {
  const dict = JSON.parse(await readFile(new URL("../assets/i18n/" + lang + ".json", import.meta.url), "utf8"));
  const missing = [...sourceKeys].filter((k) => !(k in dict));
  assert.equal(missing.length, 0, lang + " dictionary missing " + missing.length + " keys: " + missing.slice(0, 5).join(" | "));
}

const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
try {
  // Auto-detection: Italian browser, no stored choice.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "it-IT" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.NepsisI18n && document.querySelector(".nepsis-lang-select"), null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => window.NepsisI18n.lang), "it", "auto-detect Italian");
  await page.waitForTimeout(800);
  const homeText = await page.locator("body").innerText();
  assert.doesNotMatch(homeText, /Ξεκίνα μια συνεδρία|Start a session/, "home CTA translated");
  assert.equal(await page.evaluate(() => document.documentElement.lang), "it");

  // One language button only; our sheet (native names) persists choice.
  assert.equal(await page.locator(".nepsis-lang-btn").count(), 1, "exactly one language box");
  assert.equal(await page.locator("select.nepsis-lang-select").count(), 0, "no native dropdown");
  await page.locator(".nepsis-lang-btn").click();
  await page.waitForSelector(".nepsis-lang-sheet.open");
  assert.match(await page.locator(".nepsis-lang-sheet").innerText(), /Deutsch/);
  const drop = await page.evaluate(() => { const b=document.querySelector(".nepsis-lang-btn").getBoundingClientRect(); const s=document.querySelector(".nepsis-lang-sheet").getBoundingClientRect(); return {btnBottom:b.bottom, top:s.top, width:s.width, right:s.right, vw:innerWidth, overflow:document.documentElement.scrollWidth-innerWidth}; });
  assert.ok(drop.top >= drop.btnBottom && drop.top - drop.btnBottom < 24, "small dropdown directly under top button");
  assert.ok(drop.width <= 200 && drop.right <= drop.vw && drop.overflow <= 0, "dropdown small, no overflow");
  await page.locator('[data-lang-option="de"]').click();
  await page.waitForFunction(() => window.NepsisI18n && window.NepsisI18n.lang === "de", null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => localStorage.getItem("nepsis-lang")), "de");

  // Practice + voice intention in German, no Greek UI left in the modal.
  await page.goto(base + "/practice.html?lang=de", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  const entry = page.locator("#voiceIntentionEntry");
  await entry.scrollIntoViewIfNeeded();
  await entry.click();
  const modalText = await page.locator("#voiceIntentionModal").innerText();
  assert.doesNotMatch(modalText, /Τι θέλεις|Μίλα|Ξεκίνα τη συγκέντρωση/, "voice modal translated to German");
  assert.equal(await page.evaluate(() => window.NepsisI18n.speechLang), "de-DE");

  // Coach page in Italian.
  await page.goto(base + "/coach.html?lang=it", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  const coachText = await page.locator("body").innerText();
  assert.doesNotMatch(coachText, /Τι δουλεύεις σήμερα/, "coach prompt translated");

  // Greek and English regression.
  await page.goto(base + "/index.html?lang=el", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  assert.match(await page.locator("body").innerText(), /Ξεκίνα μια συνεδρία/);
  await page.goto(base + "/index.html?lang=en", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  assert.match(await page.locator("body").innerText(), /Start a session/);

  assert.deepEqual(errors, [], "page errors: " + errors.join("; "));
  console.log("i18n browser checks passed.");
} finally {
  await browser.close();
}
