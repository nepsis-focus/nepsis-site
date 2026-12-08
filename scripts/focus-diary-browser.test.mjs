import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const browser = await chromium.launch({ headless: true });
const intention = "Focus intention browser check 7F3A";
const reflection = "Focus reflection browser check 9B2C";
const actions = [];

try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));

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

  await page.goto(base + "/practice.html#stage-5", { waitUntil: "domcontentloaded" });
  await page.locator("#stagePicker .stage-picker__button").first().waitFor({ state: "visible", timeout: 15000 });
  const reject = page.getByRole("button", { name: /reject|απόρριψη/i });
  if (await reject.isVisible().catch(() => false)) await reject.click();

  const choice = page.locator("#stagePicker .stage-picker__button").filter({ hasText: "5" }).first();
  if (await choice.count()) await choice.click();
  const stage = page.locator("#stage-5");
  await stage.waitFor({ state: "visible", timeout: 10000 });

  const input = stage.locator("[data-intention-input]");
  assert.equal(await input.isVisible(), true, "intention field should appear before the timer starts");
  assert.equal((await stage.locator("[data-intention-label]").textContent()).trim(), "Ποιος είναι ο στόχος σου;");
  await input.fill(intention);
  await stage.locator("[data-start]").click();

  const prep = page.locator("dialog.study-prep");
  await prep.waitFor({ state: "visible", timeout: 10000 });
  await prep.locator(".study-skip").click();

  const live = stage.locator("[data-intention-live]");
  await live.waitFor({ state: "visible", timeout: 10000 });
  assert.equal((await live.textContent()).trim(), intention, "intention should appear beneath the running timer");
  assert.equal(await input.isVisible(), false, "pre-session input should hide while the timer is running");

  const prompt = page.locator(".focus-diary-prompt");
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
  await diary.locator("#setupForm").waitFor({ state: "visible", timeout: 10000 });

  const passphrase = "x".repeat(16);
  await diary.locator("#newPass").fill(passphrase);
  await diary.locator("#confirmPass").fill(passphrase);
  await diary.locator("#setupForm button[type=submit]").click();

  await diary.locator("#diaryApp").waitFor({ state: "visible", timeout: 15000 });
  await page.getByText(/αποθηκεύτηκε με ασφάλεια|securely saved to your diary/i).waitFor({ state: "visible", timeout: 15000 });
  const entry = diary.locator("#entriesList .entry").first();
  await entry.waitFor({ state: "visible", timeout: 10000 });
  const entryText = await entry.innerText();
  assert.ok(entryText.includes(intention), "diary entry should include the focus intention");
  assert.ok(entryText.includes(reflection), "diary entry should include the reflection");

  const encrypted = await diary.evaluate(() => localStorage.getItem("nepsis-diary-encrypted-v1"));
  assert.ok(encrypted, "diary should persist its encrypted vault");
  assert.ok(!encrypted.includes(intention), "intention must not appear in plaintext in localStorage");
  assert.ok(!encrypted.includes(reflection), "reflection must not appear in plaintext in localStorage");
  assert.deepEqual(diaryNetworkRequests, [], "diary must not send private content to Supabase");
  assert.deepEqual(errors, [], "Practice and diary pages should not throw browser JavaScript errors");

  await stage.locator("[data-start]").click();
  await input.waitFor({ state: "visible", timeout: 10000 });
  assert.equal(await input.inputValue(), "", "a new session should not inherit the previous intention");
  assert.equal(await live.isVisible(), false, "the previous intention should clear when starting a new session");
  assert.equal(await page.locator(".focus-diary-prompt").count(), 0, "the previous completion prompt should clear for the new session");

  await context.close();
  console.log("Focus intention and encrypted diary handoff browser test passed.");
} finally {
  await browser.close();
}
