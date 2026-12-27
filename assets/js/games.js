/* The ten break games, three levels each. They open on the games page and inside every break
   (break-time.js). A game ends by itself and tells whoever opened it.
   No scores are stored and nothing is sent anywhere. */
(() => {
  "use strict";
  const EN = document.documentElement.lang !== "el";
  /* In the other languages the English words go through the dictionary; {n} is filled in after that. */
  const L = (el, en, fill) => Object.entries(fill || {}).reduce((text, [key, value]) => text.replace("{" + key + "}", value),
    EN ? (window.NepsisI18n ? window.NepsisI18n.t(en) : en) : el);
  const read = (key) => { try { return localStorage.getItem(key); } catch (_) { return null; } };
  const keep = (key, value) => { try { localStorage.setItem(key, value); } catch (_) {} };
  let difficulty = Math.min(2, Math.max(0, Number(read("nepsis-break-difficulty")) || 0));

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  let title, msg, play, onEnd = null;
  let sessionToken = 0;

  const games = [
    [L("Μνήμη Καμάρας", "Arch Memory"), L("Θυμήσου τη σειρά που φωτίζεται", "Remember the sequence that lights up"), memoryGame],
    [L("Λέξεις", "Words"), L("Βάλε τα γράμματα στη σειρά", "Put the letters in order"), wordsGame],
    [L("Χρώματα", "Colors"), L("Πάτα το χρώμα, όχι τη λέξη", "Tap the color, not the word"), stroopGame],
    [L("Κυνήγι Αριθμών", "Number Hunt"), L("Βρες τους αριθμούς με σειρά", "Find the numbers in order"), numbersGame],
    [L("Μοτίβα", "Patterns"), L("Βρες τι ακολουθεί στη σειρά", "Find what comes next"), patternsGame],
    [L("Καμάρες", "Arches"), L("Μία καμάρα σε κάθε σειρά και περιοχή", "One arch in every row and region"), archesGame],
    [L("Ήλιος & Φεγγάρι", "Sun & Moon"), L("Ισορροπία σε κάθε σειρά και στήλη", "Balance in every row and column"), sunMoonGame],
    [L("Μονοπάτι", "One Path"), L("Μία διαδρομή από κάθε κελί", "One route through every cell"), pathGame],
    [L("Ομάδες", "Groups"), L("Βρες τέσσερις λέξεις που ταιριάζουν", "Find four words that belong together"), groupsGame],
    [L("Τι τα συνδέει;", "What Connects Them?"), L("Μάντεψε την κατηγορία", "Guess the category"), connectsGame]
  ];

  const lucide = (paths) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + paths + '</svg>';
  const GAME_ICONS = [
    lucide('<path d="M12 18V5"/><path d="M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4"/><path d="M17.707 6.294A3 3 0 1 0 12 5a3 3 0 1 0-5.707 1.294"/><path d="M17.996 5.125a4 4 0 0 1 2.526 5.77"/><path d="M18 18a4 4 0 0 0 2-7.465"/><path d="M19.967 17.482a4 4 0 1 1-7.967.517 4 4 0 1 1-7.967-.517"/><path d="M6 18a4 4 0 0 1-2-7.465"/><path d="M6.004 5.125a4 4 0 0 0-2.526 5.77"/>'),
    lucide('<path d="M12 4v16"/><path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2"/><path d="M9 20h6"/>'),
    lucide('<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>'),
    lucide('<line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/>'),
    lucide('<path d="M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z"/>'),
    lucide('<path d="M22 17a10 10 0 0 0-20 0"/><path d="M6 17a6 6 0 0 1 12 0"/><path d="M10 17a2 2 0 0 1 4 0"/>'),
    lucide('<path d="M12 2v2"/><path d="M14.837 16.385a6 6 0 1 1-7.223-7.222c.624-.147.97.66.715 1.248a4 4 0 0 0 5.26 5.259c.589-.255 1.396.09 1.248.715"/><path d="M16 12a4 4 0 0 0-4-4"/><path d="m19 5-1.256 1.256"/><path d="M20 12h2"/>'),
    lucide('<path d="M9 5h8.5a1 1 0 0 1 0 7h-11a1 1 0 0 0 0 7H15"/><circle cx="18" cy="19" r="3"/><circle cx="6" cy="5" r="3"/>'),
    lucide('<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>'),
    lucide('<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13"/><path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11"/><path d="m9 15 6-6"/>')
  ];
  const SUN_ICON = lucide('<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>');
  const MOON_ICON = lucide('<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>');
  const HINT_ICON = lucide('<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>');
  const SHUFFLE_ICON = lucide('<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/>');
  function finish(text) {
    sessionToken += 1;
    play.replaceChildren();
    msg.textContent = text;
    if (onEnd) onEnd();
  }

  /* One dot for every question: where you are, and how it went. */
  function dots(total) {
    const row = document.createElement("div");
    row.className = "break-dots";
    row.setAttribute("aria-hidden", "true");
    row.append(...Array.from({ length: total }, () => document.createElement("i")));
    return row;
  }

  function optionButton(label, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "break-opt";
    b.textContent = label;
    b.addEventListener("click", onClick);
    play.append(b);
    return b;
  }

  /* Questions one after the other. The right answer always lights up before the next one comes. */
  function quiz(questions, draw) {
    const token = sessionToken, progress = dots(questions.length);
    let index = 0, score = 0;
    function show() {
      if (index >= questions.length) {
        finish(L("Βρήκες {n} από {all}. Μυαλό ζεστό.", "You found {n} of {all}. Mind warmed up.", { n: score, all: questions.length }));
        return;
      }
      const question = questions[index];
      play.replaceChildren(progress);
      draw(question);
      let answered = false;
      const options = question.o.map((label, j) => optionButton(label, async () => {
        if (answered) return;
        answered = true;
        const right = j === question.a;
        if (right) score += 1;
        options[question.a].classList.add("is-right");
        if (!right) options[j].classList.add("is-wrong");
        progress.children[index].className = right ? "is-right" : "is-wrong";
        index += 1;
        await wait(right ? 420 : 1100);
        if (token === sessionToken) show();
      }));
    }
    show();
  }
  const bigText = (text) => {
    const big = document.createElement("div");
    big.className = "break-big";
    big.textContent = text;
    play.append(big);
    return big;
  };

  /* Letters on tiles: tap them in the right order. */
  const WORDS = {
    el: [["ΝΕΡΟ", "ΦΩΣ", "ΧΑΡΤΙ", "ΜΗΛΟ", "ΔΕΝΤΡΟ", "ΚΑΦΕΣ", "ΒΡΟΧΗ", "ΠΟΡΤΑ", "ΤΣΑΙ", "ΚΥΜΑ"],
      ["ΗΣΥΧΙΑ", "ΡΥΘΜΟΣ", "ΒΙΒΛΙΟ", "ΣΕΛΙΔΑ", "ΟΥΡΑΝΟΣ", "ΘΑΛΑΣΣΑ", "ΜΟΛΥΒΙ", "ΦΕΓΓΑΡΙ", "ΤΕΤΡΑΔΙΟ", "ΠΑΡΑΘΥΡΟ"],
      ["ΣΥΝΗΘΕΙΑ", "ΔΙΑΛΕΙΜΜΑ", "ΕΠΑΝΑΛΗΨΗ", "ΧΡΟΝΟΜΕΤΡΟ", "ΒΙΒΛΙΟΘΗΚΗ", "ΣΗΜΕΙΩΣΕΙΣ", "ΚΑΛΟΚΑΙΡΙ", "ΠΡΟΣΠΑΘΕΙΑ"]],
    en: [["WATER", "LIGHT", "PAPER", "APPLE", "CLOUD", "BREAD", "MUSIC", "RIVER"],
      ["SILENCE", "RHYTHM", "PENCIL", "WINDOW", "GARDEN", "CANDLE", "BRIDGE", "BLANKET"],
      ["NOTEBOOK", "MOUNTAIN", "PATIENCE", "EXERCISE", "HOURGLASS", "ADVENTURE", "BREAKFAST", "TELESCOPE"]],
    es: [["AGUA", "PAPEL", "LIBRO", "NUBE", "LUNA"], ["VENTANA", "CUADERNO", "SILENCIO", "PUENTE", "VERANO"], ["MONTANA", "BIBLIOTECA", "PACIENCIA", "EJERCICIO", "DESCANSO"]],
    it: [["ACQUA", "CARTA", "LIBRO", "LUCE", "PONTE"], ["FINESTRA", "MATITA", "SILENZIO", "GIARDINO", "CANDELA"], ["QUADERNO", "BIBLIOTECA", "PAZIENZA", "ESERCIZIO", "COLAZIONE"]],
    fr: [["LIVRE", "PAPIER", "PLUIE", "NUAGE", "PAIN"], ["CRAYON", "FENETRE", "SILENCE", "JARDIN", "MUSIQUE"], ["MONTAGNE", "PATIENCE", "EXERCICE", "AVENTURE", "TELESCOPE"]],
    de: [["WASSER", "LICHT", "BUCH", "WOLKE", "BROT"], ["FENSTER", "GARTEN", "RHYTHMUS", "SOMMER", "KERZE"], ["BLEISTIFT", "SANDUHR", "BIBLIOTHEK", "ABENTEUER", "GEWOHNHEIT"]],
    pt: [["LIVRO", "PAPEL", "NUVEM", "PONTE", "CHUVA"], ["JANELA", "CADERNO", "JARDIM", "MUSICA", "INVERNO"], ["MONTANHA", "BIBLIOTECA", "PACIENCIA", "EXERCICIO", "AVENTURA"]]
  };
  function wordsGame() {
    const token = sessionToken;
    const words = shuffle((WORDS[document.documentElement.lang] || WORDS.en)[difficulty]).slice(0, 3);
    const progress = dots(words.length);
    let index = 0;
    function show() {
      const word = words[index];
      let order = shuffle([...word]);
      while (order.join("") === word) order = shuffle(order);
      msg.textContent = L("Ποια λέξη κρύβεται; Πάτα τα γράμματα με τη σειρά.", "Which word is hidden? Tap the letters in order.");
      const slots = document.createElement("div"), tiles = document.createElement("div");
      slots.className = "break-slots"; tiles.className = "break-tiles";
      slots.setAttribute("aria-live", "polite");
      const picked = [];
      const buttons = order.map((letter) => {
        const tile = document.createElement("button");
        tile.type = "button"; tile.className = "break-tile"; tile.textContent = letter;
        tile.addEventListener("click", () => put(tile));
        return tile;
      });
      tiles.append(...buttons);
      const paint = () => {
        slots.replaceChildren(...[...word].map((_, i) => {
          const slot = document.createElement("span");
          slot.textContent = picked[i] ? picked[i].textContent : "";
          return slot;
        }));
        buttons.forEach((tile) => { tile.disabled = picked.includes(tile); });
      };
      async function put(tile) {
        if (picked.length === word.length) return;
        picked.push(tile);
        paint();
        if (picked.length < word.length) return;
        const right = picked.map((one) => one.textContent).join("") === word;
        slots.classList.add(right ? "is-right" : "is-wrong");
        await wait(right ? 900 : 700);
        if (token !== sessionToken) return;
        if (!right) {
          slots.classList.remove("is-wrong");
          picked.length = 0;
          msg.textContent = L("Όχι αυτή. Δοκίμασε άλλη σειρά.", "Not that one. Try another order.");
          return paint();
        }
        progress.children[index].className = "is-right";
        index += 1;
        if (index < words.length) show();
        else finish(L("Και οι τρεις λέξεις στη θέση τους.", "All three words in place."));
      }
      play.replaceChildren(progress, slots, tiles);
      paint();
      toolRow([
        [L("Υπόδειξη", "Hint"), () => {
          if (picked.length === word.length) return;
          /* back to where it was still right, then the next right letter */
          while (picked.length && picked.map((one) => one.textContent).join("") !== word.slice(0, picked.length)) picked.pop();
          put(buttons.find((tile) => !picked.includes(tile) && tile.textContent === word[picked.length]));
        }],
        [L("Σβήσε", "Erase"), () => { if (picked.length < word.length) { picked.pop(); paint(); } }]
      ]);
    }
    show();
  }

  /* A new set of rows every time. */
  function patternsGame() {
    const sequence = (length, start, step) => { const row = [start]; while (row.length < length) row.push(step(row.at(-1), row.length)); return row; };
    const easy = [
      () => { const d = between(2, 6); return sequence(5, between(1, 9), (n) => n + d); },
      () => { const d = between(2, 5); return sequence(5, between(24, 40), (n) => n - d); },
      () => sequence(5, between(1, 4), (n) => n * 2)
    ], medium = [
      () => sequence(6, between(1, 6), (n, i) => n + i + 1),
      () => sequence(5, between(1, 3), (n) => n * 3),
      () => { const a = between(2, 5); return sequence(6, between(3, 9), (n, i) => n + (i % 2 ? a : 1)); }
    ], hard = [
      () => { const a = between(1, 4); return Array.from({ length: 5 }, (_, i) => (i + a) ** 2); },
      () => { const row = [between(1, 3), between(2, 5)]; while (row.length < 7) row.push(row.at(-1) + row.at(-2)); return row; },
      () => sequence(6, between(3, 8), (n, i) => (i % 2 ? n * 2 : n - 1))
    ];
    const kinds = [easy, [...easy.slice(1), ...medium], [...medium, ...hard]][difficulty];
    const questions = Array.from({ length: [4, 5, 6][difficulty] }, (_, i) => {
      const row = kinds[i % kinds.length](), answer = row.pop(), options = new Set([answer]);
      while (options.size < 3 + (difficulty > 0)) {
        const other = answer + between(1, 6) * (Math.random() < .5 ? -1 : 1);
        if (other > 0) options.add(other);
      }
      const o = [...options].sort((a, b) => a - b);
      return { row, o, a: o.indexOf(answer) };
    });
    msg.textContent = L("Ποιος αριθμός έρχεται μετά;", "Which number comes next?");
    quiz(shuffle(questions), ({ row }) => bigText(row.join("  ") + "  ?"));
  }

  function stroopGame() {
    const pool = [[L("Κόκκινο", "Red"), "#ff6b5e"], [L("Πράσινο", "Green"), "#4ade80"], [L("Μπλε", "Blue"), "#60a5fa"],
      [L("Κίτρινο", "Yellow"), "#fde047"], [L("Μωβ", "Purple"), "#c084fc"]].slice(0, [3, 4, 5][difficulty]);
    const total = [6, 8, 12][difficulty];
    msg.textContent = L("Τι χρώμα έχουν τα γράμματα; Μη διαβάσεις τη λέξη.", "What colour are the letters? Don’t read the word.");
    quiz(Array.from({ length: total }, () => {
      const a = between(0, pool.length - 1), word = (a + between(1, pool.length - 1)) % pool.length;
      return { a, word, o: pool.map((color) => color[0]) };
    }), ({ a, word }) => { bigText(pool[word][0]).style.color = pool[a][1]; });
  }

  function numbersGame() {
    const side = [3, 4, 5][difficulty];
    const total = side * side;
    let next = 1;
    const started = Date.now();
    msg.textContent = L("Πάτα από το 1 έως το {n}, με τη σειρά.", "Tap from 1 to {n}, in order.", { n: total });
    const grid = document.createElement("div");
    grid.className = "break-grid";
    grid.style.gridTemplateColumns = "repeat(" + side + ", 1fr)";
    play.append(grid);
    const numbers = shuffle(Array.from({ length: total }, (_, i) => i + 1));
    numbers.forEach((n) => {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "break-cell";
      cell.textContent = String(n);
      cell.addEventListener("click", () => {
        if (n === next) {
          cell.classList.add("done");
          cell.disabled = true;
          next += 1;
          if (next > total) {
            finish(L("Τους βρήκες όλους σε {n} δευτερόλεπτα.", "You found them all in {n} seconds.", { n: Math.round((Date.now() - started) / 1000) }));
          } else {
            msg.textContent = L("Τώρα το {n}.", "Now {n}.", { n: next });
          }
        } else {
          cell.classList.add("wrong");
          setTimeout(() => cell.classList.remove("wrong"), 320);
        }
      });
      grid.append(cell);
    });
  }

  async function memoryGame() {
    const token = sessionToken;
    const alive = () => token === sessionToken;
    const rounds = [3, 5, 7][difficulty];
    const speed = [800, 620, 450][difficulty];
    let sequence = [];
    let input = [];
    let round = 0;
    let accepting = false;
    const row = document.createElement("div");
    row.className = "break-arch";
    play.append(row);
    const stones = [];
    for (let i = 0; i < 7; i += 1) {
      const stone = document.createElement("button");
      stone.type = "button";
      stone.className = "break-stone";
      stone.style.setProperty("--i", i);
      stone.setAttribute("aria-label", L("Πέτρα {n}", "Stone {n}", { n: i + 1 }));
      stone.addEventListener("click", async () => {
        if (!accepting || !alive()) return;
        light(i);
        input.push(i);
        if (input[input.length - 1] !== sequence[input.length - 1]) {
          accepting = false;
          msg.textContent = L("Κανένα πρόβλημα, δες τη σειρά ξανά.", "No problem, watch the sequence again.");
          await wait(750);
          if (alive()) showSequence();
        } else if (input.length === sequence.length) {
          accepting = false;
          if (round >= rounds) {
            finish(L("Τη θυμήθηκες όλη. Μυαλό καθαρό.", "You remembered it all. Mind clear."));
          } else {
            msg.textContent = L("Ωραία, μια πέτρα ακόμα.", "Nice, one more stone.");
            await wait(650);
            if (alive()) nextRound();
          }
        }
      });
      row.append(stone);
      stones.push(stone);
    }
    function light(i) {
      stones[i].classList.add("lit");
      setTimeout(() => stones[i].classList.remove("lit"), speed * 0.65);
    }
    async function showSequence() {
      accepting = false;
      msg.textContent = L("Κοίτα τη σειρά…", "Watch the sequence…");
      await wait(450);
      for (const i of sequence) {
        if (!alive()) return;
        light(i);
        await wait(speed);
      }
      if (!alive()) return;
      input = [];
      accepting = true;
      msg.textContent = L("Τώρα εσύ. Γύρος {n} από {all}.", "Your turn. Round {n} of {all}.", { n: round, all: rounds });
    }
    function nextRound() {
      round += 1;
      sequence.push(Math.floor(Math.random() * 7));
      showSequence();
    }
    nextRound();
  }

  const REGION_COLORS = ["#F0C49A", "#8F250C", "#BB4D00", "#6B2A0E", "#D98A45", "#A8623C", "#4A1A08"];

  function boardGrid(n, cls) {
    const grid = document.createElement("div");
    grid.className = "break-board " + (cls || "");
    grid.style.gridTemplateColumns = "repeat(" + n + ", 1fr)";
    play.append(grid);
    return grid;
  }
  function toolRow(buttons) {
    const row = document.createElement("div");
    row.className = "break-tools";
    buttons.forEach(([label, fn]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "break-pill";
      const icon = /Υπόδειξη|Hint/.test(label) ? HINT_ICON : /Ανακάτεμα|Shuffle/.test(label) ? SHUFFLE_ICON : "";
      if (icon) { b.innerHTML = icon; b.append(document.createTextNode(label)); } else b.textContent = label;
      b.addEventListener("click", fn); row.append(b);
    });
    play.append(row);
    return row;
  }

  function archesGame() {
    const n = [5, 6, 7][difficulty];
    let cols, region;
    /* One per row and column, no two touching; the coloured regions grow out of the answer. */
    const place = (accept, row = 0, acc = []) => {
      if (row === n) return accept(acc);
      for (const c of shuffle([...Array(n).keys()])) {
        if (acc.includes(c) || (row && Math.abs(acc[row - 1] - c) <= 1)) continue;
        if (place(accept, row + 1, [...acc, c])) return true;
      }
      return false;
    };
    const answers = () => {
      let found = 0;
      place((acc) => { if (new Set(acc.map((c, r) => region[r * n + c])).size === n) found += 1; return found > 1; });
      return found;
    };
    for (let tries = 0; tries < 400; tries += 1) {
      place((acc) => { cols = acc; return true; });
      region = Array(n * n).fill(-1);
      const edge = cols.map((c, r) => { region[r * n + c] = r; return r * n + c; });
      while (edge.length) {
        const cell = edge[between(0, edge.length - 1)], c = cell % n;
        const free = [cell - n, cell + n, c ? cell - 1 : -1, c < n - 1 ? cell + 1 : -1].filter((k) => region[k] === -1);
        if (!free.length) { edge.splice(edge.indexOf(cell), 1); continue; }
        const next = free[between(0, free.length - 1)];
        region[next] = region[cell];
        edge.push(next);
      }
      if (answers() === 1) break;
    }
    const state = Array(n * n).fill(0); // 0 empty, 1 arch, 2 x
    msg.textContent = L("Μία καμάρα σε κάθε σειρά, στήλη και χρώμα. Δύο καμάρες δεν ακουμπούν. Δεύτερο πάτημα: ×.",
      "One arch in every row, column and colour. Two arches never touch. Second tap: ×.");
    const grid = boardGrid(n, "break-board--arches" + (difficulty === 2 ? " break-board--arches-hard" : ""));
    const cells = [];
    function check() {
      const placed = state.map((v, i) => v === 1 ? i : -1).filter((i) => i >= 0);
      if (placed.length !== n) return false;
      const rows = new Set(), cs = new Set(), regs = new Set();
      for (const i of placed) {
        const r = Math.floor(i / n), c = i % n;
        if (rows.has(r) || cs.has(c) || regs.has(region[i])) return false;
        rows.add(r); cs.add(c); regs.add(region[i]);
      }
      for (let a = 0; a < placed.length; a += 1)
        for (let b = a + 1; b < placed.length; b += 1) {
          const dr = Math.abs(Math.floor(placed[a] / n) - Math.floor(placed[b] / n));
          const dc = Math.abs((placed[a] % n) - (placed[b] % n));
          if (dr <= 1 && dc <= 1) return false;
        }
      return true;
    }
    for (let i = 0; i < n * n; i += 1) {
      const cell = document.createElement("button");
      cell.type = "button"; cell.className = "break-bcell";
      cell.style.background = REGION_COLORS[region[i]];
      if (i % n && region[i] !== region[i - 1]) cell.classList.add("edge-l");
      if (i >= n && region[i] !== region[i - n]) cell.classList.add("edge-t");
      cell.setAttribute("aria-label", L("Κελί {n}", "Cell {n}", { n: i + 1 }));
      cell.addEventListener("click", () => {
        state[i] = (state[i] + 1) % 3;
        cell.textContent = state[i] === 1 ? "∩" : state[i] === 2 ? "×" : "";
        cell.classList.toggle("has-arch", state[i] === 1);
        if (check()) finish(L("Όλες οι καμάρες στη θέση τους.", "Every arch is in its place."));
      });
      grid.append(cell); cells.push(cell);
    }
    toolRow([
      [L("Υπόδειξη", "Hint"), () => {
        const missing = cols.map((c, r) => r * n + c).filter((i) => state[i] !== 1);
        if (!missing.length) return;
        const i = missing[Math.floor(Math.random() * missing.length)];
        state[i] = 1; cells[i].textContent = "∩"; cells[i].classList.add("has-arch", "hinted");
        if (check()) finish(L("Όλες οι καμάρες στη θέση τους.", "Every arch is in its place."));
      }],
      [L("Έλεγχος", "Check"), () => {
        const placed = state.map((v, i) => v === 1 ? i : -1).filter((i) => i >= 0);
        let bad = 0;
        placed.forEach((i) => {
          const clash = placed.some((j) => j !== i && (
            Math.floor(j / n) === Math.floor(i / n) || j % n === i % n || region[j] === region[i] ||
            (Math.abs(Math.floor(j / n) - Math.floor(i / n)) <= 1 && Math.abs((j % n) - (i % n)) <= 1)));
          cells[i].classList.toggle("conflict", clash);
          if (clash) bad += 1;
        });
        setTimeout(() => cells.forEach((c) => c.classList.remove("conflict")), 1200);
        msg.textContent = bad
          ? L("Κάποιες καμάρες δεν ταιριάζουν. Έχουν παχύ περίγραμμα.", "Some arches clash. They have a thick outline.")
          : L("Καλά πας. {n} από {all}.", "Going well. {n} of {all}.", { n: placed.length, all: n });
      }],
      [L("Καθαρισμός", "Clear"), () => {
        state.fill(0); cells.forEach((c) => { c.textContent = ""; c.classList.remove("has-arch", "hinted"); });
      }]
    ]);
  }

  function sunMoonGame() {
    const n = [4, 6, 6][difficulty];
    const half = n / 2;
    // Generate a valid full grid by backtracking.
    const sol = Array(n * n).fill(-1);
    (function fill(pos) {
      if (pos === n * n) return true;
      const r = Math.floor(pos / n), c = pos % n;
      for (const v of shuffle([0, 1])) {
        let rowCount = 0, colCount = 0;
        for (let k = 0; k < n; k += 1) {
          if (sol[r * n + k] === v) rowCount += 1;
          if (sol[k * n + c] === v) colCount += 1;
        }
        if (rowCount >= half || colCount >= half) continue;
        if (c >= 2 && sol[pos - 1] === v && sol[pos - 2] === v) continue;
        if (r >= 2 && sol[pos - n] === v && sol[pos - 2 * n] === v) continue;
        sol[pos] = v;
        if (fill(pos + 1)) return true;
        sol[pos] = -1;
      }
      return false;
    })(0);
    const givenCount = [8, 12, 9][difficulty];
    const givens = new Set(shuffle([...Array(n * n).keys()]).slice(0, givenCount));
    // = / × signs between some neighbouring cells, from the solution.
    const signs = {};
    const pairs = [];
    for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
      if (c + 1 < n) pairs.push([r * n + c, r * n + c + 1, "r"]);
      if (r + 1 < n) pairs.push([r * n + c, (r + 1) * n + c, "b"]);
    }
    shuffle(pairs).slice(0, [3, 6, 9][difficulty]).forEach(([a, b, dir]) => {
      signs[a + dir] = sol[a] === sol[b] ? "=" : "×";
    });
    const state = sol.map((v, i) => givens.has(i) ? v : -1);
    msg.textContent = L("Ίσοι ήλιοι και φεγγάρια σε κάθε σειρά και στήλη, ποτέ τρία ίδια μαζί. Το = θέλει ίδια, το × διαφορετικά.",
      "As many suns as moons in every row and column, never three alike together. = means the same, × means different.");
    const grid = boardGrid(n, "break-board--sunmoon");
    const cells = [];
    function paint(i) {
      cells[i].innerHTML = state[i] === 0 ? SUN_ICON : state[i] === 1 ? MOON_ICON : "";
      cells[i].classList.toggle("is-sun", state[i] === 0);
      cells[i].classList.toggle("is-moon", state[i] === 1);
    }
    function valid() {
      if (state.some((v) => v === -1)) return false;
      for (let r = 0; r < n; r += 1) {
        let suns = 0;
        for (let c = 0; c < n; c += 1) if (state[r * n + c] === 0) suns += 1;
        if (suns !== half) return false;
      }
      for (let c = 0; c < n; c += 1) {
        let suns = 0;
        for (let r = 0; r < n; r += 1) if (state[r * n + c] === 0) suns += 1;
        if (suns !== half) return false;
      }
      for (let i = 0; i < n * n; i += 1) {
        const r = Math.floor(i / n), c = i % n;
        if (c + 2 < n && state[i] === state[i + 1] && state[i] === state[i + 2]) return false;
        if (r + 2 < n && state[i] === state[i + n] && state[i] === state[i + 2 * n]) return false;
        if (signs[i + "r"]) {
          const same = state[i] === state[i + 1];
          if ((signs[i + "r"] === "=") !== same) return false;
        }
        if (signs[i + "b"]) {
          const same = state[i] === state[i + n];
          if ((signs[i + "b"] === "=") !== same) return false;
        }
      }
      return true;
    }
    for (let i = 0; i < n * n; i += 1) {
      const cell = document.createElement("button");
      cell.type = "button"; cell.className = "break-bcell" + (givens.has(i) ? " is-given" : "");
      cell.setAttribute("aria-label", L("Κελί {n}", "Cell {n}", { n: i + 1 }));
      cell.style.zIndex = n * n - i; /* a sign hangs over the next cell */
      if (signs[i + "r"]) cell.dataset.signR = signs[i + "r"];
      if (signs[i + "b"]) cell.dataset.signB = signs[i + "b"];
      cell.addEventListener("click", () => {
        if (givens.has(i)) return;
        state[i] = state[i] === -1 ? 0 : state[i] === 0 ? 1 : -1;
        paint(i);
        if (valid()) finish(L("Ισορροπία βρέθηκε. Μέρα και νύχτα στη θέση τους.",
          "Balance found. Day and night in their place."));
      });
      grid.append(cell); cells.push(cell); paint(i);
    }
    toolRow([
      [L("Υπόδειξη", "Hint"), () => {
        const wrong = state.map((v, i) => (!givens.has(i) && v !== sol[i]) ? i : -1).filter((i) => i >= 0);
        if (!wrong.length) return;
        const i = wrong[Math.floor(Math.random() * wrong.length)];
        state[i] = sol[i]; paint(i); cells[i].classList.add("hinted");
        if (valid()) finish(L("Ισορροπία βρέθηκε. Μέρα και νύχτα στη θέση τους.", "Balance found. Day and night in their place."));
      }],
      [L("Έλεγχος", "Check"), () => {
        let bad = 0;
        state.forEach((v, i) => {
          if (v === -1) return;
          const r = Math.floor(i / n), c = i % n;
          let clash = false;
          if (c + 2 < n && v === state[i + 1] && v === state[i + 2]) clash = true;
          if (r + 2 < n && v === state[i + n] && v === state[i + 2 * n]) clash = true;
          if (signs[i + "r"] && state[i + 1] !== -1 && ((signs[i + "r"] === "=") !== (v === state[i + 1]))) clash = true;
          if (signs[i + "b"] && state[i + n] !== -1 && ((signs[i + "b"] === "=") !== (v === state[i + n]))) clash = true;
          cells[i].classList.toggle("conflict", clash);
          if (clash) bad += 1;
        });
        setTimeout(() => cells.forEach((c) => c.classList.remove("conflict")), 1200);
        const filled = state.filter((v) => v !== -1).length;
        msg.textContent = bad
          ? L("Κάτι δεν ταιριάζει. Έχει παχύ περίγραμμα.", "Something does not fit. It has a thick outline.")
          : L("Καλά πας. {n} από {all}.", "Going well. {n} of {all}.", { n: filled, all: n * n });
      }]
    ]);
  }

  function pathGame() {
    const n = [4, 5, 6][difficulty], total = n * n;
    const nextTo = (a, b) => Math.abs(Math.floor(a / n) - Math.floor(b / n)) + Math.abs((a % n) - (b % n)) === 1;
    /* Start from a snake and turn its ends around until nothing of the snake is left. */
    let path = Array.from({ length: total }, (_, i) => { const r = Math.floor(i / n); return r * n + (r % 2 ? n - 1 - (i % n) : i % n); });
    for (let k = 0; k < total * 12; k += 1) {
      if (Math.random() < .5) path.reverse();
      const joins = path.map((cell, at) => at).filter((at) => at > 1 && nextTo(path[0], path[at]));
      if (!joins.length) continue;
      const at = joins[between(0, joins.length - 1)];
      path = [...path.slice(0, at).reverse(), ...path.slice(at)];
    }
    const checkpointAt = {};
    const marks = [0, Math.floor(total / 3), Math.floor(2 * total / 3), total - 1];
    marks.forEach((pos, k) => { checkpointAt[path[pos]] = k + 1; });
    let visited = [path[0]];
    let nextMark = 2;
    msg.textContent = L("Σύρε το δάχτυλο από το 1 ως το 4. Πέρνα από κάθε κελί, μία φορά.",
      "Slide your finger from 1 to 4. Go through every cell, once.");
    const grid = boardGrid(n, "break-board--path");
    grid.insertAdjacentHTML("beforeend", '<svg class="break-line" viewBox="0 0 ' + n + " " + n + '" aria-hidden="true"><polyline/></svg>');
    const line = grid.querySelector("polyline"), cells = [];
    function paint() {
      line.setAttribute("points", visited.map((i) => (i % n + .5) + "," + (Math.floor(i / n) + .5)).join(" "));
      cells.forEach((cell, i) => {
        cell.classList.toggle("on-path", visited.includes(i));
        cell.classList.toggle("path-head", i === visited.at(-1));
        cell.classList.remove("hint-pulse");
      });
    }
    function back() {
      if (visited.length < 2) return;
      if (checkpointAt[visited.pop()]) nextMark -= 1;
      paint();
    }
    function step(i) {
      if (i === visited.at(-2)) return back();
      if (visited.includes(i) || !nextTo(i, visited.at(-1))) return;
      if (checkpointAt[i] && checkpointAt[i] !== nextMark) return;
      visited.push(i);
      if (checkpointAt[i]) nextMark += 1;
      paint();
      if (visited.length === total) finish(L("Έφτασες, χωρίς να αφήσεις κανένα κελί.", "You made it, without leaving a single cell."));
    }
    let drawing = false, last = -1, moved = false;
    for (let i = 0; i < total; i += 1) {
      const cell = document.createElement("button");
      cell.type = "button"; cell.className = "break-bcell";
      cell.setAttribute("aria-label", L("Κελί {n}", "Cell {n}", { n: i + 1 }));
      if (checkpointAt[i]) { const mark = document.createElement("b"); mark.textContent = checkpointAt[i]; cell.append(mark); }
      cell.addEventListener("click", () => { if (!moved) { if (i === visited.at(-1)) back(); else step(i); } moved = false; });
      grid.append(cell); cells.push(cell);
    }
    grid.addEventListener("pointerdown", (event) => { drawing = true; moved = false; last = cells.indexOf(event.target.closest("button")); });
    grid.addEventListener("pointermove", (event) => {
      if (!drawing || !event.buttons) return;
      const i = cells.indexOf(document.elementFromPoint(event.clientX, event.clientY)?.closest(".break-bcell"));
      if (i < 0 || i === last) return;
      if (!moved && last !== visited.at(-1)) step(last);
      moved = true; last = i;
      step(i);
    });
    grid.addEventListener("pointerup", () => { drawing = false; });
    paint();
    toolRow([
      [L("Υπόδειξη", "Hint"), () => {
        const onSolution = visited.every((cell, k) => path[k] === cell);
        if (!onSolution) {
          msg.textContent = L("Από εδώ δεν βγαίνει. Γύρνα λίγο πίσω.", "There is no way out from here. Go back a little.");
          return;
        }
        const nextCell = path[visited.length];
        if (nextCell === undefined) return;
        cells[nextCell].classList.add("hint-pulse");
        setTimeout(() => cells[nextCell].classList.remove("hint-pulse"), 1400);
      }],
      [L("Πίσω", "Undo"), back],
      [L("Από την αρχή", "Restart"), () => { visited = [path[0]]; nextMark = 2; paint(); }]
    ]);
  }

  function groupsGame() {
    const DATA = EN ? [
      [
        { g: [["Fruits", ["Apple", "Pear", "Grape", "Peach"]], ["Colors", ["Green", "Purple", "Pink", "Blue"]], ["Animals", ["Cat", "Dog", "Fox", "Bear"]]] },
        { g: [["In a pencil case", ["Pencil", "Eraser", "Sharpener", "Ruler"]], ["Drinks", ["Water", "Tea", "Coffee", "Juice"]], ["Weather", ["Rain", "Snow", "Wind", "Fog"]]] },
        { g: [["In the sky", ["Sun", "Moon", "Star", "Cloud"]], ["Furniture", ["Table", "Chair", "Bed", "Sofa"]], ["Instruments", ["Piano", "Guitar", "Violin", "Flute"]]] },
        { g: [["Seasons", ["Spring", "Summer", "Autumn", "Winter"]], ["Directions", ["North", "South", "East", "West"]], ["Shapes", ["Circle", "Square", "Triangle", "Oval"]]] },
        { g: [["Body", ["Hand", "Nose", "Knee", "Ear"]], ["Clothes", ["Shirt", "Coat", "Skirt", "Sock"]], ["Vegetables", ["Carrot", "Onion", "Lettuce", "Spinach"]]] }
      ],
      [
        { g: [["Things with pages", ["Book", "Magazine", "Notebook", "Diary"]], ["You can break them", ["Promise", "Record", "Silence", "Egg"]], ["Study verbs", ["Review", "Memorize", "Underline", "Summarize"]]] },
        { g: [["Can follow 'book'", ["Shelf", "Mark", "Store", "Worm"]], ["Parts of a day", ["Morning", "Noon", "Evening", "Night"]], ["Calm feelings", ["Peace", "Relief", "Ease", "Comfort"]]] },
        { g: [["They open", ["Door", "Window", "Umbrella", "Drawer"]], ["They measure", ["Clock", "Scale", "Ruler", "Thermometer"]], ["Islands", ["Crete", "Malta", "Cuba", "Iceland"]]] },
        { g: [["On the water", ["Boat", "Oar", "Anchor", "Sail"]], ["Jobs", ["Doctor", "Baker", "Teacher", "Driver"]], ["Sweets", ["Cake", "Candy", "Chocolate", "Cookie"]]] },
        { g: [["In a film", ["Actor", "Script", "Camera", "Scene"]], ["On a trip", ["Suitcase", "Ticket", "Passport", "Map"]], ["In the kitchen", ["Pan", "Oven", "Ladle", "Kettle"]]] }
      ],
      [
        { g: [["You can lose them", ["Keys", "Temper", "Bet", "Patience"]], ["Things that grow", ["Plant", "Child", "Skill", "Trust"]], ["In an exam", ["Question", "Grade", "Topic", "Invigilator"]]] },
        { g: [["Can be deep", ["Breath", "Sleep", "Well", "Thought"]], ["You keep them", ["Secret", "Diary", "Receipt", "Distance"]], ["Break activities", ["Walk", "Stretch", "Snack", "Chat"]]] },
        { g: [["They have teeth", ["Comb", "Saw", "Shark", "Zipper"]], ["They have keys", ["Piano", "Keyboard", "Map", "Janitor"]], ["They have a bed", ["River", "Hotel", "Truck", "Garden"]]] },
        { g: [["They run", ["River", "Nose", "Athlete", "Engine"]], ["They fall", ["Rain", "Curtain", "Leaves", "Night"]], ["They can be tied", ["Shoelace", "Knot", "Scarf", "Ribbon"]]] }
      ]
    ] : [
      [
        { g: [["Φρούτα", ["Μήλο", "Αχλάδι", "Σταφύλι", "Ροδάκινο"]], ["Χρώματα", ["Πράσινο", "Μωβ", "Ροζ", "Γαλάζιο"]], ["Ζώα", ["Γάτα", "Σκύλος", "Αλεπού", "Αρκούδα"]]] },
        { g: [["Στην κασετίνα", ["Μολύβι", "Γόμα", "Ξύστρα", "Χάρακας"]], ["Ποτά", ["Νερό", "Τσάι", "Καφές", "Χυμός"]], ["Καιρός", ["Βροχή", "Χιόνι", "Άνεμος", "Ομίχλη"]]] },
        { g: [["Στον ουρανό", ["Ήλιος", "Φεγγάρι", "Αστέρι", "Σύννεφο"]], ["Έπιπλα", ["Τραπέζι", "Καρέκλα", "Κρεβάτι", "Καναπές"]], ["Όργανα", ["Πιάνο", "Κιθάρα", "Βιολί", "Φλάουτο"]]] },
        { g: [["Εποχές", ["Άνοιξη", "Καλοκαίρι", "Φθινόπωρο", "Χειμώνας"]], ["Κατευθύνσεις", ["Βορράς", "Νότος", "Ανατολή", "Δύση"]], ["Σχήματα", ["Κύκλος", "Τετράγωνο", "Τρίγωνο", "Ρόμβος"]]] },
        { g: [["Στο σώμα", ["Χέρι", "Μύτη", "Γόνατο", "Αυτί"]], ["Ρούχα", ["Μπλούζα", "Παλτό", "Φούστα", "Κάλτσα"]], ["Λαχανικά", ["Καρότο", "Κρεμμύδι", "Μαρούλι", "Σπανάκι"]]] }
      ],
      [
        { g: [["Έχουν σελίδες", ["Βιβλίο", "Περιοδικό", "Τετράδιο", "Ημερολόγιο"]], ["Σπάνε", ["Υπόσχεση", "Ρεκόρ", "Σιωπή", "Αυγό"]], ["Κάνεις όταν διαβάζεις", ["Σημειώνω", "Υπογραμμίζω", "Συνοψίζω", "Επαναλαμβάνω"]]] },
        { g: [["Μέρη της μέρας", ["Πρωί", "Μεσημέρι", "Απόγευμα", "Βράδυ"]], ["Ήρεμα συναισθήματα", ["Γαλήνη", "Ανακούφιση", "Ηρεμία", "Ξεγνοιασιά"]], ["Πάνω στο γραφείο", ["Λάμπα", "Οθόνη", "Μολυβοθήκη", "Χαρτιά"]]] },
        { g: [["Ανοίγουν", ["Πόρτα", "Παράθυρο", "Ομπρέλα", "Συρτάρι"]], ["Μετράνε", ["Ρολόι", "Ζυγαριά", "Μεζούρα", "Θερμόμετρο"]], ["Ελληνικά νησιά", ["Κρήτη", "Νάξος", "Χίος", "Μήλος"]]] },
        { g: [["Πάνε στο νερό", ["Βάρκα", "Ψάρι", "Δίχτυ", "Κουπί"]], ["Επαγγέλματα", ["Γιατρός", "Μάγειρας", "Δασκάλα", "Οδηγός"]], ["Γλυκά", ["Μπακλαβάς", "Τούρτα", "Παγωτό", "Σοκολάτα"]]] },
        { g: [["Σε μια ταινία", ["Ηθοποιός", "Σενάριο", "Κάμερα", "Σκηνή"]], ["Σε ένα ταξίδι", ["Βαλίτσα", "Εισιτήριο", "Διαβατήριο", "Χάρτης"]], ["Στην κουζίνα", ["Κατσαρόλα", "Φούρνος", "Κουτάλα", "Τηγάνι"]]] }
      ],
      [
        { g: [["Μπορείς να τα χάσεις", ["Κλειδιά", "Ψυχραιμία", "Λεωφορείο", "Στοίχημα"]], ["Μεγαλώνουν", ["Φυτό", "Παιδί", "Δεξιότητα", "Εμπιστοσύνη"]], ["Σε μια εξέταση", ["Ερώτηση", "Θέμα", "Βαθμός", "Επιτηρητής"]]] },
        { g: [["Βαθιά", ["Ανάσα", "Ύπνος", "Πηγάδι", "Σκέψη"]], ["Τα κρατάς", ["Μυστικό", "Λόγος", "Σημειώσεις", "Απόσταση"]], ["Στο διάλειμμα", ["Περπάτημα", "Τέντωμα", "Νερό", "Κουβέντα"]]] },
        { g: [["Έχουν φύλλα", ["Δέντρο", "Τετράδιο", "Τράπουλα", "Μαρούλι"]], ["Έχουν δόντια", ["Χτένα", "Πριόνι", "Καρχαρίας", "Γρανάζι"]], ["Έχουν κλειδί", ["Μουσική", "Πόρτα", "Αυτοκίνητο", "Χρηματοκιβώτιο"]]] },
        { g: [["Τρέχουν", ["Ποτάμι", "Βρύση", "Αθλητής", "Χρόνος"]], ["Πέφτουν", ["Νύχτα", "Χαλάζι", "Αυλαία", "Αλεξιπτωτιστής"]], ["Δένουν", ["Κορδόνι", "Σάλτσα", "Ζώνη", "Γραβάτα"]]] }
      ]
    ];
    const puzzle = DATA[difficulty][Math.floor(Math.random() * DATA[difficulty].length)];
    let remaining = shuffle(puzzle.g.flatMap(([theme, words], gi) => words.map((w) => ({ w, gi, theme }))));
    const selected = new Set();
    let mistakes = 0;
    msg.textContent = L("Βρες τέσσερις λέξεις που ταιριάζουν. Είναι τρεις ομάδες.",
      "Find four words that belong together. There are three groups.");
    const solvedBox = document.createElement("div"); solvedBox.className = "break-solved";
    const grid = document.createElement("div"); grid.className = "break-words";
    play.append(solvedBox, grid);
    function render() {
      grid.innerHTML = "";
      remaining.forEach((item) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "break-word" + (selected.has(item) ? " on" : "");
        b.textContent = item.w;
        b.addEventListener("click", () => {
          if (selected.has(item)) selected.delete(item);
          else if (selected.size < 4) selected.add(item);
          render();
          if (selected.size === 4) setTimeout(judge, 260);
        });
        grid.append(b);
      });
    }
    render();
    toolRow([[L("Ανακάτεμα", "Shuffle"), () => { remaining = shuffle(remaining); render(); }]]);
    /* Four words are an answer. */
    function judge() {
      if (selected.size !== 4 || !grid.isConnected) return;
      const items = [...selected];
      if (items.every((i) => i.gi === items[0].gi)) {
        const done = document.createElement("div");
        done.className = "break-solved-row";
        done.textContent = items[0].theme + ": " + items.map((i) => i.w).join(" · ");
        solvedBox.append(done);
        remaining = remaining.filter((i) => !selected.has(i));
        selected.clear();
        render();
        if (!remaining.length) finish(L("Βρήκες και τις τρεις ομάδες.", "You found all three groups."));
        else msg.textContent = L("Σωστά! Συνέχισε με την επόμενη ομάδα.", "Correct! On to the next group.");
      } else {
        mistakes += 1;
        const counts = {};
        items.forEach((i) => { counts[i.gi] = (counts[i.gi] || 0) + 1; });
        const oneAway = Object.values(counts).includes(3);
        msg.textContent = oneAway
          ? L("Σχεδόν! Τρεις από τις τέσσερις ταιριάζουν.", "So close! Three of the four belong together.")
          : mistakes >= 3
          ? L("Μικρή βοήθεια. Ένα θέμα είναι: {n}.", "A little help. One theme is: {n}.", { n: puzzle.g[remaining[0].gi][0] })
          : L("Όχι ακριβώς. Δοκίμασε άλλη τετράδα, χωρίς βιασύνη.", "Not quite. Try another four, no rush.");
        grid.classList.add("is-wrong");
        setTimeout(() => { grid.classList.remove("is-wrong"); if (!oneAway) { selected.clear(); render(); } }, 600);
      }
    }
  }

  function connectsGame() {
    const DATA = EN ? [
      [ { clues: ["Apple", "Banana", "Orange", "Grape", "Pear"], a: "Fruits", o: ["Fruits", "Colors", "Animals", "Drinks"] },
        { clues: ["Book", "Pencil", "Notebook", "Ruler", "Eraser"], a: "School things", o: ["School things", "Kitchen", "Sports", "Music"] },
        { clues: ["Rain", "Snow", "Wind", "Cloud", "Storm"], a: "Weather", o: ["Weather", "Seasons", "Rivers", "Mountains"] } ],
      [ { clues: ["Promise", "Record", "Silence", "Habit", "Egg"], a: "Things you can break", o: ["Things you can break", "Things you keep", "Things you lose", "Things you read"] },
        { clues: ["Breath", "Focus", "Sleep", "Thought", "Water"], a: "Can be deep", o: ["Can be deep", "Can be loud", "Can be sweet", "Can be fast"] },
        { clues: ["Time", "Keys", "Focus", "Patience", "Game"], a: "Things you can lose", o: ["Things you can lose", "Things you break", "Things you keep", "Things you win"] } ],
      [ { clues: ["Diary", "Secret", "Promise", "Score", "Distance"], a: "Things you keep", o: ["Things you keep", "Things you lose", "Things you break", "Things you share"] },
        { clues: ["Attention", "Silence", "Breath", "Mind", "Room"], a: "Can be calm", o: ["Can be calm", "Can be sharp", "Can be heavy", "Can be bright"] },
        { clues: ["Question", "Answer", "Grade", "Deadline", "Exam"], a: "Exam words", o: ["Exam words", "Library words", "Kitchen words", "Travel words"] } ]
    ] : [
      [ { clues: ["Μήλο", "Μπανάνα", "Πορτοκάλι", "Σταφύλι", "Αχλάδι"], a: "Φρούτα", o: ["Φρούτα", "Χρώματα", "Ζώα", "Ποτά"] },
        { clues: ["Βιβλίο", "Μολύβι", "Τετράδιο", "Χάρακας", "Γόμα"], a: "Σχολικά", o: ["Σχολικά", "Κουζίνα", "Αθλήματα", "Μουσική"] },
        { clues: ["Βροχή", "Χιόνι", "Άνεμος", "Σύννεφο", "Καταιγίδα"], a: "Καιρός", o: ["Καιρός", "Εποχές", "Ποτάμια", "Βουνά"] } ],
      [ { clues: ["Υπόσχεση", "Ρεκόρ", "Σιωπή", "Συνήθεια", "Αυγό"], a: "Σπάνε", o: ["Σπάνε", "Κρατιούνται", "Χάνονται", "Διαβάζονται"] },
        { clues: ["Ανάσα", "Συγκέντρωση", "Ύπνος", "Σκέψη", "Νερό"], a: "Μπορεί να είναι βαθιά", o: ["Μπορεί να είναι βαθιά", "Μπορεί να είναι δυνατά", "Μπορεί να είναι γλυκά", "Μπορεί να είναι γρήγορα"] },
        { clues: ["Χρόνος", "Κλειδιά", "Συγκέντρωση", "Υπομονή", "Παιχνίδι"], a: "Μπορείς να τα χάσεις", o: ["Μπορείς να τα χάσεις", "Μπορείς να τα σπάσεις", "Μπορείς να τα κρατήσεις", "Μπορείς να τα κερδίσεις"] } ],
      [ { clues: ["Ημερολόγιο", "Μυστικό", "Υπόσχεση", "Σκορ", "Απόσταση"], a: "Κρατάς", o: ["Κρατάς", "Χάνεις", "Σπας", "Μοιράζεσαι"] },
        { clues: ["Προσοχή", "Σιωπή", "Ανάσα", "Μυαλό", "Δωμάτιο"], a: "Μπορεί να είναι ήρεμα", o: ["Μπορεί να είναι ήρεμα", "Μπορεί να είναι κοφτερά", "Μπορεί να είναι βαριά", "Μπορεί να είναι φωτεινά"] },
        { clues: ["Ερώτηση", "Απάντηση", "Βαθμός", "Προθεσμία", "Εξέταση"], a: "Εξετάσεις", o: ["Εξετάσεις", "Βιβλιοθήκη", "Κουζίνα", "Ταξίδια"] } ]
    ];

    const EXTRA_C = EN ? [
      [{ clues: ["Sun", "Moon", "Star", "Cloud", "Sky"], a: "In the sky", o: ["In the sky", "In the sea", "In the kitchen", "In school"] },
       { clues: ["Piano", "Guitar", "Violin", "Drums", "Flute"], a: "Instruments", o: ["Instruments", "Furniture", "Animals", "Sports"] }],
      [{ clues: ["Book", "Door", "Window", "Mind", "Gift"], a: "Things you open", o: ["Things you open", "Things you close", "Things you break", "Things you keep"] },
       { clues: ["Goal", "Timer", "Table", "Alarm", "Date"], a: "Things you set", o: ["Things you set", "Things you lose", "Things you break", "Things you read"] }],
      [{ clues: ["Plant", "Habit", "Skill", "Confidence", "Child"], a: "Things that grow", o: ["Things that grow", "Things that shrink", "Things that break", "Things that shine"] },
       { clues: ["Room", "Night", "Phone", "Library", "Mind"], a: "Can be silent", o: ["Can be silent", "Can be loud", "Can be sweet", "Can be deep"] }]
    ] : [
      [{ clues: ["Ήλιος", "Φεγγάρι", "Αστέρι", "Σύννεφο", "Ουρανός"], a: "Στον ουρανό", o: ["Στον ουρανό", "Στη θάλασσα", "Στην κουζίνα", "Στο σχολείο"] },
       { clues: ["Πιάνο", "Κιθάρα", "Βιολί", "Τύμπανα", "Φλάουτο"], a: "Μουσικά όργανα", o: ["Μουσικά όργανα", "Έπιπλα", "Ζώα", "Αθλήματα"] }],
      [{ clues: ["Βιβλίο", "Πόρτα", "Παράθυρο", "Μυαλό", "Δώρο"], a: "Ανοίγουν", o: ["Ανοίγουν", "Κλείνουν", "Σπάνε", "Κρατιούνται"] },
       { clues: ["Στόχος", "Χρονόμετρο", "Τραπέζι", "Ξυπνητήρι", "Ημερομηνία"], a: "Τα ορίζεις", o: ["Τα ορίζεις", "Τα χάνεις", "Τα σπας", "Τα διαβάζεις"] }],
      [{ clues: ["Φυτό", "Συνήθεια", "Δεξιότητα", "Αυτοπεποίθηση", "Παιδί"], a: "Μεγαλώνουν", o: ["Μεγαλώνουν", "Μικραίνουν", "Σπάνε", "Λάμπουν"] },
       { clues: ["Δωμάτιο", "Νύχτα", "Κινητό", "Βιβλιοθήκη", "Μυαλό"], a: "Μπορεί να είναι σιωπηλά", o: ["Μπορεί να είναι σιωπηλά", "Μπορεί να είναι δυνατά", "Μπορεί να είναι γλυκά", "Μπορεί να είναι βαθιά"] }]
    ];
    EXTRA_C.forEach((list, d) => DATA[d].push(...list));
    const more = (EN ? [
      ["Hand/Nose/Knee/Ear/Elbow", "Body|Clothes|Tools|Animals"], ["Circle/Square/Triangle/Oval/Diamond", "Shapes|Colors|Numbers|Letters"],
      ["Clock/Scale/Ruler/Thermometer/Compass", "They measure|They cut|They fly|They open"], ["Boat/Sail/Oar/Anchor/Lighthouse", "Sea|Mountain|Kitchen|School"],
      ["Comb/Saw/Zipper/Shark/Fork", "They have teeth|They have keys|They have leaves|They have wheels"], ["River/Nose/Engine/Athlete/Tap", "They run|They sleep|They fall|They open"]
    ] : [
      ["Χέρι/Μύτη/Γόνατο/Αυτί/Αγκώνας", "Στο σώμα|Ρούχα|Εργαλεία|Ζώα"], ["Κύκλος/Τετράγωνο/Τρίγωνο/Οβάλ/Ρόμβος", "Σχήματα|Χρώματα|Αριθμοί|Γράμματα"],
      ["Ρολόι/Ζυγαριά/Χάρακας/Θερμόμετρο/Πυξίδα", "Μετράνε|Κόβουν|Πετάνε|Ανοίγουν"], ["Βάρκα/Πανί/Κουπί/Άγκυρα/Φάρος", "Θάλασσα|Βουνό|Κουζίνα|Σχολείο"],
      ["Χτένα/Πριόνι/Φερμουάρ/Καρχαρίας/Γρανάζι", "Έχουν δόντια|Έχουν κλειδιά|Έχουν φύλλα|Έχουν ρόδες"], ["Ποτάμι/Βρύση/Μύτη/Αθλητής/Χρόνος", "Τρέχουν|Κοιμούνται|Πέφτουν|Ανοίγουν"]
    ]).map(([clues, o]) => ({ clues: clues.split("/"), o: o.split("|"), a: o.split("|")[0] }));
    more.forEach((one, i) => DATA[i >> 1].push(one));
    const puzzle = DATA[difficulty][Math.floor(Math.random() * DATA[difficulty].length)];
    let shown = 1;
    const wrong = new Set(), options = shuffle(puzzle.o.slice());
    function render() {
      msg.textContent = wrong.size ? L("Όχι αυτό. Δες μία λέξη ακόμα.", "Not that. Here is one more word.") : L("Όσο λιγότερες λέξεις δεις, τόσο καλύτερα.", "The fewer words you need, the better.");
      play.innerHTML = "";
      const chips = document.createElement("div");
      chips.className = "break-chips";
      puzzle.clues.slice(0, shown).forEach((clue, k) => {
        const chip = document.createElement("span");
        chip.className = "break-chip";
        chip.style.animationDelay = (k * 0.08) + "s";
        chip.textContent = clue;
        chips.append(chip);
      });
      play.append(chips);
      options.forEach((label) => {
        if (wrong.has(label)) return;
        optionButton(label, () => {
          if (label === puzzle.a) {
            finish(shown === 1 ? L("Το βρήκες με την πρώτη λέξη!", "You got it from the first word!")
              : L("Το βρήκες με {n} λέξεις.", "You got it with {n} words.", { n: shown }));
          } else {
            wrong.add(label);
            if (shown < puzzle.clues.length) shown += 1;
            render();
          }
        });
      });
      if (shown < puzzle.clues.length) {
        toolRow([[L("Άλλη μία λέξη", "One more word"), () => { shown += 1; render(); }]]);
      }
    }
    render();
  }

  /* ---- for the pages that open a game ---- */
  window.NepsisGames = {
    list: games.map(([name, hint], id) => ({ id, name, hint, icon: GAME_ICONS[id] })),
    get level() { return difficulty; },
    set level(value) { difficulty = value; keep("nepsis-break-difficulty", String(value)); },
    /* The next one in turn, so nobody has to choose. */
    suggest() { return this.list[(Number(read("nepsis-break-last") ?? 2) + 1) % games.length]; },
    pass(id) { keep("nepsis-break-last", String(id)); },
    play(id, places, done) {
      sessionToken += 1;
      ({ title, msg, play } = places);
      onEnd = done;
      this.pass(id);
      title.textContent = games[id][0];
      msg.textContent = "";
      play.replaceChildren();
      games[id][2]();
    },
    stop() { sessionToken += 1; onEnd = null; }
  };
})();
