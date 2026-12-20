/* «Ζεστό Φως» inner pages: the same gentle reveal as the home page.
   Only adds a class to page sections; with prefers-reduced-motion (or no
   IntersectionObserver) everything is shown at once. No behaviour changes. */
(() => {
  // My Nepsis: when every summary number is still 0, show one calm line instead of four zeros.
  const stats = document.querySelector(".dashboard-stats");
  if (stats) {
    const check = () => {
      const vals = [...stats.querySelectorAll(".stat strong")].map((el) => el.textContent.trim());
      stats.classList.toggle("wp-empty", vals.length > 0 && vals.every((v) => v === "" || v === "0"));
    };
    check();
    new MutationObserver(check).observe(stats, { subtree: true, childList: true, characterData: true });
  }

  const main = document.querySelector("main");
  if (!main || !document.body.classList.contains("wp")) return;
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Sections only; skip anything holding a dialog or fixed layer (a transform would trap it).
  const candidates = main.querySelectorAll(".wp-head, .rv, :scope > section, :scope > .wrap > section, :scope > .wrap > .block, :scope > div > section");
  const items = [...new Set(candidates)].filter((el) => !el.querySelector("dialog, [role='dialog'], [aria-modal='true']"));
  items.forEach((el) => el.classList.add("rv"));
  if (reduce || !("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("in"));
    return;
  }
  // Anything already on screen shows immediately, so the first view never flashes empty.
  const vh = window.innerHeight || 800;
  // A section taller than the screen can never meet an 8% threshold, so it
  // stayed invisible and the page looked like a tall blank gap.
  items.forEach((el) => {
    const box = el.getBoundingClientRect();
    if (box.height > vh * 0.9 || box.top < vh * 1.5) el.classList.add("in");
  });
  document.documentElement.classList.add("wp-motion");
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in");
      io.unobserve(entry.target);
    });
  }, { threshold: 0, rootMargin: "0px 0px -8% 0px" });
  items.forEach((el) => { if (!el.classList.contains("in")) io.observe(el); });
  // Reveal failsafe: jump scroll/anchors can skip the observer, so
  // everything completes shortly after load regardless.
  setTimeout(() => items.forEach((el) => el.classList.add("in")), 1600);
})();
