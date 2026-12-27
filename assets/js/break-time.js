/* A break that offers a game by itself. The same piece sits in the finish screen of the timer,
   in the breaks of an own plan and on the games page. It counts from the clock, not from ticks:
   a phone with its screen off slows ticks down. Needs games.js. */
window.NepsisBreakTime = (() => {
  "use strict";
  const L = (el, en) => (document.documentElement.lang === "el" ? el : window.NepsisI18n ? window.NepsisI18n.t(en) : en);
  const clock = (seconds) => String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    if (tag === "button") node.type = "button";
    return node;
  };

  /* box: where it goes. until: when the break ends. onTime: the time is up (once).
     onOver: show what comes next; waits for a game that is still being played. */
  function mount(box, { until, countClass = "", onTime, onOver }) {
    const games = window.NepsisGames;
    let game = games.suggest(), over = false, playing = false;

    const root = make("div", "rest"), count = make("strong", "rest__count " + countClass);
    count.dataset.breakCount = "";
    count.setAttribute("role", "timer");
    const back = make("button", "btn rest__back", L("Τέλος διαλείμματος. Συνέχισε", "Break over. Continue"));
    back.hidden = true;
    const offer = make("div", "rest__offer"), icon = make("span", "break-num"), said = make("p", "rest__said"), name = make("b"), hint = make("small");
    const words = make("span"), pick = make("div", "rest__pick");
    icon.setAttribute("aria-hidden", "true");
    words.append(name, hint);
    pick.append(icon, words);
    const play = make("button", "btn is-main", L("Παίξε", "Play")), other = make("button", "btn-quiet", L("Άλλο παιχνίδι", "Another game"));
    play.dataset.restPlay = "";
    other.dataset.restOther = "";
    offer.append(said, pick, play, other);
    const table = make("div", "rest__game break-stage"), title = make("h3"), msg = make("p", "break-msg"), field = make("div"), leave = make("button", "btn-quiet", L("Άλλο παιχνίδι", "Another game"));
    msg.setAttribute("aria-live", "polite");
    leave.dataset.restLeave = "";
    table.append(title, msg, field, leave);
    root.append(count, back, offer, table);
    box.append(root);

    function show(on) {
      playing = on;
      root.classList.toggle("is-playing", on);
      offer.hidden = on;
      table.hidden = !on;
      name.textContent = L(game.name, game.name);
      hint.textContent = L(game.hint, game.hint);
      icon.innerHTML = game.icon;
    }
    function next() { games.pass(game.id); game = games.suggest(); }
    function toOffer(text) {
      games.stop();
      if (over) return onOver();
      next();
      said.textContent = text || "";
      show(false);
      play.focus({ preventScroll: true });
    }
    play.addEventListener("click", () => {
      show(true);
      games.play(game.id, { title, msg, play: field }, () => {
        const text = msg.textContent;
        setTimeout(() => { if (playing) toOffer(text); }, over ? 1200 : 0);
      });
      root.scrollIntoView({ block: "nearest" });
    });
    other.addEventListener("click", () => { next(); said.textContent = ""; show(false); });
    leave.addEventListener("click", () => toOffer());
    back.addEventListener("click", () => { games.stop(); onOver(); });

    function tick() {
      const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      count.textContent = clock(left);
      if (left > 0 || over) return;
      over = true;
      clearInterval(timer);
      if (onTime) onTime();
      if (!playing) return onOver();
      count.hidden = true;
      back.hidden = false;
    }
    const timer = setInterval(tick, 1000);
    show(false);
    tick();
    return { stop() { clearInterval(timer); if (playing) games.stop(); } };
  }
  return { mount };
})();
