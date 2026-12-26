/* My space: the shelf that fills with an object for every goal reached, and the picture of the week. */
(() => {
  "use strict";
  const J = window.NepsisJourney, $ = (id) => document.getElementById(id);
  const greek = () => document.documentElement.lang === "el";
  const say = (el, en) => (greek() ? el : window.NepsisI18n ? window.NepsisI18n.t(en) : en);
  const make = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text != null) e.textContent = text; return e; };
  let space = null, drawn = "";

  /* ---- the shelf. What was earned stays, even if a goal is later deleted or a record is cleared. ---- */
  function kept(who, now) {
    const key = "nepsis-shelf:" + who;
    let had = {};
    try { had = JSON.parse(localStorage.getItem(key)) || {}; } catch { /* nothing kept yet */ }
    const fresh = now.filter((id) => !had[id]);
    if (fresh.length) {
      for (const id of fresh) had[id] = J.keyOf(new Date());
      try { localStorage.setItem(key, JSON.stringify(had)); } catch { /* private mode */ }
    }
    return { had, fresh };
  }
  function spot(thing, stats, has, delay) {
    const item = make("li"), box = make("div", "spot" + (has ? "" : " is-empty")), picture = make("span", "thing"), image = make("img");
    picture.dataset.thing = thing.id;
    image.src = `assets/things/${thing.id}.webp`; image.width = image.height = 440; image.alt = "";
    picture.append(image);
    const name = make("span", "spot__name", say(thing.el, thing.en));
    if (!has) {
      name.append(make("small", "", thing.need > 1 ? `${Math.min(stats[thing.of], thing.need)} / ${thing.need}` : say("Σε περιμένει", "Waiting for you")));
    }
    box.append(picture, name);
    if (delay != null) { box.classList.add("is-new"); box.style.setProperty("--wait", delay * 0.16 + "s"); }
    item.append(box);
    return item;
  }
  function drawShelf() {
    const stats = J.count(space.days, space.goals), { had, fresh } = kept(space.who, J.earned(stats));
    const mark = [space.who, Object.keys(had).join(), JSON.stringify(stats), document.documentElement.lang].join("|");
    if (mark === drawn) return;
    drawn = mark;
    const mine = J.THINGS.filter((thing) => had[thing.id]).sort((a, b) => had[a.id].localeCompare(had[b.id]));
    const rest = J.THINGS.filter((thing) => !had[thing.id]);
    /* The row that is being filled shows what comes next. A new row starts when it is full. */
    const waiting = rest.slice(0, rest.length ? 3 - (mine.length % 3) : 0);
    const spots = [...mine.map((thing) => [thing, true]), ...waiting.map((thing) => [thing, false])];
    const rows = [];
    for (let i = 0; i < spots.length; i += 3) {
      const row = make("ul", "shelf");
      for (const [thing, has] of spots.slice(i, i + 3)) row.append(spot(thing, stats, has, has && fresh.includes(thing.id) ? fresh.indexOf(thing.id) : null));
      rows.push(row);
    }
    $("shelfRows").replaceChildren(...rows);
    $("shelfNote").textContent = !rest.length
      ? say("Γέμισε. Και τα εννιά είναι δικά σου.", "It is full. All nine are yours.")
      : mine.length
        ? say("Κάθε στόχος που πιάνεις αφήνει κάτι εδώ.", "Every goal you reach leaves something here.")
        : say("Είναι άδειο ακόμα. Η πρώτη σου συνεδρία βάζει το πρώτο αντικείμενο.", "It is still empty. Your first session puts the first object on it.");
    document.querySelectorAll("#shelfRows .spot:not(.is-empty) .thing").forEach((one) => window.NepsisThing?.(one));
  }

  /* ---- the picture of the week: drawn here, on this device, and shared only by the person ---- */
  const W = 1080, H = 1350, PLANK = 1010;
  const dialog = $("weekPicture"), canvas = $("weekCanvas"), message = $("weekPictureNote");
  const load = (name) => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = `assets/things/${name}.webp`; });
  /* This week, or the one before while the new one is still empty. */
  function chosen() {
    const now = J.week(space.days, 0);
    if (now.sessions) return { ...now, last: false };
    const before = J.week(space.days, -1);
    return before.sessions ? { ...before, last: true } : null;
  }
  const locale = () => window.NepsisI18n?.locale || (greek() ? "el-GR" : "en-GB");
  const words = (n, one, many) => `${n} ${n === 1 ? say(...one) : say(...many)}`;

  async function paint(week) {
    const [plaster, plank, timer] = await Promise.all([load("plaster"), load("plank"), load("timer"),
      document.fonts.load('800 300px "Sofia Sans Condensed"', "Η8a"), document.fonts.load('600 40px "Manrope"', "Ηa")]);
    const c = canvas.getContext("2d"), css = getComputedStyle(document.documentElement);
    const display = css.getPropertyValue("--display"), body = getComputedStyle(document.body).fontFamily;
    canvas.width = W; canvas.height = H;
    c.fillStyle = "#8F250C"; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "soft-light";
    c.fillStyle = c.createPattern(plaster, "repeat"); c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "source-over";
    const light = c.createRadialGradient(180, 120, 100, 420, 500, 1150);
    light.addColorStop(0, "rgba(251,186,114,.2)"); light.addColorStop(0.45, "rgba(251,186,114,0)"); light.addColorStop(1, "rgba(20,5,0,.5)");
    c.fillStyle = light; c.fillRect(0, 0, W, H);

    const line = (text, x, y, size, color, font = display, weight = 800, room = W - 160) => {
      c.font = `${weight} ${size}px ${font}`; c.fillStyle = color;
      while (c.measureText(text).width > room && size > 20) c.font = `${weight} ${size -= 2}px ${font}`;
      c.fillText(text, x, y);
    };
    const day = (date) => date.toLocaleDateString(locale(), { day: "numeric", month: "short" });
    line(week.last ? say("Η περασμένη εβδομάδα μου", "My last week") : say("Η εβδομάδα μου", "My week"), 80, 160, 84, "#FFF3E2");
    line(`${day(week.all[0].date)} – ${day(week.all[6].date)}`, 80, 216, 36, "#F0C49A", body, 600);
    line(String(week.minutes), 72, 520, 330, "#FBBA72", display, 800, 560);
    line(week.minutes === 1 ? say("λεπτό συγκέντρωσης", "minute of focus") : say("λεπτά συγκέντρωσης", "minutes of focus"), 80, 586, 44, "#FFF3E2", body, 700, 560);
    line(`${words(week.active, ["μέρα", "day"], ["μέρες", "days"])}, ${words(week.sessions, ["συνεδρία", "session"], ["συνεδρίες", "sessions"])}`, 80, 640, 36, "#F0C49A", body, 600, 560);

    /* the timer stands on its own small shelf */
    shelf(plank, 640, 566, 440, 30);
    c.drawImage(timer, 640, 146, 440, 440);
    /* seven days: slabs of clay, as tall as their minutes */
    const top = Math.max(...week.all.map((d) => d.minutes)), step = (W - 160) / 7;
    week.all.forEach((d, i) => {
      const x = 80 + step * i + 14, w = step - 28, h = d.minutes ? Math.max(40, Math.round(d.minutes / top * 210)) : 0;
      if (h) {
        c.fillStyle = "rgba(20,5,0,.35)"; round(x + 10, PLANK - h + 14, w, h, 14);
        c.fillStyle = "#B86F2C"; round(x, PLANK - h, w, h + 4, 14);
        c.fillStyle = "#FBBA72"; round(x, PLANK - h, w, h - 10, 14);
        c.textAlign = "center"; line(String(d.minutes), x + w / 2, PLANK - h - 18, 40, "#FFF3E2");
      }
      c.textAlign = "center";
      line(d.date.toLocaleDateString(locale(), { weekday: "short" }).replace(".", ""), x + w / 2, PLANK + 96, 34, h ? "#FFF3E2" : "#F0C49A", body, 600, step);
      c.textAlign = "left";
    });
    shelf(plank, 0, PLANK, W, 40);
    line("Nepsis", 80, H - 82, 76, "#FFF3E2");
    c.textAlign = "right"; line("nepsis.dev", W - 80, H - 86, 40, "#F0C49A", body, 600); c.textAlign = "left";

    function round(x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
    function shelf(image, x, y, w, h) {
      c.save(); c.shadowColor = "rgba(20,5,0,.6)"; c.shadowBlur = 30; c.shadowOffsetY = 18;
      c.drawImage(image, 0, 0, Math.min(image.width, w), image.height, x, y, w, h); c.restore();
    }
  }

  const file = () => new Promise((done) => canvas.toBlob((blob) => done(new File([blob], "nepsis-week.png", { type: "image/png" })), "image/png"));
  let ready = null;
  async function openPicture() {
    const week = chosen();
    if (!week) return;
    message.textContent = "";
    canvas.setAttribute("aria-label", `${say("Η εβδομάδα μου", "My week")}: ${words(week.minutes, ["λεπτό", "minute"], ["λεπτά", "minutes"])}, ${words(week.active, ["μέρα", "day"], ["μέρες", "days"])}`);
    dialog.showModal();
    try {
      await paint(week);
      ready = await file();
      $("weekShare").hidden = !(navigator.canShare && navigator.canShare({ files: [ready] }));
      $("weekSave").disabled = false;
    } catch {
      message.textContent = say("Η εικόνα δεν έγινε. Κλείσε και ξαναδοκίμασε.", "The picture was not made. Close this and try again.");
    }
  }
  $("weekPictureOpen").addEventListener("click", openPicture);
  $("weekPictureClose").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
  $("weekShare").addEventListener("click", () => {
    navigator.share({ files: [ready] }).catch((error) => {
      if (error.name !== "AbortError") message.textContent = say("Η κοινοποίηση δεν άνοιξε. Αποθήκευσε την εικόνα και στείλ' την εσύ.", "Sharing did not open. Save the picture and send it yourself.");
    });
  });
  $("weekSave").addEventListener("click", () => {
    const link = make("a");
    link.href = URL.createObjectURL(ready); link.download = ready.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    message.textContent = say("Αποθηκεύτηκε στις λήψεις σου.", "Saved to your downloads.");
  });

  function draw() {
    space = window.NepsisSpace;
    if (!space) return;
    drawShelf();
    const week = chosen();
    $("weekPictureOpen").hidden = !week;
    $("weekPictureHint").hidden = !!week;
  }
  addEventListener("nepsis:space", draw);
  window.NepsisI18n?.ready.then(draw);
  draw();
})();
