import React, { useEffect, useMemo, useState } from "react";
import Dial from "./Dial.jsx";
import { Button } from "./components/ui/button.jsx";

/* UniStudents study programme (spec 2026-12-14).
   Free for everyone. Courses stay on this device. The UniStudents
   connection itself lives on my-nepsis.html and never stores credentials;
   this page only reads the local course list it already keeps. */

const PLAN_KEY = "nepsis-study-plan";
const COURSE_KEY = "nepsis-course-focus";
const PROGRESS_KEY = "nepsis-study-plan-progress";

function validEcts(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function readCourses() {
  try {
    const parsed = JSON.parse(localStorage.getItem(COURSE_KEY) || "null");
    if (!parsed || !Array.isArray(parsed.courses)) return [];
    return parsed.courses
      .filter((c) => c && c.name && c.status !== "passed")
      .map((c) => ({
        id: String(c.id || c.name),
        name: String(c.name).slice(0, 120),
        ects: validEcts(c.ects),
        examDate: /^\d{4}-\d{2}-\d{2}$/.test(c.examDate || "") ? c.examDate : "",
      }));
  } catch (e) {
    return [];
  }
}

function readPlan() {
  try {
    const plan = JSON.parse(localStorage.getItem(PLAN_KEY) || "null");
    if (!plan || !Array.isArray(plan.items) || !plan.items.length) return null;
    if (!plan.items.every((i) => i && i.course && i.course.id && i.course.name && i.est)) return null;
    return plan;
  } catch (e) {
    return null;
  }
}

function readProgress() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PROGRESS_KEY) || "null");
    return {
      done: parsed && parsed.done && typeof parsed.done === "object" ? parsed.done : {},
      readiness: parsed && parsed.readiness && typeof parsed.readiness === "object" ? parsed.readiness : {},
    };
  } catch (e) {
    return { done: {}, readiness: {} };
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

export default function StudentsPage() {
  const [lang, setLang] = useState(() => (document.documentElement.lang === "el" ? "el" : "en"));
  useEffect(() => {
    const sync = () => setLang(document.documentElement.lang === "el" ? "el" : "en");
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    return () => observer.disconnect();
  }, []);
  const t = (el, en) => (lang === "el" ? el : en);

  const [savedPlan] = useState(readPlan);
  const [initialProgress] = useState(readProgress);
  const [courses, setCourses] = useState(() => {
    const local = readCourses();
    if (!savedPlan) return local;
    const known = new Set(local.map((c) => c.id));
    const fromPlan = savedPlan.items
      .map((i) => i.course)
      .filter((c) => !known.has(c.id))
      .map((c) => ({ ...c, ects: validEcts(c.ects) }));
    return [...local, ...fromPlan];
  });
  const [newName, setNewName] = useState("");
  const [newEcts, setNewEcts] = useState("");
  // Reload restores the saved programme instead of restarting the wizard.
  const [selected, setSelected] = useState(() =>
    savedPlan ? savedPlan.items.map((i) => i.course.id) : []
  );
  const [step, setStep] = useState(() => (savedPlan ? savedPlan.items.length + 2 : 0)); // 0 pick, 1..n questions, n+1 hours, n+2 plan
  const [answers, setAnswers] = useState(() =>
    savedPlan
      ? Object.fromEntries(savedPlan.items.map((i) => [i.course.id, i.answer || {}]))
      : {}
  );
  const [hoursPerDay, setHoursPerDay] = useState(() =>
    savedPlan && savedPlan.hoursPerDay ? savedPlan.hoursPerDay : 2
  );
  const [saved, setSaved] = useState(savedPlan);
  const [dialMinutes, setDialMinutes] = useState(25);
  const [doneState, setDoneState] = useState(initialProgress.done); // courseId -> "done"
  const [readiness, setReadiness] = useState(initialProgress.readiness);

  const saveProgress = (done, ready) => {
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify({ done, readiness: ready })); } catch (e) {}
  };
  const markDone = (id) => {
    const done = { ...doneState, [id]: "done" };
    setDoneState(done);
    saveProgress(done, readiness);
  };
  const markReadiness = (id, n) => {
    const ready = { ...readiness, [id]: n };
    setReadiness(ready);
    saveProgress(doneState, ready);
  };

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
      ects: validEcts(newEcts),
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
      // Past exam: no per-day hours, the date has already gone.
      const studyDays = days == null || days < 0 ? null : Math.max(1, days - 2);
      // perDay is hours/day (est.mid is total hours).
      const perDay = days != null && days < 0 ? null : studyDays ? est.mid / studyDays : null;
      return { course, answer, est, days, perDay };
    });
    // totalPerDay (hours/day) only counts courses with a future exam date;
    // undated/past courses are flagged so the total is never read as complete.
    const totalPerDay = items.reduce((sum, i) => sum + (i.perDay || 0), 0);
    const partialPerDay = items.some((i) => i.perDay == null);
    const plan = { createdAt: new Date().toISOString(), hoursPerDay, items, totalPerDay, partialPerDay };
    setSaved(plan);
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(plan)); } catch (e) {}
    setStep(chosen.length + 2);
  };

  const deleteData = () => {
    const ok = window.confirm(t(
      "Θα διαγραφούν το πρόγραμμα ΚΑΙ όλα τα μαθήματά σου από αυτή τη συσκευή. Συνέχεια;",
      "This deletes your programme AND all your courses from this device. Continue?"
    ));
    if (!ok) return;
    try {
      localStorage.removeItem(PLAN_KEY);
      localStorage.removeItem(COURSE_KEY);
      localStorage.removeItem(PROGRESS_KEY);
    } catch (e) {}
    setSaved(null);
    setCourses([]);
    setSelected([]);
    setAnswers({});
    setDoneState({});
    setReadiness({});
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
          {(plan.partialPerDay || plan.items.some((i) => i.perDay == null)) && (
            <p className="uni-sub">{t(
              "Οι ώρες/μέρα υπολογίζονται μόνο για μαθήματα με μελλοντική ημερομηνία εξέτασης.",
              "Hours/day are only calculated for courses with a future exam date."
            )}</p>
          )}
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
                {days != null && days < 0
                  ? t(" · η εξέταση πέρασε", " · exam date has passed")
                  : days != null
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
                        onClick={() => markReadiness(course.id, n)}>
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <button type="button" className="uni-btn uni-btn-primary"
                  onClick={() => markDone(course.id)}>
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
        <Dial minutes={dialMinutes} setMinutes={setDialMinutes} lang={lang} max={720} />
        <div className="uni-chips">
          {[5, 10, 25, 45, 60, 90, 120, 180].map((m) => (
            <button key={m} type="button" aria-pressed={dialMinutes === m}
              className={"uni-chip" + (dialMinutes === m ? " is-on" : "")}
              onClick={() => setDialMinutes(m)}>
              {m >= 60 ? `${m / 60}h` : `${m}′`}
            </button>
          ))}
        </div>
        <Button type="button" size="lg" className="uni-start" onClick={startTimer}>
          {t("Ξεκίνα το χρονόμετρο", "Start the timer")}
        </Button>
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
