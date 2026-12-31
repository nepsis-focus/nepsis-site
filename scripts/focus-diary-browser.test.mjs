import assert from "node:assert/strict";
import { chromium } from "playwright";
process.on("uncaughtException", e => { console.log(`::error title=scripts/focus-diary-browser.test.mjs crash::${String(e && e.stack || e).slice(0,900)}`); process.exit(1); });
process.on("unhandledRejection", e => { console.log(`::error title=scripts/focus-diary-browser.test.mjs crash::${String(e && e.stack || e).slice(0,900)}`); process.exit(1); });

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
const intention = "Focus intention browser check 7F3A";
const reflection = "Focus reflection browser check 9B2C";
const existingTitle = "Existing diary entry preservation check";
const existingBody = "Keep this earlier private note unchanged.";
const passphrase = "x".repeat(16);
const actions = [];

try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem("nepsis-analytics-consent-v1", "denied");
      localStorage.setItem("nepsis-lang", "el");
      sessionStorage.setItem("nepsis-book-popup-session", "1"); // pop-up has its own gate; keep clicks unobstructed
    } catch (error) {}
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));

  // Create a pre-existing encrypted diary entry first, then navigate away so the diary locks.
  await page.goto(base + "/diary.html", { waitUntil: "domcontentloaded" });

  const manifestResponse = await page.request.get(base + "/manifest.json");
  assert.equal(manifestResponse.status(), 200, "the PWA manifest should be served");
  const manifest = await manifestResponse.json();
  assert.equal(manifest.name, "Nepsis", "the installed app name should be Nepsis");
  assert.equal(manifest.display, "standalone", "the PWA should launch without browser chrome");
  assert.ok(manifest.icons.some(icon => icon.sizes === "192x192"), "the manifest should declare a 192px icon");
  assert.ok(manifest.icons.some(icon => icon.sizes === "512x512"), "the manifest should declare a 512px icon");
  await page.waitForFunction(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    return registrations.some(registration => registration.active && registration.active.scriptURL.endsWith("/sw.js"));
  }, { timeout: 15000 });
  await page.waitForFunction(async () => {
    const names = await caches.keys();
    const cacheName = names.find(name => /^nepsis-static-nepsis-v\d+$/.test(name));
    if (!cacheName) return false;
    const cache = await caches.open(cacheName);
    return Boolean(
      await cache.match(new URL("assets/css/nepsis.css", location.href)) &&
      await cache.match(new URL("assets/fonts/mplus-rounded-medium-greek.woff2", location.href)) &&
      await cache.match(new URL("assets/js/pages/diary-1.js", location.href))
    );
  }, { timeout: 20000 });
  // The suggestion to install is for people who came back, never for a first visit.
  const installPrompt = page.locator(".np-install-prompt");
  await page.waitForTimeout(1500);
  assert.equal(await installPrompt.isVisible().catch(() => false), false, "a first visit is not interrupted");
  await page.evaluate(() => localStorage.setItem("nepsis-first-seen", String(Date.now() - 3600000)));
  await page.reload({ waitUntil: "domcontentloaded" });
  await installPrompt.waitFor({ state: "visible", timeout: 10000 });
  assert.match(await installPrompt.locator(".np-install-prompt__text").textContent(), /Πρόσθεσε το Nepsis/);
  await installPrompt.locator(".np-install-prompt__install").click();
  assert.match(await installPrompt.locator(".np-install-prompt__steps").textContent(), /Κοινοποίηση.*Προσθήκη στην οθόνη Αφετηρίας/);
  await installPrompt.locator(".np-install-prompt__close").click();

  await page.locator("#setupForm").waitFor({ state: "visible", timeout: 10000 });
  await page.locator("#newPass").fill(passphrase);
  await page.locator("#confirmPass").fill(passphrase);
  await page.locator("#setupForm button[type=submit]").click();
  await page.locator("#diaryApp").waitFor({ state: "visible", timeout: 15000 });
  await page.locator("#entryDate").fill(new Date().toISOString().slice(0, 10));
  await page.locator("#entryTitle").fill(existingTitle);
  await page.locator("#entryBody").fill(existingBody);
  await page.locator("#entryForm button[type=submit]").click();
  await page.locator("#entriesList .entry").filter({ hasText: existingTitle }).waitFor({ state: "visible", timeout: 10000 });

  await page.route("**/functions/v1/focus-timer", async route => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "apikey, content-type"
        }
      });
      return;
    }
    const action = route.request().postDataJSON().action;
    actions.push(action);
    const result = action === "start"
      ? { ok: true, active: true, remaining_seconds: 1 }
      : action === "complete"
        ? { ok: true, completed: true, remaining_seconds: 0 }
        : { ok: true, active: false, remaining_seconds: 1 };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(result)
    });
  });

  // Leaving the diary page locks its in-memory key; the encrypted local record remains.
  // One timer design (2026-12-16): intention is typed in the dial builder,
  // then the custom session starts with it on the timer card.
  await page.goto(base + "/practice.html#customStage", { waitUntil: "domcontentloaded" });
  await page.locator("#flowReadyYes").click();
  await page.locator("#customDial").waitFor({ state: "visible", timeout: 15000 });
  await page.locator("#flowToRatio").click();
  await page.locator("#flowToConfirm").click();
  const builderLabel = page.locator(".custom-intention-field span");
  await page.locator('.nepsis-lang-btn').first().click(); await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}), page.locator('[data-lang-option="en"]').click()]);
  await page.waitForFunction(() => document.querySelector(".custom-intention-field span")?.textContent.trim() === "Your one thing now?", null, { timeout: 10000 });
  assert.equal((await builderLabel.textContent()).trim(), "Your one thing now?", "intention label should localize to English");
  await page.locator('.nepsis-lang-btn').first().click(); await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}), page.locator('[data-lang-option="el"]').click()]);
  await page.locator("#flowReadyYes").click();
  await page.locator("#flowToRatio").click();
  await page.locator("#flowToConfirm").click();
  assert.equal(await page.locator("#customIntention").isVisible(), true, "intention field should appear before the timer starts");
  await page.waitForFunction(() => document.querySelector(".custom-intention-field span")?.textContent.trim() === "Το ένα πράγμα σου τώρα;", null, { timeout: 10000 });
  assert.equal((await builderLabel.textContent()).trim(), "Το ένα πράγμα σου τώρα;", "intention label should localize to Greek");
  await page.evaluate(() => {
    const m = document.getElementById("customMinutes");
    m.value = "15"; m.dispatchEvent(new Event("input", { bubbles: true }));
    const b = document.getElementById("flowBlockMinutes"), r = document.getElementById("flowBreakMinutes");
    b.value = "5"; b.dispatchEvent(new Event("input", { bubbles: true }));
    r.value = "1"; r.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.locator("#customIntention").fill(intention);
  await Promise.all([page.waitForNavigation({ waitUntil: "domcontentloaded" }), page.locator("#customStart").click()]);
  const stage = page.locator("#stage-5");
  await stage.waitFor({ state: "visible", timeout: 10000 });
  const input = stage.locator("[data-intention-input]");

  assert.equal(await page.locator("dialog.study-prep[open]").count(), 0, "timer should start immediately, no prep dialog");

  const live = stage.locator("[data-intention-live]");
  await live.waitFor({ state: "visible", timeout: 10000 });
  assert.equal((await live.textContent()).trim(), intention, "intention should appear beneath the running timer");
  assert.equal(await input.isVisible(), false, "pre-session input should hide while the timer is running");

  const prompt = page.locator(".focus-diary-prompt");
  await page.locator("#customSessionOverlay [data-session-close]").click(); // the break goes on; the diary waits under it
  await page.locator(".after-more > summary").click();
  await prompt.waitFor({ state: "visible", timeout: 15000 });
  assert.ok(actions.includes("start") && actions.includes("complete"), "mock timer should start and complete");
  await prompt.locator("textarea[data-diary-reflection]").fill(reflection);

  const popupPromise = page.waitForEvent("popup");
  await prompt.locator("[data-save-diary]").click();
  const diary = await popupPromise;
  const diaryNetworkRequests = [];
  diary.on("pageerror", error => errors.push(error.message));
  diary.on("request", request => {
    const url = request.url();
    if (url.includes("supabase.co/rest") || url.includes("supabase.co/functions") || url.includes("supabase.co/auth")) {
      diaryNetworkRequests.push(url);
    }
  });
  await diary.waitForLoadState("domcontentloaded");
  await diary.locator("#unlockForm").waitFor({ state: "visible", timeout: 10000 });
  await diary.locator("#unlockPass").fill(passphrase);
  await diary.locator("#unlockForm button[type=submit]").click();

  await diary.locator("#diaryApp").waitFor({ state: "visible", timeout: 15000 });
  await page.getByText(/αποθηκεύτηκε με ασφάλεια|securely saved to your diary/i).waitFor({ state: "visible", timeout: 15000 });
  const entry = diary.locator("#entriesList .entry").filter({ hasText: intention }).first();
  await entry.waitFor({ state: "visible", timeout: 10000 });
  const entryText = await entry.innerText();
  assert.ok(entryText.includes(reflection), "diary entry should include the reflection");
  assert.equal(await diary.locator("#entriesList .entry").count(), 2, "the focus entry should append without replacing existing diary entries");
  assert.ok(await diary.locator("#entriesList .entry").filter({ hasText: existingTitle }).count(), "the earlier diary entry should remain intact");

  const encrypted = await diary.evaluate(() => localStorage.getItem("nepsis-diary-encrypted-v1"));
  assert.ok(encrypted, "diary should persist its encrypted vault");
  assert.ok(!encrypted.includes(intention), "intention must not appear in plaintext in localStorage");
  assert.ok(!encrypted.includes(reflection), "reflection must not appear in plaintext in localStorage");
  assert.deepEqual(diaryNetworkRequests, [], "diary must not send private content to Supabase");
  assert.deepEqual(errors, [], "Practice and diary pages should not throw browser JavaScript errors");

  await diary.close();
  await page.bringToFront();
  await stage.locator("[data-start]").click();
  await input.waitFor({ state: "visible", timeout: 10000 });
  assert.equal(await input.inputValue(), "", "a new session should not inherit the previous intention");
  assert.equal(await live.isVisible(), false, "the previous intention should clear when starting a new session");
  assert.equal(await page.locator(".focus-diary-prompt").count(), 0, "the previous completion prompt should clear for the new session");

  const secondIntention = "Second focus intention unlock check 4D8E";
  const secondReflection = "Second focus reflection unlock check 6A1F";
  await input.fill(secondIntention);
  await stage.locator("[data-start]").click();
  const secondPrompt = page.locator(".focus-diary-prompt");
  await page.locator(".after-more > summary").click();
  await secondPrompt.waitFor({ state: "visible", timeout: 15000 });
  await secondPrompt.locator("textarea[data-diary-reflection]").fill(secondReflection);

  const secondPopupPromise = page.waitForEvent("popup");
  await secondPrompt.locator("[data-save-diary]").click();
  const secondDiary = await secondPopupPromise;
  const secondDiaryNetworkRequests = [];
  secondDiary.on("pageerror", error => errors.push(error.message));
  secondDiary.on("request", request => {
    const url = request.url();
    if (url.includes("supabase.co/rest") || url.includes("supabase.co/functions") || url.includes("supabase.co/auth")) {
      secondDiaryNetworkRequests.push(url);
    }
  });
  await secondDiary.waitForLoadState("domcontentloaded");
  await secondDiary.locator("#unlockForm").waitFor({ state: "visible", timeout: 10000 });
  await secondDiary.locator("#unlockPass").fill(passphrase);
  await secondDiary.locator("#unlockForm button[type=submit]").click();
  await secondDiary.locator("#diaryApp").waitFor({ state: "visible", timeout: 15000 });
  await page.getByText(/αποθηκεύτηκε με ασφάλεια|securely saved to your diary/i).waitFor({ state: "visible", timeout: 15000 });

  const savedEntries = await secondDiary.locator("#entriesList .entry").allInnerTexts();
  assert.equal(savedEntries.length, 3, "unlocking an existing diary should preserve the original note and both focus entries");
  assert.ok(savedEntries.some(value => value.includes(existingTitle) && value.includes(existingBody)), "the original diary entry should remain intact after both focus saves");
  assert.ok(savedEntries.some(value => value.includes(intention) && value.includes(reflection)), "the first focus entry should remain intact");
  assert.ok(savedEntries.some(value => value.includes(secondIntention) && value.includes(secondReflection)), "the second focus entry should be appended after unlocking");
  const secondEncrypted = await secondDiary.evaluate(() => localStorage.getItem("nepsis-diary-encrypted-v1"));
  assert.ok(secondEncrypted, "the existing diary should remain encrypted after appending");
  assert.ok(!secondEncrypted.includes(secondIntention), "the second intention must not appear in plaintext in localStorage");
  assert.ok(!secondEncrypted.includes(secondReflection), "the second reflection must not appear in plaintext in localStorage");
  assert.deepEqual(secondDiaryNetworkRequests, [], "unlocking and saving must not send private content to Supabase");
  assert.deepEqual(errors, [], "Practice and diary pages should not throw browser JavaScript errors");

  await context.close();
  console.log("Focus intention and encrypted diary setup/unlock browser tests passed.");
} finally {
  await browser.close();
}
