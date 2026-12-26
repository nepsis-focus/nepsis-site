/* The turning dial in "make your own plan": one full turn is an hour, and it keeps adding.
   It drives the hidden #customMinutes field, which custom-stage.js turns into a plan. */
(() => {
  "use strict";
  const input = document.getElementById("customMinutes"), slot = document.getElementById("flowDialSlot");
  if (!input || !slot) return;
  const MIN = 5, MAX = 720;
  const clamp = (n) => Math.max(MIN, Math.min(MAX, n));
  const host = document.createElement("div");
  host.id = "customDial";
  host.innerHTML = '<svg class="uni-dial" viewBox="0 0 220 220" role="slider" tabindex="0" aria-valuemin="5" aria-valuemax="720" data-aria-el="Διάρκεια μελέτης σε λεπτά" data-aria-en="Study duration in minutes">'
    + '<circle class="uni-dial__track" cx="110" cy="110" r="92"/><circle class="uni-dial__arc" cx="110" cy="110" r="92" pathLength="60"/>'
    + '<circle class="uni-dial__handle" r="15"/><text class="uni-dial-number" x="110" y="124" text-anchor="middle"></text></svg>'
    + '<p class="custom-dial-hint" data-el="Γύρνα το ρολόι. Κάθε γύρος είναι μία ώρα." data-en="Turn the dial. Each full turn is one hour."></p>';
  slot.append(host);
  const svg = host.querySelector("svg"), arc = svg.querySelector(".uni-dial__arc");
  const handle = svg.querySelector(".uni-dial__handle"), number = svg.querySelector("text"), hint = host.querySelector("p");
  const read = () => { const v = Number(input.value); return Number.isInteger(v) && v >= MIN ? Math.min(MAX, v) : 40; };

  function draw() {
    const minutes = read(), part = minutes % 60, angle = (part / 60) * 2 * Math.PI - Math.PI / 2;
    arc.style.strokeDashoffset = String(part ? 60 - part : 0);
    handle.setAttribute("cx", 110 + 92 * Math.cos(angle));
    handle.setAttribute("cy", 110 + 92 * Math.sin(angle));
    number.textContent = minutes >= 60 ? Math.floor(minutes / 60) + ":" + String(part).padStart(2, "0") : minutes + "′";
    svg.setAttribute("aria-valuenow", minutes);
    svg.setAttribute("aria-valuetext", Math.floor(minutes / 60) + ":" + String(part).padStart(2, "0"));
  }
  function set(minutes) {
    const next = clamp(minutes);
    if (next === read()) return;
    input.value = String(next);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function label() {
    const greek = document.documentElement.lang === "el", t = (en) => (window.NepsisI18n ? window.NepsisI18n.t(en) : en);
    hint.textContent = greek ? hint.dataset.el : t(hint.dataset.en);
    svg.setAttribute("aria-label", greek ? svg.dataset.ariaEl : t(svg.dataset.ariaEn));
  }

  let last = null, rest = 0;
  const angleOf = (event) => {
    const box = svg.getBoundingClientRect();
    return Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2);
  };
  svg.addEventListener("pointerdown", (event) => { last = angleOf(event); rest = 0; svg.setPointerCapture(event.pointerId); });
  svg.addEventListener("pointermove", (event) => {
    if (last === null) return;
    const angle = angleOf(event);
    let delta = angle - last;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;
    last = angle;
    rest += (delta / (2 * Math.PI)) * 60;   // keep fractions, so slow turns are not lost
    const whole = Math.trunc(rest);
    if (whole) { rest -= whole; set(read() + whole); }
  });
  for (const end of ["pointerup", "pointercancel"]) svg.addEventListener(end, () => { last = null; });
  svg.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 60, PageDown: -60 }[event.key];
    if (!step) return;
    event.preventDefault();
    set(read() + step);
  });
  input.addEventListener("input", draw);
  new MutationObserver(label).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  label();
  draw();
})();
