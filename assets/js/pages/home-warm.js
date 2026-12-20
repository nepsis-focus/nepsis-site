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
  // Reveal failsafe: everything completes shortly after load.
  setTimeout(() => items.forEach((el) => el.classList.add("in")), 1600);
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

/* Card tilt for «Τι βρίσκεις μέσα»: at most 4deg toward a precise pointer,
   replacing the hover lift. The resting ±0.7deg rotation is kept as the base
   so cards never snap straight. Transform only, rAF-throttled. */
(() => {
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!finePointer.matches || reduceMotion.matches) return;
  document.querySelectorAll(".wh-prod .wh-pc").forEach((card, index) => {
    const base = index % 2 ? 0.7 : -0.7;
    let frame = 0;
    let rect = null;
    let rotateX = 0;
    let rotateY = 0;
    const apply = () => {
      frame = 0;
      card.style.transform =
        "rotate(" + base + "deg) rotateX(" + rotateX.toFixed(2) + "deg) rotateY(" + rotateY.toFixed(2) + "deg)";
    };
    card.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "touch") return;
      rect = card.getBoundingClientRect();
      card.classList.add("wh-tilting");
    });
    card.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch" || reduceMotion.matches) return;
      if (!rect) rect = card.getBoundingClientRect();
      const relX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
      const relY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
      rotateY = relX * 4;
      rotateX = -relY * 4;
      if (!frame) frame = window.requestAnimationFrame(apply);
    });
    card.addEventListener("pointerleave", () => {
      rect = null;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      card.classList.remove("wh-tilting");
      card.style.transform = "";
    });
  });
})();

/* Draw the three-step connecting line when the steps arrive. The reveal and
   stagger are CSS on the existing IntersectionObserver classes; this only
   toggles the line. Reduced motion shows the line at once. */
(() => {
  const steps = document.querySelector(".wh-steps");
  if (!steps) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduceMotion.matches || !("IntersectionObserver" in window)) {
    steps.classList.add("wh-steps--in");
    return;
  }
  const io = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    steps.classList.add("wh-steps--in");
    io.unobserve(steps);
  }, { threshold: 0.25 });
  io.observe(steps);
})();

/* Homepage motion effects above respect prefers-reduced-motion. */
