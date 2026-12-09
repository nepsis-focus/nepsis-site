/* «Το Διάλειμμα» — five calm mini-games with three difficulty levels.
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

  const DIFF_NAMES = ["Εύκολο", "Μεσαίο", "Δύσκολο"];
  let difficulty = 1;
  try {
    const saved = Number(localStorage.getItem("nepsis-break-difficulty"));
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

  const games = [
    ["Μνήμη Καμάρας", "Θυμήσου τη σειρά που φωτίζεται", memoryGame],
    ["Λέξεις", "Αναγραμματισμοί και σημασίες", wordsGame],
    ["Χρώματα", "Πάτα το χρώμα, όχι τη λέξη", stroopGame],
    ["Κυνήγι Αριθμών", "Βρες τους αριθμούς με σειρά", numbersGame],
    ["Μοτίβα", "Βρες τι ακολουθεί στη σειρά", patternsGame]
  ];

  games.forEach((game, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "break-card";
    const num = document.createElement("span");
    num.className = "break-num";
    num.textContent = String(index + 1);
    const text = document.createElement("span");
    const name = document.createElement("b");
    name.textContent = game[0];
    const hint = document.createElement("small");
    hint.textContent = game[1];
    text.append(name, hint);
    const go = document.createElement("span");
    go.className = "break-go";
    go.setAttribute("aria-hidden", "true");
    go.textContent = "›";
    card.append(num, text, go);
    card.addEventListener("click", () => openGame(game));
    menu.append(card);
  });

  function openGame(game) {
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
    stage.hidden = true;
    home.hidden = false;
  });

  function finish(text) {
    play.innerHTML = "";
    msg.textContent = text;
    end.innerHTML = "";
    const heading = document.createElement("div");
    heading.className = "break-end-title";
    heading.textContent = "Τέλος διαλείμματος. Επόμενο βήμα;";
    const row = document.createElement("div");
    row.className = "break-next";
    [["Επόμενο χρονόμετρο", "practice.html", true],
     ["AI Coach", "coach.html", false],
     ["Βιβλιοθήκη", "library.html", false]].forEach(([label, href, primary]) => {
      const a = document.createElement("a");
      a.className = "break-pill" + (primary ? " break-pill--primary" : "");
      a.href = href;
      a.textContent = label;
      row.append(a);
    });
    const again = document.createElement("button");
    again.type = "button";
    again.className = "break-pill";
    again.textContent = "Ξανά το ίδιο παιχνίδι";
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
    function show() {
      if (index >= questions.length) {
        finish("Έκανες " + score + " από " + questions.length + " σωστά στο " +
          DIFF_NAMES[difficulty].toLowerCase() + ". Μυαλό ζεστό, πίσω στη δουλειά.");
        return;
      }
      msg.textContent = questions[index].q;
      play.innerHTML = "";
      questions[index].o.forEach((label, j) => optionButton(label, () => {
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
       { q: "Ποια λέξη κρύβεται; Ρ Ω Θ Μ Υ Σ", o: ["Ρυθμός", "Θρύμος", "Μύρθος"], a: 0 }],
      [{ q: "Ποια λέξη κρύβεται; Ν Ω Σ Υ Γ Κ Ε Τ Ρ Σ Η", o: ["Συγκέντρωση", "Συγκρότηση", "Συνεκρότηση"], a: 0 },
       { q: "Τι σημαίνει “perseverance”;", o: ["Επιμονή", "Αδιαφορία", "Βιασύνη", "Τύχη"], a: 0 },
       { q: "Ποια είναι αντίθετη του “distraction”;", o: ["Focus", "Noise", "Delay", "Pressure"], a: 0 },
       { q: "Ποια λέξη κρύβεται; Π Ε Α Ν Α Λ Η Ψ Η", o: ["Επανάληψη", "Αναπέληψη", "Επαλήνηψη"], a: 0 },
       { q: "Τι σημαίνει “deadline”;", o: ["Προθεσμία", "Διάλειμμα", "Στόχος", "Πρόγραμμα"], a: 0 },
       { q: "Ποια δεν ταιριάζει; ανάλυση · σύνθεση · αξιολόγηση · αντιγραφή", o: ["ανάλυση", "σύνθεση", "αξιολόγηση", "αντιγραφή"], a: 3 }]
    ];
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
       { q: "Α · Γ · Ε · Η · ?", o: ["Θ", "Κ", "Ι"], a: 1 },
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
    const colors = [["ΚΟΚΚΙΝΟ", "#c0392b"], ["ΠΡΑΣΙΝΟ", "#2e7d4f"], ["ΜΠΛΕ", "#2764a5"],
                    ["ΠΟΡΤΟΚΑΛΙ", "#d96c2c"], ["ΜΩΒ", "#7d4fa5"]];
    const total = [6, 8, 12][difficulty];
    const pool = colors.slice(0, [3, 4, 5][difficulty]);
    let index = 0;
    let score = 0;
    function show() {
      if (index >= total) {
        finish("Έκανες " + score + " από " + total + " σωστά. Αυτό είναι καθαρή συγκέντρωση.");
        return;
      }
      const word = pool[Math.floor(Math.random() * pool.length)];
      let ink = pool[Math.floor(Math.random() * pool.length)];
      if (ink === word) ink = pool[(pool.indexOf(word) + 1) % pool.length];
      msg.textContent = "Πάτα το χρώμα των γραμμάτων, όχι τη λέξη. (" + (index + 1) + "/" + total + ")";
      play.innerHTML = "";
      const big = document.createElement("div");
      big.className = "break-stroop";
      big.style.color = ink[1];
      big.textContent = word[0];
      play.append(big);
      pool.forEach((color) => optionButton(color[0], () => {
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
    msg.textContent = "Πάτα τους αριθμούς από το 1 έως το " + total + ", με σειρά.";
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
            finish("Τέλος σε " + Math.round((Date.now() - started) / 1000) +
              " δευτερόλεπτα στο " + DIFF_NAMES[difficulty].toLowerCase() + ". Μάτι και μυαλό ξύπνια.");
          } else {
            msg.textContent = "Επόμενος αριθμός: " + next;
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
      stone.setAttribute("aria-label", "Πέτρα " + (i + 1));
      stone.addEventListener("click", async () => {
        if (!accepting) return;
        light(i);
        input.push(i);
        if (input[input.length - 1] !== sequence[input.length - 1]) {
          accepting = false;
          msg.textContent = "Κανένα πρόβλημα, δες τη σειρά ξανά.";
          await wait(750);
          showSequence();
        } else if (input.length === sequence.length) {
          accepting = false;
          if (round >= rounds) {
            finish("Η καμάρα χτίστηκε στο " + DIFF_NAMES[difficulty].toLowerCase() + ". Μυαλό καθαρό.");
          } else {
            msg.textContent = "Ωραία, μια πέτρα ακόμα.";
            await wait(650);
            nextRound();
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
      msg.textContent = "Κοίτα τη σειρά…";
      await wait(450);
      for (const i of sequence) {
        light(i);
        await wait(speed);
      }
      input = [];
      accepting = true;
      msg.textContent = "Τώρα εσύ, γύρος " + round + " από " + rounds + ".";
    }
    function nextRound() {
      round += 1;
      sequence.push(Math.floor(Math.random() * 7));
      showSequence();
    }
    nextRound();
  }
})();
