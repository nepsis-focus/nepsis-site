/* Custom focus session UI and break flow. Depends on practice-1.js and coach-core.js. */
(function (window, document) {
  "use strict";
  const core = window.NepsisCoachCore;
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(window.location.search);
  const customMode = params.get("custom") === "1";
  const el = (elText, enText) => document.documentElement.lang !== "el" ? enText : elText;
  function initBuilder() {
    if (customMode && $("customStage")) $("customStage").hidden = true;
    const minutes = $("customMinutes"), patternButtons = Array.from(document.querySelectorAll("[data-custom-pattern]"));
    const preview = $("customPlanPreview"), start = $("customStart");
    if (!minutes || !preview || !start) return;
    // Stages flow (Αλέξανδρος 2026-12-16): 1 ready? 2 free time (the one
    // dial sets it) 3 own study/break ratio, then plan confirmation.
    let block = 60, rest = 20, currentStep = 1;
    const freeNote = $("freePlanNote"), freeInput = $("freeMinutes");
    const blockInput = $("flowBlockMinutes"), breakInput = $("flowBreakMinutes");
    document.querySelectorAll(".lang button").forEach(button => button.addEventListener("click", render));
    function fmt(mins) {
      const h = Math.floor(mins / 60), m = mins % 60;
      if (!h) return el(mins + (mins === 1 ? " λεπτό" : " λεπτά"), mins + (mins === 1 ? " minute" : " minutes"));
      if (!m) return el(h + (h === 1 ? " ώρα" : " ώρες"), h + (h === 1 ? " hour" : " hours"));
      return el(h + "ω " + m + "′", h + "h " + m + "m");
    }
    function freeMinutes() {
      const typed = Number(minutes.value);
      return Number.isInteger(typed) ? Math.max(15, Math.min(720, typed)) : 240;
    }
    function currentPlan() {
      try { return core.planWithinFreeTime(freeMinutes(), block, rest); }
      catch (e) { return null; }
    }
    function render() {
      const plan = currentPlan();
      const free = freeMinutes();
      document.querySelectorAll("[data-free-minutes]").forEach(b =>
        b.classList.toggle("active", Number(b.dataset.freeMinutes) === free));
      if (freeInput && document.activeElement !== freeInput) freeInput.value = String(free);
      if (blockInput && document.activeElement !== blockInput) blockInput.value = String(block);
      if (breakInput && document.activeElement !== breakInput) breakInput.value = String(rest);
      patternButtons.forEach(item => {
        const active = Number(item.dataset.customPattern) === block && Number(item.dataset.customBreak) === rest;
        item.classList.toggle("active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      const studyBar = $("flowRatioStudy"), breakBar = $("flowRatioBreak");
      if (studyBar && breakBar) {
        studyBar.style.width = Math.round(block / (block + rest) * 100) + "%";
        breakBar.style.width = Math.round(rest / (block + rest) * 100) + "%";
      }
      const ratioNote = $("flowRatioNote");
      if (ratioNote) ratioNote.textContent = el(
        "Κάθε " + fmt(block) + " διάβασμα, " + fmt(rest) + " ανάσα.",
        "Every " + fmt(block) + " of study, " + fmt(rest) + " to breathe.");
      if (!plan) { preview.textContent = ""; start.disabled = true; return; }
      start.disabled = false;
      if (freeNote) freeNote.textContent = el(
        "\u2713 " + fmt(plan.freeMinutes) + " δικά σου. Εμείς το χωρίζουμε.",
        "\u2713 " + fmt(plan.freeMinutes) + " are yours. We split them for you.");
      const summary = $("flowPlanSummary");
      if (summary) summary.textContent = el(
        "Θα διαβάσεις " + fmt(plan.focusMinutes) + (plan.breakMinutes ? " · θα ξεκουραστείς " + fmt(plan.breakMinutes) : "") +
        " · Σύνολο " + fmt(plan.elapsedMinutes) +
        (plan.leftoverMinutes ? " · Περισσεύουν " + fmt(plan.leftoverMinutes) : ""),
        "You’ll study " + fmt(plan.focusMinutes) + (plan.breakMinutes ? " · rest " + fmt(plan.breakMinutes) : "") +
        " · Total " + fmt(plan.elapsedMinutes) +
        (plan.leftoverMinutes ? " · " + fmt(plan.leftoverMinutes) + " stays yours" : ""));
      const last = plan.blocks[plan.blocks.length - 1].focusMinutes, times = plan.blocks.length - (last === block ? 0 : 1);
      if (times > 4) {
        // Many small blocks: said once, not thirty times.
        preview.textContent = el(times + " φορές " + block + "′ διάβασμα, με " + rest + "′ διάλειμμα ανάμεσα" + (last === block ? "" : ", και " + last + "′ στο τέλος"),
          times + " times " + block + " min study, with " + rest + " min breaks between" + (last === block ? "" : ", and " + last + " min at the end"));
      } else preview.textContent = plan.blocks.map((item) =>
        el(item.focusMinutes + "′ διάβασμα", item.focusMinutes + " min study") +
        (item.breakAfterMinutes ? " " + el(item.breakAfterMinutes + "′ διάλειμμα", item.breakAfterMinutes + " min break") : "")
      ).join(" · ");
    }
    function setFree(free) {
      const value = Math.max(15, Math.min(720, Math.round(Number(free) || 240)));
      minutes.value = String(value);
      minutes.dispatchEvent(new Event("input", { bubbles: true }));
      render();
    }
    // The dial (dial.js) writes the hidden field: in the flow it sets the
    // free time on screen 2. Move it into its slot when it appears.
    minutes.addEventListener("input", render);
    const dialSlot = $("flowDialSlot");
    const moveDial = () => {
      const dial = $("customDial");
      if (dial && dialSlot && dial.parentElement !== dialSlot) dialSlot.appendChild(dial);
    };
    moveDial();
    new MutationObserver(moveDial).observe(document.body, { childList: true, subtree: true });
    document.querySelectorAll("[data-free-minutes]").forEach(button =>
      button.addEventListener("click", () => setFree(Number(button.dataset.freeMinutes))));
    const freeButton = $("freePlanButton");
    if (freeButton && freeInput) {
      freeButton.addEventListener("click", () => setFree(Number(freeInput.value)));
      freeInput.addEventListener("change", () => setFree(Number(freeInput.value)));
    }
    patternButtons.forEach(button => button.addEventListener("click", () => {
      block = Number(button.dataset.customPattern) || 25;
      rest = Number(button.dataset.customBreak) || 5;
      render();
    }));
    const applyCustomRatio = () => {
      const b = Number(blockInput && blockInput.value), r = Number(breakInput && breakInput.value);
      if (core.isValidPattern(b, r)) { block = b; rest = r; render(); }
    };
    if (blockInput) blockInput.addEventListener("input", applyCustomRatio);
    if (breakInput) breakInput.addEventListener("input", applyCustomRatio);
    // Flow navigation: one clear screen at a time, back always available.
    function showStep(step) {
      const dir = step > currentStep ? "forward" : step < currentStep ? "back" : "";
      currentStep = step;
      document.querySelectorAll("[data-flow-step]").forEach(panel => {
        const active = Number(panel.dataset.flowStep) === step;
        panel.hidden = !active;
        if (active && dir) panel.dataset.dir = dir; else delete panel.dataset.dir;
        panel.classList.toggle("is-active", active);
      });
      document.querySelectorAll("[data-flow-dot]").forEach(dot => {
        const n = Number(dot.dataset.flowDot);
        dot.classList.toggle("is-active", n === Math.min(step, 3));
        dot.classList.toggle("is-done", n < Math.min(step, 3) || step === 4);
      });
      const builder = $("customStage");
      if (builder) builder.scrollIntoView({ behavior: "smooth", block: "start" });
      render();
    }
    const readyYes = $("flowReadyYes"), readyNotYet = $("flowReadyNotYet");
    if (readyYes) readyYes.addEventListener("click", () => showStep(2));
    if (readyNotYet) readyNotYet.addEventListener("click", () => {
      const note = $("flowReadyNote");
      if (note) note.textContent = el("Εντάξει. Όταν γυρίσεις, ξεκινάμε από εδώ.", "OK. When you come back, we start right here.");
    });
    const toRatio = $("flowToRatio"), toConfirm = $("flowToConfirm");
    if (toRatio) toRatio.addEventListener("click", () => showStep(3));
    if (toConfirm) toConfirm.addEventListener("click", () => showStep(4));
    document.querySelectorAll("[data-flow-back]").forEach(button =>
      button.addEventListener("click", () => showStep(Number(button.dataset.flowBack))));
    watchLauncherClearance(start);
    start.addEventListener("click", () => {
      const plan = currentPlan();
      if (!plan) return;
      const total = plan.focusMinutes;
      const intention = $("customIntention");
      try {
        const text = intention ? intention.value.trim().slice(0, 200) : "";
        if (text) localStorage.setItem("nepsis-pending-intention", text);
        else localStorage.removeItem("nepsis-pending-intention");
      } catch (e) {}
      const first = Math.min(block, total);
      const next = new URL("practice", window.location.href);
      next.searchParams.set("custom", "1");
      next.searchParams.set("coachStart", String(first));
      next.searchParams.set("customTotal", String(total));
      next.searchParams.set("customBlock", String(block));
      next.searchParams.set("customBreak", String(rest));
      next.searchParams.set("customRemaining", String(total));
      next.hash = "stage-" + first;
      window.location.href = next.href;
    });
    render();
  }
  function watchLauncherClearance(start) {
    let frame = 0;
    const sync = () => {
      frame = 0;
      const rect = start.getBoundingClientRect();
      const bandTop = window.innerHeight - 160;
      const bandLeft = window.innerWidth - 200;
      const cover = rect.width > 0 && rect.bottom > bandTop && rect.top < window.innerHeight - 8 && rect.right > bandLeft && rect.left < window.innerWidth;
      document.body.classList.toggle("custom-start-clear", cover);
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(sync); };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    sync();
  }
  function initRunningSession() {
    if (!customMode) return;
    if (params.get("customCompleted") === "1") { showReflection(Number(params.get("customTotal")) || 40); return; }
    const breakUntil = Number(params.get("customBreakUntil"));
    if (Number.isFinite(breakUntil) && breakUntil > 0) {
      const remainingFocus = Number(params.get("customRemaining"));
      const totalFocus = Number(params.get("customTotal"));
      const blockFocus = Number(params.get("customBlock"));
      const breakMinutes = Number(params.get("customBreak"));
      if ([remainingFocus,totalFocus,blockFocus,breakMinutes].every(Number.isInteger)) showBreak(remainingFocus,totalFocus,blockFocus,breakMinutes,breakUntil);
      return;
    }
    const total = Number(params.get("customTotal"));
    const remaining = Number(params.get("customRemaining"));
    const block = Number(params.get("customBlock"));
    // After a reload the start command is gone from the address: the block is still the plan's block.
    const current = Number(params.get("coachStart")) || Math.min(block, remaining);
    const rest = Number(params.get("customBreak"));
    if (![current, total, remaining, block, rest].every(Number.isInteger) || current < 5 || total < 5 || total > 720 || remaining < 0 || remaining > total || !core.isValidPattern(block, rest)) return;
    let handled = false;
    window.addEventListener("nepsis:session-completed", function (event) {
      if (handled || !event.detail || event.detail.stage !== "custom") return;
      handled = true;
      const after = Math.max(0, remaining - current);
      if (after > 0) showBreak(after, total, block, rest);
      else showReflection(total);
    });
  }
  function overlay(title, copy, actionHref, actionText, countdownSeconds, extra) {
    let panel = $("customSessionOverlay");
    if (!panel) {
      panel = document.createElement("section");
      panel.id = "customSessionOverlay";
      panel.className = "custom-session-overlay";
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !panel.hidden) panel.querySelector("[data-session-close]").click();
      });
      panel.setAttribute("aria-live", "polite");
      document.body.appendChild(panel);
    }
    panel.innerHTML = "";
    const card = document.createElement("div"); card.className = "custom-session-card";
    const kicker = document.createElement("span"); kicker.className = "eyebrow"; kicker.textContent = el("Το δικό μου πλάνο", "My plan");
    const heading = document.createElement("h2"); heading.textContent = title;
    const text = document.createElement("p"); text.textContent = copy;
    card.append(kicker, heading, text);
    if (countdownSeconds !== null) {
      const count = document.createElement("strong"); count.className = "custom-break-count"; count.textContent = formatTime(countdownSeconds); card.appendChild(count);
      // From the clock, not from the ticks: a phone with its screen off, or another tab, slows the ticks down.
      const endsAt = Date.now() + countdownSeconds * 1000;
      const tick = window.setInterval(() => {
        countdownSeconds = Math.ceil((endsAt - Date.now()) / 1000); count.textContent = formatTime(Math.max(0, countdownSeconds));
        if (countdownSeconds <= 0) {
          // Break over: chime/vibrate and WAIT. The next block starts only
          // from the user's tap (Alexandros 2026-12-22: it restarted alone).
          window.clearInterval(tick);
          panel.hidden = false;
          try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
          try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) { const ctx = new Ctx(); if (ctx.state === "suspended") ctx.resume();
              const o = ctx.createOscillator(), g = ctx.createGain();
              o.type = "sine"; o.frequency.value = 659.25;
              g.gain.setValueAtTime(0.0001, ctx.currentTime);
              g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.03);
              g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.7);
              o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.75); }
          } catch (e) {}
          heading.textContent = el("Διάλειμμα τέλος.", "Break over.");
          text.textContent = el("Όταν είσαι έτοιμος, ξεκίνα εσύ το επόμενο μπλοκ. Τίποτα δεν ξεκινά μόνο του.",
                                 "Start the next block when you are ready. Nothing starts on its own.");
          const link = panel.querySelector("a.btn-ghost");
          if (link) { link.className = "btn btn-primary"; link.removeAttribute("target"); if (link.dataset.nextHref) link.href = link.dataset.nextHref; link.textContent = el("Ξεκίνα το επόμενο μπλοκ", "Start the next block"); }
        }
      }, 1000);
    } else if (extra) {
      // Retention loop (Αλέξανδρος 2026-12-17): immediate reward first,
      // then one small tomorrow commitment tied to an existing cue
      // (after coffee) — implementation intention, no guilt, no streak
      // pressure. Reflection stays available as the quiet second action.
      const planBtn = document.createElement("button"); planBtn.type = "button";
      planBtn.className = "btn btn-primary"; planBtn.id = "tomorrowPlanBtn";
      planBtn.textContent = extra.buttonText;
      planBtn.addEventListener("click", () => {
        try {
          const d = new Date(); d.setDate(d.getDate() + 1);
          localStorage.setItem("nepsis-tomorrow-plan", JSON.stringify({
            date: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), minutes: 10, cue: "after-coffee"
          }));
        } catch (e) {}
        planBtn.disabled = true;
        planBtn.textContent = extra.doneText;
        text.textContent = extra.doneCopy;
      });
      const link = document.createElement("a"); link.className = "btn btn-ghost"; link.href = actionHref; link.textContent = actionText;
      card.append(planBtn, link);
    } else {
      const link = document.createElement("a"); link.className = "btn btn-primary"; link.href = actionHref; link.textContent = actionText; card.appendChild(link);
    }
    if (countdownSeconds !== null) {
      const link = document.createElement("a"); link.className = "btn btn-ghost"; link.href = actionHref; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = actionText; card.appendChild(link);
    }
    // Under this window wait the next step, the diary and the note of the session: there is always a way to them.
    // A running break goes on, and the window comes back when it ends.
    const close = document.createElement("button"); close.type = "button"; close.className = "btn btn-quiet"; close.dataset.sessionClose = "";
    close.textContent = el("Κλείσε", "Close");
    close.addEventListener("click", () => {
      panel.hidden = true;
      if (extra) { try { history.replaceState({}, "", "practice"); } catch (e) {} }
      const after = document.querySelector(".stage.is-selected [data-after], .stage.is-done [data-after]");
      if (after && after.firstChild) after.scrollIntoView({ block: "start" });
    });
    card.appendChild(close);
    panel.appendChild(card);
    panel.hidden = false;
    (card.querySelector(".btn-primary") || close).focus({ preventScroll: true });
  }
  function formatTime(seconds) { seconds = Math.max(0, Math.floor(seconds)); const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), ss = seconds % 60; return h > 0 ? h + ":" + String(m).padStart(2,"0") + ":" + String(ss).padStart(2,"0") : String(m).padStart(2,"0") + ":" + String(ss).padStart(2,"0"); }
  function showBreak(remaining, total, block, rest, savedUntil) {
    const nextFocus = Math.min(block, remaining);
    const next = new URL("practice", window.location.href);
    next.searchParams.set("custom","1"); next.searchParams.set("coachStart",String(nextFocus));
    next.searchParams.set("customTotal",String(total)); next.searchParams.set("customBlock",String(block));
    next.searchParams.set("customBreak",String(rest)); next.searchParams.set("customRemaining",String(remaining));
    next.hash = "stage-" + nextFocus;
    const reset = new URL("reset", window.location.href);
    reset.searchParams.set("customBreak",String(rest)); reset.searchParams.set("customNext",next.href); reset.searchParams.set("customBreakUntil",String(savedUntil || (Date.now() + rest * 60 * 1000)));
    const until = savedUntil || (Date.now() + rest * 60 * 1000);
    const currentUrl = new URL(window.location.href);
    currentUrl.searchParams.set("customBreakUntil",String(until));
    try { history.replaceState({}, "", currentUrl.href); } catch (e) {}
    const secondsLeft = Math.max(0, Math.ceil((until - Date.now()) / 1000));
    overlay(el("Μπλοκ τέλος. Ανάσα.","Block done. Breathe."),
      el("Το διάλειμμα είναι μέρος του πλάνου, όχι διάλειμμα από το πλάνο.","The break is part of the plan, not a break from the plan."),
      next.href, el("Άνοιξε την επαναφορά","Open reset"), secondsLeft);
    const link = $("customSessionOverlay").querySelector("a.btn-ghost");
    if (link) { link.dataset.nextHref = next.href; link.href = reset.href; }
  }
  function showReflection(total) {
    const currentUrl = new URL(window.location.href);
    currentUrl.searchParams.set("customCompleted","1");
    try { history.replaceState({}, "", currentUrl.href); } catch (e) {}
    const url = new URL("https://t.me/nepsis_start_bot");
    overlay(el("Το έκανες.","You did it."),
      el(total + " λεπτά συγκέντρωσης μπήκαν στη μέρα σου. Αύριο, μετά τον καφέ σου, γύρνα για άλλα 10′ — το ίδιο απλό ξεκίνημα θα σε περιμένει.",
         total + " minutes of focus are in your day. Tomorrow, after your coffee, come back for 10 more — the same simple start will be waiting."),
      url.href, el("Πες το στο Nepsis Bot","Tell the Nepsis Bot"), null, {
        buttonText: el("Κλείσε το αυριανό 10′","Book tomorrow’s 10 minutes"),
        doneText: el("✓ Κλεισμένο για αύριο","✓ Booked for tomorrow"),
        doneCopy: el("Κλεισμένο. Αύριο μετά τον καφέ, 10 λεπτά. Τίποτα άλλο να θυμάσαι.",
                     "Booked. Tomorrow after coffee, 10 minutes. Nothing else to remember.")
      });
  }
  initBuilder();
  initRunningSession();
})(window, document);
