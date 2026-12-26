/* Book pop-up AFTER focus (Alexandros 2026-12-23): concentration first,
   never a sale up front. Quiet sheet only after a finished stage/timer
   (finish screen first), max 1/session and 1/week, easy close, no guilt.
   Weekly book = change only this config. */
(function () {
  "use strict";
  var BOOK = {
    title: "The Last Train at 11:47",
    pages: "15–20",
    bookUrl: "https://whop.com/nepsis-focus/nepsis-books/",
    plusUrl: "https://whop.com/nepsis-focus"
  };
  var WEEK_KEY = "nepsis-book-popup-shown-at";
  var SESSION_KEY = "nepsis-book-popup-session";
  function lang() {
    return document.documentElement.lang === "el" ? "el" : "en";
  }
  function copy() {
    return lang() === "el" ? {
      quiet: "Το βιβλίο της εβδομάδας", eyebrow: "Τέλος. Το έκανες.",
      title: "Ένα ήσυχο βιβλίο για μετά;",
      desc: "Μικρή ιστορία με σασπένς, μεγάλες αναλυτικές σελίδες που αξίζουν — διαβάζεται γρήγορα, σε ηρεμεί. Κάθε εβδομάδα ένα νέο, διαφορετικό βιβλίο.",
      meta: ["15–20 σελίδες", "Νέο κάθε εβδομάδα", "Δική του συζήτηση"],
      coverTop: "Nepsis · Αυτή την εβδομάδα", coverPages: "15–20 σελίδες",
      book: "Μόνο τα βιβλία · €5/μήνα", bookSub: "3 νέα βιβλιαράκια κάθε εβδομάδα, 12 τον μήνα. Μόνο βιβλία, στο Whop.",
      plus: "Nepsis+ · €6,99/μήνα",
      plusSub: "Όλα μέσα: μεγάλο βιβλίο 60 σελίδων, 15 workbooks, Discord, Assistant.",
      dismiss: "Όχι τώρα, ευχαριστώ", close: "Κλείσιμο"
    } : {
      quiet: "This week's book", eyebrow: "Done. You did it.",
      title: "A quiet book for after?",
      desc: "A short story with suspense, full analytical pages that earn their place — a quick, calming read. A new, different book every week.",
      meta: ["15–20 pages", "New every week", "Its own discussion"],
      coverTop: "Nepsis · This week", coverPages: "15–20 pages",
      book: "Books only · €5/month", bookSub: "3 new booklets every week, 12 a month. Books only, on Whop.",
      plus: "Nepsis+ · €6.99/month",
      plusSub: "Everything inside: the 60-page large book, 15 workbooks, Discord, Assistant.",
      dismiss: "Not now, thanks", close: "Close"
    };
  }
  var built = false;
  function build() {
    if (built) return; built = true;
    var c = copy();
    var scrim = document.createElement("div");
    scrim.className = "book-popup-scrim"; scrim.setAttribute("data-book-popup-scrim", "");
    var sheet = document.createElement("div");
    sheet.className = "book-popup-sheet"; sheet.id = "bookPopupSheet";
    sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", c.title); sheet.hidden = true;
    sheet.innerHTML =
      '<div class="book-popup-grab"></div>'
      + '<button type="button" class="book-popup-close" data-book-popup-close aria-label="' + c.close + '">✕</button>'
      + '<div class="book-popup-book"><div class="book-popup-cover"><small>' + c.coverTop + '</small><h4>' + BOOK.title + '</h4><span>' + c.coverPages + '</span></div>'
      + '<div><div class="book-popup-eyebrow">' + c.eyebrow + '</div><h2>' + c.title + '</h2>'
      + '<p class="book-popup-desc">' + c.desc + '</p>'
      + '<div class="book-popup-meta">' + c.meta.map(function (m) { return "<span>" + m + "</span>"; }).join("") + "</div></div></div>"
      + '<div class="book-popup-choices">'
      + '<a class="book-popup-choice" data-book-popup-book href="' + BOOK.bookUrl + '" target="_blank" rel="noopener"><b>' + c.book + '</b><span>' + c.bookSub + "</span></a>"
      + '<a class="book-popup-choice is-plus" data-book-popup-plus href="' + BOOK.plusUrl + '" target="_blank" rel="noopener"><b>' + c.plus + '</b><span>' + c.plusSub + "</span></a>"
      + "</div>"
      + '<button type="button" class="book-popup-dismiss" data-book-popup-close>' + c.dismiss + "</button>";
    document.body.appendChild(scrim);
    document.body.appendChild(sheet);
    scrim.addEventListener("click", close);
    sheet.querySelectorAll("[data-book-popup-close]").forEach(function (b) {
      b.addEventListener("click", close);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.documentElement.classList.contains("book-popup-open")) close();
    });
  }
  function open() {
    build();
    var sheet = document.getElementById("bookPopupSheet");
    sheet.hidden = false;
    requestAnimationFrame(function () {
      document.documentElement.classList.add("book-popup-open");
      document.body.classList.add("book-popup-open");
    });
    var x = sheet.querySelector(".book-popup-close");
    if (x) x.focus({ preventScroll: true });
  }
  function close() {
    document.documentElement.classList.remove("book-popup-open");
    document.body.classList.remove("book-popup-open");
    var sheet = document.getElementById("bookPopupSheet");
    if (sheet) setTimeout(function () { sheet.hidden = true; }, 400);
  }
  function dueThisWeek() {
    try {
      if (sessionStorage.getItem(SESSION_KEY)) return false;
      var last = Number(localStorage.getItem(WEEK_KEY) || 0);
      return !last || Date.now() - last >= 7 * 24 * 3600 * 1000;
    } catch (e) { return false; }
  }
  function markShown() {
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
      localStorage.setItem(WEEK_KEY, String(Date.now()));
    } catch (e) {}
  }
  /* Only after a finished stage, and only once the finish/break screen
     itself has been seen and closed — reward first, offer after. */
  window.addEventListener("nepsis:session-completed", function () {
    if (!dueThisWeek()) return;
    var tries = 0, quiet = 0;
    var wait = setInterval(function () {
      tries += 1;
      var overlay = document.getElementById("timerFinishOverlay");
      var finishVisible = overlay && !overlay.hidden && overlay.innerHTML.trim() !== "";
      var plan = document.getElementById("customSessionOverlay");
      if (plan && !plan.hidden) finishVisible = true;
      // Never over someone who is writing how it went.
      var note = document.querySelector(".reflection-card.open textarea");
      if (note && (note.value || note === document.activeElement)) finishVisible = true;
      // A moment of quiet after the last window closes, so whoever wants to write has begun.
      quiet = finishVisible ? 0 : quiet + 1;
      if (quiet > 2) {
        clearInterval(wait);
        if (dueThisWeek()) { markShown(); open(); }
      } else if (tries > 1200) { clearInterval(wait); }
    }, 500);
  });
  /* Always-available quiet choice on Premium / Library — his own tap. */
  function quietChoice() {
    if (!/\/(premium|library)(\.html)?$/.test(location.pathname)) return;
    if (document.querySelector("[data-book-popup-quiet]")) return;
    build();
    var main = document.querySelector("main") || document.body;
    var wrap = document.createElement("div");
    wrap.className = "book-popup-quiet-wrap";
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "book-popup-quiet";
    btn.setAttribute("data-book-popup-quiet", "");
    btn.textContent = copy().quiet;
    btn.addEventListener("click", open);
    wrap.appendChild(btn);
    var foot = document.querySelector("footer");
    if (main === document.body && foot) document.body.insertBefore(wrap, foot);
    else main.appendChild(wrap);
  }
  quietChoice();
  window.nepsisBookPopup = { open: open, close: close, config: BOOK };
})();
