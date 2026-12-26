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
    try { return localStorage.getItem("nepsis-lang") === "en" ? "en" : "el"; }
    catch (e) { return "el"; }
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
  var css = ""
    + ".book-popup-scrim{position:fixed;inset:0;background:rgba(35,8,2,.62);opacity:0;pointer-events:none;transition:opacity .25s ease-out;z-index:2147483000}"
    + ".book-popup-sheet{position:fixed;z-index:2147483001;left:50%;bottom:18px;width:min(680px,calc(100vw - 28px));max-height:calc(100dvh - 36px);overflow:auto;transform:translate(-50%,130%);transition:transform .38s cubic-bezier(.22,1,.36,1);background:linear-gradient(155deg,#7A2009,#4A1205);color:#FFF3E4;border-radius:32px;padding:26px;box-shadow:0 34px 90px rgba(35,8,2,.65);font-family:Manrope,system-ui,sans-serif}"
    + "body.book-popup-open .book-popup-scrim{opacity:1;pointer-events:auto}"
    + "body.book-popup-open .book-popup-sheet{transform:translate(-50%,0)}"
    + ".book-popup-grab{width:52px;height:5px;border-radius:99px;background:rgba(251,186,114,.5);margin:0 auto 18px}"
    + ".book-popup-close{position:absolute;top:16px;right:16px;width:44px;height:44px;border:0;border-radius:50%;background:rgba(251,186,114,.14);color:#FFF3E4;font-size:1.15rem;font-weight:900;cursor:pointer}"
    + ".book-popup-book{display:grid;grid-template-columns:150px 1fr;gap:22px;align-items:center}"
    + ".book-popup-cover{aspect-ratio:3/4;border-radius:18px;background:linear-gradient(180deg,rgba(43,13,3,.78),rgba(43,13,3,.18) 45%,rgba(43,13,3,.72)),url('assets/blender/scene-popup.svg') center/cover;padding:16px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:14px 18px 36px rgba(35,8,2,.5);transform:rotate(-3deg)}"
    + ".book-popup-cover small{font-weight:900;letter-spacing:.12em;text-transform:uppercase;font-size:.75rem;color:#FFE3C2;text-shadow:0 1px 10px rgba(43,13,3,.9)}"
    + ".book-popup-cover h4{font-family:Comfortaa,Manrope,sans-serif;font-size:1.28rem;line-height:1.12;margin:0;color:#FFF3E4;text-shadow:0 2px 14px rgba(43,13,3,.8)}"
    + ".book-popup-cover span{font-weight:900;color:#FFE3C2;font-size:.85rem;text-shadow:0 1px 10px rgba(43,13,3,.9)}"
    + ".book-popup-eyebrow{color:#FBBA72;font-weight:900;letter-spacing:.14em;text-transform:uppercase;font-size:.78rem}"
    + ".book-popup-sheet h2{font-size:1.75rem;line-height:1.12;margin:8px 0}"
    + ".book-popup-desc{color:#FFE3C2;line-height:1.5;font-weight:700;margin:0}"
    + ".book-popup-meta{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}"
    + ".book-popup-meta span{background:rgba(251,186,114,.14);color:#FBBA72;padding:7px 11px;border-radius:999px;font-size:.85rem;font-weight:900}"
    + ".book-popup-choices{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:18px}"
    + ".book-popup-choice{display:block;text-align:left;border-radius:22px;padding:16px;background:rgba(251,186,114,.10);color:#FFF3E4;text-decoration:none;min-height:44px;transition:transform .12s ease-out}"
    + ".book-popup-choice:active{transform:scale(.97)}"
    + ".book-popup-choice b{display:block}.book-popup-choice span{color:#F7C895;font-weight:800;font-size:.9rem;line-height:1.4;display:block;margin-top:4px}"
    + ".book-popup-choice.is-plus{background:linear-gradient(135deg,#FBBA72,#CA5310);color:#3A0E04}"
    + ".book-popup-choice.is-plus span{color:#5C1808}"
    + ".book-popup-dismiss{display:block;margin:14px auto 0;background:none;border:0;color:#F7C895;font-weight:900;padding:12px 18px;min-height:44px;cursor:pointer;font:inherit}"
    + ".book-popup-quiet{display:inline-block;margin:18px auto;background:rgba(251,186,114,.12);color:#FBBA72;border:0;padding:12px 18px;border-radius:999px;font-weight:900;font:inherit;cursor:pointer;min-height:44px}"
    + ".book-popup-quiet-wrap{text-align:center}"
    + "@media(max-width:760px){.book-popup-book{grid-template-columns:112px 1fr;gap:16px}.book-popup-sheet{bottom:10px;padding:22px 18px}.book-popup-choices{grid-template-columns:1fr}.book-popup-cover h4{font-size:1rem}}"
    + "@media(prefers-reduced-motion:reduce){.book-popup-scrim,.book-popup-sheet,.book-popup-choice{transition:none}}";
  var built = false;
  function build() {
    if (built) return; built = true;
    var style = document.createElement("style");
    style.id = "book-popup-style"; style.textContent = css;
    document.head.appendChild(style);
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
    /* Site CSS/v11 rewrites body class and forces position:relative on
       late elements: pin the sheet/scrim inline so they truly overlay. */
    scrim.style.cssText = "position:fixed!important;inset:0!important;z-index:2147483000!important";
    sheet.style.cssText = "position:fixed!important;left:50%!important;bottom:18px!important;z-index:2147483001!important";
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
    var scrim = document.querySelector("[data-book-popup-scrim]");
    requestAnimationFrame(function () {
      document.documentElement.classList.add("book-popup-open");
      document.body.classList.add("book-popup-open");
      sheet.style.transform = "translate(-50%,0)";
      if (scrim) { scrim.style.opacity = "1"; scrim.style.pointerEvents = "auto"; }
    });
    var x = sheet.querySelector(".book-popup-close");
    if (x) x.focus({ preventScroll: true });
  }
  function close() {
    document.documentElement.classList.remove("book-popup-open");
    document.body.classList.remove("book-popup-open");
    var sheet = document.getElementById("bookPopupSheet");
    var scrim = document.querySelector("[data-book-popup-scrim]");
    if (sheet) sheet.style.transform = "translate(-50%,130%)";
    if (scrim) { scrim.style.opacity = "0"; scrim.style.pointerEvents = "none"; }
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
    var tries = 0;
    var wait = setInterval(function () {
      tries += 1;
      var overlay = document.getElementById("timerFinishOverlay");
      var finishVisible = overlay && !overlay.hidden && overlay.innerHTML.trim() !== "";
      if (!finishVisible && tries > 2) {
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
  /* Islands hydrate after load and can replace page content: re-add the
     quiet choice a few times if it was wiped. */
  var quietTries = 0;
  var quietTimer = setInterval(function () {
    quietTries += 1; quietChoice();
    if (quietTries >= 6) clearInterval(quietTimer);
  }, 1000);
  window.nepsisBookPopup = { open: open, close: close, config: BOOK };
})();
