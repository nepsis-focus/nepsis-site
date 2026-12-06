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
