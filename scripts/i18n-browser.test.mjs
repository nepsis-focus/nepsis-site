import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const LANGS = ["es", "it", "fr", "de", "pt"];

// Every English source string of the interface must exist in every language dictionary. Four long articles
// are not translated yet and are shown in English there: that list may only get shorter.
const UI = ["index", "practice", "coach", "premium", "terms", "community", "exams", "panellinies", "library", "diary", "my-nepsis", "about", "how", "desktop", "break", "reset", "404", "offline", "premium-success", "community-rules", "research", "contact", "card", "more", "focus-zone", "faq", "privacy", "tips/index", "tips/ai-in-studying", "tips/check-the-source", "tips/no-mobile-internet"];
const LONG = ["tips/active-recall", "tips/phone-in-another-room", "tips/laptop-escape", "tips/sound-not-sight"];
const strings = async (pages) => {
  const keys = new Set();
  for (const page of pages) {
    const html = await readFile(new URL("../" + page + ".html", import.meta.url), "utf8");
    for (const m of html.matchAll(/data-(?:en|placeholder-en|aria-en)="([^"]*)"/g)) {
      const value = m[1].replace(/&#10;/g, "\n").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
      if (value && /[A-Za-z]/.test(value)) keys.add(value);
    }
  }
  return keys;
};
const uiKeys = await strings(UI), longKeys = await strings(LONG);
for (const lang of LANGS) {
  const dict = JSON.parse(await readFile(new URL("../assets/i18n/" + lang + ".json", import.meta.url), "utf8"));
  const missing = [...uiKeys].filter((k) => !(k in dict));
  assert.equal(missing.length, 0, lang + " dictionary missing " + missing.length + " keys: " + missing.slice(0, 5).join(" | "));
  const waiting = [...longKeys].filter((k) => !(k in dict)).length;
  assert.ok(waiting <= 147, lang + ": more long texts without translation than before: " + waiting);
}

const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
try {
  // Auto-detection: Italian browser, no stored choice. No page of the interface shows Greek to that person.
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "it-IT", serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + "/index.html", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.documentElement.lang === "it", null, { timeout: 15000 });
  await page.waitForFunction(() => window.NepsisI18n?.lang === "it");
  const greek = [], queue = [...UI];
  await Promise.all([1, 2, 3].map(async () => {
    const tab = await ctx.newPage();
    tab.on("pageerror", (e) => errors.push(e.message));
    while (queue.length) {
      const name = queue.shift();
      await tab.goto(base + "/" + name + ".html", { waitUntil: "load" });
      await tab.waitForTimeout(1200);
      const lines = await tab.evaluate(() => document.body.innerText.split("\n").filter((l) => /[α-ωά-ώ]{3}/i.test(l.replace(/#\S+/g, "")) && /* #names of Discord channels stay as they are */ !/^Ελληνικά$/.test(l.trim())));
      if (lines.length) greek.push(name + ": " + lines.slice(0, 6).join(" | "));
    }
    await tab.close();
  }));
  assert.deepEqual(greek, [], "Greek left for an Italian visitor");

  // One language button only; our sheet (native names) persists choice.
  assert.equal(await page.locator(".nepsis-lang-btn").count(), 1, "exactly one language box");
  assert.equal(await page.locator("select.nepsis-lang-select").count(), 0, "no native dropdown");
  await page.locator(".nepsis-lang-btn").click();
  await page.waitForSelector(".nepsis-lang-sheet.open");
  assert.match(await page.locator(".nepsis-lang-sheet").innerText(), /Deutsch/);
  const sheet = await page.locator(".nepsis-lang-sheet").boundingBox();
  assert.ok(sheet.x >= 0 && sheet.x + sheet.width <= 390 && sheet.y + sheet.height <= 844, "the list of languages fits the screen");
  await page.locator('[data-lang-option="de"]').click();
  await page.waitForFunction(() => window.NepsisI18n && window.NepsisI18n.lang === "de", null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => localStorage.getItem("nepsis-lang")), "de");

  // Practice + voice intention in German, no Greek UI left in the modal.
  await page.goto(base + "/practice.html?lang=de", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  const entry = page.locator("#voiceIntentionEntry");
  await page.evaluate(() => document.querySelectorAll(".practice-more").forEach((d) => { d.open = true; }));
  await entry.scrollIntoViewIfNeeded();
  await entry.click();
  const modalText = await page.locator("#voiceIntentionModal").innerText();
  assert.doesNotMatch(modalText, /Τι θέλεις|Μίλα|Ξεκίνα τη συγκέντρωση/, "voice modal translated to German");
  assert.equal(await page.evaluate(() => window.NepsisI18n.speechLang), "de-DE");

  // What scripts write: numbers, lengths of time and dates inside a sentence, and the choice about statistics.
  const built = await page.evaluate(() => [window.NepsisI18n.translate("Stage 3"), window.NepsisI18n.translate("Every 1 hour of study, 20 minutes to breathe."),
    window.NepsisI18n.translate("You’ll study 3 hours · Total 3h 40m"), window.NepsisI18n.translate("December 2026"), window.NepsisI18n.translate("Nobody wrote this 5")]);
  assert.deepEqual(built, ["Stufe 3", "Nach 1 Stunde Lernen 20 Minuten zum Durchatmen.", "Du lernst 3 Stunden · Gesamt 3 h 40 min", "Dezember 2026", "Nobody wrote this 5"]);
  await page.keyboard.press("Escape");
  await page.evaluate(() => document.querySelector("[data-nepsis-analytics-settings]").click());
  await page.waitForFunction(() => document.querySelector("#nepsis-consent-title").textContent === "Optionale Statistiken");
  assert.equal(await page.locator(".nepsis-consent-close").getAttribute("aria-label"), "Ohne Auswahl schließen");
  assert.match(await page.locator(".nepsis-lang-btn").getAttribute("aria-label"), /^DE, Deutsch/, "the name of the button starts with what it shows");

  // Greek and English regression.
  await page.goto(base + "/index.html?lang=el", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  assert.match(await page.locator("body").innerText(), /Ξεκίνα 25 λεπτά/);
  await page.goto(base + "/index.html?lang=en", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(600);
  assert.match(await page.locator("body").innerText(), /Start 25 minutes/);

  assert.deepEqual(errors, [], "page errors: " + errors.join("; "));
  console.log("i18n browser checks passed.");
} finally {
  await browser.close();
}
