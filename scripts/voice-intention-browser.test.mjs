import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || undefined,
  args: ["--no-sandbox"]
});

async function dismissConsent(page) {
  const reject = page.getByRole("button", { name: /reject|απόρριψη/i });
  if (await reject.isVisible().catch(() => false)) await reject.click();
}

try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));

  // Mock the browser speech recogniser: no microphone, no paid service.
  await page.addInitScript(() => {
    localStorage.setItem("nepsis-lang", "el");
    class MockRecognition {
      constructor() { window.__mockRecognition = this; }
      start() { if (this.onstart) this.onstart(); }
      stop() { if (this.onend) this.onend(); }
      abort() { if (this.onend) this.onend(); }
    }
    window.SpeechRecognition = MockRecognition;
    window.webkitSpeechRecognition = MockRecognition;
  });

  // Mock the existing server-verified timer backend.
  await page.route("**/functions/v1/focus-timer", async route => {
    const body = JSON.parse(route.request().postData() || "{}");
    const minutes = Number(body.stage_minutes || 25);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, active: true, completed: false, remaining_seconds: minutes * 60, session_id: body.session_id || "00000000-0000-4000-8000-000000000001" })
    });
  });

  await page.goto(base + "/practice.html", { waitUntil: "domcontentloaded" });
  await dismissConsent(page);

  const entry = page.locator("#voiceIntentionEntry");
  await entry.scrollIntoViewIfNeeded();
  await entry.waitFor({ state: "visible", timeout: 15000 });
  assert.match(await entry.innerText(), /Ξεκίνα με μία πρόθεση/);

  await entry.click();
  const modal = page.locator("#voiceIntentionModal");
  await modal.waitFor({ state: "visible" });
  assert.match(await modal.innerText(), /Τι θέλεις να τελειώσεις τώρα και γιατί;/);
  assert.match(await modal.innerText(), /δεν αποθηκεύει ήχο/);

  // Speak: interim then final transcript land in the editable textarea.
  await page.locator("#voiceIntentionSpeak").click();
  await page.waitForFunction(() => window.__mockRecognition && window.__mockRecognition.lang === "el-GR");
  await page.evaluate(() => {
    const rec = window.__mockRecognition;
    const interim = [{ transcript: "να τελειώσω το κεφάλαιο", confidence: 0.6 }];
    interim.isFinal = false;
    rec.onresult({ resultIndex: 0, results: [interim] });
    const final = [{ transcript: "να τελειώσω το κεφάλαιο τέσσερα απόψε", confidence: 0.95 }];
    final.isFinal = true;
    rec.onresult({ resultIndex: 0, results: [final] });
  });
  assert.equal(await page.locator("#voiceIntentionText").inputValue(), "να τελειώσω το κεφάλαιο τέσσερα απόψε");
  await page.locator("#voiceIntentionStop").click();

  // Choose 10 minutes and start: existing intention input + existing timer.
  await page.locator('[data-voice-duration="10"]').click();
  await page.locator("#voiceIntentionStart").click();
  await page.waitForFunction(() => !document.getElementById("voiceIntentionModal").classList.contains("open"));
  assert.equal(await page.locator('#stage-10 [data-intention-input]').inputValue(), "να τελειώσω το κεφάλαιο τέσσερα απόψε");
  await page.waitForFunction(() => document.querySelector("#stage-10").classList.contains("is-running"), null, { timeout: 10000 });
  assert.equal(await page.locator("#stage-10").isVisible(), true, "the started stage card should be the visible one");

  // Pause (zen mode hides the entry while running), then reopening and
  // choosing the same started stage must warn instead of breaking it.
  await page.locator("#stage-10 [data-start]").click();
  await page.waitForFunction(() => !document.querySelector("#stage-10").classList.contains("is-running"));
  await entry.scrollIntoViewIfNeeded();
  await entry.click();
  await modal.waitFor({ state: "visible" });
  await page.locator('[data-voice-duration="10"]').click();
  await page.locator("#voiceIntentionText").fill("άλλη πρόθεση");
  await page.locator("#voiceIntentionStart").click();
  await page.waitForFunction(() => /τρέχει|ξεκινήσει/.test(document.getElementById("voiceIntentionStatus").textContent));
  assert.equal(await page.locator('#stage-10 [data-intention-input]').inputValue(), "να τελειώσω το κεφάλαιο τέσσερα απόψε",
    "a running timer's intention must not be overwritten");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.getElementById("voiceIntentionModal").classList.contains("open"));

  // Unsupported browser: typing fallback is offered immediately.
  const page2 = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page2.addInitScript(() => {
    localStorage.setItem("nepsis-lang", "en");
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;
  });
  await page2.goto(base + "/practice.html", { waitUntil: "domcontentloaded" });
  await dismissConsent(page2);
  await page2.locator("#voiceIntentionEntry").scrollIntoViewIfNeeded();
  await page2.locator("#voiceIntentionEntry").click();
  await page2.locator("#voiceIntentionModal").waitFor({ state: "visible" });
  assert.match(await page2.locator("#voiceIntentionModal").innerText(), /What do you want to finish now, and why\?/);
  assert.match(await page2.locator("#voiceIntentionStatus").innerText(), /not available|type/i);
  assert.equal(await page2.locator("#voiceIntentionSpeak").isDisabled(), true);

  // The third-party Brevo newsletter iframe reports a localStorage access
  // error in sandboxed/headless runs; that is not Nepsis code.
  const ownErrors = errors.filter(message => !/localStorage.*Access is denied/.test(message));
  assert.deepEqual(ownErrors, [], "practice page should not throw browser JavaScript errors");
  console.log("Voice intention browser checks passed.");
} finally {
  await browser.close();
}
