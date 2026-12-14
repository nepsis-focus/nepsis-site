import React, { useEffect, useMemo, useRef, useState } from "react";

/* UniStudents study programme (spec 2026-12-14).
   Free for everyone. Courses stay on this device. The UniStudents
   connection itself lives on my-nepsis.html and never stores credentials;
   this page only reads the local course list it already keeps. */

const PLAN_KEY = "nepsis-study-plan";
const COURSE_KEY = "nepsis-course-focus";

function readCourses() {
  try {
    const parsed = JSON.parse(localStorage.getItem(COURSE_KEY) || "null");
    if (!parsed || !Array.isArray(parsed.courses)) return [];
    return parsed.courses
      .filter((c) => c && c.name && c.status !== "passed")
      .map((c) => ({
        id: String(c.id || c.name),
        name: String(c.name).slice(0, 120),
        ects: Number(c.ects) || null,
        examDate: /^\d{4}-\d{2}-\d{2}$/.test(c.examDate || "") ? c.examDate : "",
      }));
  } catch (e) {
    return [];
  }
}

function readPlan() {
  try {
    return JSON.parse(localStorage.getItem(PLAN_KEY) || "null");
  } catch (e) {
    return null;
  }
}

const GOALS = [
  { key: "pass", mult: 0.8, el: "Να περάσω", en: "Just pass" },
  { key: "good", mult: 1, el: "Καλό βαθμό", en: "Good grade" },
  { key: "excellent", mult: 1.35, el: "Άριστα", en: "Excellent" },
];
const KNOWLEDGE = [
  { key: "none", mult: 1.25, el: "Από μηδέν", en: "From zero" },
  { key: "little", mult: 1, el: "Λίγα πράγματα", en: "A little" },
  { key: "lots", mult: 0.65, el: "Αρκετά", en: "Quite a lot" },
];

function estimateHours(course, answer) {
  const base = course.ects ? course.ects * 2.4 : 16;
  const goal = GOALS.find((g) => g.key === answer.goal) || GOALS[1];
  const know = KNOWLEDGE.find((k) => k.key === answer.knowledge) || KNOWLEDGE[1];
  const mid = Math.max(4, base * goal.mult * know.mult);
  return { low: Math.round(mid * 0.8), high: Math.round(mid * 1.2), mid };
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exam = new Date(dateStr + "T00:00:00");
  return Math.round((exam - today) / 86400000);
}

function Ring({ r, frac, width, gradId }) {
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, frac));
  return (
    <>
      <circle cx="110" cy="110" r={r} fill="none" stroke="rgba(143,37,12,.12)" strokeWidth={width} />
      <circle
        cx="110" cy="110" r={r} fill="none" stroke={`url(#${gradId})`}
        strokeWidth={width} strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - clamped)}
        transform="rotate(-90 110 110)"
        style={{ transition: "stroke-dashoffset .25s ease" }}
      />
    </>
  );
}

function Dial({ minutes, setMinutes, lang }) {
  const ref = useRef(null);
  const lastAngle = useRef(null);
  const angleOf = (event) => {
    const rect = ref.current.getBoundingClientRect();
    const x = event.clientX - (rect.left + rect.width / 2);
    const y = event.clientY - (rect.top + rect.height / 2);
    return Math.atan2(y, x);
  };
  const onDown = (event) => {
    lastAngle.current = angleOf(event);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onMove = (event) => {
    if (lastAngle.current == null) return;
    const angle = angleOf(event);
    let delta = angle - lastAngle.current;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;
    lastAngle.current = angle;
    // One full turn = 60 minutes. Keep rotating to add more; no visible limit.
    setMinutes((m) => Math.max(5, Math.min(1440, Math.round(m + (delta / (2 * Math.PI)) * 60))));
  };
  const end = () => { lastAngle.current = null; };
  const label = minutes >= 60
    ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`
    : `${minutes}′`;
  const handleAngle = ((minutes % 60) / 60) * 2 * Math.PI - Math.PI / 2;
  const hx = 110 + 96 * Math.cos(handleAngle);
  const hy = 110 + 96 * Math.sin(handleAngle);
  return (
    <div className="uni-dial-wrap">
      <svg
        ref={ref} className="uni-dial" viewBox="0 0 220 220" role="slider"
        aria-label={lang === "el" ? "Διάρκεια μελέτης σε λεπτά" : "Study duration in minutes"}
        aria-valuemin="5" aria-valuenow={minutes} tabIndex="0"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={end} onPointerCancel={end}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") setMinutes((m) => Math.min(1440, m + 5));
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") setMinutes((m) => Math.max(5, m - 5));
        }}
      >
        <defs>
          <linearGradient id="uniGradOuter" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FBBA72" /><stop offset="100%" stopColor="#CA5310" />
          </linearGradient>
          <linearGradient id="uniGradMid" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#CA5310" /><stop offset="100%" stopColor="#BB4D00" />
          </linearGradient>
          <linearGradient id="uniGradInner" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#BB4D00" /><stop offset="100%" stopColor="#8F250C" />
          </linearGradient>
        </defs>
        <Ring r={96} frac={(minutes % 60) / 60 || (minutes >= 60 ? 1 : minutes / 60)} width={13} gradId="uniGradOuter" />
        <Ring r={76} frac={Math.min(1, minutes / 180)} width={11} gradId="uniGradMid" />
        <Ring r={58} frac={(minutes % 25) / 25 || 1} width={9} gradId="uniGradInner" />
        <circle cx={hx} cy={hy} r="13" fill="#FFF7EC" stroke="#CA5310" strokeWidth="4" />
        <text x="110" y="122" textAnchor="middle" className="uni-dial-number">{label}</text>
      </svg>
    </div>
  );
}

export default function StudentsPage() {
  const [lang, setLang] = useState(() => (document.documentElement.lang === "el" ? "el" : "en"));
  useEffect(() => {
    const sync = () => setLang(document.documentElement.lang === "el" ? "el" : "en");
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    return () => observer.disconnect();
  }, []);
  const t = (el, en) => (lang === "el" ? el : en);

  const [courses, setCourses] = useState(readCourses);
  const [newName, setNewName] = useState("");
  const [newEcts, setNewEcts] = useState("");
  const [selected, setSelected] = useState([]);
  const [step, setStep] = useState(0); // 0 pick, 1..n questions, n+1 hours, n+2 plan
  const [answers, setAnswers] = useState({});
  const [hoursPerDay, setHoursPerDay] = useState(2);
  const [saved, setSaved] = useState(readPlan);
  const [dialMinutes, setDialMinutes] = useState(25);
  const [doneState, setDoneState] = useState({}); // courseId -> "done"
  const [readiness, setReadiness] = useState({});

  const chosen = useMemo(
    () => courses.filter((c) => selected.includes(c.id)),
    [courses, selected]
  );

  const toggle = (id) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 3 ? s : [...s, id]));

  const addCourse = () => {
    const name = newName.trim();
    if (!name) return;
    const course = {
      id: "m" + Date.now().toString(36),
      name: name.slice(0, 120),
      ects: Number(newEcts) || null,
      examDate: "",
    };
    const next = [...courses, course];
    setCourses(next);
    setNewName("");
    setNewEcts("");
    try {
      const parsed = JSON.parse(localStorage.getItem(COURSE_KEY) || "null") || { courses: [] };
      parsed.courses = [...(parsed.courses || []), { ...course, status: "owed", minutes: 0 }];
      localStorage.setItem(COURSE_KEY, JSON.stringify(parsed));
    } catch (e) {}
    if (selected.length < 3) setSelected((s) => [...s, course.id]);
  };

  const setAnswer = (id, patch) =>
    setAnswers((a) => ({ ...a, [id]: { goal: "good", knowledge: "little", examDate: "", ...(a[id] || {}), ...patch } }));

  const buildPlan = () => {
    const items = chosen.map((course) => {
      const answer = { goal: "good", knowledge: "little", examDate: course.examDate || "", ...(answers[course.id] || {}) };
      const est = estimateHours(course, answer);
      const days = daysUntil(answer.examDate);
      const studyDays = days == null ? null : Math.max(1, days - 2);
      const perDay = studyDays ? est.mid / studyDays : null;
      return { course, answer, est, days, perDay };
    });
    const totalPerDay = items.reduce((sum, i) => sum + (i.perDay || 0), 0);
    const plan = { createdAt: new Date().toISOString(), hoursPerDay, items, totalPerDay };
    setSaved(plan);
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(plan)); } catch (e) {}
    setStep(chosen.length + 2);
  };

  const deleteData = () => {
    try {
      localStorage.removeItem(PLAN_KEY);
      localStorage.removeItem(COURSE_KEY);
    } catch (e) {}
    setSaved(null);
    setCourses([]);
    setSelected([]);
    setStep(0);
  };

  const startTimer = () => {
    const total = Math.max(5, dialMinutes);
    const first = Math.min(25, total);
    const next = new URL("practice.html", window.location.href);
    next.searchParams.set("custom", "1");
    next.searchParams.set("coachStart", String(first));
    next.searchParams.set("customTotal", String(total));
    next.searchParams.set("customBlock", "25");
    next.searchParams.set("customBreak", "5");
    next.searchParams.set("customRemaining", String(total));
    next.hash = "stage-" + first;
    window.location.href = next.href;
  };

  const plan = step === chosen.length + 2 ? saved : null;

  return (
    <div className="uni-page">
      <header className="uni-hero">
        <span className="uni-eyebrow">{t("Δωρεάν για κάθε φοιτητή", "Free for every student")}</span>
        <h1>{t("Το πρόγραμμα διαβάσματός σου.", "Your study programme.")}</h1>
        <p>{t(
          "Όχι βαθμοί. Διάλεξε έως 3 μαθήματα, απάντα λίγες ερωτήσεις, και το Nepsis φτιάχνει ρεαλιστικές ώρες και καθημερινές συνεδρίες μέχρι την εξέταση.",
          "Not grades. Pick up to 3 courses, answer a few questions, and Nepsis builds realistic hours and daily sessions until the exam."
        )}</p>
        <a className="uni-connect" href="my-nepsis.html#studentPortal">
          {t("Σύνδεση UniStudents για εισαγωγή μαθημάτων →", "Connect UniStudents to import courses →")}
        </a>
        <small>{t(
          "Η σύνδεση είναι ξεχωριστή από το Nepsis και οι κωδικοί σου δεν αποθηκεύονται ποτέ. Τα μαθήματα μένουν μόνο σε αυτή τη συσκευή.",
          "The connection is separate from Nepsis and your credentials are never stored. Courses stay on this device only."
        )}</small>
      </header>

      {step === 0 && (
        <section className="uni-card" aria-label={t("Διάλεξε μαθήματα", "Pick courses")}>
          <h2>{t("Ποια μαθήματα έχουν προτεραιότητα;", "Which courses come first?")}</h2>
          <p className="uni-sub">{t("Έως 3. Τα υπόλοιπα μπορούν να περιμένουν.", "Up to 3. The rest can wait.")}</p>
          {courses.length === 0 && (
            <p className="uni-empty">{t(
              "Δεν βρήκαμε μαθήματα στη συσκευή. Σύνδεσε το UniStudents παραπάνω ή πρόσθεσε ένα χειροκίνητα.",
              "No courses on this device yet. Connect UniStudents above or add one manually."
            )}</p>
          )}
          <div className="uni-course-list">
            {courses.map((course) => (
              <button
                key={course.id} type="button"
                className={"uni-course" + (selected.includes(course.id) ? " is-on" : "")}
                aria-pressed={selected.includes(course.id)}
                onClick={() => toggle(course.id)}
              >
                <span>{course.name}</span>
                {course.ects ? <small>{course.ects} ECTS</small> : null}
              </button>
            ))}
          </div>
          <div className="uni-add">
            <input
              value={newName} onChange={(e) => setNewName(e.target.value)}
              placeholder={t("Όνομα μαθήματος", "Course name")} maxLength="120"
              aria-label={t("Όνομα μαθήματος", "Course name")}
            />
            <input
              value={newEcts} onChange={(e) => setNewEcts(e.target.value)}
              placeholder="ECTS" inputMode="decimal" aria-label="ECTS" className="uni-ects"
            />
            <button type="button" className="uni-btn uni-btn-ghost" onClick={addCourse}>
              {t("Πρόσθεσε", "Add")}
            </button>
          </div>
          <button
            type="button" className="uni-btn uni-btn-primary" disabled={!selected.length}
            onClick={() => setStep(1)}
          >
            {t("Συνέχεια", "Continue")} ({selected.length}/3)
          </button>
        </section>
      )}

      {step >= 1 && step <= chosen.length && (() => {
        const course = chosen[step - 1];
        const answer = { goal: "good", knowledge: "little", examDate: course.examDate || "", ...(answers[course.id] || {}) };
        return (
          <section className="uni-card" aria-label={course.name}>
            <span className="uni-eyebrow">{step}/{chosen.length}</span>
            <h2>{course.name}</h2>
            <label className="uni-label" htmlFor="uniExam">{t("Πότε δίνεις;", "When is the exam?")}</label>
            <input
              id="uniExam" type="date" className="uni-date" value={answer.examDate}
              onChange={(e) => setAnswer(course.id, { examDate: e.target.value })}
            />
            <p className="uni-sub">{t("Δεν ξέρεις ακόμα; Άφησέ το κενό.", "Don't know yet? Leave it empty.")}</p>
            <span className="uni-label">{t("Τι στόχο έχεις;", "What is your goal?")}</span>
            <div className="uni-chips">
              {GOALS.map((g) => (
                <button key={g.key} type="button" aria-pressed={answer.goal === g.key}
                  className={"uni-chip" + (answer.goal === g.key ? " is-on" : "")}
                  onClick={() => setAnswer(course.id, { goal: g.key })}>
                  {t(g.el, g.en)}
                </button>
              ))}
            </div>
            <span className="uni-label">{t("Τι ξέρεις ήδη;", "What do you already know?")}</span>
            <div className="uni-chips">
              {KNOWLEDGE.map((k) => (
                <button key={k.key} type="button" aria-pressed={answer.knowledge === k.key}
                  className={"uni-chip" + (answer.knowledge === k.key ? " is-on" : "")}
                  onClick={() => setAnswer(course.id, { knowledge: k.key })}>
                  {t(k.el, k.en)}
                </button>
              ))}
            </div>
            <div className="uni-row">
              <button type="button" className="uni-btn uni-btn-ghost" onClick={() => setStep(step - 1)}>
                {t("Πίσω", "Back")}
              </button>
              <button type="button" className="uni-btn uni-btn-primary" onClick={() => setStep(step + 1)}>
                {t("Συνέχεια", "Continue")}
              </button>
            </div>
          </section>
        );
      })()}

      {step === chosen.length + 1 && chosen.length > 0 && (
        <section className="uni-card">
          <h2>{t("Πόσες ώρες έχεις τη μέρα;", "How many hours a day do you have?")}</h2>
          <div className="uni-chips uni-chips-big">
            {[1, 2, 3, 4].map((h) => (
              <button key={h} type="button" aria-pressed={hoursPerDay === h}
                className={"uni-chip" + (hoursPerDay === h ? " is-on" : "")}
                onClick={() => setHoursPerDay(h)}>
                {h === 4 ? "4+" : h} {t("ώρες", "h")}
              </button>
            ))}
          </div>
          <div className="uni-row">
            <button type="button" className="uni-btn uni-btn-ghost" onClick={() => setStep(step - 1)}>
              {t("Πίσω", "Back")}
            </button>
            <button type="button" className="uni-btn uni-btn-primary" onClick={buildPlan}>
              {t("Φτιάξε το πρόγραμμά μου", "Build my programme")}
            </button>
          </div>
        </section>
      )}

      {plan && (
        <section className="uni-card" aria-label={t("Το πρόγραμμά σου", "Your programme")}>
          <h2>{t("Το πρόγραμμά σου", "Your programme")}</h2>
          {plan.totalPerDay > plan.hoursPerDay && (
            <p className="uni-warn">{t(
              `Οι ώρες δεν βγαίνουν με ${plan.hoursPerDay} ώρες/μέρα. Χρειάζεσαι περίπου ${plan.totalPerDay.toFixed(1)} ώρες/μέρα, ή λιγότερα μαθήματα, ή πιο ρεαλιστικό στόχο.`,
              `This does not fit in ${plan.hoursPerDay}h/day. You need about ${plan.totalPerDay.toFixed(1)}h/day, fewer courses, or a more realistic goal.`
            )}</p>
          )}
          {plan.items.map(({ course, est, days, perDay }) => (
            <article key={course.id} className="uni-plan-item">
              <h3>{course.name}</h3>
              <p>
                {t(`Περίπου ${est.low}–${est.high} ώρες συνολικά`, `About ${est.low}–${est.high} hours in total`)}
                {days != null && days >= 0
                  ? t(` · εξέταση σε ${days} μέρες`, ` · exam in ${days} days`)
                  : t(" · χωρίς ημερομηνία ακόμα", " · no exam date yet")}
                {perDay
                  ? t(` · περίπου ${(perDay * 60).toFixed(0)}′ τη μέρα`, ` · about ${(perDay * 60).toFixed(0)} min a day`)
                  : ""}
              </p>
              <p className="uni-sub">{t(
                "Συνεδρίες 25′ με διαλείμματα. Οι τελευταίες 2 μέρες μένουν για επανάληψη και παλιά θέματα. Αν χάσεις μια μέρα, το πρόγραμμα ξαναμοιράζεται χωρίς ενοχές.",
                "25-minute sessions with breaks. The last 2 days stay for revision and past papers. Miss a day and the plan reshuffles, no guilt."
              )}</p>
              {doneState[course.id] === "done" ? (
                <div className="uni-done">
                  <strong>{t("Μπράβο! Το έκανα ✓", "Bravo! Done ✓")}</strong>
                  <span>{t("Πόσο έτοιμος νιώθεις;", "How ready do you feel?")}</span>
                  <div className="uni-chips">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" aria-pressed={readiness[course.id] === n}
                        className={"uni-chip" + (readiness[course.id] === n ? " is-on" : "")}
                        onClick={() => setReadiness((r) => ({ ...r, [course.id]: n }))}>
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <button type="button" className="uni-btn uni-btn-primary"
                  onClick={() => setDoneState((d) => ({ ...d, [course.id]: "done" }))}>
                  {t("Το διάβασα", "I studied it")}
                </button>
              )}
            </article>
          ))}
          <p className="uni-sub">{t(
            "Εκτίμηση, όχι εγγύηση βαθμού. Οι ώρες βγαίνουν από ECTS, στόχο, γνώση και μέρες που μένουν.",
            "An estimate, not a grade guarantee. Hours come from ECTS, goal, knowledge and days left."
          )}</p>
          <button type="button" className="uni-btn uni-btn-ghost" onClick={() => setStep(0)}>
            {t("Ξαναφτιάξ' το", "Rebuild")}
          </button>
        </section>
      )}

      <section className="uni-card uni-timer-card" aria-label={t("Χρονόμετρο μελέτης", "Study timer")}>
        <h2>{t("Πόσο θα διαβάσεις τώρα;", "How long will you study now?")}</h2>
        <p className="uni-sub">{t(
          "Γύρνα τον κύκλο. Συνέχισε να γυρνάς για περισσότερες ώρες.",
          "Turn the dial. Keep turning for more hours."
        )}</p>
        <Dial minutes={dialMinutes} setMinutes={setDialMinutes} lang={lang} />
        <div className="uni-chips">
          {[5, 10, 25, 45, 60, 90, 120, 180].map((m) => (
            <button key={m} type="button" aria-pressed={dialMinutes === m}
              className={"uni-chip" + (dialMinutes === m ? " is-on" : "")}
              onClick={() => setDialMinutes(m)}>
              {m >= 60 ? `${m / 60}h` : `${m}′`}
            </button>
          ))}
        </div>
        <button type="button" className="uni-btn uni-btn-primary uni-start" onClick={startTimer}>
          {t("Ξεκίνα το χρονόμετρο", "Start the timer")}
        </button>
        <p className="uni-sub">{t(
          "Μεγάλες συνεδρίες σπάνε αυτόματα σε μπλοκ 25′ με διαλείμματα 5′.",
          "Long sessions split automatically into 25-minute blocks with 5-minute breaks."
        )}</p>
      </section>

      <button type="button" className="uni-delete" onClick={deleteData}>
        {t("Διαγραφή των μαθημάτων μου από αυτή τη συσκευή", "Delete my course data from this device")}
      </button>
    </div>
  );
}
