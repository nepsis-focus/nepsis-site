/* Stamps the shared head assets, header, menu, footer and scripts into every page.
 *
 *   node scripts/build-shell.mjs          write the pages
 *   node scripts/build-shell.mjs --check  exit 1 if a page is out of date (used in CI)
 *
 * The pages stay plain static HTML: no build runs at deploy time. Only the text between
 * the "nepsis:*" markers belongs to this script; everything else is edited by hand.
 * To change navigation, footer or which scripts a page loads, edit this file and run it. */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const VERSION = "229";

/* ---- navigation: one structure for the menu, the footer and the header ---- */
export const NAV = [
  { id: "focus", el: "Εστίαση", en: "Focus", items: [
    { key: "stages", href: "practice", el: "Χρονόμετρο", en: "Timer", what: ["Για να ξεκινήσεις τώρα", "To start right now"] },
    { key: "zone", href: "focus-zone", el: "Κινητό ανάποδα", en: "Phone face down", what: ["Για όταν πιάνεις συνέχεια το κινητό", "For when you keep reaching for it"] },
    { key: "reset", href: "reset", el: "Αναπνοή 2 λεπτών", en: "Two-minute breathing", what: ["Για όταν έχεις ένταση", "For when you feel tense"] },
    { key: "break", href: "break", el: "Παιχνίδια διαλείμματος", en: "Break games", what: ["Για το διάλειμμα, αντί για scroll", "For your break, instead of scrolling"] },
    { key: "desktop", href: "desktop", el: "Χρονόμετρο για Windows", en: "Windows timer", what: ["Για όταν δουλεύεις στον υπολογιστή", "For when you work on a computer"] }
  ] },
  { id: "learn", el: "Μάθηση", en: "Learn", items: [
    { key: "library", href: "library", el: "Βιβλιοθήκη", en: "Library", what: ["Πώς δουλεύει η συγκέντρωση, με πηγές", "How focus works, with sources"] },
    { key: "tips", href: "tips/", el: "Σημειώσεις", en: "Notes", what: ["Για όταν κολλάς στο διάβασμα", "For when you get stuck studying"] },
    { key: "quiz", href: "practice#quiz", el: "Κουίζ", en: "Quiz", what: ["Δες τι ξέρεις για την προσοχή", "See what you know about attention"] },
    { key: "panellinies", href: "panellinies", el: "Πανελλήνιες 2027", en: "Greek national exams 2027", what: ["Οι ημερομηνίες μπαίνουν στο πλάνο σου", "The dates go into your plan"] },
    { key: "exams", href: "exams", el: "Πλάνο εξετάσεων", en: "Exam planner", what: ["Για να ξέρεις τι διαβάζεις σήμερα", "To know what to study today"] }
  ] },
  { id: "me", el: "Ο χώρος μου", en: "My space", items: [
    { key: "today", href: "my-nepsis", el: "Σήμερα και πρόοδος", en: "Today and progress", what: ["Το ράφι, το σερί και οι στόχοι σου", "Your shelf, days in a row and goals"] },
    { key: "diary", href: "diary", el: "Ημερολόγιο", en: "Diary", what: ["Κλειδωμένο, το διαβάζεις μόνο εσύ", "Locked, only you can read it"] },
    { key: "card", href: "card", el: "Κάρτα προόδου", en: "Progress card", what: ["Για να δείξεις τι έκανες", "To show what you did"] }
  ] },
  { id: "together", el: "Μαζί", en: "Together", items: [
    { key: "community", href: "community", el: "Κοινότητα στο Discord", en: "Discord community", what: ["Για να διαβάζεις με παρέα", "To study with company"] },
    { key: "coach", href: "coach", el: "Nepsis Bot στο Telegram", en: "Nepsis Bot on Telegram", what: ["Για όταν δεν ξέρεις πώς να αρχίσεις", "For when you don’t know how to begin"] }
  ] },
  { id: "about", el: "Σχετικά", en: "About", items: [
    { key: "premium", href: "premium", el: "Nepsis+", en: "Nepsis+", what: ["Βιβλία, εργαλεία και παρέα", "Books, tools and people"] },
    { key: "about", href: "about", el: "Τι είναι το Nepsis", en: "What Nepsis is", what: ["Με λίγα λόγια", "In a few words"] },
    { key: "how", href: "how", el: "Πώς δουλεύει", en: "How it works", what: ["Τα βήματα και τι κερδίζεις", "The steps and what you win"] },
    { key: "research", href: "research", el: "Η έρευνα", en: "Research", what: ["Τι λένε οι μελέτες", "What the studies say"] },
    { key: "faq", href: "faq", el: "Ερωτήσεις", en: "Questions", what: ["Γρήγορες απαντήσεις", "Quick answers"] },
    { key: "contact", href: "contact", el: "Επικοινωνία", en: "Contact", what: ["Μια ιδέα ή κάτι που δεν δουλεύει", "An idea, or something that broke"] }
  ] }
];
/* Header links on wide screens. The group decides which one is marked as current. */
const TOP = [
  { group: "focus", href: "practice", el: "Εστίαση", en: "Focus" },
  { group: "learn", href: "library", el: "Μάθηση", en: "Learn" },
  { key: "panellinies", href: "panellinies", el: "Πανελλήνιες", en: "Greek exams" },
  { group: "me", href: "my-nepsis", el: "Ο χώρος μου", en: "My space" },
  { group: "together", href: "community", el: "Κοινότητα", en: "Community" },
  { group: "plus", href: "premium", el: "Nepsis+", en: "Nepsis+" }
];
const SOCIAL = [
  ["Instagram", "https://www.instagram.com/nepsis.io/"],
  ["TikTok", "https://www.tiktok.com/@nepsis.io"],
  ["YouTube", "https://www.youtube.com/@nepsisio"],
  ["Discord", "https://discord.gg/aqcTJFuMac"]
];

/* ---- pages: which section they belong to, their own stylesheet and scripts ---- */
const SUPABASE = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
const SUPABASE_SRI = "sha384-0w2KAL2YHP6wKOkUDzkCDGgVvfmHnj02DHeQ6XcHOgTfFsGyonKOpShMH1x6nk9o";
const TIP = { group: "learn", key: "tips", css: ["article"], back: ["./", "Όλες οι σημειώσεις", "All notes"] };
const TIP_NEWS = { ...TIP, js: ["newsletter-form"] };
export const PAGES = {
  "index.html": { css: ["home"], js: [SUPABASE, "google-oauth", "journey", "motion", "exam-days", "pages/home"], account: true, back: false },
  "practice.html": { group: "focus", key: "stages", css: ["games", "practice"], account: true, back: false, js: [SUPABASE,
    "games", "break-time", "google-oauth", "offline-sync-queue", "coach-config", "course-focus", "dialogs", "daily-card", "journey", "motion", "pages/dial", "pages/practice-1",
    "pages/focus-zone-core", "phone-link", "phone-down",
    "voice-intention", "coach-core", "pages/custom-stage", "pages/reflection", "pages/study-support",
    "pages/coach-timer-bridge", "microinteractions", "newsletter-form", "book-popup"] },
  "my-nepsis.html": { group: "me", key: "today", css: ["me"], account: "accountBtn", back: false, js: [SUPABASE,
    "google-oauth", "offline-sync-queue", "dialogs", "daily-card", "journey", "pages/my-nepsis-1", "pages/today", "pages/me-shelf", "microinteractions"] },
  "diary.html": { group: "me", key: "diary", css: ["diary"], js: ["dialogs", "pages/diary-1"] },
  "card.html": { group: "me", key: "card", css: ["card"], js: ["qrcode", "pages/card"] },
  "library.html": { group: "learn", key: "library", css: ["library"], js: ["pages/library-1", "microinteractions", "book-popup"] },
  "panellinies.html": { group: "learn", key: "panellinies", css: ["exams", "panellinies"], js: ["motion", "exam-days", "pages/panellinies"] },
  "exams.html": { group: "learn", key: "exams", css: ["exams"], js: ["dialogs", "smart-review", "pages/exams-1", "pages/exam-plan"] },
  "break.html": { group: "focus", key: "break", css: ["games", "break"], js: ["games", "break-time", "pages/break"] },
  "reset.html": { group: "focus", key: "reset", css: ["reset"], js: ["pages/reset-1", "pages/custom-reset"] },
  "focus-zone.html": { group: "focus", key: "zone", css: ["focus-zone"], js: ["pages/focus-zone-core", "phone-link", "pages/focus-zone"] },
  "desktop.html": { group: "focus", key: "desktop", css: ["desktop"] },
  "coach.html": { group: "together", key: "coach" },
  "community.html": { group: "together", key: "community" },
  "community-rules.html": { group: "together" },
  "premium.html": { group: "plus", key: "premium", css: ["premium"], js: ["plus-workbooks", "book-popup"] },
  "premium-success.html": { group: "plus" },
  "about.html": { group: "about", key: "about", css: ["about"] },
  "how.html": { group: "about", key: "how", css: ["about"] },
  "research.html": { group: "about", key: "research" },
  "faq.html": { group: "about", key: "faq", css: ["faq"], js: ["package-a", "brick-ritual"] },
  "contact.html": { group: "about", key: "contact", css: ["contact"], js: ["pages/contact"] },
  "privacy.html": { group: "about" },
  "terms.html": { group: "about" },
  "more.html": { group: "about" },
  "404.html": { absolute: true },
  "offline.html": { absolute: true },
  "embed/index.html": { group: "learn", css: ["embed"], js: ["pages/embed"] },
  "tips/index.html": { group: "learn", key: "tips" },
  "tips/active-recall.html": TIP_NEWS,
  "tips/break-not-scroll.html": TIP_NEWS,
  "tips/laptop-escape.html": TIP_NEWS,
  "tips/phone-in-another-room.html": TIP_NEWS,
  "tips/sound-not-sight.html": TIP_NEWS,
  "tips/ai-in-studying.html": TIP,
  "tips/check-the-source.html": TIP,
  "tips/no-mobile-internet.html": TIP
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const two = (el, en) => (el === en ? "" : ` data-el="${esc(el)}" data-en="${esc(en)}"`);
const isExternal = (href) => /^https?:/.test(href);
const text = (o) => `<span${two(o.el, o.en)}>${esc(o.el)}</span>`;
const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const MARK = '<svg class="brand__mark" viewBox="10 16 236 224" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="30"><circle cx="128" cy="92" r="61"/><circle cx="86" cy="164" r="61"/><circle cx="170" cy="164" r="61"/></g></svg>';

function link(item, page, prefix, cls = "", what = false) {
  const ext = isExternal(item.href);
  const current = item.key && item.key === page.key ? ' aria-current="page"' : "";
  return `<a${cls ? ` class="${cls}"` : ""} href="${ext ? item.href : prefix + item.href}"${ext ? ' target="_blank" rel="noopener"' : ""}${item.key ? ` data-key="${item.key}"` : ""}${current}>${what && item.what ? `<span>${text(item)}<small${two(...item.what)}>${item.what[0]}</small></span>` : text(item)}</a>`;
}

function head(page, prefix) {
  const css = ["nepsis", ...(page.css || []).map((c) => "pages/" + c)];
  return [
    /* Runs before paint: the saved or browser language, and the light of the hour, are known before anything is drawn. */
    `<script>(function(){var l="el",a=["el","en","es","it","fr","de","pt"];try{var q=new URLSearchParams(location.search).get("lang"),s=localStorage.getItem("nepsis-lang"),n=navigator.languages||[navigator.language];l=a.indexOf(q)>=0?q:a.indexOf(s)>=0?s:(Array.prototype.map.call(n,function(x){return String(x||"").toLowerCase().split("-")[0]}).filter(function(x){return a.indexOf(x)>=0})[0]||"en");localStorage.setItem("nepsis-lang",l)}catch(e){}document.documentElement.lang=l;(window.nepsisLight=function(){var h=new Date().getHours();document.documentElement.setAttribute("data-light",h<6||h>=21?"night":h<11?"morning":h<17?"day":"evening")})()})();</script>`,
    '<meta name="theme-color" content="#2B0D03">',
    '<meta name="color-scheme" content="dark">',
    `<link rel="preload" href="${prefix}assets/fonts/manrope-greek.woff2" as="font" type="font/woff2" crossorigin>`,
    `<link rel="preload" href="${prefix}assets/fonts/sofia-condensed-greek.woff2" as="font" type="font/woff2" crossorigin>`,
    ...css.map((c) => `<link rel="stylesheet" href="${prefix}assets/css/${c}.css?v=${VERSION}">`),
    `<script src="${prefix}assets/js/i18n.js?v=${VERSION}" defer></script>`
  ].join("\n");
}

function header(page, prefix) {
  const account = page.account
    ? `<button type="button" class="account" id="${page.account === true ? "accBtn" : page.account}" data-el="Σύνδεση" data-en="Sign in">Σύνδεση</button>`
    : `<a class="account" href="${prefix}my-nepsis" data-account-link data-el="Σύνδεση" data-en="Sign in">Σύνδεση</a>`;
  const wall = page.group ? ` data-wall="${page.group}"` : "";
  const back = page.back === false ? (wall ? `\n<span${wall} hidden></span>` : "") : (() => {
    const [href, el, en] = page.back || [prefix || "./", "Πίσω", "Back"];
    return `\n<nav class="wrap back-row"${wall} aria-label="Επιστροφή" data-aria-el="Επιστροφή" data-aria-en="Go back"><a class="back" href="${href}"${page.back ? "" : " data-back"}>${icon('<path d="m15 5-7 7 7 7"/>')}<span${two(el, en)}>${el}</span></a></nav>`;
  })();
  return `<a class="skip" href="#${page.mainId}" data-el="Πήγαινε στο περιεχόμενο" data-en="Skip to content">Πήγαινε στο περιεχόμενο</a>
<header class="site-head"><div class="wrap site-head__in">
<a class="brand" href="${prefix || "./"}" aria-label="Nepsis, αρχική" data-aria-el="Nepsis, αρχική" data-aria-en="Nepsis, home">${MARK}<span>Nepsis</span></a>
<nav class="site-nav" aria-label="Κύρια πλοήγηση" data-aria-el="Κύρια πλοήγηση" data-aria-en="Main navigation">${TOP.map((t) =>
    `<a href="${prefix}${t.href}"${(page.key === "panellinies" ? t.key === page.key : t.group && t.group === page.group) ? ' aria-current="true"' : ""}${two(t.el, t.en)}>${t.el}</a>`).join("")}</nav>
<div class="site-head__end"><div class="lang"></div>${account}<button type="button" class="menu-toggle np-menu-toggle" id="menuBtn" aria-expanded="false" aria-controls="siteMenu" aria-label="Άνοιγμα μενού" data-aria-el="Άνοιγμα μενού" data-aria-en="Open menu"><span></span><span></span></button></div>
</div></header>
<div class="menu-scrim" id="menuScrim"></div>
<nav class="menu np-side" id="siteMenu" aria-label="Μενού" data-aria-el="Μενού" data-aria-en="Menu" aria-hidden="true" inert>
<div class="menu__top"><strong data-el="Μενού" data-en="Menu">Μενού</strong><button type="button" class="icon-btn" data-menu-close aria-label="Κλείσιμο μενού" data-aria-el="Κλείσιμο μενού" data-aria-en="Close menu">${icon('<path d="M6 6l12 12M18 6 6 18"/>')}</button></div>
<div class="menu__search" role="search"><input type="search" id="menuSearch" autocomplete="off" placeholder="Ψάξε, π.χ. παύση" data-placeholder-el="Ψάξε, π.χ. παύση" data-placeholder-en="Search, e.g. break" aria-label="Αναζήτηση στο μενού" data-aria-el="Αναζήτηση στο μενού" data-aria-en="Search the menu"><p class="menu__empty" id="menuEmpty" role="status" hidden data-el="Δεν βρέθηκε κάτι." data-en="Nothing found.">Δεν βρέθηκε κάτι.</p></div>
${NAV.map((g) => `<details class="menu__group"${g.id === (page.group === "plus" ? "about" : page.group || "focus") ? " open" : ""}><summary><h2 data-el="${g.el}" data-en="${g.en}">${g.el}</h2></summary>${g.items.map((i) => link(i, page, prefix, "", true)).join("")}</details>`).join("\n")}
<button type="button" class="menu__sounds" data-open-sounds><span data-el="Ήχοι συγκέντρωσης" data-en="Focus sounds">Ήχοι συγκέντρωσης</span></button>
</nav>${back}`;
}

function footer(page, prefix) {
  return `<footer class="site-foot"><div class="wrap">
<div class="site-foot__groups">${NAV.map((g) => `<section><h2 data-el="${g.el}" data-en="${g.en}">${g.el}</h2>${g.items.map((i) => link(i, page, prefix)).join("")}</section>`).join("\n")}</div>
<div class="site-foot__base"><p class="site-foot__social">${SOCIAL.map(([n, h]) => `<a href="${h}" target="_blank" rel="noopener">${n}</a>`).join("")}</p>
<p class="foot"><a href="${prefix}privacy" data-el="Απόρρητο" data-en="Privacy">Απόρρητο</a><a href="${prefix}terms" data-el="Όροι χρήσης" data-en="Terms">Όροι χρήσης</a><a href="${prefix}community-rules" data-el="Κανόνες κοινότητας" data-en="Community rules">Κανόνες κοινότητας</a></p>
<p class="site-foot__build">© 2026 Nepsis · <span class="v11-build">Nepsis v${VERSION}</span></p></div>
</div></footer>`;
}

function scripts(page, prefix) {
  const own = (page.js || []).map((s) => s === SUPABASE
    ? `<script src="${s}" integrity="${SUPABASE_SRI}" crossorigin="anonymous" defer></script>`
    : `<script src="${prefix}assets/js/${s}.js?v=${VERSION}" defer></script>`);
  return [`<script src="${prefix}assets/js/site-config.js?v=${VERSION}" defer></script>`,
    `<script src="${prefix}assets/js/shell.js?v=${VERSION}" defer></script>`,
    `<script src="${prefix}assets/js/things.js?v=${VERSION}" defer></script>`,
    ...own,
    `<script src="${prefix}assets/js/analytics.js?v=${VERSION}" defer></script>`].join("\n");
}

export function stamp(file, html) {
  const page = { ...PAGES[file] };
  /* 404.html and offline.html are shown at any address, so their links start at the site root. */
  const prefix = page.absolute ? "/" : file.includes("/") ? "../" : "";
  page.mainId = (html.match(/<main[^>]*\bid="([^"]+)"/) || [])[1] || "main";
  const parts = { head: head(page, prefix), header: header(page, prefix), footer: footer(page, prefix), scripts: scripts(page, prefix) };
  for (const [name, value] of Object.entries(parts)) {
    const re = new RegExp(`(<!-- nepsis:${name} -->)[\\s\\S]*?(<!-- /nepsis:${name} -->)`);
    if (!re.test(html)) throw new Error(`${file}: marker "nepsis:${name}" is missing`);
    html = html.replace(re, (_, a, b) => `${a}\n${value}\n${b}`);
  }
  return html;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  const stale = [];
  for (const file of Object.keys(PAGES)) {
    const path = join(ROOT, file);
    const before = readFileSync(path, "utf8");
    const after = stamp(file, before);
    if (after === before) continue;
    stale.push(file);
    if (!check) writeFileSync(path, after);
  }
  if (check && stale.length) {
    console.error("Out of date, run: node scripts/build-shell.mjs\n" + stale.join("\n"));
    process.exit(1);
  }
  console.log(check ? "Shell is in sync." : `Stamped ${stale.length} page(s).`);
}
