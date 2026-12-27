/* The games page: one game suggested, all ten below, and the break of the phone zone (?until=). */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const games = window.NepsisGames, home = $("breakHome"), stage = $("breakStage"), end = $("breakEnd");
  const L = (el, en) => (document.documentElement.lang === "el" ? el : window.NepsisI18n ? window.NepsisI18n.t(en) : en);

  /* ---- how hard ---- */
  const levels = [...document.querySelectorAll("[data-difficulty]")];
  const paintLevel = () => levels.forEach((b) => {
    const on = Number(b.dataset.difficulty) === games.level;
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
  });
  levels.forEach((b) => b.addEventListener("click", () => { games.level = Number(b.dataset.difficulty); paintLevel(); }));
  paintLevel();

  /* ---- the games ---- */
  function card(game) {
    const button = document.createElement("button"), icon = document.createElement("span"), text = document.createElement("span");
    const name = document.createElement("b"), hint = document.createElement("small");
    button.type = "button";
    button.className = "break-card";
    icon.className = "break-num";
    icon.innerHTML = game.icon;
    icon.setAttribute("aria-hidden", "true");
    name.textContent = game.name;
    hint.textContent = game.hint;
    text.append(name, hint);
    button.append(icon, text);
    button.addEventListener("click", () => open(game));
    return button;
  }
  $("breakMenu").replaceChildren(...games.list.map(card));
  function suggest() {
    const game = games.suggest();
    $("breakNowName").textContent = game.name;
    $("breakNowHint").textContent = game.hint;
    $("breakNowIcon").innerHTML = game.icon;
    $("breakNowPlay").onclick = () => open(game);
  }
  suggest();

  function start(game) {
    end.replaceChildren();
    stage.classList.remove("is-over");
    games.play(game.id, { title: $("breakTitle"), msg: $("breakMsg"), play: $("breakPlay") }, () => finished(game));
    scrollTo({ top: 0, behavior: "instant" }); /* the board must not move under the finger */
  }
  /* The phone's own "back" leaves the game, not the page. */
  function open(game) {
    history.pushState({ game: true }, "");
    home.hidden = true;
    stage.hidden = false;
    start(game);
  }
  $("breakBack").addEventListener("click", () => history.back());
  addEventListener("popstate", () => { games.stop(); stage.hidden = true; home.hidden = false; suggest(); });

  /* One clear way on: back to work. The rest stays quiet. */
  function finished(game) {
    const option = (label, href, main, onClick) => {
      const node = document.createElement(href ? "a" : "button");
      node.className = main ? "btn" : "btn-quiet";
      node.textContent = label;
      if (href) node.href = href; else { node.type = "button"; node.addEventListener("click", onClick); }
      return node;
    };
    stage.classList.add("is-over");
    const more = games.suggest();
    end.replaceChildren(
      option(L("Πίσω στη δουλειά", "Back to work"), "practice", true),
      option(L("Άλλο ένα παιχνίδι", "One more game"), "", false, () => start(more)),
      option(L("Ξανά το ίδιο", "The same again"), "", false, () => start(game)));
    end.firstChild.focus({ preventScroll: true });
  }

  /* ---- a break that is already counting ---- */
  const params = new URLSearchParams(location.search), until = Number(params.get("until"));
  if (!(until > Date.now()) || until > Date.now() + 3600000) return;
  const rest = $("breakRest"), box = $("breakRestBox"), close = $("breakRestClose"), go = $("breakRestGo");
  document.documentElement.classList.add("is-resting");
  rest.hidden = false;
  go.href = params.get("next") === "focus-zone" ? "focus-zone" : "practice";
  const running = window.NepsisBreakTime.mount(box, { until, onOver() {
    box.replaceChildren();
    $("breakRestTitle").textContent = L("Διάλειμμα τέλος.", "Break over.");
    go.hidden = false;
    go.focus({ preventScroll: true });
    try { navigator.vibrate?.([200, 100, 200]); } catch (_) {}
  } });
  close.addEventListener("click", () => {
    running.stop();
    rest.hidden = true;
    document.documentElement.classList.remove("is-resting");
    history.replaceState(null, "", "break");
  });
})();
