/* «Το Διάλειμμα» — ten calm mini-games with three difficulty levels.
   Each game ends by itself and hands the user to the next study step.
   No scores are stored and nothing is sent anywhere. */
(() => {
  const home = document.getElementById("breakHome");
  const menu = document.getElementById("breakMenu");
  const stage = document.getElementById("breakStage");
  const title = document.getElementById("breakTitle");
  const msg = document.getElementById("breakMsg");
  const play = document.getElementById("breakPlay");
  const end = document.getElementById("breakEnd");
  if (!home || !menu || !stage) return;

  const EN = document.documentElement.lang !== "el";
  const L = (el, en) => (EN ? en : el);
  const DIFF_NAMES = EN ? ["Easy", "Medium", "Hard"] : ["Εύκολο", "Μεσαίο", "Δύσκολο"];
  let difficulty = 0;
  try {
    const raw = localStorage.getItem("nepsis-break-difficulty");
    const saved = raw === null ? NaN : Number(raw);
    if (saved === 0 || saved === 1 || saved === 2) difficulty = saved;
  } catch (_) {}

  const diffButtons = [...document.querySelectorAll("[data-difficulty]")];
  function paintDifficulty() {
    diffButtons.forEach((b) => {
      const on = Number(b.dataset.difficulty) === difficulty;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }
  diffButtons.forEach((b) => b.addEventListener("click", () => {
    difficulty = Number(b.dataset.difficulty);
    try { localStorage.setItem("nepsis-break-difficulty", String(difficulty)); } catch (_) {}
    paintDifficulty();
  }));
  paintDifficulty();

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let currentGame = null;
  let sessionToken = 0;

  const games = [
    [L("Μνήμη Καμάρας", "Arch Memory"), L("Θυμήσου τη σειρά που φωτίζεται", "Remember the sequence that lights up"), memoryGame],
    [L("Λέξεις", "Words"), L("Αναγραμματισμοί και σημασίες", "Anagrams and meanings"), wordsGame],
    [L("Χρώματα", "Colors"), L("Πάτα το χρώμα, όχι τη λέξη", "Tap the color, not the word"), stroopGame],
    [L("Κυνήγι Αριθμών", "Number Hunt"), L("Βρες τους αριθμούς με σειρά", "Find the numbers in order"), numbersGame],
    [L("Μοτίβα", "Patterns"), L("Βρες τι ακολουθεί στη σειρά", "Find what comes next"), patternsGame],
    [L("Καμάρες", "Arches"), L("Μία καμάρα σε κάθε σειρά και περιοχή", "One arch in every row and region"), archesGame],
    [L("Ήλιος & Φεγγάρι", "Sun & Moon"), L("Ισορροπία σε κάθε σειρά και στήλη", "Balance in every row and column"), sunMoonGame],
    [L("Μονοπάτι", "One Path"), L("Μία διαδρομή από κάθε κελί", "One route through every cell"), pathGame],
    [L("Τέσσερις Ομάδες", "Four Groups"), L("Βρες τις ομάδες λέξεων", "Find the word groups"), groupsGame],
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
  games.forEach((game, index) => { game[3] = GAME_ICONS[index]; game[4] = index; });
  // Persistent level per game (device only).
  let levels = {};
  try { levels = JSON.parse(localStorage.getItem("nepsis-break-levels") || "{}") || {}; } catch (_) { levels = {}; }
  const levelOf = (game) => Math.max(1, Number(levels[game[4]]) || 1);

  menu.replaceChildren();
  games.forEach((game, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "break-card";
    const num = document.createElement("span");
    num.className = "break-num";
    num.innerHTML = game[3]; num.classList.add("break-icon"); num.setAttribute("aria-hidden","true");
    const text = document.createElement("span");
    const name = document.createElement("b");
    name.textContent = game[0];
    const hint = document.createElement("small");
    hint.textContent = game[1] + " · " + L("2 λεπτά", "2 minutes");
    text.append(name, hint);
    const go = document.createElement("span");
    go.className = "break-go";
    go.setAttribute("aria-hidden", "true");
    go.textContent = "›";
    card.append(num, text, go);
    card.addEventListener("click", () => openGame(game));
    menu.append(card);
  });

  /* The phone's own "back" leaves the game, not the page. */
  function closeGame() {
    sessionToken += 1;
    stage.hidden = true;
    home.hidden = false;
  }
  window.addEventListener("popstate", closeGame);

  function openGame(game) {
    if (stage.hidden) history.pushState({ breakGame: true }, "");
    sessionToken += 1;
    currentGame = game;
    home.hidden = true;
    stage.hidden = false;
    title.textContent = game[0] + " · " + DIFF_NAMES[difficulty];
    play.innerHTML = "";
    end.innerHTML = "";
    game[2]();
    stage.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  document.getElementById("breakBack").addEventListener("click", () => {
    if (history.state && history.state.breakGame) history.back();
    else closeGame();
  });

  function finish(text) {
    play.innerHTML = "";
    msg.textContent = text;
    if (currentGame) {
      levels[currentGame[4]] = levelOf(currentGame) + 1;
      try { localStorage.setItem("nepsis-break-levels", JSON.stringify(levels)); } catch (_) {}
    }
    const party = document.createElement("div");
    party.className = "break-party";
    party.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 22; i += 1) {
      const bit = document.createElement("span");
      bit.textContent = ["∩", "●", "✦"][i % 3];
      bit.style.left = (4 + (i * 37) % 92) + "%";
      bit.style.animationDelay = ((i % 7) * 0.09) + "s";
      party.append(bit);
    }
    end.append(party);
    const heading = document.createElement("div");
    heading.className = "break-end-title";
    heading.textContent = L("Τέλος διαλείμματος. Επόμενο βήμα;", "Break over. Next step?");
    const row = document.createElement("div");
    row.className = "break-next";
    [[L("Επόμενο χρονόμετρο", "Next timer"), "practice", true],
     [L("Nepsis Bot", "Nepsis Bot"), "https://t.me/nepsis_start_bot", false],
     [L("Βιβλιοθήκη", "Library"), "library", false]].forEach(([label, href, primary]) => {
      const a = document.createElement("a");
      a.className = "break-pill" + (primary ? " break-pill--primary" : "");
      a.href = href;
      a.textContent = label;
      row.append(a);
    });
    const again = document.createElement("button");
    again.type = "button";
    again.className = "break-pill";
    again.textContent = L("Ξανά το ίδιο παιχνίδι", "Play this game again");
    again.addEventListener("click", () => { if (currentGame) openGame(currentGame); });
    row.append(again);
    end.append(heading, row);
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

  function quiz(questions) {
    let index = 0;
    let score = 0;
    let locked = false;
    function show() {
      if (index >= questions.length) {
        finish(L("Έκανες " + score + " από " + questions.length + " σωστά στο " +
          DIFF_NAMES[difficulty].toLowerCase() + ". Μυαλό ζεστό, πίσω στη δουλειά.",
          "You got " + score + " of " + questions.length + " right on " +
          DIFF_NAMES[difficulty].toLowerCase() + ". Mind warmed up, back to work."));
        return;
      }
      locked = false;
      msg.textContent = questions[index].q;
      play.innerHTML = "";
      questions[index].o.forEach((label, j) => optionButton(label, () => {
        if (locked) return;
        locked = true;
        if (j === questions[index].a) score += 1;
        index += 1;
        show();
      }));
    }
    show();
  }

  function wordsGame() {
    const sets = [
      [{ q: "Ποια λέξη κρύβεται; Σ Η Χ Υ Ι Α", o: ["Ησυχία", "Αησυχί"], a: 0 },
       { q: "Τι σημαίνει “focus”;", o: ["Συγκέντρωση", "Θόρυβος"], a: 0 },
       { q: "Τι σημαίνει “book”;", o: ["Βιβλίο", "Σχολείο"], a: 0 },
       { q: "Ποια λέξη κρύβεται; Μ Η Ν Μ Η", o: ["Μήνμη", "Μνήμη"], a: 1 }],
      [{ q: "Ποια λέξη κρύβεται; Σ Η Χ Υ Ι Α", o: ["Ησυχία", "Αησυχί", "Σύχιαη"], a: 0 },
       { q: "Τι σημαίνει “habit”;", o: ["Συνήθεια", "Εξέταση", "Κούραση"], a: 0 },
       { q: "Ποια δεν ταιριάζει; βιβλίο · σημειώσεις · επανάληψη · ειδοποιήσεις", o: ["σημειώσεις", "επανάληψη", "ειδοποιήσεις"], a: 2 },
       { q: "Τι σημαίνει “achieve”;", o: ["Καταφέρνω", "Ξεχνάω", "Αναβάλλω"], a: 0 },
       { q: "Ποια λέξη κρύβεται; Ρ Υ Θ Μ Ο Σ", o: ["Ρυθμός", "Θρύμος", "Μύρθος"], a: 0 }],
      [{ q: "Ποια λέξη κρύβεται; Ν Ω Σ Υ Γ Κ Ε Τ Ρ Σ Η", o: ["Συγκέντρωση", "Συγκρότηση", "Συνεκρότηση"], a: 0 },
       { q: "Τι σημαίνει “perseverance”;", o: ["Επιμονή", "Αδιαφορία", "Βιασύνη", "Τύχη"], a: 0 },
       { q: "Ποια είναι αντίθετη του “distraction”;", o: ["Focus", "Noise", "Delay", "Pressure"], a: 0 },
       { q: "Ποια λέξη κρύβεται; Π Ε Α Ν Α Λ Η Ψ Η", o: ["Επανάληψη", "Αναπέληψη", "Επαλήνηψη"], a: 0 },
       { q: "Τι σημαίνει “deadline”;", o: ["Προθεσμία", "Διάλειμμα", "Στόχος", "Πρόγραμμα"], a: 0 },
       { q: "Ποια δεν ταιριάζει; ανάλυση · σύνθεση · αξιολόγηση · αντιγραφή", o: ["ανάλυση", "σύνθεση", "αξιολόγηση", "αντιγραφή"], a: 3 }]
    ];
    if (EN) {
      const enSets = [
        [{ q: "Which word is hidden? C A L M", o: ["Calm", "Clam"], a: 0 },
         { q: "What does “focus” mean?", o: ["Concentration", "Noise"], a: 0 },
         { q: "Which word is hidden? B O O K", o: ["Book", "Boko"], a: 0 },
         { q: "What does “rest” mean?", o: ["A break", "A test"], a: 0 }],
        [{ q: "Which word is hidden? S I L E N C E", o: ["Silence", "License", "Science"], a: 0 },
         { q: "What does “habit” mean?", o: ["A routine", "An exam", "Tiredness"], a: 0 },
         { q: "Which does not belong? book · notes · review · notifications", o: ["notes", "review", "notifications"], a: 2 },
         { q: "What does “achieve” mean?", o: ["To succeed", "To forget", "To delay"], a: 0 },
         { q: "Which word is hidden? R H Y T H M", o: ["Rhythm", "Thyrhm", "Mythrr"], a: 0 }],
        [{ q: "Which word is hidden? C O N C E N T R A T I O N", o: ["Concentration", "Contraception", "Concertation"], a: 0 },
         { q: "What does “perseverance” mean?", o: ["Persistence", "Indifference", "Haste", "Luck"], a: 0 },
         { q: "What is the opposite of “distraction”?", o: ["Focus", "Noise", "Delay", "Pressure"], a: 0 },
         { q: "Which word is hidden? R E P E T I T I O N", o: ["Repetition", "Petitionre", "Repetiiton"], a: 0 },
         { q: "What does “deadline” mean?", o: ["A due date", "A break", "A goal", "A schedule"], a: 0 },
         { q: "Which does not belong? analysis · synthesis · evaluation · copying", o: ["analysis", "synthesis", "evaluation", "copying"], a: 3 }]
      ];
      quiz(enSets[difficulty]);
      return;
    }
    quiz(sets[difficulty]);
  }

  function patternsGame() {
    const sets = [
      [{ q: "2 · 4 · 6 · ?", o: ["7", "8"], a: 1 },
       { q: "● ○ ● ○ ?", o: ["●", "○"], a: 0 },
       { q: "5 · 10 · 15 · ?", o: ["20", "25"], a: 0 },
       { q: "Α · Β · Γ · ?", o: ["Δ", "Ε"], a: 0 }],
      [{ q: "2 · 4 · 7 · 11 · ?", o: ["14", "16", "15"], a: 1 },
       { q: "● ○ ● ● ○ ● ● ● ?", o: ["○", "●", "◆"], a: 0 },
       { q: "3 · 6 · 12 · 24 · ?", o: ["36", "48", "30"], a: 1 },
       { q: "Α · Γ · Ε · Η · ?", o: ["Θ", "Κ", "Ι"], a: 2 },
       { q: "1 · 1 · 2 · 3 · 5 · ?", o: ["7", "8", "10"], a: 1 }],
      [{ q: "2 · 3 · 5 · 8 · 13 · ?", o: ["18", "21", "20", "24"], a: 1 },
       { q: "4 · 9 · 16 · 25 · ?", o: ["32", "36", "49", "30"], a: 1 },
       { q: "Α · Δ · Η · Μ · ?", o: ["Ρ", "Σ", "Π", "Τ"], a: 1 },
       { q: "7 · 14 · 13 · 26 · 25 · ?", o: ["50", "49", "52", "24"], a: 0 },
       { q: "1 · 4 · 9 · 16 · 25 · ?", o: ["30", "36", "49", "35"], a: 1 },
       { q: "●● ○ ●●● ○○ ●●●● ?", o: ["○○○", "●●●●●", "○○", "●"], a: 0 }]
    ];
    quiz(sets[difficulty]);
  }

  function stroopGame() {
    const colors = EN
      ? [["RED", "#ff6b5e"], ["GREEN", "#4ade80"], ["BLUE", "#60a5fa"], ["ORANGE", "#fb923c"], ["PURPLE", "#c084fc"]]
      : [["ΚΟΚΚΙΝΟ", "#ff6b5e"], ["ΠΡΑΣΙΝΟ", "#4ade80"], ["ΜΠΛΕ", "#60a5fa"],
         ["ΠΟΡΤΟΚΑΛΙ", "#fb923c"], ["ΜΩΒ", "#c084fc"]];
    const total = [6, 8, 12][difficulty];
    const pool = colors.slice(0, [3, 4, 5][difficulty]);
    let index = 0;
    let score = 0;
    let locked = false;
    function show() {
      if (index >= total) {
        finish(L("Έκανες " + score + " από " + total + " σωστά. Αυτό είναι καθαρή συγκέντρωση.",
          "You got " + score + " of " + total + " right. That is pure concentration."));
        return;
      }
      const word = pool[Math.floor(Math.random() * pool.length)];
      let ink = pool[Math.floor(Math.random() * pool.length)];
      if (ink === word) ink = pool[(pool.indexOf(word) + 1) % pool.length];
      locked = false;
      msg.textContent = L("Πάτα το χρώμα των γραμμάτων, όχι τη λέξη. (", "Tap the color of the letters, not the word. (") + (index + 1) + "/" + total + ")";
      play.innerHTML = "";
      const big = document.createElement("div");
      big.className = "break-stroop";
      big.style.color = ink[1];
      big.textContent = word[0];
      play.append(big);
      pool.forEach((color) => optionButton(color[0], () => {
        if (locked) return;
        locked = true;
        if (color === ink) score += 1;
        index += 1;
        show();
      }));
    }
    show();
  }

  function numbersGame() {
    const side = [3, 4, 5][difficulty];
    const total = side * side;
    let next = 1;
    const started = Date.now();
    msg.textContent = L("Πάτα τους αριθμούς από το 1 έως το " + total + ", με σειρά.", "Tap the numbers from 1 to " + total + ", in order.");
    const grid = document.createElement("div");
    grid.className = "break-grid";
    grid.style.gridTemplateColumns = "repeat(" + side + ", 1fr)";
    play.append(grid);
    const numbers = Array.from({ length: total }, (_, i) => i + 1)
      .sort(() => Math.random() - 0.5);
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
            finish(L("Τέλος σε " + Math.round((Date.now() - started) / 1000) +
              " δευτερόλεπτα στο " + DIFF_NAMES[difficulty].toLowerCase() + ". Μάτι και μυαλό ξύπνια.",
              "Done in " + Math.round((Date.now() - started) / 1000) +
              " seconds on " + DIFF_NAMES[difficulty].toLowerCase() + ". Eyes and mind awake."));
          } else {
            msg.textContent = L("Επόμενος αριθμός: ", "Next number: ") + next;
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
    row.className = "break-stones";
    play.append(row);
    const stones = [];
    for (let i = 0; i < 7; i += 1) {
      const stone = document.createElement("button");
      stone.type = "button";
      stone.className = "break-stone";
      stone.textContent = String(i + 1);
      stone.setAttribute("aria-label", L("Πέτρα ", "Stone ") + (i + 1));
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
            finish(L("Η καμάρα χτίστηκε στο " + DIFF_NAMES[difficulty].toLowerCase() + ". Μυαλό καθαρό.",
              "The arch is built on " + DIFF_NAMES[difficulty].toLowerCase() + ". Mind clear."));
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
      msg.textContent = L("Τώρα εσύ, γύρος " + round + " από " + rounds + ".",
        "Your turn, round " + round + " of " + rounds + ".");
    }
    function nextRound() {
      round += 1;
      sequence.push(Math.floor(Math.random() * 7));
      showSequence();
    }
    nextRound();
  }

  /* ---- Five new calm games (Καμάρες, Ήλιος & Φεγγάρι, Μονοπάτι,
     Τέσσερις Ομάδες, Τι τα συνδέει;) ---- */
  const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const REGION_COLORS = ["rgba(251,186,114,.06)","rgba(202,83,16,.45)","rgba(251,186,114,.30)","rgba(187,77,0,.30)","rgba(251,186,114,.16)","rgba(143,37,12,.65)","rgba(240,154,74,.38)","rgba(202,83,16,.22)"];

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
    // Solution: one per row/col, no two touching (incl. diagonally).
    let cols = null;
    (function place(row, used, acc) {
      if (cols) return;
      if (row === n) { cols = acc.slice(); return; }
      shuffle([...Array(n).keys()]).forEach((c) => {
        if (cols || used.has(c)) return;
        if (row > 0 && Math.abs(acc[row - 1] - c) <= 1) return;
        used.add(c); acc.push(c); place(row + 1, used, acc); acc.pop(); used.delete(c);
      });
    })(0, new Set(), []);
    // Regions grow out from each solution cell (multi-source BFS).
    const region = Array(n * n).fill(-1);
    const queue = shuffle(cols.map((c, r) => r * n + c));
    queue.forEach((cell, i) => { region[cell] = cols.indexOf(cell % n); });
    // region id = row of its solution cell
    cols.forEach((c, r) => { region[r * n + c] = r; });
    while (queue.length) {
      const cell = queue.shift();
      const r = Math.floor(cell / n), c = cell % n;
      shuffle([[1,0],[-1,0],[0,1],[0,-1]]).forEach(([dr, dc]) => {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nc < 0 || nr >= n || nc >= n) return;
        const idx = nr * n + nc;
        if (region[idx] === -1) { region[idx] = region[cell]; queue.push(idx); }
      });
    }
    const state = Array(n * n).fill(0); // 0 empty, 1 arch, 2 x
    msg.textContent = L("Βάλε μία καμάρα σε κάθε σειρά, στήλη και χρωματιστή περιοχή. Καμία να μην αγγίζει άλλη. Πάτα ξανά για ×.",
      "Place one arch in every row, column and colored region. No two may touch. Tap again for ×.");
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
      cell.style.background = REGION_COLORS[region[i] % REGION_COLORS.length];
      cell.setAttribute("aria-label", L("Κελί ", "Cell ") + (i + 1));
      cell.addEventListener("click", () => {
        state[i] = (state[i] + 1) % 3;
        cell.textContent = state[i] === 1 ? "∩" : state[i] === 2 ? "×" : "";
        cell.classList.toggle("has-arch", state[i] === 1);
        if (check()) finish(L("Μία καμάρα τη φορά. Ξεκίνα το επόμενο στάδιο;",
          "One arch at a time. Start the next stage?"));
      });
      grid.append(cell); cells.push(cell);
    }
    toolRow([
      [L("Υπόδειξη", "Hint"), () => {
        const missing = cols.map((c, r) => r * n + c).filter((i) => state[i] !== 1);
        if (!missing.length) return;
        const i = missing[Math.floor(Math.random() * missing.length)];
        state[i] = 1; cells[i].textContent = "∩"; cells[i].classList.add("has-arch", "hinted");
        if (check()) finish(L("Μία καμάρα τη φορά. Ξεκίνα το επόμενο στάδιο;", "One arch at a time. Start the next stage?"));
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
          ? L("Κάποιες καμάρες συγκρούονται — δες τις κόκκινες.", "Some arches clash — see the red ones.")
          : L("Καλά πας: " + placed.length + " από " + n + " καμάρες, χωρίς συγκρούσεις.",
              "Good progress: " + placed.length + " of " + n + " arches, no clashes.");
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
    msg.textContent = L("Γέμισε με ήλιο και φεγγάρι: ίσος αριθμός σε κάθε σειρά και στήλη, ποτέ τρία ίδια στη σειρά. = ίδια, × διαφορετικά.",
      "Fill with sun and moon: equal numbers in every row and column, never three alike in a row. = same, × different.");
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
          ? L("Κάτι δεν ισορροπεί — δες τα κόκκινα κελιά.", "Something is unbalanced — see the red cells.")
          : L("Καλά πας: " + filled + " από " + (n * n) + " κελιά.", "Good progress: " + filled + " of " + (n * n) + " cells.");
      }]
    ]);
  }

  function pathGame() {
    const PATHS = {
      4: [[10,11,15,14,13,12,8,9,5,4,0,1,2,6,7,3],[12,8,4,0,1,5,9,13,14,15,11,10,6,7,3,2],[12,8,4,0,1,5,9,13,14,15,11,10,6,2,3,7]],
      5: [[22,23,24,19,18,17,12,13,14,9,4,3,8,7,2,1,0,5,6,11,10,15,20,21,16],[12,17,22,21,20,15,16,11,10,5,0,1,6,7,2,3,4,9,8,13,14,19,18,23,24],[22,21,20,15,10,5,0,1,2,3,4,9,8,7,6,11,16,17,12,13,14,19,18,23,24]],
      6: [[14,8,2,3,9,15,16,10,4,5,11,17,23,29,35,34,33,32,31,30,24,25,26,27,28,22,21,20,19,18,12,13,7,6,0,1],[11,5,4,3,2,1,0,6,7,8,9,10,16,17,23,22,21,15,14,20,26,27,28,29,35,34,33,32,31,30,24,25,19,18,12,13],[19,18,24,30,31,25,26,32,33,27,21,20,14,13,12,6,0,1,7,8,2,3,4,5,11,10,9,15,16,17,23,22,28,29,35,34]]
    };
    const n = [4, 5, 6][difficulty];
    let path = PATHS[n][Math.floor(Math.random() * PATHS[n].length)].slice();
    // Random rotation/reflection for variety.
    const t = Math.floor(Math.random() * 4);
    const reflect = Math.random() < 0.5;
    path = path.map((i) => {
      let r = Math.floor(i / n), c = i % n;
      for (let k = 0; k < t; k += 1) { const nr = c, nc = n - 1 - r; r = nr; c = nc; }
      if (reflect) c = n - 1 - c;
      return r * n + c;
    });
    if (Math.random() < 0.5) path.reverse();
    const total = n * n;
    const checkpointAt = {};
    const marks = [0, Math.floor(total / 3), Math.floor(2 * total / 3), total - 1];
    marks.forEach((pos, k) => { checkpointAt[path[pos]] = k + 1; });
    let visited = [path[0]];
    let nextMark = 2;
    msg.textContent = L("Ξεκίνα από το 1. Πάτα γειτονικά κελιά, πέρασε από κάθε κελί μία φορά και φτάσε στα σημεία με σειρά.",
      "Start at 1. Tap neighbouring cells, visit every cell once, and reach the points in order.");
    const grid = boardGrid(n, "break-board--path");
    const cells = [];
    function paint() {
      cells.forEach((cell, i) => {
        const at = visited.indexOf(i);
        cell.classList.toggle("on-path", at >= 0);
        cell.classList.toggle("path-head", at === visited.length - 1);
        cell.textContent = checkpointAt[i] ? String(checkpointAt[i]) : (at >= 0 ? "·" : "");
      });
    }
    for (let i = 0; i < total; i += 1) {
      const cell = document.createElement("button");
      cell.type = "button"; cell.className = "break-bcell";
      cell.addEventListener("click", () => {
        const head = visited[visited.length - 1];
        if (i === head && visited.length > 1) { // tap head = undo
          const removed = visited.pop();
          if (checkpointAt[removed] && checkpointAt[removed] === nextMark - 1 && checkpointAt[removed] > 1) nextMark -= 1;
          paint(); return;
        }
        if (visited.includes(i)) return;
        const dr = Math.abs(Math.floor(i / n) - Math.floor(head / n));
        const dc = Math.abs((i % n) - (head % n));
        if (dr + dc !== 1) return;
        if (checkpointAt[i] && checkpointAt[i] !== nextMark) return;
        visited.push(i);
        if (checkpointAt[i] === nextMark) nextMark += 1;
        paint();
        if (visited.length === total) finish(L("Έφτασες στο τέλος του μονοπατιού. Μία διαδρομή, χωρίς πισωγυρίσματα.",
          "You reached the end of the path. One route, no turning back."));
      });
      grid.append(cell); cells.push(cell);
    }
    paint();
    toolRow([
      [L("Υπόδειξη", "Hint"), () => {
        const onSolution = visited.every((cell, k) => path[k] === cell);
        if (!onSolution) {
          msg.textContent = L("Η διαδρομή σου ξέφυγε — γύρνα λίγα βήματα πίσω.", "Your route drifted — undo a few steps.");
          return;
        }
        const nextCell = path[visited.length];
        if (nextCell === undefined) return;
        cells[nextCell].classList.add("hint-pulse");
        setTimeout(() => cells[nextCell].classList.remove("hint-pulse"), 1400);
      }],
      [L("Πίσω ένα βήμα", "Undo step"), () => cells[visited[visited.length - 1]].click()],
      [L("Από την αρχή", "Restart"), () => { visited = [path[0]]; nextMark = 2; paint(); }]
    ]);
  }

  function groupsGame() {
    const DATA = EN ? [
      [ { g: [["Fruits", ["Apple", "Pear", "Grape", "Peach"]], ["Colors", ["Green", "Orange", "Purple", "Pink"]], ["Animals", ["Cat", "Dog", "Fox", "Bear"]]] },
        { g: [["School things", ["Book", "Pencil", "Notebook", "Ruler"]], ["Drinks", ["Water", "Tea", "Coffee", "Juice"]], ["Weather", ["Rain", "Snow", "Wind", "Sun"]]] } ],
      [ { g: [["Things with pages", ["Book", "Magazine", "Notebook", "Diary"]], ["You can break them", ["Promise", "Record", "Silence", "Habit"]], ["Study verbs", ["Review", "Memorize", "Underline", "Summarize"]]] },
        { g: [["Can follow 'book'", ["Shelf", "Mark", "Store", "Club"]], ["Parts of a day", ["Morning", "Noon", "Evening", "Night"]], ["Calm feelings", ["Peace", "Relief", "Ease", "Comfort"]]] } ],
      [ { g: [["Things you keep", ["Promise", "Diary", "Secret", "Score"]], ["Can be deep", ["Breath", "Focus", "Sleep", "Thought"]], ["Break activities", ["Walk", "Stretch", "Tea", "Music"]]] },
        { g: [["Abstract nouns", ["Patience", "Courage", "Honesty", "Freedom"]], ["You can lose them", ["Time", "Keys", "Focus", "Temper"]], ["Exam words", ["Question", "Answer", "Grade", "Deadline"]]] } ]
    ] : [
      [ { g: [["Φρούτα", ["Μήλο", "Αχλάδι", "Σταφύλι", "Ροδάκινο"]], ["Χρώματα", ["Πράσινο", "Πορτοκαλί", "Μωβ", "Ροζ"]], ["Ζώα", ["Γάτα", "Σκύλος", "Αλεπού", "Αρκούδα"]]] },
        { g: [["Σχολικά", ["Βιβλίο", "Μολύβι", "Τετράδιο", "Χάρακας"]], ["Ποτά", ["Νερό", "Τσάι", "Καφές", "Χυμός"]], ["Καιρός", ["Βροχή", "Χιόνι", "Άνεμος", "Ήλιος"]]] } ],
      [ { g: [["Έχουν σελίδες", ["Βιβλίο", "Περιοδικό", "Τετράδιο", "Ημερολόγιο"]], ["Σπάνε", ["Υπόσχεση", "Ρεκόρ", "Σιωπή", "Συνήθεια"]], ["Ρήματα μελέτης", ["Επαναλαμβάνω", "Απομνημονεύω", "Υπογραμμίζω", "Συνοψίζω"]]] },
        { g: [["Μέρη της μέρας", ["Πρωί", "Μεσημέρι", "Βράδυ", "Νύχτα"]], ["Ήρεμα συναισθήματα", ["Γαλήνη", "Ανακούφιση", "Άνεση", "Παρηγοριά"]], ["Στο γραφείο", ["Λάμπα", "Καρέκλα", "Σημειώσεις", "Ρολόι"]]] } ],
      [ { g: [["Κρατάς", ["Υπόσχεση", "Ημερολόγιο", "Μυστικό", "Σκορ"]], ["Μπορεί να είναι βαθιά", ["Ανάσα", "Συγκέντρωση", "Ύπνος", "Σκέψη"]], ["Στο διάλειμμα", ["Περπάτημα", "Τέντωμα", "Τσάι", "Μουσική"]]] },
        { g: [["Αφηρημένες έννοιες", ["Υπομονή", "Θάρρος", "Ειλικρίνεια", "Ελευθερία"]], ["Μπορείς να τα χάσεις", ["Χρόνος", "Κλειδιά", "Συγκέντρωση", "Ψυχραιμία"]], ["Εξετάσεις", ["Ερώτηση", "Απάντηση", "Βαθμός", "Προθεσμία"]]] } ]
    ];

    // Extra puzzle bank (rich levels).
    const EXTRA_G = EN ? [
      [{ g: [["In the sky", ["Sun", "Moon", "Star", "Cloud"]], ["Furniture", ["Table", "Chair", "Bed", "Sofa"]], ["Instruments", ["Piano", "Guitar", "Violin", "Drums"]]] },
       { g: [["Seasons", ["Spring", "Summer", "Autumn", "Winter"]], ["Directions", ["North", "South", "East", "West"]], ["Shapes", ["Circle", "Square", "Triangle", "Oval"]]] }],
      [{ g: [["You can open them", ["Book", "Door", "Window", "Mind"]], ["Study places", ["Library", "Desk", "Classroom", "Café"]], ["Feelings", ["Joy", "Calm", "Pride", "Hope"]]] },
       { g: [["Can be silent", ["Room", "Night", "Phone", "Library"]], ["Break drinks", ["Tea", "Water", "Juice", "Coffee"]], ["Exam verbs", ["Answer", "Revise", "Pass", "Prepare"]]] }],
      [{ g: [["Things that grow", ["Plant", "Habit", "Skill", "Confidence"]], ["You can set them", ["Goal", "Timer", "Table", "Alarm"]], ["Abstract", ["Focus", "Patience", "Courage", "Calm"]]] },
       { g: [["Can be broken", ["Silence", "Promise", "Record", "Habit"]], ["You can keep them", ["Diary", "Secret", "Score", "Promise"]], ["Deep things", ["Breath", "Sleep", "Thought", "Focus"]]] }]
    ] : [
      [{ g: [["Στον ουρανό", ["Ήλιος", "Φεγγάρι", "Αστέρι", "Σύννεφο"]], ["Έπιπλα", ["Τραπέζι", "Καρέκλα", "Κρεβάτι", "Καναπές"]], ["Όργανα", ["Πιάνο", "Κιθάρα", "Βιολί", "Τύμπανα"]]] },
       { g: [["Εποχές", ["Άνοιξη", "Καλοκαίρι", "Φθινόπωρο", "Χειμώνας"]], ["Κατευθύνσεις", ["Βορράς", "Νότος", "Ανατολή", "Δύση"]], ["Σχήματα", ["Κύκλος", "Τετράγωνο", "Τρίγωνο", "Οβάλ"]]] }],
      [{ g: [["Ανοίγουν", ["Βιβλίο", "Πόρτα", "Παράθυρο", "Μυαλό"]], ["Μέρη μελέτης", ["Βιβλιοθήκη", "Γραφείο", "Τάξη", "Καφέ"]], ["Συναισθήματα", ["Χαρά", "Γαλήνη", "Υπερηφάνεια", "Ελπίδα"]]] },
       { g: [["Μπορεί να είναι σιωπηλά", ["Δωμάτιο", "Νύχτα", "Κινητό", "Βιβλιοθήκη"]], ["Ποτά διαλείμματος", ["Τσάι", "Νερό", "Χυμός", "Καφές"]], ["Ρήματα εξετάσεων", ["Απαντώ", "Επαναλαμβάνω", "Περνώ", "Προετοιμάζομαι"]]] }],
      [{ g: [["Μεγαλώνουν", ["Φυτό", "Συνήθεια", "Δεξιότητα", "Αυτοπεποίθηση"]], ["Τα βάζεις/ορίζεις", ["Στόχος", "Χρονόμετρο", "Τραπέζι", "Ξυπνητήρι"]], ["Αφηρημένα", ["Συγκέντρωση", "Υπομονή", "Θάρρος", "Γαλήνη"]]] },
       { g: [["Σπάνε", ["Σιωπή", "Υπόσχεση", "Ρεκόρ", "Συνήθεια"]], ["Κρατάς", ["Ημερολόγιο", "Μυστικό", "Σκορ", "Υπόσχεση"]], ["Βαθιά", ["Ανάσα", "Ύπνος", "Σκέψη", "Συγκέντρωση"]]] }]
    ];
    EXTRA_G.forEach((list, d) => DATA[d].push(...list));
    const puzzle = DATA[difficulty][Math.floor(Math.random() * DATA[difficulty].length)];
    let remaining = shuffle(puzzle.g.flatMap(([theme, words], gi) => words.map((w) => ({ w, gi, theme }))));
    const selected = new Set();
    let mistakes = 0;
    msg.textContent = L("Διάλεξε 4 λέξεις με κοινό θέμα. Τρεις ομάδες συνολικά.",
      "Pick 4 words that share a theme. Three groups in total.");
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
        });
        grid.append(b);
      });
    }
    render();
    toolRow([[L("Ανακάτεμα", "Shuffle"), () => { remaining = shuffle(remaining); render(); }],
    [L("Έλεγχος ομάδας", "Check group"), () => {
      if (selected.size !== 4) {
        msg.textContent = L("Διάλεξε πρώτα 4 λέξεις.", "Pick 4 words first.");
        return;
      }
      const items = [...selected];
      if (items.every((i) => i.gi === items[0].gi)) {
        const done = document.createElement("div");
        done.className = "break-solved-row";
        done.textContent = items[0].theme + ": " + items.map((i) => i.w).join(" · ");
        solvedBox.append(done);
        remaining = remaining.filter((i) => !selected.has(i));
        selected.clear();
        render();
        if (!remaining.length) finish(L("Όλες οι ομάδες βρέθηκαν. Τώρα ομαδοποίησε τις προτεραιότητές σου.",
          "All groups found. Now group your priorities."));
        else msg.textContent = L("Σωστά! Συνέχισε με την επόμενη ομάδα.", "Correct! On to the next group.");
      } else {
        mistakes += 1;
        const counts = {};
        items.forEach((i) => { counts[i.gi] = (counts[i.gi] || 0) + 1; });
        const oneAway = Object.values(counts).includes(3);
        msg.textContent = oneAway
          ? L("Σχεδόν! Τρεις από τις τέσσερις ταιριάζουν.", "So close! Three of the four belong together.")
          : mistakes >= 3
          ? L("Μικρή βοήθεια: ένα θέμα είναι «" + puzzle.g[remaining[0].gi][0] + "».",
              "A little help: one theme is “" + puzzle.g[remaining[0].gi][0] + "”.")
          : L("Όχι ακριβώς. Δοκίμασε άλλη τετράδα, χωρίς βιασύνη.", "Not quite. Try another four, no rush.");
      }
    }]]);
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
    const puzzle = DATA[difficulty][Math.floor(Math.random() * DATA[difficulty].length)];
    let shown = 1;
    const wrong = new Set();
    function render() {
      msg.textContent = L("Τι τα συνδέει;", "What connects them?");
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
      shuffle(puzzle.o.slice()).forEach((label) => {
        if (wrong.has(label)) return;
        optionButton(label, () => {
          if (label === puzzle.a) {
            const stars = "★★★★★".slice(0, Math.max(1, 6 - shown));
            finish(stars + " " + L("Το βρήκες με " + shown + (shown === 1 ? " στοιχείο." : " στοιχεία."),
              "You found it with " + shown + (shown === 1 ? " clue." : " clues.")));
          } else {
            wrong.add(label);
            if (shown < puzzle.clues.length) shown += 1;
            render();
          }
        });
      });
      if (shown < puzzle.clues.length) {
        toolRow([[L("Επόμενο στοιχείο", "Next clue"), () => { shown += 1; render(); }]]);
      }
    }
    render();
  }

})();
