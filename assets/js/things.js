/* The objects on the shelf and the knob of the clay timer.
   A thing is 15 rendered views of the same object, side by side in one image. It turns with the page as it
   scrolls, with the mouse, or when dragged. Without motion, with data saver or before the views arrive, the
   plain picture stays. */
(() => {
  "use strict";
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData;
  const VIEWS = 15, MID = 7;
  const live = new Set();
  let queued = false;

  function draw() {
    queued = false;
    let moving = false;
    const height = innerHeight;
    for (const t of live) {
      if (!t.seen) continue;
      const box = t.host.getBoundingClientRect();
      /* -1 when the object is at the top of the screen, 1 at the bottom */
      const place = Math.max(-1, Math.min(1, ((box.top + box.height / 2) / height) * 2 - 1));
      const goal = Math.max(0, Math.min(VIEWS - 1, MID + place * 6 + t.lean + t.drag));
      t.at += (goal - t.at) * 0.14;
      if (Math.abs(goal - t.at) > 0.05) moving = true;
      const view = Math.round(t.at);
      if (view !== t.view) { t.view = view; t.face.style.backgroundPositionX = (view / (VIEWS - 1)) * 100 + "%"; }
    }
    if (moving) ask();
  }
  function ask() { if (!queued) { queued = true; requestAnimationFrame(draw); } }

  function wake(host) {
    const image = host.querySelector("img"), face = document.createElement("i"), sheet = new Image();
    const thing = { host, face, seen: true, at: 0, view: -1, lean: 0, drag: 0 };
    sheet.src = image.src.replace(".webp", "-turn.webp");
    sheet.decode().then(() => {
      face.style.backgroundImage = `url("${sheet.src}")`;
      host.append(face);
      host.classList.add("is-live");
      live.add(thing);
      ask();
    }, () => {});
    const area = host.closest("a") || host;
    area.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || thing.from != null) return;
      const box = host.getBoundingClientRect();
      thing.lean = ((event.clientX - box.left) / box.width - 0.5) * 12;
      ask();
    });
    area.addEventListener("pointerleave", () => { thing.lean = 0; ask(); });
    if (area !== host) return;
    host.addEventListener("pointerdown", (event) => { thing.from = event.clientX; host.setPointerCapture(event.pointerId); });
    host.addEventListener("pointermove", (event) => {
      if (thing.from == null) return;
      thing.drag = (event.clientX - thing.from) / 14;
      ask();
    });
    for (const end of ["pointerup", "pointercancel"]) host.addEventListener(end, () => { thing.from = null; thing.drag = 0; ask(); });
  }

  if (!still) {
    const near = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      near.unobserve(entry.target);
      wake(entry.target);
    }), { rootMargin: "200px" });
    const waiting = [...document.querySelectorAll(".thing:not(.is-plain)")];
    const start = () => { waiting.splice(0).forEach((t) => near.observe(t)); };
    /* for objects that a page puts there later */
    window.NepsisThing = (host) => { waiting.push(host); if (document.readyState === "complete") start(); };
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    if (document.readyState === "complete") start(); else addEventListener("load", start);
  }

  /* ---- the knob: turns to any of the given minutes and stops on the nearest one ---- */
  window.NepsisKnob = function (dial, options) {
    window.NepsisMotion?.load();
    const knob = dial.querySelector(".dial__knob"), stops = options.stops;
    let value = options.value, shown = value;
    const nearest = (minutes) => stops.reduce((a, b) => (Math.abs(b - minutes) < Math.abs(a - minutes) ? b : a));
    /* 20 grips: the knob looks the same every 18 degrees, so 9 views cover the whole turn */
    function paint(minutes) {
      shown = minutes;
      const view = Math.round((((minutes * 6) % 18) + 18) % 18 / 2) % 9;
      knob.style.backgroundPositionX = (view / 8) * 100 + "%";
      dial.style.setProperty("--v", minutes);
    }
    function turnTo(minutes) {
      spin?.kill();
      if (still) return paint(minutes);
      pulling = false;
      const from = shown, began = performance.now();
      const mine = (turnTo.id = Symbol("turn"));
      const step = (now) => {
        if (turnTo.id !== mine) return;
        /* it swings a little past the stop and comes back, like something heavy */
        const k = Math.max(0, Math.min(1, (now - began) / 520)), eased = 1 - (1 - k) ** 3 * Math.cos(k * 4.4);
        paint(from + (minutes - from) * eased);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    function set(minutes, quiet) {
      const changed = minutes !== value;
      value = minutes;
      knob.setAttribute("aria-valuenow", minutes);
      if (changed) { navigator.vibrate?.(8); options.onChange(minutes); }
      if (!quiet) turnTo(minutes);
    }
    const angle = (event) => {
      const box = knob.getBoundingClientRect();
      return Math.atan2(event.clientX - box.left - box.width / 2, -(event.clientY - box.top - box.height / 2)) * 180 / Math.PI;
    };
    let last = null, raw = value, pulling = false, spin = null, trail = [];
    /* Let go while it moves and it keeps turning, slower and slower, until it settles on a number. The choice is made
       at once, so the start button is right even if it is pressed while the knob still turns. */
    function fling(speed) {
      const at = { v: shown }, low = stops[0], high = stops[stops.length - 1];
      const goal = nearest(Math.max(low, Math.min(high, shown + speed * 0.32)));
      let passed = value;
      spin?.kill();
      spin = window.gsap.to(at, {
        inertia: { v: { velocity: speed, end: goal } },
        duration: { min: 0.5, max: 1.7 },
        onUpdate: () => {
          paint(at.v);
          const now = nearest(at.v);
          if (now !== passed) { passed = now; navigator.vibrate?.(6); options.onPass?.(now); }
        },
        onComplete: () => { spin = null; paint(goal); options.onPass?.(goal); }
      });
      set(goal, true);
      options.onPass?.(nearest(shown));
    }
    /* Under the finger the knob follows with a short delay: that is what makes it feel heavy. */
    function pull() {
      if (still) return paint(raw);
      if (pulling) return;
      pulling = true;
      requestAnimationFrame(function step() {
        if (!pulling) return;
        const gap = raw - shown;
        if (last === null) { pulling = false; return; }
        paint(Math.abs(gap) < 0.02 ? raw : shown + gap * 0.34);
        requestAnimationFrame(step);
      });
    }
    knob.addEventListener("pointerdown", (event) => { spin?.kill(); last = angle(event); raw = shown; trail = [[event.timeStamp, raw]]; turnTo.id = null; knob.setPointerCapture(event.pointerId); });
    knob.addEventListener("pointermove", (event) => {
      if (last === null) return;
      const now = angle(event);
      let delta = now - last;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      last = now;
      raw = Math.max(stops[0], Math.min(stops[stops.length - 1], raw + delta / 6));
      trail.push([event.timeStamp, raw]);
      pull();
      set(nearest(raw), true);
    });
    for (const end of ["pointerup", "pointercancel"]) knob.addEventListener(end, (event) => {
      if (last === null) return;
      last = null;
      const recent = trail.filter(([time]) => event.timeStamp - time < 90), [first, end] = [recent[0], recent[recent.length - 1]];
      const speed = recent.length > 1 && end[0] > first[0] ? (end[1] - first[1]) / (end[0] - first[0]) * 1000 : 0;
      if (window.InertiaPlugin && !still && Math.abs(speed) > 25) fling(speed); else turnTo(value);
    });
    knob.addEventListener("keydown", (event) => {
      const move = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, Home: -9, End: 9 }[event.key];
      if (!move) return;
      event.preventDefault();
      set(stops[Math.max(0, Math.min(stops.length - 1, stops.indexOf(value) + move))]);
    });
    paint(value);
    return { set };
  };

  /* Shows a number of minutes on a knob that nobody turns: the running timer winds back to zero. */
  window.NepsisKnob.show = function (dial, minutes) {
    const knob = dial.querySelector(".dial__knob");
    if (!knob) return;
    const view = Math.round((((minutes * 6) % 18) + 18) % 18 / 2) % 9;
    knob.style.backgroundPositionX = (view / 8) * 100 + "%";
    dial.style.setProperty("--v", minutes);
  };

  /* The timer people choose from: the knob, its five studs and the start button say the same minutes. */
  window.NepsisTimeDial = function (dial, start) {
    const centre = dial.querySelector(".dial__center strong"), studs = [...dial.querySelectorAll("a[data-minutes]")];
    function show(minutes) {
      centre.textContent = minutes;
      start.dataset.minutes = minutes;
      start.href = `practice?growthStart=${minutes}#stage-${minutes}`;
      start.textContent = document.documentElement.lang === "el"
        ? `Ξεκίνα ${minutes} λεπτά`
        : (window.NepsisI18n ? window.NepsisI18n.t("Start {n} minutes") : "Start {n} minutes").replace("{n}", minutes);
    }
    const knob = window.NepsisKnob(dial, { value: Number(start.dataset.minutes), stops: studs.map((s) => Number(s.dataset.minutes)), onChange: show, onPass: (minutes) => { centre.textContent = minutes; } });
    const again = () => show(Number(start.dataset.minutes));
    window.NepsisI18n?.ready.then(again);
    new MutationObserver(again).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    studs.forEach((stud) => stud.addEventListener("click", () => knob.set(Number(stud.dataset.minutes))));
    return { studs };
  };
})();
