// Every function of the site, pressed the way a person presses it, on a phone and on a computer.
// Each flow starts from a fresh visitor. The timer server is imitated; nothing leaves this machine.
//   node scripts/functions-browser.test.mjs [part of a flow name]
import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = (process.env.SITE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const only = process.argv[2] || "";
const flows = {};
const text = (page, selector) => page.locator(selector).first().innerText();
const seen = (page, selector) => page.locator(selector).first().waitFor({ state: "visible" });
// The clock rolls its digits, so the time is what its first five characters say.
const clock = (page, selector) => page.locator(selector).first().evaluate((e) => e.textContent.slice(0, 5));
const stored = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);

/* ---- timer ---- */
flows["home: a time starts the timer"] = async (page) => {
  await page.goto(base + "/");
  await page.locator('.time-choice[data-minutes="10"]').click();
  await page.waitForURL(/practice/);
  await seen(page, "#stage-10.is-running");
  assert.match(await clock(page, "#stage-10 [data-time]"), /^(10:00|09:5\d)$/);
};
flows["home: the dial turns with the keyboard and sets the start button"] = async (page) => {
  await page.goto(base + "/");
  const knob = page.locator(".dial__knob").first();
  await knob.focus();
  await page.keyboard.press("ArrowRight");
  const minutes = await knob.getAttribute("aria-valuenow");
  assert.notEqual(minutes, "25");
  assert.match(await text(page, "#heroStart"), new RegExp(`Ξεκίνα ${minutes} λεπτά`));
};
flows["home: the dial turns by dragging"] = async (page) => {
  await page.goto(base + "/");
  await page.waitForTimeout(400);
  const box = await page.locator(".dial").first().boundingBox();
  const at = (deg, r = 0.17) => [box.x + box.width * (0.5 + r * Math.sin(deg * Math.PI / 180)), box.y + box.height * (0.5 - r * Math.cos(deg * Math.PI / 180))];
  await page.mouse.move(...at(150)); await page.mouse.down();
  for (let deg = 150; deg <= 270; deg += 15) await page.mouse.move(...at(deg));
  await page.mouse.up();
  assert.notEqual(await page.locator(".dial__knob").first().getAttribute("aria-valuenow"), "25");
};
flows["practice: start, pause, continue, reset"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="5"]').click();
  await seen(page, "#stage-5.is-running");
  const button = page.locator("#stage-5 [data-start]");
  await page.waitForFunction(() => /^04:5/.test(document.querySelector("#stage-5 [data-time]").textContent));
  await button.click();
  await page.waitForFunction(() => !document.querySelector("#stage-5").classList.contains("is-running") || /Συνέχ/.test(document.querySelector("#stage-5 [data-start]").textContent));
  const paused = await clock(page, "#stage-5 [data-time]");
  await page.waitForTimeout(1500);
  assert.equal(await clock(page, "#stage-5 [data-time]"), paused, "the time stands still while paused");
  await button.click();
  await page.waitForFunction((t) => document.querySelector("#stage-5 [data-time]").textContent.slice(0, 5) !== t, paused);
  if (!(await page.locator("#stage-5 [data-reset]").isVisible())) await button.click();
  await page.locator("#stage-5 [data-reset]").click();
  await page.waitForFunction(() => document.querySelector("#stage-5 [data-time]").textContent.startsWith("05:00"));
};
flows["practice: a finished stage gives a break, is saved and shows in the calendar"] = async (page) => {
  page.server.seconds = 2;
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="5"]').click();
  await seen(page, "[data-finish-break]");
  const progress = JSON.parse(await stored(page, "nepsis-progress:guest"));
  assert.equal(Object.values(progress.days)[0][0], 5, "five minutes saved on this device");
  await page.locator("[data-finish-break]").click();
  assert.ok(await page.locator(".stage-done-check").evaluate((tick) => tick.getBoundingClientRect().width < 40), "the tick is a small sign, not a cover");
  await seen(page, "[data-break-count]");
  await page.locator("[data-finish-close]").click();
  await page.goto(base + "/my-nepsis");
  await page.waitForFunction(() => /5/.test(document.querySelector("main").innerText));
  await page.locator("#history summary").click();
  assert.match(await text(page, "#historyList"), /5/);
};
flows["practice: reload while running keeps the time"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="25"]').click();
  await seen(page, "#stage-25.is-running");
  await page.waitForFunction(() => /session_id":"0/.test(localStorage.getItem("nepsis-timer-session-25") || ""));
  await page.goto(base + "/practice");
  await seen(page, "#stage-25.is-running");
};
flows["practice: own plan with breaks"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator("#practicePlanSummary").click();
  await page.locator("#flowReadyYes").click();
  await page.locator('[data-free-minutes="120"]').click();
  await page.locator("#flowToRatio").click();
  await page.locator('[data-custom-pattern="30"]').click();
  await page.locator("#flowToConfirm").click();
  assert.match(await text(page, "#flowPlanSummary"), /διαβάσεις/);
  await page.locator("#customIntention").fill("Κεφάλαιο 2");
  await page.locator("#customStart").click();
  await seen(page, ".stage-custom.is-running, .stage.is-running");
  assert.match(await page.locator("main").innerText(), /Κεφάλαιο 2/);
};
/* Alexandros, 2026-12-26: with 25 minutes already running, the hour he chose came out as 25 again. */
const ownPlan = async (page, pattern) => {
  await page.locator("#practicePlanSummary").click();
  await page.locator("#flowReadyYes").click();
  await page.locator("#flowToRatio").click();
  await page.locator(`[data-custom-pattern="${pattern}"]`).click();
  await page.locator("#flowToConfirm").click();
  await page.locator("#customStart").click();
  await seen(page, `#stage-${pattern}.stage-custom.is-running`);
  await page.waitForFunction((n) => /session_id":"0/.test(localStorage.getItem("nepsis-timer-session-custom:" + n) || ""), pattern);
};
const running = (page) => page.evaluate(() => [...document.querySelectorAll(".stage.is-running")].map((one) => one.id + " " + one.querySelector("[data-time]").getAttribute("aria-label").slice(0, 2)).join());
flows["practice: own hour while 25 minutes run is an hour, also after a reload"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="25"]').click();
  await seen(page, "#stage-25.is-running");
  await page.locator("#focusRest").click();
  await ownPlan(page, 60);
  assert.match(await running(page), /^stage-60 (1:|59)$/);
  await page.reload(); await seen(page, "#stage-60.is-running");
  assert.match(await running(page), /^stage-60 (1:|59)$/, "the same hour after a reload");
  await page.goto(base + "/"); await page.goto(base + "/practice"); await seen(page, "#stage-60.is-running");
  assert.match(await running(page), /^stage-60 (1:|59)$/, "the same hour after leaving and coming back");
  assert.equal(await stored(page, "nepsis-timer-session-25"), null, "the old timer does not go on behind it");
  await page.locator("#focusRest").click();
  await page.locator("#stage-60 [data-reset]").click();
  await seen(page, '.growth-quick__choice[data-minutes="25"]');
  assert.equal(await running(page), "", "a reset plan brings the times back");
};
flows["practice: a new plan never gets the time an old plan left"] = async (page) => {
  await page.goto(base + "/practice"); await ownPlan(page, 60);
  Object.values(page.server.sessions)[0].since -= 20 * 60000;
  await page.goto(base + "/practice?custom=1&coachStart=60&customTotal=60&customBlock=60&customBreak=20&customRemaining=60#stage-60");
  await seen(page, "#stage-60.is-running");
  assert.match(await running(page), /^stage-60 (1:|59)$/);
};
flows["practice: a plan reloaded in the middle still gives its break"] = async (page) => {
  await page.goto(base + "/practice"); await ownPlan(page, 30);
  Object.values(page.server.sessions)[0].since -= 30 * 60000 - 2500;
  await page.reload();
  await seen(page, "#customSessionOverlay .custom-break-count");
};
flows["practice: a plan that ends while the page reloads still gives its break"] = async (page) => {
  await page.addInitScript(() => { navigator.serviceWorker.register = () => new Promise(() => {}); }); // files come from the network
  await page.goto(base + "/practice"); await ownPlan(page, 30);
  Object.values(page.server.sessions)[0].since -= 30 * 60000 + 1000;
  /* a slow phone: the script that shows the break arrives after the answer of the timer */
  await page.route("**/custom-stage.js*", async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue(); });
  await page.reload();
  await seen(page, "#customSessionOverlay .custom-break-count");
};
flows["practice: another time from the home page replaces the running one"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="45"]').click(); await seen(page, "#stage-45.is-running");
  await page.goto(base + "/"); await page.locator('.time-choice[data-minutes="10"]').click();
  await seen(page, "#stage-10.is-running"); await page.waitForTimeout(600);
  assert.match(await running(page), /^stage-10 (10|09)$/);
  await page.waitForTimeout(900);
  assert.ok(await page.locator("#stage-10 [data-time]").evaluate((time) => time.getBoundingClientRect().top > 60 && time.getBoundingClientRect().bottom < innerHeight), "the new timer is on the screen");
};
flows["practice: 25 minutes that ended while away are counted once"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="25"]').click(); await seen(page, "#stage-25.is-running");
  Object.values(page.server.sessions)[0].since -= 26 * 60000;
  await page.goto(base + "/practice?growthStart=25#stage-25");
  await seen(page, "[data-finish-break]"); await page.waitForTimeout(600);
  assert.equal(await running(page), "", "nothing new starts behind the finish window");
  assert.equal(Object.values(JSON.parse(await stored(page, "nepsis-progress:guest")).days)[0].length, 1);
};
flows["practice: a paused time says continue after a reload and can be reset"] = async (page) => {
  await page.goto(base + "/practice"); await ownPlan(page, 30);
  await page.waitForTimeout(1200);
  await page.locator("#stage-30 [data-start]").click();
  await page.waitForFunction(() => /Συνέχ/.test(document.querySelector("#stage-30 [data-start]").textContent));
  await page.reload();
  await page.waitForFunction(() => /Συνέχ/.test(document.querySelector("#stage-30 [data-start]").textContent));
  await page.locator("#stage-30 [data-reset]").click();
  await seen(page, '.growth-quick__choice[data-minutes="25"]');
};
flows["practice: after the finish one window at a time, and the note is saved"] = async (page) => {
  page.server.seconds = 2;
  await page.addInitScript(() => sessionStorage.removeItem("nepsis-book-popup-session"));
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="5"]').click();
  /* Someone who starts to write at once, however busy the machine that plays them. */
  await page.evaluate(() => document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-finish-close]")) return;
    (function begin() { const field = document.querySelector(".reflection-card.open textarea"); if (field) field.focus(); if (!field || field !== document.activeElement) requestAnimationFrame(begin); })();
  }));
  await page.locator("[data-finish-close]").click();
  const note = page.locator(".reflection-card.open");
  await seen(page, ".reflection-card.open");
  assert.equal(await note.evaluate((card) => getComputedStyle(card).position), "relative", "the note lies in the page and covers nothing");
  await note.locator("textarea").fill("Καλά");
  await page.waitForTimeout(2200);
  assert.equal(await page.locator("html.book-popup-open").count(), 0, "no offer over someone who writes");
  await note.locator("[data-save]").click();
  assert.match(await stored(page, "nepsis-last-reflection"), /Καλά/);
  await seen(page, "#bookPopupSheet"); await page.waitForTimeout(500);
  await page.locator("#bookPopupSheet .book-popup-dismiss").click();
  await page.waitForFunction(() => !document.documentElement.classList.contains("book-popup-open"));
};
flows["break: the phone's back leaves the game, then the page"] = async (page) => {
  await page.goto(base + "/more"); await page.goto(base + "/break");
  await page.locator(".break-menu button").first().click(); await seen(page, "#breakStage");
  await page.goBack(); await seen(page, ".break-menu"); assert.match(page.url(), /break/);
  await page.locator(".break-menu button").nth(1).click(); await page.locator("#breakBack").click(); await seen(page, ".break-menu");
  await page.goBack(); await page.waitForURL(/more/);
};
flows["practice: own plan goes back a step"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator("#practicePlanSummary").click();
  await page.locator("#flowReadyNotYet").click();
  assert.ok((await text(page, "#flowReadyNote")).length > 5);
  await page.locator("#flowReadyYes").click();
  await page.locator('[data-flow-step="2"] [data-flow-back]').click();
  await seen(page, "#flowReadyYes");
};
flows["practice: a thought is parked and deleted"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="10"]').click();
  await seen(page, "#stage-10.is-running");
  await page.locator("#focusRest").click();
  await page.locator("#stage-10 [data-park-input]").fill("να πάρω γάλα");
  await page.locator("#stage-10 [data-park-save]").click();
  await page.waitForFunction(() => document.querySelector("#stage-10 [data-park-ok]").textContent.trim());
  await page.locator("#stage-10 [data-park-review] summary").click();
  assert.match(await text(page, "#stage-10 [data-park-list]"), /γάλα/);
  page.once("dialog", (d) => d.accept());
  await page.locator("#stage-10 [data-park-clear]").click();
  await page.waitForFunction(() => !/γάλα/.test(document.querySelector("#stage-10").innerText));
};
flows["practice: intention goes to the timer"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator("#practiceMore > summary").click(); await page.locator("#practiceIntention > summary").click();
  await page.locator("#voiceIntentionEntry").click();
  await seen(page, "#voiceIntentionModal.open, #voiceIntentionModal[open], .vi-modal.open");
  await page.locator("#voiceIntentionText").fill("Να τελειώσω την άσκηση 4");
  await page.locator("#voiceIntentionStart").click();
  await seen(page, ".stage.is-running");
  assert.match(await page.locator("#stageGrid").innerText(), /άσκηση 4/);
};
flows["practice: the quiz proposes a stage"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator("#practiceMore > summary").click(); await page.locator("#practiceKnowledge > summary").click();
  const answers = page.locator("#quiz button");
  for (let i = 0; i < 6; i++) {
    const open = await page.evaluate(() => { const q = [...document.querySelectorAll("#quiz .q, #quiz [data-q], #quiz .quiz-q")]; return q.length; });
    const next = answers.nth(open ? i * 3 : 0);
    if (!(await next.count())) break;
    await next.click();
  }
  assert.match(await text(page, "#quiz"), /λεπτ/);
};
flows["practice: music and rain choices"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator("#practiceSound > summary").click();
  await page.locator('#musicPicks [data-idx="1"]').click();
  assert.equal(await page.locator('#musicPicks [data-idx="1"]').getAttribute("aria-pressed"), "true");
  await page.locator("#musicFrame iframe").waitFor({ state: "attached" });
  await page.locator('#musicPicks [data-idx="none"]').click();
  await page.waitForFunction(() => !document.querySelector("#musicFrame iframe"));
  await page.locator('#ambientPicks [data-ambient="0"]').click();
  await page.locator("#ambientFrame iframe").waitFor({ state: "attached" });
};
flows["practice: calendar changes month"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator("#practiceMore > summary").click(); await page.locator("#practiceExtras > summary").click();
  const before = await text(page, "#calendar");
  await page.locator('#calendar button[aria-label*="ροηγούμεν"]').click();
  assert.notEqual(await text(page, "#calendar"), before);
};
/* The same timer with the phone face down, or in full screen on a computer. */
const isComputer = (page) => page.viewportSize().width >= 920;
const lie = async (page, flat, ms) => {
  for (let t = 0; t < ms; t += 100) {
    await page.evaluate((f) => {
      const e = new Event("devicemotion");
      e.accelerationIncludingGravity = { x: f ? 0 : 9.8, y: 0, z: f ? -9.8 : 0 }; e.acceleration = { x: 0, y: 0, z: 0 };
      dispatchEvent(e);
    }, flat);
    await page.waitForTimeout(100);
  }
};
const startDown = async (page) => {
  await page.goto(base + "/practice");
  await page.evaluate(() => { DeviceMotionEvent.requestPermission = async () => "granted"; });
  await page.locator("#downStart").click();
  await seen(page, ".down-sheet[open]");
  await page.locator("[data-down-go]").click();
  await seen(page, "html.is-guarded #stage-25.is-running");
  await page.waitForTimeout(2700);
};
const breakAway = (page) => isComputer(page) ? page.evaluate(() => document.exitFullscreen()) : lie(page, false, 1300);
flows["phone down: leaving calls you back, and the timer goes on"] = async (page) => {
  await startDown(page);
  if (isComputer(page)) assert.ok(await page.evaluate(() => !!document.fullscreenElement), "a computer opens in full screen");
  else await lie(page, true, 3500);
  await breakAway(page);
  await seen(page, ".down-warn[open]");
  assert.match(await text(page, ".down-warn"), isComputer(page) ? /Γύρνα στο χρονόμετρο/ : /Άσε το κινητό κάτω/);
  if (isComputer(page)) await page.locator(".down-warn .btn").click();
  else await lie(page, true, 1300); // putting it back is enough
  await page.locator(".down-warn").waitFor({ state: "hidden" });
  if (isComputer(page)) await page.waitForFunction(() => !!document.fullscreenElement);
  assert.ok(await page.evaluate(() => NepsisTimer.current().running));
  assert.match(await text(page, ".down-chances"), /Ευκαιρίες: 2/);
  await page.locator("#stage-25 [data-start]").click(); // the person's own pause is not leaving
  await page.waitForTimeout(400);
  assert.equal(await page.locator(".down-warn[open]").count(), 0);
};
flows["phone down: not coming back pauses the timer and keeps the minutes"] = async (page) => {
  await startDown(page);
  if (!isComputer(page)) await lie(page, true, 3500);
  await breakAway(page);
  await seen(page, ".down-warn[open]");
  await page.locator(".down-warn", { hasText: "έκανε παύση" }).waitFor({ timeout: 14000 });
  await page.waitForFunction(() => !NepsisTimer.current().running, null, { timeout: 5000 });
  assert.match(await clock(page, "#stage-25 [data-time]"), /^24:/);
  await page.locator(".down-warn .btn").click();
  await seen(page, "html.is-guarded #stage-25.is-running");
};
flows["phone down: continuing while the pause is still on its way starts the timer again"] = async (page) => {
  await startDown(page);
  if (!isComputer(page)) await lie(page, true, 3500);
  page.server.slow = 2000;
  await breakAway(page);
  await page.locator(".down-warn", { hasText: "έκανε παύση" }).waitFor({ timeout: 14000 });
  await page.locator(".down-warn .btn").click();
  await page.waitForTimeout(5000);
  assert.equal(await page.evaluate(() => NepsisTimer.current().running), true);
  await seen(page, "html.is-guarded #stage-25.is-running");
};
flows["phone down: it can be chosen while the timer runs"] = async (page) => {
  await page.goto(base + "/practice?growthStart=10");
  await seen(page, "#stage-10.is-running");
  await page.locator(".down-live").click();
  await page.locator("[data-down-go]").click();
  await seen(page, "html.is-guarded #stage-10.is-running");
};
flows["phone down: a finished session puts its credits on the card"] = async (page) => {
  page.server.seconds = 3;
  await page.goto(base + "/focus-zone");
  await page.locator('a[href="practice?down=1"]').click();
  await seen(page, ".down-sheet[open]");
  await page.locator("[data-down-go]").click();
  await seen(page, ".timer-finish-down");
  assert.match(await text(page, ".timer-finish-down"), /credits/);
  assert.equal(JSON.parse(await stored(page, "nepsis-focus-card-v1")).sessions, 1);
  await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 });
};
flows["phone down: a full screen that opens too late does not stay"] = async (page) => {
  if (!isComputer(page)) return;
  page.server.seconds = 2;
  await page.goto(base + "/practice?down=1");
  await seen(page, ".down-sheet[open]");
  await page.evaluate(() => {
    const open = Element.prototype.requestFullscreen;
    Element.prototype.requestFullscreen = function () { return new Promise((done, not) => { window.openLate = () => open.call(this).then(done, not); }); };
  });
  await page.locator("[data-down-go]").click();
  await seen(page, ".timer-finish-down");
  await page.evaluate(() => window.openLate());
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => !!document.fullscreenElement), false);
};
flows["reset: breathing runs, pauses and starts over"] = async (page) => {
  await page.goto(base + "/reset");
  const before = await page.locator("main").innerText();
  await page.locator("#start").click();
  await page.waitForTimeout(2300);
  assert.notEqual(await page.locator("main").innerText(), before);
  assert.match(await text(page, "#start"), /Παύση/);
  await page.locator("#start").click();
  assert.match(await text(page, "#start"), /Συνέχ/);
  await page.locator("#reset").click();
  assert.match(await text(page, "#start"), /Ξεκ|Έναρξη/);
};
flows["break: all ten games open, answer a tap and close"] = async (page) => {
  await page.goto(base + "/break");
  await page.locator('[data-difficulty="1"]').click();
  const games = page.locator(".break-menu button");
  const count = await games.count();
  assert.equal(count, 10);
  for (let i = 0; i < count; i++) {
    await games.nth(i).click();
    await seen(page, "#breakBack");
    await page.waitForTimeout(250);
    const buttons = page.locator(".break-stage button:not(:disabled):not(#breakBack)");
    if (await buttons.count()) await buttons.first().click();
    await page.waitForTimeout(100);
    await page.locator("#breakBack").click();
    await games.first().waitFor({ state: "visible" });
  }
};

/* ---- studying ---- */
flows["panellinies: a choice puts the subjects and dates in the plan, once"] = async (page) => {
  await page.clock.setFixedTime(new Date("2026-12-27T10:00:00"));
  await page.goto(base + "/exams");
  assert.ok(!(await page.locator(".planner-side").isVisible()), "nothing is counted before there is a subject");
  await page.locator('#emptySubjects a[href="panellinies"]').click();
  await page.waitForURL(/panellinies/);
  assert.match(await text(page, "#panNext"), /Παρασκευή.* 28 Μαΐου, σε 152 ημέρες/);
  const cubes = () => page.locator("#panCount i").evaluateAll((faces) => faces.map((f) => getComputedStyle(f).getPropertyValue("--digit").trim()).join(""));
  assert.equal(await cubes(), "152", "the wooden cubes show the days that are left");
  await page.locator('[data-pick="3"]').click();
  assert.deepEqual(await page.locator("#panList strong").allInnerTexts(), ["Νεοελληνική Γλώσσα και Λογοτεχνία", "Βιολογία", "Χημεία", "Φυσική"]);
  await page.locator('[data-pick="epal"]').click();
  await page.locator("#panEpalChips button", { hasText: "Υγιεινή" }).click();
  assert.equal(await page.locator("#panList .plan-block").count(), 3);
  assert.equal(await cubes(), "153", "EPAL starts a day later");
  await page.locator('[data-pick="3"]').click();
  assert.equal(await page.locator("#panList .plan-block").count(), 4, "a subject of EPAL does not follow into another field");
  await page.locator("#panResult summary").click();
  await page.locator("#panSpecialChips button", { hasText: "Αγγλικά" }).click();
  await page.evaluate(() => localStorage.setItem("nepsis-planner-v1", JSON.stringify({ subjects: [{ name: "Φυσική", date: "2027-01-10", topics: [{ name: "Κρούσεις", done: true }] }], revisions: [], hoursPerDay: 3 })));
  await page.locator("#panAdd").click();
  await page.waitForURL(/exams/);
  const plan = JSON.parse(await stored(page, "nepsis-planner-v1"));
  assert.deepEqual(plan.subjects.map((s) => [s.name, s.date]), [["Φυσική", "2027-06-04"], ["Νεοελληνική Γλώσσα και Λογοτεχνία", "2027-05-28"], ["Βιολογία", "2027-05-31"], ["Χημεία", "2027-06-02"], ["Αγγλικά", "2027-06-14"]]);
  assert.equal(plan.subjects[0].topics[0].name, "Κρούσεις", "what was written stays");
  await page.waitForFunction(() => /Βιολογία/.test(document.querySelector("#subjectList").innerText));
  assert.match(await text(page, "#planAdded"), /Μπήκαν 4 μαθήματα/);
  await page.reload();
  assert.ok(await page.locator("#planAdded").isHidden(), "it is said once");
  await page.locator(".subject-card", { hasText: "Βιολογία" }).locator("a.is-start").click();
  await seen(page, "#stage-10.is-running, #stage-10.is-selected");
  await page.waitForFunction(() => /Βιολογία/.test(document.querySelector("#stage-10 [data-intention-live]").textContent), null, { timeout: 8000 });
};
flows["practice: when the time ends you can keep going"] = async (page) => {
  page.server.seconds = 2;
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="5"]').click();
  await seen(page, "[data-finish-more]");
  page.server.seconds = 0;
  await page.locator("[data-finish-more]").click();
  await seen(page, "#stage-5.is-running");
  assert.ok(await page.locator("#timerFinishOverlay").isHidden());
  await page.waitForFunction(() => /^0(5:00|4:5)/.test(document.querySelector("#stage-5 [data-time]").textContent));
  assert.equal(Object.values(JSON.parse(await stored(page, "nepsis-progress:guest")).days)[0][0], 5, "the first five minutes count once");
};
flows["practice: a friend gets a link and both finish together"] = async (page) => {
  await page.goto(base + "/practice");
  assert.ok(!(await page.locator(".together-btn").isVisible()), "nobody to invite before the time runs");
  await page.locator('.growth-quick__choice[data-minutes="25"]').click();
  await seen(page, "#stage-25.is-running .together-btn");
  await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); });
  await page.locator(".together-btn").click();
  await page.waitForFunction(() => /αντιγράφηκε/.test(document.querySelector("#stage-25 [data-together]").textContent));
  const sent = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(sent, /^Διαβάζω τώρα ως τις \d\d:\d\d\. Κάτσε μαζί μου\. \S+practice\?together=\d+$/);
  await page.locator("#stage-25 [data-start]").click();
  await page.locator(".together-btn").waitFor({ state: "hidden" });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${base}/practice?together=${Math.round(Date.now() / 1000) + 18 * 60}`);
  await seen(page, "#challengeInvite");
  assert.match(await text(page, "#challengeInvite strong"), /Ένας φίλος διαβάζει τώρα, ως τις \d\d:\d\d/);
  assert.equal((await text(page, "#inviteStart")).trim(), "Ξεκίνα 18 λεπτά");
  assert.ok(await page.locator("#practiceStart").isHidden(), "one start button, the friend's");
  const contrast = await page.locator("#challengeInvite").evaluate((card) => {
    const light = (color) => { const [r, g, b] = color.match(/[\d.]+/g).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b + .05; };
    const back = light(getComputedStyle(card).backgroundColor);
    return [...card.querySelectorAll(".invite-copy *")].map((e) => { const text = light(getComputedStyle(e).color); return Math.max(text, back) / Math.min(text, back); });
  });
  assert.ok(Math.min(...contrast) >= 4.5, "the invitation can be read: " + contrast);
  await page.locator("#inviteStart").click();
  await seen(page, "#stage-18.is-running");
};
flows["practice: a friend's link that is over, broken or far away"] = async (page) => {
  const now = Math.round(Date.now() / 1000);
  await page.goto(`${base}/practice?together=${now - 600}`);
  await seen(page, "#challengeInvite");
  assert.match(await text(page, "#challengeInvite strong"), /τελείωσε/);
  await page.locator("#inviteStart").click();
  await seen(page, "#stage-10.is-running");
  await page.evaluate(() => localStorage.clear());
  for (const bad of ["abc", now + 86400, "1e999"]) {
    await page.goto(`${base}/practice?together=${bad}`);
    await page.waitForTimeout(500);
    assert.ok(await page.locator("#challengeInvite").isHidden(), String(bad));
  }
};
flows["exams: subject, plan, done, topic, delete"] = async (page) => {
  await page.goto(base + "/exams");
  await page.locator("#heroAddSubject").click();
  await page.locator("#subjectName").fill("Βιολογία");
  await page.locator("#subjectDate").fill("99/99/2027");
  await page.locator("#subjectForm button[type=submit]").click();
  await seen(page, "#subjectDateError");
  await page.locator("#subjectDate").fill("15/02/2027");
  await page.locator("#subjectTopics").fill("Κύτταρο, Μεμβράνη");
  await page.locator("#subjectForm button[type=submit]").click();
  await page.waitForFunction(() => /Βιολογία/.test(document.querySelector("#subjectList").innerText));
  assert.match(await stored(page, "nepsis-planner-v1"), /2027-02-15/);
  assert.match(await page.locator(".topic-row a").first().getAttribute("data-focus-on"), /^Βιολογία: Κύτταρο, Μεμβράνη$/);
  assert.ok(await page.locator(".topic-row a svg").first().isVisible(), "the start of a topic can be seen");
  await page.locator("#planHours button").nth(1).click();
  const priority = page.locator("#examPlan button", { hasText: "Βιολογία" });
  if (await priority.count()) await priority.first().click();
  assert.match(await text(page, "#planToday"), /Βιολογία/);
  await page.locator('[data-plan-tab="check"]').click();
  await page.locator('[data-plan-done="check"]').click();
  assert.match(await text(page, '[data-plan-done="check"]'), /Έγινε σήμερα/);
  for (const tab of ["check", "review", "mock", "today"]) {
    await page.locator(`[data-plan-tab="${tab}"]`).click();
    assert.ok(await page.locator(`[data-plan-tab="${tab}"]`).evaluate((b) => b.classList.contains("is-on")));
  }
  await page.locator("#addRevision").click();
  await page.locator("#topicName").fill("Μίτωση");
  await page.locator("#topicForm button[type=submit]").click();
  await page.waitForFunction(() => /Μίτωση/.test(document.querySelector("#revisionList").innerText));
  await page.reload();
  await page.waitForFunction(() => /Βιολογία/.test(document.querySelector("#subjectList").innerText));
  // The day after: say how a topic went, and it comes back later but before the exam. The dates go to a calendar file.
  await page.evaluate(() => { const plan = JSON.parse(localStorage["nepsis-planner-v1"]); plan.revisions[0].next = "2026-01-01"; localStorage["nepsis-planner-v1"] = JSON.stringify(plan); });
  await page.reload();
  const answers = page.locator("#revisionList [data-rate]");
  await page.waitForFunction(() => window.NepsisFSRS && document.querySelector("#dueCount").textContent === "1");
  assert.equal(await answers.count(), 3);
  await answers.nth(2).click();
  await seen(page, "#reviewNote");
  assert.equal(await answers.count(), 0, "an answered topic waits for its day");
  const first = JSON.parse(await stored(page, "nepsis-planner-v1")).revisions[0];
  assert.ok(first.next > "2026-01-02" && first.memory.reps === 1, JSON.stringify(first));
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator("#toCalendar").click()]);
  assert.equal(file.suggestedFilename(), "nepsis.ics");
};
flows["library: search, filter, save"] = async (page) => {
  await page.goto(base + "/library");
  const cards = page.locator(".save-article");
  const visible = () => page.evaluate(() => [...document.querySelectorAll(".save-article")].filter((b) => b.checkVisibility()).length);
  const all = await visible();
  await page.locator("#search").fill("ύπνο");
  await page.waitForTimeout(150);
  const some = await visible();
  assert.ok(some > 0 && some < all, `search narrows ${all} to ${some}`);
  await page.locator("#search").fill("");
  await page.locator('[data-filter="calm"]').click();
  assert.ok(await visible() < all);
  await page.locator('[data-filter="all"]').click();
  await cards.first().click();
  await page.reload();
  await page.locator('[data-filter="saved"]').click();
  assert.equal(await visible(), 1);
};
flows["contact: topic, checks, opens a ready email"] = async (page) => {
  await page.goto(base + "/contact");
  await page.locator('.contact-reason[data-topic="Nepsis+"]').click();
  assert.equal(await page.locator("#contactTopic").inputValue(), "Nepsis+");
  await page.locator("#contactForm button[type=submit]").click();
  await page.locator("#contactName").fill("Δοκιμή");
  await page.locator("#contactEmail").fill("test@example.com");
  await page.locator("#contactMsg").fill("Ένα δοκιμαστικό μήνυμα για το Nepsis.");
  await page.evaluate(() => { window.__mail = []; document.addEventListener("click", (e) => { const a = e.target.closest?.('a[href^="mailto:"]'); if (a) { e.preventDefault(); window.__mail.push(a.href); } }, true); });
  await page.locator("#contactForm button[type=submit]").click();
  await page.waitForTimeout(500);
  assert.ok(await page.evaluate(() => document.querySelector('a[href^="mailto:"][href*="body="]') || window.__mail.length || /email|e-mail|μήνυμα/i.test(document.querySelector("[role=dialog]:not([hidden]), .contact-status, [aria-live]")?.innerText || "")));
};

/* ---- progress and account ---- */
flows["library: a card opens and closes"] = async (page) => {
  await page.goto(base + "/library");
  const book = page.locator(".card__book").first();
  assert.equal(await book.locator(".card__page").isVisible(), false);
  await book.locator("summary").click();
  await book.locator(".card__page a").first().waitFor({ state: "visible" });
  // Open, it is a light page with dark ink.
  await page.waitForFunction(() => document.querySelector(".card").classList.contains("is-open"));
  const [ink, sheet] = await book.locator("h2").evaluate((h) => [h, h.closest(".card")].map((e, i) => getComputedStyle(e)[i ? "backgroundColor" : "color"].match(/\d+/g).map(Number)));
  assert.ok(ink[1] < 60 && sheet[0] > 220, `${ink} on ${sheet}`);
  await book.locator("summary").click();
  await book.locator(".card__page").waitFor({ state: "hidden" });
};
flows["premium: month or year, one button at a time"] = async (page) => {
  await page.goto(base + "/premium");
  const month = page.locator(".bvp-cta-primary"), year = page.locator(".bvp-year");
  assert.equal(await month.isVisible(), true); assert.equal(await year.isVisible(), false);
  await page.locator("label:has(#planYear)").click();
  await year.waitFor({ state: "visible" });
  assert.equal(await month.isVisible(), false);
  assert.match(await year.innerText(), /Whop/); assert.match(await year.getAttribute("href"), /^https:\/\/whop\.com\//);
};
flows["my nepsis: mission, goal, routine, profile stay after reload"] = async (page) => {
  await page.goto(base + "/my-nepsis");
  // A first visit shows one thing for today; the drawers are closed until they hold something.
  for (const id of ["mission", "progress", "goals", "profile"]) assert.equal(await page.locator(`#${id}`).evaluate((d) => d.open), false, id);
  for (const id of ["goals", "mission", "profile"]) await page.locator(`#${id} > summary`).click();
  await page.locator("#missionInput").fill("Δύο ασκήσεις");
  await page.locator("#missionForm button[type=submit]").click();
  await page.locator("#missionDone:not([disabled])").click();
  await page.locator("#goalInput").fill("Να διαβάσω φυσική");
  await page.locator("#goalForm button[type=submit]").click();
  await page.locator("#routineInput").fill("Νερό");
  await page.locator("#routineForm button[type=submit]").click();
  await page.locator("#profileName").fill("Άλεξ");
  await page.locator("#saveProfile").click();
  await page.reload();
  await page.waitForFunction(() => document.querySelector("#missionInput").value === "Δύο ασκήσεις");
  const main = await page.locator("main").innerText();
  assert.match(main, /φυσική/); assert.match(main, /Νερό/);
  assert.equal(await page.locator("#goals").evaluate((d) => d.open), true);
  assert.equal(await page.locator("#profileName").inputValue(), "Άλεξ");
};
flows["my nepsis: today's step changes and is marked done"] = async (page) => {
  await page.goto(base + "/my-nepsis");
  const before = await text(page, "main");
  await page.locator("#todayChange").click();
  await page.waitForTimeout(200);
  assert.notEqual(await text(page, "main"), before);
  await page.locator("#todayDone").click();
  await page.waitForTimeout(200);
};
flows["account: the window opens, asks for an email, closes"] = async (page) => {
  await page.goto(base + "/my-nepsis");
  await page.locator("#accountBtn").click();
  await seen(page, "#googleSignIn");
  await page.locator("#emailSignInButton").click();
  assert.equal(await page.locator("#accountEmail").evaluate((e) => e.checkValidity()), false);
  await page.keyboard.press("Escape");
  await page.locator("#googleSignIn").waitFor({ state: "hidden" });
  await page.goto(base + "/practice");
  await page.locator("#accBtn").click();
  await seen(page, "#accGoogle");
  await page.locator("#accClose").click();
  await page.locator("#accGoogle").waitFor({ state: "hidden" });
};
flows["diary: create, lock, wrong word, unlock, edit, search, delete, export, import"] = async (page) => {
  const secret = "μια μεγάλη φράση 2026";
  await page.goto(base + "/diary");
  await page.locator("#newPass").fill(secret);
  await page.locator("#confirmPass").fill(secret);
  await page.locator("#setupForm button[type=submit]").click();
  await seen(page, "#diaryApp");
  const write = async (title, body) => {
    await page.locator("#entryTitle").fill(title); await page.locator("#entryBody").fill(body);
    await page.locator("#entryForm button[type=submit]").click();
    await page.locator("#entriesList .entry", { hasText: title }).waitFor();
  };
  await write("Πρώτη μέρα", "Κράτησα δέκα λεπτά."); await write("Δεύτερη μέρα", "Σήμερα είκοσι.");
  await page.locator("#searchEntries").fill("είκοσι");
  await page.waitForFunction(() => document.querySelectorAll("#entriesList .entry").length === 1);
  await page.locator("#searchEntries").fill("");
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator("#exportBackup").click()]);
  const backup = await file.path();
  const raw = await page.evaluate(() => JSON.stringify(localStorage));
  assert.ok(!raw.includes("δέκα λεπτά"), "nothing readable is left on the device");
  await page.locator("#lockDiary").click();
  await seen(page, "#unlockForm");
  await page.locator("#unlockPass").fill("λάθος φράση εδώ");
  await page.locator("#unlockForm button[type=submit]").click();
  await page.waitForTimeout(1200);
  assert.ok(await page.locator("#unlockForm").isVisible(), "a wrong phrase does not open it");
  await page.locator("#unlockPass").fill(secret);
  await page.locator("#unlockForm button[type=submit]").click();
  await page.locator("#entriesList .entry").first().waitFor();
  page.once("dialog", (d) => d.accept());
  const remove = page.locator("#entriesList .entry").first().locator("button", { hasText: /Διαγραφή/ });
  await remove.click();
  await page.waitForTimeout(400);
  if (await page.locator("#entriesList .entry").count() !== 1) { const ok = page.locator("[role=dialog] button, dialog button").filter({ hasText: /Διαγραφή|Ναι/ }); if (await ok.count()) await ok.first().click(); }
  await page.waitForFunction(() => document.querySelectorAll("#entriesList .entry").length === 1);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator("#importBackupSetup").setInputFiles(backup);
  const ask = page.locator("dialog[open], [role=dialog]").filter({ has: page.locator("input[type=password]") });
  await ask.locator("input").first().fill(secret);
  await ask.locator("button[type=submit], button.primary, button").last().click();
  await page.waitForFunction(() => document.querySelectorAll("#entriesList .entry").length === 2);
};
flows["card: name, choices, copy"] = async (page) => {
  await page.goto(base + "/card");
  await page.locator("#cardName").fill("Άλεξ");
  assert.match(await text(page, "#wcName"), /Άλεξ/);
  await page.locator("#showMinutes").evaluate((e) => (e.closest("label") || e).click());
  await page.locator("#copyBtn").click();
  await page.waitForTimeout(300);
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /\/card\?n=/);
};

/* ---- help, workbooks, sounds, shell ---- */
flows["faq: tired chooser, phone ritual, answers open"] = async (page) => {
  await page.goto(base + "/faq");
  await page.locator("#tired-studying > summary").click();
  await page.locator(".ts-choice").first().click();
  assert.equal(await page.locator('.ts-choice[aria-pressed="true"]').count(), 1);
  await page.locator("#phone-down-ritual > summary").click();
  await page.locator(".brick-anchor").first().click();
  await page.locator("#brickFlipBtn").click();
  await page.waitForFunction(() => document.querySelector("#brickStatus").textContent.trim());
  const answer = page.locator(".faq-list details").first();
  await answer.locator("summary").click();
  assert.ok(await answer.evaluate((d) => d.open));
};
flows["premium: links to Whop, status tabs"] = async (page) => {
  await page.goto(base + "/premium");
  assert.ok(await page.locator('a[href^="https://whop.com/nepsis-focus"]').count() >= 2);
  await page.locator("details:has(#plusStatus) > summary").click();
  await page.locator('[data-plus-state="other"]').click();
  assert.match(await text(page, "[data-plus-title]"), /άλλο email/);
};
flows["sounds: play rain, change volume, stop"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator("#practiceSound > summary").click();
  await page.locator(".sounds-btn").click();
  const panel = page.locator("#nepsisAmbientPanel");
  await panel.waitFor({ state: "visible" });
  const sound = panel.locator(".nepsis-ambient-pick").first();
  await sound.click();
  assert.equal(await sound.getAttribute("aria-pressed"), "true");
  await page.locator("#nepsisAmbientVolume").fill("60");
  await page.locator("#nepsisAmbientStop").click();
  assert.equal(await sound.getAttribute("aria-pressed"), "false");
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
};
flows["menu: opens, finds a page, goes there"] = async (page) => {
  await page.goto(base + "/about");
  await page.locator("#menuBtn").click();
  await seen(page, "#menuSearch");
  await page.locator("#menuSearch").fill("παιχνίδια");
  assert.equal(await page.locator(".menu__group a:visible").count(), 1);
  await page.keyboard.press("Enter");
  await page.waitForURL(/break/);
  await page.locator("#menuBtn").click();
  await page.keyboard.press("Escape");
  await page.locator("#menuSearch").waitFor({ state: "hidden" });
};
flows["language: changes, stays, keeps the page"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator(".nepsis-lang-btn").click();
  await page.locator('[data-lang-option="en"]').click();
  await page.waitForFunction(() => document.documentElement.lang === "en" && document.querySelector("h1").textContent === "Start now");
  await page.goto(base + "/reset");
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  await page.locator("#start").click();
  assert.match(await text(page, "#start"), /Pause/);
};
flows["newsletter: refuses a wrong address, says when it worked"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator('a[href="#newsletter"]').first().click();
  const form = page.locator(".np-newsletter-form").first();
  await form.locator("input[type=email]").fill("χωρίς παπάκι");
  await form.locator("button").click();
  assert.equal(await form.locator("input[type=email]").evaluate((e) => e.checkValidity()), false);
  await form.locator("input[type=email]").fill("test@example.com");
  await form.locator("button").click();
  await page.waitForFunction(() => document.querySelector(".np-newsletter-form [aria-live], .np-newsletter-form [role=status], .np-newsletter-status, .np-newsletter-form + *")?.textContent.trim());
};
flows["back: returns to where the visitor was"] = async (page) => {
  await page.goto(base + "/more"); await page.goto(base + "/how");
  await page.locator("[data-back]").click();
  await page.waitForURL(/more|\/$/);
};

flows["practice: the next step waits on the home page"] = async (page) => {
  page.server.seconds = 2;
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="5"]').click();
  await seen(page, "[data-finish-break]");
  await page.locator("[data-finish-close]").click();
  await page.locator("[data-next-step-input]").first().fill("Άσκηση 4");
  await page.locator("[data-next-step-save]").first().click();
  await page.goto(base + "/");
  await page.waitForFunction(() => /Άσκηση 4/.test(document.querySelector("#homeCue").innerText));
  await page.locator("#homeCue a").click();
  await seen(page, "#stage-10.is-running, #stage-10.is-selected");
};
flows["practice: own plan runs block, break, block, end, tomorrow"] = async (page) => {
  page.server.seconds = 2;
  await page.goto(base + "/practice?custom=1&coachStart=30&customTotal=60&customBlock=30&customBreak=1&customRemaining=60#stage-30");
  await seen(page, "#customSessionOverlay");
  await page.locator("#customSessionOverlay [data-session-close]").click();
  await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 61000; });
  await seen(page, "#customSessionOverlay a.btn-primary");
  await page.locator("#customSessionOverlay a.btn-primary").click();
  await seen(page, "#tomorrowPlanBtn");
  await page.locator("#tomorrowPlanBtn").click();
  await page.locator("#customSessionOverlay [data-session-close]").click();
  await page.goto(base + "/");
  await page.waitForFunction(() => /10 λεπτά/.test(document.querySelector("#homeCue").innerText));
};
flows["focus zone: a phone joins with the code and guards the timer"] = async (page) => {
  if (page.viewportSize().width < 920) return;
  /* The live channel, played here: what one side sends, every side gets. */
  const sides = new Set();
  await page.context().routeWebSocket(/realtime/, (socket) => {
    sides.add(socket);
    socket.onMessage((raw) => {
      const message = JSON.parse(raw);
      if (message.event === "phx_join") socket.send(JSON.stringify({ event: "phx_reply", payload: { status: "ok" } }));
      if (message.event === "broadcast") for (const side of sides) if (side !== socket) side.send(raw);
    });
  });
  await page.goto(base + "/practice");
  await page.locator("#downStart").click();
  const code = (await text(page, ".down-code")).replace(/\s/g, "");
  await seen(page, ".down-qr svg"); // the drawing code comes when the window opens
  const phone = await page.context().newPage();
  await phone.goto(base + "/focus-zone?role=phone&pair=" + code);
  await phone.evaluate(() => { DeviceMotionEvent.requestPermission = async () => "granted"; });
  await phone.locator("#fzCompanionBtn").click();
  await page.waitForFunction(() => /συνδέθηκε/.test(document.querySelector(".down-status").innerText));
  await page.bringToFront();
  await page.locator("[data-down-go]").click();
  await seen(page, "html.is-guarded #stage-25.is-running");
  await phone.waitForFunction(() => /Ξεκίνησε/.test(document.querySelector("#fzCompanionStatus").innerText));
  await lie(phone, true, 6500);
  await lie(phone, false, 1300);
  await seen(page, ".down-warn[open]");
  await lie(phone, true, 1300);
  await page.locator(".down-warn").waitFor({ state: "hidden" });
};
/* ---- a break brings a game, a game brings back the work ---- */
const later = (page, ms) => page.evaluate((more) => { const now = Date.now; Date.now = () => now() + more; }, ms);
flows["practice: the break offers a game and waits for it to end"] = async (page) => {
  page.server.seconds = 2;
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="5"]').click();
  await page.locator("[data-finish-break]").click();
  const offered = await text(page, ".rest__pick b");
  await page.locator("[data-rest-other]").click();
  assert.notEqual(await text(page, ".rest__pick b"), offered, "another game is offered");
  await page.locator("[data-rest-play]").click();
  await seen(page, ".rest__game .break-grid, .rest__game .break-opt, .rest__game .break-board, .rest__game .break-tiles, .rest__game .break-words, .rest__game .break-arch");
  assert.match(await text(page, "[data-break-count]"), /^0[45]:\d\d$/);
  await later(page, 301000);
  await seen(page, ".rest__back");
  assert.ok(await page.locator(".rest__game").isVisible(), "the game is not taken away when the time is up");
  await page.locator(".rest__back").click();
  await page.locator("[data-finish-new]").click();
  await page.locator("#timerFinishOverlay").waitFor({ state: "hidden" });
  assert.equal(await page.locator(".stage.is-running").count(), 0, "nothing starts by itself");
};
for (const [name, lost] of [["comes back when its file is asked for again", 1], ["counts down even when its files never come", 99]]) flows[`practice: the break ${name}`] = async (page) => {
  let asked = 0;
  /* the service worker keeps its own copy, so without this the file would come from there */
  if (lost > 1) await page.addInitScript(() => { navigator.serviceWorker.register = () => new Promise(() => {}); });
  await page.route("**/assets/js/break-time.js*", (route) => (asked++ < lost ? route.abort() : route.continue()));
  page.server.seconds = 2;
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="5"]').click();
  await page.locator("[data-finish-break]").click();
  await seen(page, "[data-break-count]");
  assert.match(await text(page, "[data-break-count]"), /0[45]:\d\d/);
  assert.equal(await page.locator("[data-rest-play]").count(), lost === 1 ? 1 : 0);
  await later(page, 301000);
  await seen(page, lost === 1 ? ".rest__back, [data-finish-new]" : "[data-finish-new]");
};
flows["menu: the group of the page is open, also on Nepsis+"] = async (page) => {
  await page.goto(base + "/premium");
  await page.locator("#menuBtn").click();
  await seen(page, '.menu__group[open] a[href="premium"]');
};
flows["practice: an own plan's break offers a game too"] = async (page) => {
  page.server.seconds = 2;
  await page.goto(base + "/practice?custom=1&coachStart=30&customTotal=60&customBlock=30&customBreak=5&customRemaining=60#stage-30");
  await page.locator("#customSessionOverlay [data-rest-play]").click();
  await seen(page, "#customSessionOverlay .rest__game h3");
  await page.locator("[data-rest-leave]").click();
  await seen(page, "#customSessionOverlay [data-rest-play]");
  await later(page, 301000);
  await seen(page, "#customSessionOverlay a.btn-primary");
  assert.match(await text(page, "#customSessionOverlay"), /επόμενο μπλοκ/);
};
const playThrough = (first, last) => async (page) => {
  /* the groups of words, read from the game itself */
  const groups = [...(await (await page.request.get(base + "/assets/js/games.js")).text()).matchAll(/\["[^"]+", \["([^"]+)", "([^"]+)", "([^"]+)", "([^"]+)"\]\]/g)].map((m) => m.slice(1));
  assert.ok(groups.length > 60);
  await page.goto(base + "/break");
  /* the game may end between the look and the tap */
  const tap = (selector) => page.locator("#breakStage " + selector).first().click({ timeout: 1500 }).catch(() => {});
  const over = () => page.locator("#breakStage.is-over").count();
  for (let i = first; i <= last; i++) {
    await page.locator(".break-card").nth(i).click();
    await seen(page, "#breakPlay button");
    for (let k = 0; k < 90 && !(await over()); k++) {
      if (await page.locator(".break-arch").count()) {
        /* watch the stones light up, then repeat them */
        const order = await page.evaluate(() => new Promise((done) => {
          const stones = [...document.querySelectorAll(".break-stone")], seenLit = [];
          const watch = new MutationObserver((all) => all.forEach((one) => { if (one.target.classList.contains("lit") && !(one.oldValue || "").includes("lit")) seenLit.push(stones.indexOf(one.target)); }));
          watch.observe(document.querySelector(".break-arch"), { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
          const wait = setInterval(() => { if (/Τώρα εσύ/.test(document.querySelector("#breakMsg").textContent) && seenLit.length) { clearInterval(wait); watch.disconnect(); done(seenLit); } }, 50);
        }));
        for (const at of order) { await page.locator(".break-stone").nth(at).click(); await page.waitForTimeout(40); }
        if (!(await over())) await page.waitForFunction(() => !/Τώρα εσύ/.test(document.querySelector("#breakMsg").textContent));
      } else if (await page.locator(".break-tiles").count()) { await tap(".break-pill"); await page.waitForTimeout(60); }
      else if (await page.locator(".break-grid").count()) { await page.locator(".break-cell", { hasText: new RegExp(`^${k + 1}$`) }).click(); }
      else if (await page.locator(".break-words").count()) {
        const words = await page.locator(".break-word").allInnerTexts();
        for (const word of groups.find((g) => g.every((w) => words.includes(w)))) await page.locator(".break-word", { hasText: new RegExp(`^${word}$`) }).click();
        await page.waitForTimeout(350);
      } else if (await page.locator(".break-board--path").count()) { await tap(".break-pill"); await page.locator(".hint-pulse").click(); }
      else if (await page.locator(".break-board").count()) await tap(".break-pill");
      else { await tap(".break-opt"); await page.waitForTimeout(k % 2 ? 1150 : 450); }
    }
    assert.ok(await over(), `game ${i + 1} ends`);
    assert.equal(await page.locator("#breakEnd .btn").innerText(), "Πίσω στη δουλειά");
    if (i === last) { await page.locator("#breakEnd .btn").click(); await page.waitForURL(/practice/); }
    else await page.locator("#breakBack").click();
  }
};
flows["break: every game can be played to its end (1-5)"] = playThrough(0, 4);
flows["break: every game can be played to its end (6-10)"] = playThrough(5, 9);
flows["break: the path is drawn with one stroke of the finger"] = async (page) => {
  await page.goto(base + "/break");
  await page.locator(".break-card").nth(7).click();
  const cells = page.locator(".break-board--path .break-bcell");
  const from = await cells.evaluateAll((all) => all.findIndex((c) => c.textContent === "1"));
  /* two steps to neighbours without a number, then back one */
  const free = await cells.evaluateAll((all, at) => { const ok = (i) => all[i].textContent === ""; const near = (i) => [i % 4 ? i - 1 : -1, i % 4 < 3 ? i + 1 : -1, i - 4, i + 4].filter((k) => k >= 0 && k < 16); for (const a of near(at)) if (ok(a)) for (const b of near(a)) if (b !== at && ok(b)) return [a, b]; }, from);
  if (!free) return;
  const spot = async (i) => { const b = await cells.nth(i).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  await page.mouse.move(...await spot(from)); await page.mouse.down();
  for (const i of free) await page.mouse.move(...await spot(i), { steps: 4 });
  assert.equal(await page.locator(".on-path").count(), 3);
  await page.mouse.move(...await spot(free[0]), { steps: 4 });
  assert.equal(await page.locator(".on-path").count(), 2);
  await page.mouse.up();
};
flows["old addresses still arrive"] = async (page) => {
  for (const [from, to] of [["/students", /\/exams/], ["/focus-rooms", /community|discord|focus-rooms/]]) {
    await page.goto(base + from);
    await page.waitForFunction((t) => new RegExp(t).test(location.href), to.source);
  }
};
flows["practice: a link with a time opens that stage"] = async (page) => {
  await page.goto(base + "/practice?start=25");
  await seen(page, "#stage-25.is-running, #stage-25.is-selected");
};
/* ---- the shelf, the light, the quiet timer, the picture of the week, the first visit ---- */
const dayKey = (ago) => { const d = new Date(); d.setDate(d.getDate() - ago); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-"); };
const withDays = (page, days, extra = {}) => page.addInitScript(([d, more]) => {
  if (!localStorage.getItem("nepsis-progress:guest")) localStorage.setItem("nepsis-progress:guest", JSON.stringify({ days: d }));
  for (const key of Object.keys(more)) if (!localStorage.getItem(key)) localStorage.setItem(key, more[key]);
}, [days, extra]);
flows["my space: the shelf is empty first and fills with the goals"] = async (page) => {
  await page.goto(base + "/my-nepsis");
  await page.waitForFunction(() => document.querySelectorAll("#shelfRows .spot").length === 3);
  assert.equal(await page.locator("#shelfRows .spot:not(.is-empty)").count(), 0);
  assert.match(await text(page, "#shelfNote"), /άδειο/);
  await page.evaluate(([a, b, c]) => localStorage.setItem("nepsis-progress:guest", JSON.stringify({ days: { [a]: [25, 10], [b]: [25], [c]: [10, 45] } })), [dayKey(0), dayKey(1), dayKey(2)]);
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll("#shelfRows .spot:not(.is-empty)").length === 4);
  assert.deepEqual(await page.locator("#shelfRows .spot:not(.is-empty) .thing").evaluateAll((all) => all.map((one) => one.dataset.thing).sort()), ["abacus", "hourglass", "mugs", "timer"]);
  assert.equal(await page.locator("#shelfRows .spot").count(), 6, "the row that is being filled shows what comes next");
  assert.match(await page.locator("#shelfRows").innerText(), /3 \/ 10/);
  /* what was earned stays */
  await page.evaluate(() => localStorage.setItem("nepsis-progress:guest", JSON.stringify({ days: {} })));
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll("#shelfRows .spot:not(.is-empty)").length === 4);
};
flows["my space: a goal of your own puts an object on the shelf"] = async (page) => {
  await page.goto(base + "/my-nepsis");
  await page.locator("#goals > summary").click();
  await page.locator("#goalInput").fill("Κεφάλαιο 3");
  await page.locator("#goalForm button[type=submit]").click();
  await page.locator("#goalList .goal-row button", { hasText: "Ολοκλήρωση" }).click();
  await seen(page, '#shelfRows .spot:not(.is-empty) [data-thing="notebook"]');
};
flows["my space: the week becomes a picture that is saved"] = async (page) => {
  await withDays(page, { [dayKey(0)]: [25, 10] });
  await page.goto(base + "/my-nepsis");
  await page.locator("#weekPictureOpen").click();
  await page.waitForFunction(() => !document.querySelector("#weekSave").disabled);
  assert.match(await page.locator("#weekCanvas").getAttribute("aria-label"), /35 λεπτά, 1 μέρα/);
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#weekSave").click()]);
  assert.equal(download.suggestedFilename(), "nepsis-week.png");
  assert.ok(!page.outside.some((url) => /png|week/.test(url)), "the picture is not sent anywhere");
  await page.locator("#weekPictureClose").click();
  await page.locator("#weekPicture").waitFor({ state: "hidden" });
};
flows["my space: an empty week offers no picture"] = async (page) => {
  await page.goto(base + "/my-nepsis");
  await page.waitForFunction(() => document.querySelectorAll("#shelfRows .spot").length === 3);
  assert.ok(await page.locator("#weekPictureOpen").evaluate((e) => e.hidden) && !(await page.locator("#weekPictureHint").evaluate((e) => e.hidden)));
};
flows["practice: only the timer shows while the time runs"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="25"]').click();
  await seen(page, "#stage-25.is-running");
  const around = () => page.evaluate(() => [".site-head", ".extras", ".practice-end__row", ".site-foot", "#stage-25 [data-reset]", "#stage-25 .thought-park"].filter((s) => document.querySelector(s).checkVisibility({ visibilityProperty: true })));
  assert.deepEqual(await around(), []);
  await seen(page, "#stage-25 [data-start]"); await seen(page, "#stage-25 [data-time]");
  await page.locator("#focusRest").click();
  assert.equal((await around()).length, 6, "one tap brings the whole page back");
  await page.locator("#focusRest").click();
  assert.deepEqual(await around(), []);
  await page.locator("#stage-25 [data-start]").click();
  await page.locator("#stage-25.is-running").waitFor({ state: "detached" });
  assert.ok((await around()).includes(".site-head") && (await around()).includes(".site-foot"), "pause brings it back too");
  assert.ok(await page.locator("#focusRest").isHidden());
};
flows["practice: a new object on the shelf is named at the end of a session"] = async (page) => {
  page.server.seconds = 2;
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="5"]').click();
  await seen(page, ".timer-finish-new");
  assert.match(await text(page, ".timer-finish-new"), /Πρώτη συνεδρία/);
  assert.match(await page.locator(".finish-shelf .is-new").getAttribute("src"), /timer\.webp/);
  /* it flies to the shelf and ends exactly in its place */
  await page.waitForFunction(() => !document.querySelector(".finish-shelf.is-flying"));
  assert.ok(await page.locator(".finish-shelf .is-new").evaluate((e) => /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(getComputedStyle(e).transform)));
  await page.locator(".timer-finish-new a").click();
  await page.waitForURL(/my-nepsis/);
  await seen(page, '#shelfRows .spot.is-new [data-thing="timer"]');
};
flows["home: the knob keeps turning when it is flicked, and the button already knows where it stops"] = async (page) => {
  await page.goto(base + "/");
  await page.waitForFunction(() => window.InertiaPlugin);
  const box = await page.locator("#heroKnob").boundingBox(), spot = (a) => [box.x + box.width / 2 + box.width * 0.4 * Math.sin(a), box.y + box.height / 2 - box.width * 0.4 * Math.cos(a)];
  await page.locator("#heroKnob").evaluate((knob, points) => {
    const send = (type, [clientX, clientY]) => knob.dispatchEvent(new PointerEvent(type, { clientX, clientY, pointerId: 1, bubbles: true }));
    knob.setPointerCapture = () => {};
    return new Promise((done) => { let i = 0; send("pointerdown", points[0]); const step = () => { if (++i < points.length) { send("pointermove", points[i]); setTimeout(step, 16); } else { send("pointerup", points[i - 1]); done(); } }; setTimeout(step, 16); });
  }, [0, 0.12, 0.24, 0.36, 0.48, 0.6].map(spot));
  const goal = await page.locator("#heroStart").getAttribute("data-minutes");
  assert.ok(Number(goal) > 25, "a flick to the right goes further than the finger did");
  await page.waitForFunction((minutes) => Math.abs(document.querySelector("#timeChooser").style.getPropertyValue("--v") - minutes) < 0.01, goal);
  assert.equal(await text(page, "#timeRingCenter"), goal);
};
flows["home: the national exams show the days that are left and lead to their page"] = async (page) => {
  await page.clock.setFixedTime(new Date("2026-12-27T10:00:00"));
  await page.goto(base + "/");
  assert.match(await text(page, "#examLine"), /Παρασκευή.* 28 Μαΐου, σε 152 ημέρες/);
  assert.equal(await page.locator("#examCubes i").evaluateAll((faces) => faces.map((f) => f.style.getPropertyValue("--digit")).join("")), "152");
  await page.locator('#examBand a[href="panellinies"]').click();
  await page.waitForURL(/panellinies/);
  await page.clock.setFixedTime(new Date("2027-06-25T10:00:00"));
  await page.goto(base + "/");
  assert.ok(!(await page.locator("#examBand").isVisible()), "when the exams are over the band goes away");
};
flows["home: a first visit gets three steps to the first session"] = async (page) => {
  await page.goto(base + "/");
  await page.locator("#firstOpen").click();
  await page.locator("#firstWhat").fill("η πρώτη σελίδα");
  await page.locator('[data-step="1"] button[type=submit]').click();
  await page.locator('.first-steps__times label:has([value="10"])').click();
  await page.locator('[data-step="2"] button[type=submit]').click();
  assert.match(await text(page, "#firstStart"), /Ξεκίνα 10 λεπτά/);
  await page.locator('[data-step="3"] [data-first-back]').click();
  await seen(page, '[data-step="2"]');
  await page.locator('[data-step="2"] button[type=submit]').click();
  await page.locator("#firstStart").click();
  await seen(page, "#stage-10.is-running");
  assert.match(await page.locator("#stage-10").innerText(), /η πρώτη σελίδα/);
};
flows["home: who has finished a session is not asked again"] = async (page) => {
  await withDays(page, { [dayKey(3)]: [25] });
  await page.goto(base + "/");
  await page.waitForTimeout(600);
  assert.ok(await page.locator("#firstVisit").isHidden());
};
flows["home and practice say what you win and what comes next"] = async (page) => {
  await page.goto(base + "/");
  await page.waitForFunction(() => document.querySelectorAll("#winShelf li").length === 3);
  assert.match(await text(page, "#winTitle"), /Τι κερδίζεις/);
  assert.equal(await page.locator("#winShelf .is-empty").count(), 0);
  await page.goto(base + "/practice");
  assert.match(await text(page, "#nextWin"), /πρώτο αντικείμενο/);
  await page.evaluate((days) => localStorage.setItem("nepsis-progress:guest", JSON.stringify({ days })), { [dayKey(3)]: [25, 10] });
  await page.reload();
  assert.match(await text(page, "#nextWin"), /5 συνεδρίες \(2\/5\)/);
  await page.goto(base + "/");
  assert.match(await text(page, "#winTitle"), /1 από 9/);
  assert.match(await text(page, "#winNote"), /5 συνεδρίες \(2\/5\)/);
  assert.equal(await page.locator("#winShelf .is-empty").count(), 2);
  await page.locator("#winGo").click();
  await page.waitForURL(/my-nepsis/);
};
flows["the light on the walls follows the hour"] = async (page) => {
  const seenLights = new Set();
  for (const [hour, light] of [[8, "morning"], [13, "day"], [18, "evening"], [23, "night"], [3, "night"]]) {
    const at = new Date(); at.setHours(hour, 5, 0, 0);
    await page.clock.setFixedTime(at);
    await page.goto(base + "/");
    assert.equal(await page.evaluate(() => document.documentElement.dataset.light), light);
    seenLights.add(await page.evaluate(() => getComputedStyle(document.querySelector(".shelves"), "::before").backgroundImage.split("url(")[0]));
  }
  assert.equal(seenLights.size, 4);
};
flows["home: the Nepsis+ object stands on its shelf, never on the footer"] = async (page) => {
  await page.goto(base + "/");
  await page.evaluate(() => document.querySelector(".site-foot").scrollIntoView({ block: "center" }));
  await page.waitForTimeout(700);
  const over = await page.evaluate(() => document.querySelector(".plus-band .thing").getBoundingClientRect().bottom - document.querySelector(".site-foot").getBoundingClientRect().top);
  assert.ok(over <= 0, `the object covers ${Math.round(over)}px of the footer`);
};
/* The small window is imitated with a frame of the same size: headless browsers have no picture-in-picture. */
const withMini = (page) => page.addInitScript(() => {
  if (self !== top) return;
  const api = { window: null, requestWindow({ width, height }) {
    const frame = document.createElement("iframe");
    frame.id = "mini";
    frame.style.cssText = `position:fixed;inset:0 auto auto 0;z-index:9999;border:0;width:${width}px;height:${height}px`;
    document.body.append(frame);
    api.window = frame.contentWindow;
    api.window.close = () => { api.window = null; frame.remove(); };
    return Promise.resolve(api.window);
  } };
  Object.defineProperty(window, "documentPictureInPicture", { value: api, configurable: true });
});
flows["practice: the mini timer is the same clock, pauses, continues and fits"] = async (page) => {
  await withMini(page);
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="25"]').click();
  await page.locator("#stage-25 .pip-timer-btn").click();
  const mini = page.frameLocator("#mini"), button = mini.locator(".mini__action");
  await mini.locator(".clock__time").waitFor();
  await page.waitForFunction(() => document.querySelector("#mini").contentDocument.querySelector(".mini .time-sr").textContent === document.querySelector("#stage-25 .time-sr").textContent);
  assert.match(await button.innerText(), /Παύση/);
  await button.click();
  await page.waitForFunction(() => /Σε παύση/.test(document.querySelector("#mini").contentDocument.querySelector(".mini__stage").textContent));
  await button.click();
  await seen(page, "#stage-25.is-running");
  for (const [w, h] of [[400, 230], [362, 240], [240, 320], [560, 360], [300, 130]]) {
    const out = await page.evaluate(async ([w, h]) => {
      const frame = document.querySelector("#mini");
      frame.style.width = w + "px"; frame.style.height = h + "px";
      await new Promise((r) => setTimeout(r, 120));
      /* A pressed button travels back up. On a busy computer that stops halfway, and 44px then reads 43.999996. */
      frame.contentDocument.getAnimations().forEach((one) => { if (one.effect.getComputedTiming().endTime !== Infinity) one.finish(); });
      const parts = [".clock", ".mini__stage", ".mini__action"].map((s) => [s, frame.contentDocument.querySelector(s).getBoundingClientRect()]);
      return parts.filter(([, r]) => r.left < 0 || r.top < 0 || r.right > w || r.bottom > h).map(([s]) => s).concat(parts[2][1].height < 44 ? [`button is ${parts[2][1].height}px high`] : []);
    }, [w, h]);
    assert.deepEqual(out, [], `${w}x${h}: everything is inside the window, but: ${out.join(", ")}.`);
  }
};
flows["practice: the digits change without being cut at an edge, and the running clock has no mark"] = async (page) => {
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="25"]').click(); await seen(page, "#stage-25.is-running");
  await page.waitForFunction(() => /^24:5[0-8]$/.test(document.querySelector("#stage-25 .time-sr").textContent));
  const clock = await page.evaluate(() => {
    const time = document.querySelector("#stage-25 [data-time]");
    return {
      shown: [...time.querySelectorAll(".digit>:last-child,.digit-colon>:last-child")].map((one) => one.textContent).join(""),
      said: time.querySelector(".time-sr").textContent,
      cut: [...time.querySelectorAll(".digit,.digit>span")].filter((one) => getComputedStyle(one).overflow !== "visible").length,
      marks: document.querySelectorAll("#stage-25 .dial__mark").length
    };
  });
  assert.equal(clock.shown, clock.said); assert.equal(clock.cut, 0); assert.equal(clock.marks, 0);
};
flows["practice: the mini timer shows the new object at the end and closes"] = async (page) => {
  page.server.seconds = 4;
  await withMini(page);
  await page.goto(base + "/practice");
  await page.locator('.growth-quick__choice[data-minutes="5"]').click();
  await page.locator("#stage-5 .pip-timer-btn").click();
  const mini = page.frameLocator("#mini");
  await mini.locator(".mini__thing").waitFor({ timeout: 15000 });
  assert.match(await mini.locator(".mini__thing").getAttribute("src"), /timer\.webp/);
  assert.match(await mini.locator(".mini__side").innerText(), /Ολοκληρώθηκε[^]*Καινούργιο στο ράφι σου[^]*Κλείσιμο/);
  await page.evaluate(() => document.querySelector("#mini").contentDocument.querySelector(".mini__action").click());
  await page.locator("#mini").waitFor({ state: "detached" });
};
/* ---- run ---- */
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
const screens = [
  { name: "phone", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { name: "computer", viewport: { width: 1440, height: 900 } }
];
const jobs = screens.flatMap((screen) => Object.keys(flows).filter((name) => name.includes(only)).map((name) => ({ screen, name })));
const failed = [];
async function run({ screen: { name: device, ...screen }, name }) {
  const context = await browser.newContext({ ...screen, permissions: ["clipboard-read", "clipboard-write"], acceptDownloads: true });
  await context.addInitScript(() => {
    if (window !== top) return;
    if (!localStorage.getItem("nepsis-lang")) localStorage.setItem("nepsis-lang", "el");
    localStorage.setItem("nepsis-analytics-consent-v1", "denied");
    sessionStorage.setItem("nepsis-book-popup-session", "1");
  });
  const page = await context.newPage();
  /* How long to wait before giving up, not how fast it should be: the watchdog runs this beside other browsers. */
  page.setDefaultTimeout(20000);
  const errors = []; page.outside = []; page.server = { seconds: 0, sessions: {} };
  page.on("pageerror", (error) => errors.push(error.message));
  await context.route((url) => url.origin !== new URL(base).origin, async (route) => {
    const request = route.request(), headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    page.outside.push(request.url());
    if (!/functions\/v1\/focus-timer/.test(request.url())) return /functions\/v1\//.test(request.url()) ? route.fulfill({ status: 200, headers, json: { ok: true } }) : route.abort();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    /* Like the real server: every timer has its own clock, known by its token and its length. */
    const { action, stage_minutes: minutes, token, session_id: id } = request.postDataJSON(), { sessions, seconds } = page.server, now = Date.now();
    if (page.server.slow) await new Promise((next) => setTimeout(next, page.server.slow));
    const known = Object.values(sessions).find((one) => one.token === token);
    if (known ? known.minutes !== minutes || (id && id !== known.id) : id || action !== "start") return route.fulfill({ status: 200, headers, json: { ok: false, error: "invalid_session" } });
    const s = known || (sessions[token] = { token, minutes, id: `00000000-0000-4000-8000-${String(Object.keys(sessions).length + 1).padStart(12, "0")}`, left: (seconds || minutes * 60) * 1000, since: 0 });
    const left = s.since ? Math.max(0, s.left - (now - s.since)) : s.left;
    if (s.since && left === 0) s.done = true;
    if (action === "start" && !s.done && !s.since) s.since = now;
    if (action === "pause") { s.left = left; s.since = 0; }
    return route.fulfill({ status: 200, headers, json: { ok: true, session_id: s.id, active: !s.done && !!s.since, completed: !!s.done, remaining_seconds: Math.ceil(left / 1000) } });
  });
  try {
    await flows[name](page);
    assert.deepEqual(errors, [], "no script errors");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing runs off the side");
    console.log(`ok   ${device}: ${name}`);
  } catch (error) {
    failed.push(name);
    console.log(`FAIL ${device}: ${name}\n     ${String(error.message).split("\n").slice(0, 3).join(" ").slice(0, 330)}${errors.length ? " | " + errors[0] : ""}`);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${device}-${name.replace(/\W+/g, "-").slice(0, 40)}.png` }).catch(() => {});
  }
  await context.close();
}
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await run(jobs.shift()); }));
await browser.close();
if (failed.length) { console.error(`FUNCTIONS RED: ${failed.length}`); process.exit(1); }
console.log("FUNCTIONS GREEN");
