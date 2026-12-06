/* Home «Ζεστό Φως»: gentle reveal on scroll and a thin reading bar.
   Respects prefers-reduced-motion (everything is shown at once). */
(() => {
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const items = document.querySelectorAll(".wh-main .rv");
  if (reduce || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("in"));
    return;
  }
  document.documentElement.classList.add("wh-motion");
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in");
      io.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  items.forEach((el) => io.observe(el));
})();


/* Pause the hero's decorative loops while the hero is off screen. Only a class
   toggle runs here, so scrolling does no extra work. */
(() => {
  const hero = document.querySelector(".wh-hero");
  if (!hero || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver(([entry]) => {
    document.body.classList.toggle("wh-hero-away", !entry.isIntersecting);
  }, { threshold: 0 });
  io.observe(hero);
})();

/* Gentle Consistency Tracker. Guest-first; cloud sync is deliberately opt-in.
   A Firestore adapter may be attached later as window.NepsisConsistencySync.
   It must verify the existing Supabase session server-side and expose sync(record).
   Never place Firebase Admin credentials or service-account secrets in this file. */
(() => {
  "use strict";
  const KEY = "nepsis-consistency:v1";
  const storageKey = () => {
    if (window.NepsisConsistencySync?.storageKey) return window.NepsisConsistencySync.storageKey();
    try {
      const session = JSON.parse(localStorage.getItem("sb-emhukqvetlhjgadgskbl-auth-token") || "null");
      if (typeof session?.user?.id === "string") return KEY + ":user:" + session.user.id;
    } catch (error) {}
    return KEY;
  };
  const MILESTONES = [3, 7, 14, 30];
  const root = document.documentElement;
  const lang = () => root.lang === "en" ? "en" : "el";
  const copy = {
    el: {
      eyebrow: "Σταθερότητα, χωρίς πίεση", title: "Μια μικρή επιστροφή μετράει.",
      body: "Κάνε ένα ήρεμο check-in σήμερα. Δεν χρειάζεται να έχεις πετύχει κάτι μεγάλο.",
      button: "Έκανα το σημερινό check-in", done: "Το σημερινό check-in καταγράφηκε.",
      already: "Έχεις ήδη κάνει check-in σήμερα. Αρκεί αυτό.",
      streak: "ημέρες συνέπειας", today: "Σήμερα", grace: "Ημέρα χάριτος",
      graceUsed: "Χρησιμοποιήθηκε μία ημέρα χάριτος για να προστατευτεί η συνέχεια.",
      reset: "Ξεκινάς ξανά σήμερα. Κάθε επιστροφή μετράει.",
      milestones: "Μικρά ορόσημα", encouragement: "Είναι εντάξει. Τα μικρά βήματα μετράνε.",
      accessible: "Καταγραφή συνέπειας τελευταίων επτά ημερών"
    },
    en: {
      eyebrow: "Consistency, without pressure", title: "A small return counts.",
      body: "Make a gentle check-in today. You do not need to have achieved something big.",
      button: "Check in for today", done: "Today's check-in has been saved.",
      already: "You have already checked in today. That is enough.",
      streak: "days of consistency", today: "Today", grace: "Grace day",
      graceUsed: "One grace day was used to protect your continuity.",
      reset: "A fresh start today. Every return counts.",
      milestones: "Small milestones", encouragement: "It's okay. Small steps still count.",
      accessible: "Consistency record for the last seven days"
    }
  };
  const dateKey = (date) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
  const shift = (key, amount) => { const d = new Date(key + "T12:00:00"); d.setDate(d.getDate()+amount); return dateKey(d); };
  const isDateKey = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T12:00:00");
    return Number.isFinite(date.getTime()) && dateKey(date) === value;
  };
  function emptyRecord() {
    return { version: 1, checkIns: [], graceDays: [], longestStreak: 0, unlocked: [] };
  }
  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(storageKey()) || "null");
      if (!value || !Array.isArray(value.checkIns) || !Array.isArray(value.graceDays)) return emptyRecord();
      const checkIns = [...new Set(value.checkIns.filter(isDateKey))].sort();
      const graceDays = [...new Set(value.graceDays.filter(isDateKey))]
        .filter((day) => !checkIns.includes(day)).sort();
      const longest = Number(value.longestStreak);
      const longestStreak = Number.isInteger(longest) ? Math.min(4000, Math.max(0, longest)) : 0;
      return {
        version: 1,
        checkIns,
        graceDays,
        longestStreak,
        unlocked: MILESTONES.filter((milestone) => longestStreak >= milestone)
      };
    } catch (error) {
      return emptyRecord();
    }
  }
  function streakAt(record, endKey) {
    const actual = new Set(record.checkIns);
    const grace = new Set(record.graceDays);
    let count = 0;
    for (let cursor = endKey; actual.has(cursor) || grace.has(cursor); cursor = shift(cursor, -1)) {
      count += 1;
      if (count > 4000) break;
    }
    return count;
  }
  function currentStreak(record, today) {
    const end = record.checkIns.includes(today) ? today : shift(today, -1);
    if (!record.checkIns.includes(end) && !record.graceDays.includes(end)) return 0;
    return streakAt(record, end);
  }
  function recordCheckIn(record, today) {
    if (record.checkIns.includes(today)) return { record, added: false, usedGrace: false };
    const previous = shift(today, -1);
    const twoDaysAgo = shift(today, -2);
    let usedGrace = false;
    if (record.checkIns.includes(twoDaysAgo) && !record.graceDays.includes(previous)) {
      const recentGrace = record.graceDays.some((day) => day >= shift(today, -7) && day < today);
      if (!recentGrace) {
        record.graceDays.push(previous);
        usedGrace = true;
      }
    }
    record.checkIns.push(today);
    record.checkIns = [...new Set(record.checkIns)].sort();
    record.graceDays = [...new Set(record.graceDays)].sort();
    const streak = currentStreak(record, today);
    record.longestStreak = Math.max(Number(record.longestStreak) || 0, streak);
    record.unlocked = MILESTONES.filter((milestone) => record.longestStreak >= milestone);
    return { record, added: true, usedGrace };
  }
  function render() {
    const host = document.getElementById("consistencyTracker");
    if (!host) return;
    const c = copy[lang()];
    let record = read();
    const today = dateKey(new Date());
    const checked = record.checkIns.includes(today);
    const streak = currentStreak(record, today);
    const days = Array.from({length:7}, (_, index) => shift(today, index - 6));
    host.innerHTML = `
      <div class="wh-wrap">
        <div class="consistency__panel">
          <div class="consistency__copy">
            <span class="wh-eyebrow">${c.eyebrow}</span>
            <h2 id="consistencyHeading">${c.title}</h2>
            <p>${c.body}</p>
            <div class="consistency__action">
              <button class="consistency__button" type="button" id="consistencyCheckIn" ${checked ? "disabled" : ""}>${checked ? c.already : c.button}</button>
            </div>
            <p class="consistency__status" id="consistencyStatus" role="status" aria-live="polite">${streak ? "" : c.encouragement}</p>
          </div>
          <div class="consistency__visual">
            <div class="consistency__streak"><strong id="consistencyStreak">${streak}</strong><span>${c.streak}</span></div>
            <div class="consistency__dots" role="img" aria-label="${c.accessible}">
              ${days.map((day) => {
                const done = record.checkIns.includes(day), grace = record.graceDays.includes(day);
                return `<span class="consistency__dot ${done ? "is-done" : grace ? "is-grace" : ""}" title="${day}: ${done ? c.today : grace ? c.grace : "—"}"></span>`;
              }).join("")}
            </div>
            <div class="consistency__legend"><span><i></i>${c.today}</span><span class="grace"><i></i>${c.grace}</span></div>
            <div class="consistency__milestones" aria-label="${c.milestones}">
              ${MILESTONES.map((m) => `<span class="consistency__milestone ${record.unlocked.includes(m) ? "is-unlocked" : ""}">${m} ${lang()==="el"?"ημέρες":"days"}${record.unlocked.includes(m) ? " ✓" : ""}</span>`).join("")}
            </div>
          </div>
        </div>
      </div>`;
    const button = document.getElementById("consistencyCheckIn");
    button?.addEventListener("click", () => {
      const result = recordCheckIn(read(), dateKey(new Date()));
      try { localStorage.setItem(storageKey(), JSON.stringify(result.record)); }
      catch (error) {
        const status = document.getElementById("consistencyStatus");
        if (status) status.textContent = lang() === "el" ? "Δεν ήταν δυνατή η αποθήκευση σε αυτή τη συσκευή." : "This check-in could not be saved on this device.";
        return;
      }
      const sync = window.NepsisConsistencySync;
      if (sync && typeof sync.sync === "function") {
        Promise.resolve(sync.sync(result.record)).catch(() => {});
      }
      render();
      const status = document.getElementById("consistencyStatus");
      if (status) status.textContent = result.usedGrace ? copy[lang()].graceUsed : copy[lang()].done;
    });
  }
  function mount() {
    const main = document.querySelector(".wh-main");
    if (!main || document.getElementById("consistencyTracker")) return;
    const section = document.createElement("section");
    section.id = "consistencyTracker";
    section.className = "consistency";
    section.setAttribute("aria-labelledby", "consistencyHeading");
    const story = main.querySelector(".wh-story");
    if (story) story.insertAdjacentElement("afterend", section);
    else main.appendChild(section);
    render();
    document.querySelectorAll("[data-lang]").forEach((button) => button.addEventListener("click", render));
    window.addEventListener("storage", (event) => { if (!event.key || event.key === KEY || event.key.startsWith(KEY + ":user:")) render(); });
    window.addEventListener("nepsis:consistency-updated", render);
    window.addEventListener("nepsis:consistency-sync-ready", render);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
})();
