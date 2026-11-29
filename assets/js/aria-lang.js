/* Accessible names follow the page language on every page: aria-label, title, alt and
   placeholder pairs written as data-aria-el/en, data-title-el/en, data-alt-el/en, and the
   shared control names below (menu, close, language) that scripts inject themselves. */
(() => {
  const DICT = [
    ["Άνοιγμα μενού", "Open menu"], ["Μενού", "Menu"], ["Κύριο μενού", "Main menu"], ["Πλοήγηση στον ιστότοπο", "Site navigation"],
    ["Κλείσιμο", "Close"], ["Κλείσιμο μενού", "Close menu"], ["Γλώσσα", "Language"], ["Αρχική Nepsis", "Nepsis home"],
    ["Ελαχιστοποίηση", "Minimize"], ["Μεγέθυνση", "Zoom"], ["Γρήγορη πλοήγηση", "Quick navigation"],
    ["Κοινότητα και Nepsis+", "Community and Nepsis+"], ["Πρώτα", "Start here"], ["Αναπνοή: επαναφορά", "Breathing reset"],
    ["Σύνοψη προόδου", "Progress summary"], ["Λεπτά ανά ημέρα", "Minutes per day"], ["Προσωπικά εργαλεία", "Personal tools"], ["Συχνές ερωτήσεις", "Frequently asked questions"],
    ["Αναζήτηση γνώσης", "Search knowledge"], ["Κατηγορίες γνώσης", "Knowledge categories"]
  ];
  const toEn = new Map(DICT), toEl = new Map(DICT.map(([el, en]) => [en, el]));
  const PAIRS = [["aria-label", "aria"], ["title", "title"], ["alt", "alt"], ["placeholder", "placeholder"]];
  let queued = false;
  function apply() {
    queued = false;
    const en = document.documentElement.lang === "en";
    document.querySelectorAll("[aria-label],[title],[alt],[placeholder],[data-aria-el],[data-title-el],[data-alt-el]").forEach((el) => {
      for (const [attr, key] of PAIRS) {
        const pairEl = el.getAttribute("data-" + key + "-el"), pairEn = el.getAttribute("data-" + key + "-en");
        if (pairEl && pairEn) {
          const next = en ? pairEn : pairEl;
          if (el.getAttribute(attr) !== next) el.setAttribute(attr, next);
          continue;
        }
        if (attr === "placeholder") continue;
        const cur = el.getAttribute(attr);
        const next = cur && (en ? toEn.get(cur) : toEl.get(cur));
        if (next && next !== cur) el.setAttribute(attr, next);
      }
    });
  }
  const schedule = () => { if (!queued) { queued = true; setTimeout(apply, 60); } };
  new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  new MutationObserver((records) => {
    if (records.some((r) => Array.from(r.addedNodes).some((n) => n.nodeType === 1))) schedule();
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("click", (event) => { if (event.target.closest("[data-lang]")) schedule(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", schedule); else schedule();
  window.addEventListener("load", schedule);
})();
