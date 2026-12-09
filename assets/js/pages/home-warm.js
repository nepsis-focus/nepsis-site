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

/* Magnetic hero CTA: the button leans at most 6px toward a precise pointer
   and returns smoothly on leave. Transform only, rAF-throttled, and never
   active for touch or reduced motion. */
(() => {
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!finePointer.matches || reduceMotion.matches) return;
  document.querySelectorAll(".wh-cta .wh-btn").forEach((button) => {
    let frame = 0;
    let rect = null;
    let x = 0;
    let y = 0;
    const apply = () => {
      frame = 0;
      button.style.transform = "translate(" + x.toFixed(2) + "px, " + y.toFixed(2) + "px)";
    };
    button.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") return;
      rect = button.getBoundingClientRect();
    });
    button.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch" || reduceMotion.matches) return;
      if (!rect) rect = button.getBoundingClientRect();
      const relX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const relY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      x = Math.max(-1, Math.min(1, relX)) * 6;
      y = Math.max(-1, Math.min(1, relY)) * 6;
      const length = Math.hypot(x, y);
      if (length > 6) { x = (x / length) * 6; y = (y / length) * 6; }
      if (!frame) frame = window.requestAnimationFrame(apply);
    });
    button.addEventListener("pointerleave", () => {
      rect = null;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      button.style.transform = "";
    });
  });
})();
