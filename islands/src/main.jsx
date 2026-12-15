import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import CoachPage from "./CoachPage.jsx";
import DiaryPage from "./DiaryPage.jsx";
import StaticPage from "./StaticPage.jsx";
import StudentsPage from "./StudentsPage.jsx";
import Dial from "./Dial.jsx";
import BottomNavBar from "./components/ui/BottomNavBar.jsx";
import TrueFocus from "./reactbits/TrueFocus.jsx";
import BlurText from "./reactbits/BlurText.jsx";
import CountUp from "./reactbits/CountUp.jsx";
import SpotlightCard from "./reactbits/SpotlightCard.jsx";
import MagicBento from "./reactbits/MagicBento.jsx";
import ScrollStack, { ScrollStackItem } from "./reactbits/ScrollStack.jsx";
import AnimatedList from "./reactbits/AnimatedList.jsx";
import Stepper, { Step } from "./reactbits/Stepper.jsx";
import SoftAurora from "./reactbits/SoftAurora.jsx";

/* Nepsis React islands.
   These enhance the existing static pages; they never own timer, auth or
   progress state. Homepage reads the same localStorage progress record the
   page already uses (guest, or the signed-in account via the page's own
   Supabase client). Practice mirrors the existing stage cards' DOM and
   drives them through their existing buttons. */

const STAGES = [
  { min: 5, el: "Ξεκίνημα", en: "Start" },
  { min: 10, el: "Ζέσταμα", en: "Warm-up" },
  { min: 25, el: "Ρυθμός", en: "Rhythm" },
  { min: 45, el: "Βάθος", en: "Depth" },
  { min: 60, el: "Ροή", en: "Flow" },
];

function useLanguage() {
  const [lang, setLang] = useState(() =>
    document.documentElement.lang === "el" ? "el" : "en"
  );
  useEffect(() => {
    const sync = () =>
      setLang(document.documentElement.lang === "el" ? "el" : "en");
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"],
    });
    return () => observer.disconnect();
  }, []);
  return lang;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () =>
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    if (query.addEventListener) query.addEventListener("change", sync);
    return () => {
      if (query.removeEventListener) query.removeEventListener("change", sync);
    };
  }, []);
  return reduced;
}

/* Magic UI-style Number Ticker, reimplemented for Nepsis tokens. */
function NumberTicker({ value, suffix = "" }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const frame = useRef(0);
  useEffect(() => {
    if (reduced) {
      setShown(value);
      return undefined;
    }
    const started = performance.now();
    const duration = 900;
    const step = (now) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(value * eased));
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame.current);
  }, [value, reduced]);
  return (
    <span className="np-island-ticker">
      {shown}
      {suffix}
    </span>
  );
}

function dateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function readProgress(userId) {
  try {
    const key = userId
      ? "nepsis-progress:user:" + userId
      : "nepsis-progress:guest";
    const parsed = JSON.parse(localStorage.getItem(key) || "null");
    return parsed && parsed.days ? parsed.days : {};
  } catch (error) {
    return {};
  }
}

function summarize(days) {
  const minutesOn = (key) =>
    Array.isArray(days[key])
      ? days[key].reduce((sum, value) => sum + (Number(value) || 0), 0)
      : 0;
  const today = minutesOn(dateKey(new Date()));
  let streak = 0;
  const cursor = new Date();
  if (minutesOn(dateKey(cursor)) === 0) cursor.setDate(cursor.getDate() - 1);
  while (minutesOn(dateKey(cursor)) > 0) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  const next =
    STAGES.find((stage) => stage.min > today) || STAGES[STAGES.length - 1];
  const week = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date();
    day.setDate(day.getDate() - offset);
    week.push({ date: day, minutes: minutesOn(dateKey(day)) });
  }
  const weekTotal = week.reduce((sum, day) => sum + day.minutes, 0);
  return { today, streak, next, week, weekTotal };
}

function HomeIsland() {
  const lang = useLanguage();
  const [summary, setSummary] = useState(() => summarize(readProgress(null)));
  const userId = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      if (!cancelled) setSummary(summarize(readProgress(userId.current)));
    };
    // Follow the page's own identity: guest record until the page's Supabase
    // client reports a signed-in account, then that account's record only.
    const client = window.nepsisSupabaseClient;
    if (client && client.auth && client.auth.getSession) {
      client.auth
        .getSession()
        .then(({ data }) => {
          userId.current =
            data && data.session && data.session.user
              ? data.session.user.id
              : null;
          refresh();
        })
        .catch(() => {});
      if (client.auth.onAuthStateChange) {
        client.auth.onAuthStateChange((event, session) => {
          if (event === "SIGNED_OUT") userId.current = null;
          else if (session && session.user) userId.current = session.user.id;
          refresh();
        });
      }
    }
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const t =
    lang === "el"
      ? {
          eyebrow: "Η ΜΕΡΑ ΣΟΥ ΣΤΟ NEPSIS",
          title:
            summary.today > 0
              ? "Σήμερα επέστρεψες στη συγκέντρωση."
              : "Η σημερινή σου συνεδρία σε περιμένει.",
          today: "λεπτά σήμερα",
          streak: summary.streak === 1 ? "μέρα στη σειρά" : "μέρες στη σειρά",
          next: "επόμενο στάδιο",
          goal: "από τον στόχο των 60 λεπτών",
          cta: "Ξεκίνα το στάδιο",
          week: "λεπτά τις τελευταίες 7 μέρες",
          weekEmpty: "Η εβδομάδα σου ξεκινά με την πρώτη συνεδρία.",
        }
      : {
          eyebrow: "YOUR DAY ON NEPSIS",
          title:
            summary.today > 0
              ? "You returned to focus today."
              : "Today's session is waiting for you.",
          today: "minutes today",
          streak: summary.streak === 1 ? "day in a row" : "days in a row",
          next: "next stage",
          goal: "of the 60-minute goal",
          cta: "Start this stage",
          week: "minutes in the last 7 days",
          weekEmpty: "Your week starts with the first session.",
        };
  const goalPercent = Math.min(100, Math.round((summary.today / 60) * 100));

  return (
    <section
      className="np-island np-island-home np:flex np:flex-col np:gap-5"
      aria-label={t.eyebrow}
    >
      <div className="np-island-blur-fade">
        <span className="np-island-eyebrow">{t.eyebrow}</span>
        <h2 className="np-island-title">{t.title}</h2>
      </div>
      <div className="np-island-stats np:grid np:gap-4">
        <div className="np-island-stat np-island-blur-fade" style={{ animationDelay: "80ms" }}>
          <CountUp to={summary.today} duration={1.6} />
          <span>{t.today}</span>
        </div>
        <div className="np-island-stat np-island-blur-fade" style={{ animationDelay: "160ms" }}>
          <CountUp to={summary.streak} duration={1.6} />
          <span>{t.streak}</span>
        </div>
        <div className="np-island-stat np-island-blur-fade" style={{ animationDelay: "240ms" }}>
          <CountUp to={summary.next.min} duration={1.6} suffix="′" />
          <span>
            {t.next} · {summary.next[lang]}
          </span>
        </div>
      </div>
      <div className="np-island-week np-island-blur-fade" style={{ animationDelay: "280ms" }}>
        <div className="np-island-week-head">
          <CountUp to={summary.weekTotal} duration={1.6} />
          <span>{t.week}</span>
        </div>
        <div>
          <div className="np-island-week-bars" aria-hidden="true">
            {summary.week.map((day, index) => (
              <span key={index} className="np-island-week-col">
                <span
                  className="np-island-week-bar"
                  style={{
                    height:
                      Math.max(
                        6,
                        Math.round(
                          (day.minutes /
                            Math.max(1, ...summary.week.map((d) => d.minutes))) *
                            100
                        )
                      ) + "%",
                  }}
                />
                <span className="np-island-week-day">
                  {day.date.toLocaleDateString(lang === "el" ? "el-GR" : "en-GB", {
                    weekday: "narrow",
                  })}
                </span>
              </span>
            ))}
          </div>
          {summary.weekTotal === 0 ? (
            <p className="np-island-note">{t.weekEmpty}</p>
          ) : null}
        </div>
      </div>
      <div
        className="np-island-goal np-island-blur-fade"
        style={{ animationDelay: "320ms" }}
      >
        <div
          className="np-island-goal-track"
          role="progressbar"
          aria-valuemin="0"
          aria-valuemax="60"
          aria-valuenow={Math.min(60, summary.today)}
          aria-label={t.goal}
        >
          <span style={{ width: goalPercent + "%" }} />
        </div>
        <a
          className="np-island-cta"
          href={"practice.html#stage-" + summary.next.min}
        >
          {t.cta} {summary.next.min}′ →
        </a>
      </div>
    </section>
  );
}

/* Odometer digits: each character rolls vertically when it changes. */
function Odometer({ text }) {
  return (
    <span className="np-island-odometer" aria-hidden="true">
      {text.split("").map((char, index) =>
        /\d/.test(char) ? (
          <span className="np-island-digit" key={index}>
            <span
              className="np-island-digit-strip"
              style={{ transform: "translateY(-" + Number(char) * 10 + "%)" }}
            >
              {"0123456789".split("").map((digit) => (
                <span key={digit}>{digit}</span>
              ))}
            </span>
          </span>
        ) : (
          <span className="np-island-colon" key={index}>
            {char}
          </span>
        )
      )}
    </span>
  );
}

const RING_C = 2 * Math.PI * 66;

function readPracticeState() {
  const cards = Array.from(
    document.querySelectorAll("#stageGrid .stage[id^='stage-']")
  );
  if (!cards.length) return null;
  const card =
    cards.find((item) => item.classList.contains("is-running")) ||
    cards.find((item) => item.classList.contains("is-selected")) ||
    cards[0];
  const minutes = Number(card.id.slice("stage-".length)) || 5;
  const timeNode = card.querySelector("[data-time]");
  const progNode = card.querySelector(".prog");
  const startNode = card.querySelector("[data-start]");
  let fraction = 1;
  if (progNode) {
    const offset = parseFloat(
      progNode.style.strokeDashoffset ||
        progNode.getAttribute("stroke-dashoffset") ||
        "0"
    );
    if (Number.isFinite(offset)) fraction = 1 - offset / RING_C;
  }
  return {
    minutes,
    time: timeNode ? timeNode.textContent.trim() : minutes + ":00",
    fraction: Math.max(0, Math.min(1, fraction)),
    running: card.classList.contains("is-running"),
    startLabel: startNode ? startNode.textContent.trim() : "",
    available: cards.map(
      (item) => Number(item.id.slice("stage-".length)) || 0
    ),
  };
}

function PracticeIsland() {
  const lang = useLanguage();
  const [state, setState] = useState(() => readPracticeState());

  useEffect(() => {
    const grid = document.getElementById("stageGrid");
    if (!grid) return undefined;
    const refresh = () =>
      setState((previous) => {
        const next = readPracticeState();
        return JSON.stringify(previous) === JSON.stringify(next)
          ? previous
          : next;
      });
    const observer = new MutationObserver(refresh);
    observer.observe(grid, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style"],
      characterData: true,
    });
    const interval = window.setInterval(refresh, 500);
    refresh();
    return () => {
      observer.disconnect();
      window.clearInterval(interval);
    };
  }, []);

  if (!state) return null;
  const stage =
    STAGES.find((item) => item.min === state.minutes) || STAGES[0];
  const t =
    lang === "el"
      ? {
          eyebrow: "ΤΟ ΣΤΑΔΙΟ ΣΟΥ",
          choose: "Διάλεξε διάρκεια",
          running: "Η συνεδρία τρέχει. Μείνε σε αυτό που κάνεις.",
          idle: "Διάλεξε στάδιο και πάτα έναρξη όταν είσαι έτοιμος ή έτοιμη.",
          done: "της συνεδρίας ολοκληρώθηκε",
          minutes: "λεπτά",
        }
      : {
          eyebrow: "YOUR STAGE",
          choose: "Choose a duration",
          running: "Your session is running. Stay with what you are doing.",
          idle: "Pick a stage and press start when you are ready.",
          done: "of the session complete",
          minutes: "minutes",
        };

  const choose = (minutes) => {
    // Drive the existing stage picker so its running-timer guard and
    // status message stay in charge.
    const cards = Array.from(
      document.querySelectorAll("#stageGrid .stage[id^='stage-']")
    );
    const index = cards.findIndex(
      (card) => Number(card.id.slice("stage-".length)) === minutes
    );
    const pickerButtons = document.querySelectorAll(
      "#stagePicker .stage-picker__button"
    );
    if (index >= 0 && pickerButtons[index]) pickerButtons[index].click();
  };

  const toggle = () => {
    const card = document.getElementById("stage-" + state.minutes);
    const start = card && card.querySelector("[data-start]");
    if (start) start.click();
  };

  const activeIndex = Math.max(
    0,
    state.available.indexOf(state.minutes)
  );

  return (
    <section
      className="np-island np-island-practice np:flex np:items-center np:gap-6"
      aria-label={t.eyebrow}
    >
      <div className="np-island-ring-wrap np-island-blur-fade">
        <svg viewBox="0 0 150 150" aria-hidden="true">
          <circle className="np-island-ring-track" cx="75" cy="75" r="66" />
          <circle
            className="np-island-ring-progress"
            cx="75"
            cy="75"
            r="66"
            strokeDasharray={RING_C}
            strokeDashoffset={RING_C * (1 - state.fraction)}
          />
        </svg>
        <div className="np-island-ring-time">
          <Odometer text={state.time} />
          <span className="np-island-sr-only" role="timer">
            {state.time}
          </span>
        </div>
      </div>
      <div className="np-island-practice-copy np:flex np:flex-col np:gap-4">
        <div className="np-island-blur-fade">
          <span className="np-island-eyebrow">{t.eyebrow}</span>
          <h3 className="np-island-title">
            {stage[lang]} · {state.minutes} {t.minutes}
          </h3>
          <p className="np-island-note">
            {state.running ? t.running : t.idle}
          </p>
          <span className="np-island-progress-chip">
            {Math.round((1 - state.fraction) * 100)}% {t.done}
          </span>
        </div>
        <div
          className="np-island-tabs"
          role="group"
          aria-label={t.choose}
          style={{ "--np-island-tab-count": state.available.length }}
        >
          <span
            className="np-island-tab-thumb"
            aria-hidden="true"
            style={{
              transform: "translateX(" + activeIndex * 100 + "%)",
              width: 100 / Math.max(1, state.available.length) + "%",
            }}
          />
          {state.available.map((minutes) => (
            <button
              key={minutes}
              type="button"
              className={
                "np-island-tab" +
                (minutes === state.minutes ? " is-active" : "")
              }
              aria-pressed={minutes === state.minutes}
              aria-label={minutes + " " + t.minutes}
              onClick={() => choose(minutes)}
            >
              {minutes}′
            </button>
          ))}
        </div>
        <div>
          <button
            type="button"
            className="np-island-cta np-island-cta--button"
            onClick={toggle}
          >
            {state.startLabel || (lang === "el" ? "Έναρξη" : "Start")}
          </button>
        </div>
      </div>
    </section>
  );
}

function StagePicker() {
  const lang = useLanguage();
  const [cards, setCards] = useState([]);
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const grid = document.getElementById("stageGrid");
    if (!grid) return undefined;

    const available = Array.from(
      grid.querySelectorAll(".stage[id^='stage-']")
    );
    if (!available.length) return undefined;

    const minutesFor = (card) => Number(card.id.slice("stage-".length));
    const fromHash = () => {
      const match = (location.hash || "").match(/^#stage-(\d+)$/);
      return match
        ? available.find((card) => minutesFor(card) === Number(match[1]))
        : null;
    };
    const fromQuery = () => {
      const value = Number(new URLSearchParams(location.search).get("focus"));
      return available.find((card) => minutesFor(card) === value) || null;
    };
    const initial =
      available.find((card) => card.classList.contains("is-running")) ||
      fromHash() ||
      fromQuery() ||
      available[0];

    available.forEach((card) =>
      card.classList.toggle("is-selected", card === initial)
    );
    setCards(available);
    setSelected(minutesFor(initial));

    const choose = (minutes) => {
      const target = available.find((card) => minutesFor(card) === minutes);
      if (!target) return;
      const running = available.find((card) =>
        card.classList.contains("is-running")
      );
      if (running && running !== target) {
        setSelected(minutesFor(running));
        setStatus(
          document.documentElement.lang === "el"
            ? "Το χρονόμετρο τρέχει ήδη. Κάνε παύση πριν αλλάξεις στάδιο."
            : "A timer is running. Pause it before switching stages."
        );
        return;
      }
      available.forEach((card) =>
        card.classList.toggle("is-selected", card === target)
      );
      setSelected(minutes);
      setStatus("");
    };
    const syncRunning = () => {
      const running = available.find((card) =>
        card.classList.contains("is-running")
      );
      if (running) {
        available.forEach((card) =>
          card.classList.toggle("is-selected", card === running)
        );
        setSelected(minutesFor(running));
        setStatus("");
      }
    };
    const observer = new MutationObserver(syncRunning);
    available.forEach((card) =>
      observer.observe(card, {
        attributes: true,
        attributeFilter: ["class"],
      })
    );

    const onHashChange = () => {
      const target = fromHash();
      if (target) choose(minutesFor(target));
    };
    const onShortcut = (event) => {
      const shortcut = event.target?.closest?.("[data-goto]");
      if (!shortcut) return;
      const target = available.find(
        (card) => minutesFor(card) === Number(shortcut.dataset.goto)
      );
      if (target) choose(minutesFor(target));
    };

    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onShortcut, true);

    return () => {
      observer.disconnect();
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onShortcut, true);
    };
  }, []);

  const select = (minutes, scrollButton) => {
    const target = cards.find(
      (card) => Number(card.id.slice("stage-".length)) === minutes
    );
    if (!target) return;
    const running = cards.find((card) => card.classList.contains("is-running"));
    if (running && running !== target) {
      setSelected(Number(running.id.slice("stage-".length)));
      setStatus(
        lang === "el"
          ? "Το χρονόμετρο τρέχει ήδη. Κάνε παύση πριν αλλάξεις στάδιο."
          : "A timer is running. Pause it before switching stages."
      );
      return;
    }

    cards.forEach((card) =>
      card.classList.toggle("is-selected", card === target)
    );
    setSelected(minutes);
    setStatus("");
    if (scrollButton) {
      document
        .querySelector(
          `#stagePicker .stage-picker__button[data-minutes="${minutes}"]`
        )
        ?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "nearest",
        });
    }
  };

  if (!cards.length) return null;
  const minutesLabel = lang === "el" ? "λεπτά" : "minutes";

  return (
    <>
      <p
        className="stage-picker-label"
        id="stagePickerLabel"
        data-el="Διάλεξε διάρκεια"
        data-en="Choose a duration"
      >
        {lang === "el" ? "Διάλεξε διάρκεια" : "Choose a duration"}
      </p>
      <div
        className="stage-picker"
        id="stagePicker"
        role="group"
        aria-labelledby="stagePickerLabel"
      >
        {cards.map((card) => {
          const minutes = Number(card.id.slice("stage-".length));
          return (
            <button
              key={minutes}
              type="button"
              className="stage-picker__button"
              data-minutes={minutes}
              aria-pressed={selected === minutes}
              aria-label={`${minutes} ${minutesLabel}`}
              onClick={() => select(minutes, true)}
            >
              {minutes}′
            </button>
          );
        })}
      </div>
      <p
        className="stage-picker-status"
        id="stagePickerStatus"
        role="status"
        aria-live="polite"
      >
        {status}
      </p>
    </>
  );
}

function mount(id, component) {
  const node = document.getElementById(id);
  if (node) createRoot(node).render(component);
}

mount("nepsisPracticeIsland", <PracticeIsland />);
mount("nepsisStagePicker", <StagePicker />);
if (!document.getElementById("nepsisTopNav")) { const n=document.createElement("div"); n.id="nepsisTopNav"; document.body.append(n); }
mount("nepsisTopNav", <BottomNavBar />);
mount("nepsisDiaryRoot", <DiaryPage />);
mount("coachReactRoot", <CoachPage />);
mount("nepsisStudentsRoot", <StudentsPage />);

// Clean URLs: Cloudflare Pages serves /break (308 from /break.html),
// GitHub Pages serves /break.html. Normalize both to "break.html" or
// every page check below silently misses on clean URLs and page scripts
// never re-run after the StaticPage re-render (games dead, 2026-12-15).
function currentPage() {
  const page = location.pathname.split("/").pop() || "index.html";
  return page.endsWith(".html") ? page : `${page}.html`;
}

const STATIC_PAGE_SCRIPTS = {
  // break.js builds the game cards and attaches their click handlers;
  // without re-running it after the StaticPage re-render, the serialized
  // cards look right but nothing is tappable (Αλέξανδρος, 2026-12-15).
  "break.html": ["assets/js/pages/break.js"],
  "library.html": ["assets/js/pages/library-1.js"],
  "my-nepsis.html": ["assets/js/pages/my-nepsis-1.js"],
  "exams.html": ["assets/js/pages/exams-1.js"],
  "reset.html": [
    "assets/js/pages/reset-1.js",
    "assets/js/pages/custom-reset.js",
  ],
};

function mountRemainingStaticPages() {
  const main = document.querySelector("main");
  if (!main) return;
  if (
    document.getElementById("nepsisDiaryRoot") ||
    document.getElementById("coachReactRoot") ||
    document.getElementById("nepsisHomeIsland") ||
    document.getElementById("nepsisPracticeIsland") ||
    document.getElementById("nepsisStagePicker") ||
    document.getElementById("nepsisStudentsRoot") ||
    document.getElementById("nepsisCardRoot")
  ) {
    return;
  }

  const page = currentPage();
  if (page === "index.html" || page === "") return;
  const scripts = STATIC_PAGE_SCRIPTS[page] || [];
  scripts.forEach((src) => {
    document.querySelectorAll(`script[src="${src}"]`).forEach((node) => node.remove());
  });

  const markup = main.innerHTML;
  createRoot(main).render(
    <StaticPage markup={markup} scripts={scripts} />
  );
}


/* ===== Framer-alive: marquee, library deck, global reveals ===== */
function AliveMarquee() {
  const lang = useLanguage();
  const words = lang === "el"
    ? ["Συγκέντρωση", "5 λεπτά", "Ένα πράγμα", "Ρυθμός", "Ηρεμία", "Ροή", "Επιστροφή", "Βάθος"]
    : ["Focus", "5 minutes", "One thing", "Rhythm", "Calm", "Flow", "Return", "Depth"];
  const row = [...words, ...words];
  return (
    <div className="alive-marquee" aria-hidden="true">
      <div className="alive-marquee-track">
        {row.map((w, i) => (<span key={i}>{w}<i /></span>))}
      </div>
    </div>
  );
}

function AliveDeck() {
  const lang = useLanguage();
  const [cards] = useState(() =>
    Array.from(document.querySelectorAll("#cards .card")).slice(0, 6).map((c) => ({
      tag: c.querySelector(".tag")?.textContent || "",
      title: c.querySelector("h2")?.textContent || "",
      text: c.querySelector("p")?.textContent || "",
    })).filter((c) => c.title)
  );
  const [top, setTop] = useState(0);
  if (!cards.length) return null;
  return (
    <div className="alive-deck" role="group" aria-label={lang === "el" ? "Προτεινόμενα άρθρα" : "Featured articles"}>
      {cards.map((c, i) => {
        const depth = (i - top + cards.length) % cards.length;
        if (depth > 3) return null;
        return (
          <article key={i} className="alive-deck-card"
            style={{ transform: `translateY(${depth * 14}px) scale(${1 - depth * 0.045}) rotate(${depth * 1.6 - 1.6}deg)`,
                     opacity: 1 - depth * 0.18, zIndex: 10 - depth }}
            onClick={() => setTop((top + 1) % cards.length)}>
            <span className="alive-deck-tag">{c.tag}</span>
            <h3>{c.title}</h3><p>{c.text}</p>
          </article>
        );
      })}
      <p className="alive-deck-hint">{lang === "el" ? "Πάτα την κάρτα για την επόμενη" : "Tap the card for the next one"} · {top + 1}/{cards.length}</p>
    </div>
  );
}

function mountAlive() {
  const page = currentPage();
  if (page === "library.html") {
    // StaticPage re-renders <main> first; wait until it settles, then mount.
    let tries = 0;
    const tryDeck = () => {
      const grid = document.getElementById("cards");
      if (grid && grid.querySelector(".card") && !document.getElementById("aliveDeck")) {
        const host = document.createElement("div"); host.id = "aliveDeck";
        grid.parentNode.insertBefore(host, grid);
        createRoot(host).render(<AliveDeck />);
      } else if (!document.getElementById("aliveDeck") && tries++ < 8) {
        setTimeout(tryDeck, 400);
      }
    };
    setTimeout(tryDeck, 500);
  }
  // Global scroll reveals, one system on every page.
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || !("IntersectionObserver" in window)) return;
  const targets = document.querySelectorAll(
    "main section, main .wh-card, main .card, main .info-card, main .wp-plan, main .stage"
  );
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("alive-in"); io.unobserve(e.target); } });
  }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
  targets.forEach((el, i) => {
    if (el.closest(".v11-sheet")) return;
    el.classList.add("alive-reveal");
    el.style.transitionDelay = (i % 4) * 60 + "ms";
    io.observe(el);
  });
}
mountRemainingStaticPages();
mountAlive();

/* ===== React Bits (verbatim components, Nepsis colours/text only) ===== */
function RbHero() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 2500);
    return () => clearTimeout(id);
  }, []);
  if (!ready) return <div className="rb-aurora" aria-hidden="true" />;
  return (
    <div className="rb-aurora" aria-hidden="true">
      <SoftAurora color1="#FBBA72" color2="#CA5310" speed={0.12} brightness={1.15}
        enableMouseInteraction={false} clickPulse={false} lightMode opacity={0.5} spectrum={0} />
    </div>
  );
}

function RbPromise() {
  const lang = useLanguage();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 2500);
    return () => clearTimeout(id);
  }, []);
  if (!ready) return null;
  return (
    <div className="rb-promise">
      <TrueFocus
        sentence={lang === "el" ? "Ένα πράγμα κάθε φορά" : "One thing at a time"}
        borderColor="#CA5310" glowColor="rgba(251,186,114,.55)" blurAmount={4}
        animationDuration={0.6} pauseBetweenAnimations={1.1} />
      <p>{lang === "el"
        ? "Μικρά στάδια. Μεγάλη επιστροφή. Χωρίς βιασύνη, χωρίς θόρυβο."
        : "Small stages. A big return. No rush, no noise."}</p>
    </div>
  );
}

function RbBento() {
  const lang = useLanguage();
  const items = lang === "el" ? [
    { title: "Χρονόμετρο", description: "Στάδια 5 έως 60 λεπτών", visual: "timer" },
    { title: "Ημερολόγιο", description: "Ιδιωτικό, στη συσκευή σου", visual: "diary" },
    { title: "AI Coach", description: "Όταν κολλάς, μια ήρεμη απάντηση", visual: "coach", colSpan: 2, rowSpan: 2 },
    { title: "Nepsis+", description: "Μαθήματα και PDF workbooks", visual: "plus" },
    { title: "Κοινότητα", description: "Διάβασε μαζί με άλλους στο Discord", visual: "community" },
  ] : [
    { title: "Timer", description: "Stages from 5 to 60 minutes", visual: "timer" },
    { title: "Diary", description: "Private, on your device", visual: "diary" },
    { title: "AI Coach", description: "A calm answer when you are stuck", visual: "coach", colSpan: 2, rowSpan: 2 },
    { title: "Nepsis+", description: "Courses and PDF workbooks", visual: "plus" },
    { title: "Community", description: "Study with others on Discord", visual: "community" },
  ];
  const links = ["practice.html#stageGrid", "diary.html", "coach.html", "premium.html", "community.html"];
  return (
    <section className="rb-section" aria-label="Nepsis">
      <MagicBento items={items} rowHeight={150} theme="light" glowColor="202, 83, 16" enableStars={false}
        enableTilt={false} enableMagnetism={false}
        onItemClick={(item, index) => { if (links[index]) location.href = links[index]; }} />
    </section>
  );
}

function RbStages() {
  const lang = useLanguage();
  return (
    <section className="rb-section" aria-label={lang === "el" ? "Τα στάδια" : "The stages"}>
      <ScrollStack useWindowScroll itemDistance={70} itemStackDistance={18} baseScale={0.86}>
        {STAGES.map((stage) => (
          <ScrollStackItem key={stage.min}>
            <div className="rb-stage-card">
              <strong>{stage.min}′</strong>
              <h3>{stage[lang]}</h3>
              <a href={"#stage-" + stage.min}>{lang === "el" ? "Ξεκίνα αυτό το στάδιο" : "Start this stage"} →</a>
            </div>
          </ScrollStackItem>
        ))}
      </ScrollStack>
    </section>
  );
}

function RbFirstSession() {
  const lang = useLanguage();
  const steps = lang === "el" ? [
    ["Διάλεξε το ΕΝΑ πράγμα", "Γράψε τι θα κάνεις τώρα, με μία φράση."],
    ["Διάλεξε στάδιο", "Ξεκίνα με 5 λεπτά. Μικρό είναι αρκετό."],
    ["Άφησε το κινητό", "Σε άλλο δωμάτιο, μέχρι να τελειώσει το στάδιο."],
    ["Επέστρεψε αύριο", "Η επιστροφή είναι η πρόοδος."],
  ] : [
    ["Pick the ONE thing", "Write what you will do now, in one sentence."],
    ["Pick a stage", "Start with 5 minutes. Small is enough."],
    ["Put the phone away", "In another room, until the stage ends."],
    ["Come back tomorrow", "Returning is the progress."],
  ];
  return (
    <section className="rb-section rb-stepper" aria-label={lang === "el" ? "Η πρώτη σου συνεδρία" : "Your first session"}>
      <Stepper theme="light" accentColor="#CA5310" width="100%"
        backButtonText={lang === "el" ? "Πίσω" : "Back"}
        nextButtonText={lang === "el" ? "Συνέχεια" : "Continue"}
        completeButtonText={lang === "el" ? "Ξεκίνα" : "Start"}
        onFinalStepCompleted={() => { location.hash = "#stageGrid"; }}>
        {steps.map(([title, text]) => (
          <Step key={title}><h3>{title}</h3><p>{text}</p></Step>
        ))}
      </Stepper>
    </section>
  );
}

function RbLibraryList() {
  const lang = useLanguage();
  const [items] = useState(() =>
    Array.from(document.querySelectorAll("#cards .card")).slice(0, 10).map((c) => ({
      title: c.querySelector("h2")?.textContent || "",
      description: c.querySelector(".tag")?.textContent || "",
      el: c,
    })).filter((i) => i.title)
  );
  if (!items.length) return null;
  return (
    <section className="rb-section" aria-label={lang === "el" ? "Όλα τα άρθρα" : "All articles"}>
      <AnimatedList items={items} theme="light" accentColor="#CA5310" width="100%" maxHeight={420}
        onItemSelect={(item) => item.el.scrollIntoView({ behavior: "smooth", block: "center" })} />
    </section>
  );
}

function RbPremium() {
  const lang = useLanguage();
  const cards = lang === "el" ? [
    ["15", "PDF workbooks στα αγγλικά"],
    ["50", "AI coach πλάνα τον μήνα"],
    ["100", "πρώτοι Founding Members"],
  ] : [
    ["15", "English PDF workbooks"],
    ["50", "AI coach plans a month"],
    ["100", "first Founding Members"],
  ];
  return (
    <section className="rb-section rb-spotlights" aria-label="Nepsis+">
      {cards.map(([num, label]) => (
        <SpotlightCard key={label} theme="light" spotlightColor="251, 186, 114">
          <div className="rb-spotlight-inner">
            <CountUp to={Number(num)} duration={1.8} />
            <span>{label}</span>
          </div>
        </SpotlightCard>
      ))}
    </section>
  );
}

/* Same circular dial as UniStudents, as the custom-time picker of the
   general timer. Synced both ways with the existing #customMinutes
   field, so stages/plan/start keep working exactly as before. */
function CustomDial() {
  const input = () => document.getElementById("customMinutes");
  const [lang, setLang] = useState(() => (document.documentElement.lang === "el" ? "el" : "en"));
  const [minutes, setMinutesState] = useState(() => {
    const v = Number(input() && input().value);
    return Number.isInteger(v) && v >= 5 ? Math.min(720, v) : 40;
  });
  useEffect(() => {
    const syncLang = () => setLang(document.documentElement.lang === "el" ? "el" : "en");
    const observer = new MutationObserver(syncLang);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    const el = input();
    const onInput = () => {
      const v = Number(el.value);
      if (Number.isInteger(v) && v >= 5 && v <= 720) setMinutesState(v);
    };
    if (el) el.addEventListener("input", onInput);
    return () => { observer.disconnect(); if (el) el.removeEventListener("input", onInput); };
  }, []);
  const setMinutes = (updater) => {
    setMinutesState((m) => {
      const next = typeof updater === "function" ? updater(m) : updater;
      const el = input();
      if (el && Number(el.value) !== next) {
        el.value = String(next);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return next;
    });
  };
  return (
    <div className="custom-dial">
      <Dial minutes={minutes} setMinutes={setMinutes} lang={lang} max={720} idPrefix="timer" />
      <p className="custom-dial-hint">
        {lang === "el"
          ? "Γύρνα το ρολόι. Συνέχισε να γυρνάς για περισσότερες ώρες."
          : "Turn the dial. Keep turning for more hours."}
      </p>
    </div>
  );
}

function mountReactBits() {
  const page = currentPage();
  const insert = (id, anchor, position, component) => {
    if (!anchor || document.getElementById(id)) return false;
    const host = document.createElement("div");
    host.id = id;
    anchor.insertAdjacentElement(position, host);
    createRoot(host).render(component);
    return true;
  };
  if (page === "index.html" || page === "") {
    insert("rbHero", document.querySelector(".wh-hero"), "afterbegin", <RbHero />);
    const promise = document.getElementById("rbPromise");
    if (promise) createRoot(promise).render(<RbPromise />);
  }
  if (page === "practice.html") {
    const grid = document.getElementById("stageGrid");
    // No ScrollStack stage list: it duplicated the stage cards above
    // (Αλέξανδρος 2026-12-15, nothing unnecessary). First-session guide stays.
    insert("rbFirstSession", grid, "afterend", <RbFirstSession />);
    const customPatterns = document.querySelector(".custom-stage-patterns");
    insert("customDial", customPatterns, "beforebegin", <CustomDial />);
  }
  if (page === "library.html" || page === "premium.html") {
    let tries = 0;
    const tryMount = () => {
      const done = page === "library.html"
        ? insert("rbLibraryList", document.getElementById("cards"), "afterend", <RbLibraryList />)
        : insert("rbPremium", document.querySelector(".wp-plans"), "afterend", <RbPremium />);
      if (!done && tries++ < 8) setTimeout(tryMount, 400);
    };
    setTimeout(tryMount, 500);
  }
}
mountReactBits();
