import React, { useEffect, useMemo, useState } from "react";
import Dial from "./Dial.jsx";
import { Button } from "./components/ui/button.jsx";
import { CalendarCheck, ClipboardCheck, RotateCcw, FileQuestion, CloudUpload, Trash2, Play, Check } from "lucide-react";

/* UniStudents study programme.
   Free for everyone. Local by default; account save only after explicit
   consent. The university connection lives on my-nepsis.html and its
   password is never stored or included in saved study data. */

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
      checks: parsed && parsed.checks && typeof parsed.checks === "object" ? parsed.checks : {},
      reviews: parsed && parsed.reviews && typeof parsed.reviews === "object" ? parsed.reviews : {},
      mocks: parsed && parsed.mocks && typeof parsed.mocks === "object" ? parsed.mocks : {},
    };
  } catch (e) {
    return { done: {}, readiness: {}, checks: {}, reviews: {}, mocks: {} };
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
  const [doneState, setDoneState] = useState(initialProgress.done);
  const [readiness, setReadiness] = useState(initialProgress.readiness);
  const [checks, setChecks] = useState(initialProgress.checks);
  const [reviews, setReviews] = useState(initialProgress.reviews);
  const [mocks, setMocks] = useState(initialProgress.mocks);
  const [activeCourseId, setActiveCourseId] = useState(() => savedPlan?.items?.[0]?.course?.id || "");
  const [activeTab, setActiveTab] = useState("today");
  const [mistakeDraft, setMistakeDraft] = useState("");
  const [mockScore, setMockScore] = useState("");
  const [mockTotal, setMockTotal] = useState("20");
  const [accountUser, setAccountUser] = useState(null);
  const [accountConsent, setAccountConsent] = useState(false);
  const [accountStatus, setAccountStatus] = useState("");
  const [remotePlan, setRemotePlan] = useState(null);
  const [accountBusy, setAccountBusy] = useState(false);

  const persistProgress = (next) => {
    try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(next)); } catch (e) {}
  };
  const saveProgress = (done, ready) => persistProgress({ done, readiness: ready, checks, reviews, mocks });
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

  const supabaseClient = () => {
    if (!window.supabase?.createClient) return null;
    if (!window.__nepsisStudentsSupabase) {
      window.__nepsisStudentsSupabase = window.supabase.createClient(
        "https://emhukqvetlhjgadgskbl.supabase.co",
        "sb_publishable_sdWqagLvXYQsmveUrmmw9g_neLoRMCl",
        window.NepsisGoogleAuth?.clientOptions ? window.NepsisGoogleAuth.clientOptions() : undefined
      );
    }
    return window.__nepsisStudentsSupabase;
  };
  useEffect(() => {
    const client = supabaseClient();
    if (!client?.auth?.getSession) return undefined;
    let alive = true;
    const applySession = async (session) => {
      const user = session?.user || null;
      if (!alive) return;
      setAccountUser(user);
      setRemotePlan(null);
      if (!user) return;
      const { data, error } = await client.from("study_plans").select("data,updated_at").eq("user_id", user.id).maybeSingle();
      if (!alive || error || !data?.data?.plan) return;
      setRemotePlan(data.data);
      setAccountStatus(lang === "el" ? "Βρέθηκε αποθηκευμένο πρόγραμμα στον λογαριασμό σου." : "A saved programme was found in your account.");
    };
    client.auth.getSession().then(({ data }) => applySession(data?.session)).catch(() => {});
    const sub = client.auth.onAuthStateChange((_event, session) => applySession(session));
    return () => { alive = false; sub?.data?.subscription?.unsubscribe?.(); };
  }, [lang]);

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
    setActiveCourseId(plan.items[0]?.course?.id || "");
    setActiveTab("today");
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(plan)); } catch (e) {}
    setStep(chosen.length + 2);
  };

  const deleteData = async () => {
    const ok = window.confirm(t(
      "Θα διαγραφούν το πρόγραμμα, η πρόοδος και τα μαθήματά σου από αυτή τη συσκευή και, αν είσαι συνδεδεμένος, από τον λογαριασμό Nepsis. Συνέχεια;",
      "This deletes your programme, progress and courses from this device and, if signed in, from your Nepsis account. Continue?"
    ));
    if (!ok) return;
    if (accountUser) {
      const client = supabaseClient();
      const { error } = await client.from("study_plans").delete().eq("user_id", accountUser.id);
      if (error) { setAccountStatus(t("Η διαγραφή από τον λογαριασμό δεν ολοκληρώθηκε. Τα τοπικά δεδομένα δεν διαγράφηκαν.", "Account deletion did not finish. Local data was not deleted.")); return; }
    }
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
    setChecks({});
    setReviews({});
    setMocks({});
    setRemotePlan(null);
    setAccountConsent(false);
    setAccountStatus(t("Διαγράφηκαν.", "Deleted."));
    setStep(0);
  };

  const startTimer = (minutes) => {
    const total = Math.max(5, Number(minutes) || dialMinutes);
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

  const saveToAccount = async () => {
    if (!accountUser || !accountConsent || !saved) return;
    setAccountBusy(true);
    const payload = { plan: saved, progress: { done: doneState, readiness, checks, reviews, mocks }, savedAt: new Date().toISOString() };
    const { error } = await supabaseClient().from("study_plans").upsert(
      { user_id: accountUser.id, data: payload, updated_at: new Date().toISOString() },
      { onConflict: "user_id" }
    );
    setAccountBusy(false);
    setAccountStatus(error
      ? t("Δεν αποθηκεύτηκε στον λογαριασμό. Το πρόγραμμα μένει σε αυτή τη συσκευή.", "Could not save to your account. The programme stays on this device.")
      : t("Αποθηκεύτηκε στον λογαριασμό Nepsis. Ο κωδικός φοιτητολογίου δεν αποθηκεύτηκε.", "Saved to your Nepsis account. Your university password was not saved."));
    if (!error) setRemotePlan(payload);
  };
  const loadFromAccount = () => {
    if (!remotePlan?.plan) return;
    const remote = remotePlan.plan;
    const progress = remotePlan.progress || {};
    setSaved(remote);
    setCourses((current) => {
      const known = new Set(current.map((c) => c.id));
      return [...current, ...remote.items.map((i) => i.course).filter((c) => !known.has(c.id))];
    });
    setSelected(remote.items.map((i) => i.course.id));
    setAnswers(Object.fromEntries(remote.items.map((i) => [i.course.id, i.answer || {}])));
    setHoursPerDay(remote.hoursPerDay || 2);
    setDoneState(progress.done || {}); setReadiness(progress.readiness || {});
    setChecks(progress.checks || {}); setReviews(progress.reviews || {}); setMocks(progress.mocks || {});
    persistProgress({ done: progress.done || {}, readiness: progress.readiness || {}, checks: progress.checks || {}, reviews: progress.reviews || {}, mocks: progress.mocks || {} });
    try { localStorage.setItem(PLAN_KEY, JSON.stringify(remote)); } catch (e) {}
    setActiveCourseId(remote.items[0]?.course?.id || "");
    setStep(remote.items.length + 2);
    setAccountStatus(t("Φορτώθηκε το αποθηκευμένο πρόγραμμα.", "Saved programme loaded."));
  };

  const plan = step === chosen.length + 2 ? saved : null;
  const activeItem = plan?.items?.find((i) => i.course.id === activeCourseId) || plan?.items?.[0] || null;
  const todayMinutes = activeItem?.perDay ? Math.max(5, Math.round(activeItem.perDay * 60)) : 25;
  const activeCheck = activeItem ? checks[activeItem.course.id] : null;
  const activeMock = activeItem ? mocks[activeItem.course.id] : null;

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
          "Η σύνδεση φοιτητολογίου είναι ξεχωριστή και ο κωδικός της δεν αποθηκεύεται ποτέ. Το πρόγραμμα μένει τοπικά, εκτός αν επιλέξεις ρητά αποθήκευση στον λογαριασμό Nepsis. Η σύνδεση γίνεται μέσω UniStudents API· το Nepsis δεν συνδέεται ούτε εγκρίνεται από το UniStudents ή τα πανεπιστήμια.",
          "University sign-in is separate and its password is never stored. Your programme stays local unless you explicitly choose Nepsis account save. Connection uses the UniStudents API; Nepsis is not affiliated with or endorsed by UniStudents or the universities."
        )}</small>
        <small className="uni-foreign-note">{t(
          "Εξωτερικού: European University Cyprus, LSE, UCL, Complutense Madrid, Amsterdam και Southampton δεν υποστηρίζονται ακόμη από το UniStudents API που τρέχουμε, γι' αυτό δεν εμφανίζονται ως επιλογές σύνδεσης.",
          "Abroad: European University Cyprus, LSE, UCL, Complutense Madrid, Amsterdam and Southampton are not yet supported by the UniStudents API we run, so they are not shown as sign-in options."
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

          {activeItem && (
            <section className="uni-workspace" aria-label={t("Μάθημα", "Course")}>
              <div className="uni-workspace-head">
                <div>
                  <span className="uni-eyebrow">{t("Μέσα στο μάθημα", "Inside the course")}</span>
                  <h3>{activeItem.course.name}</h3>
                </div>
                <span className="uni-workspace-badge">{todayMinutes}′ {t("σήμερα", "today")}</span>
              </div>
              {plan.items.length > 1 && (
                <div className="uni-course-switch" aria-label={t("Διάλεξε μάθημα", "Choose course")}>
                  {plan.items.map((item) => (
                    <button key={item.course.id} type="button" aria-pressed={activeItem.course.id === item.course.id}
                      className={activeItem.course.id === item.course.id ? "is-on" : ""}
                      onClick={() => { setActiveCourseId(item.course.id); setMistakeDraft(checks[item.course.id]?.mistakes || ""); }}>
                      {item.course.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="uni-tabs" role="tablist" aria-label={t("Καρτέλες μαθήματος", "Course tabs")}>
                {[
                  ["today", CalendarCheck, t("Σήμερα", "Today")],
                  ["check", ClipboardCheck, t("Έλεγχος", "Check")],
                  ["review", RotateCcw, t("Επανάληψη", "Review")],
                  ["mock", FileQuestion, t("Mock", "Mock")],
                ].map(([key, Icon, label]) => (
                  <button key={key} type="button" role="tab" aria-selected={activeTab === key}
                    className={"uni-tab" + (activeTab === key ? " is-on" : "")}
                    onClick={() => setActiveTab(key)}>
                    <Icon size={20} strokeWidth={2.4} aria-hidden="true" /><span>{label}</span>
                  </button>
                ))}
              </div>

              {activeTab === "today" && (
                <div className="uni-tab-panel" role="tabpanel">
                  <span className="uni-panel-kicker">{t("Μία καθαρή συνεδρία", "One clear session")}</span>
                  <h4>{t(`Διάβασε ${todayMinutes} λεπτά, χωρίς κινητό.`, `Study for ${todayMinutes} minutes, phone away.`)}</h4>
                  <p>{activeItem.days != null && activeItem.days >= 0
                    ? t(`Εξέταση σε ${activeItem.days} μέρες. Σήμερα κλείνεις ένα κομμάτι και μετά κάνεις έλεγχο 3 λεπτών.`, `Exam in ${activeItem.days} days. Close one chunk today, then do a 3-minute check.`)
                    : t("Κλείσε ένα κομμάτι σήμερα και μετά κάνε έλεγχο 3 λεπτών.", "Close one chunk today, then do a 3-minute check.")}</p>
                  <button type="button" className="uni-btn uni-btn-primary uni-panel-cta" onClick={() => startTimer(todayMinutes)}>
                    <Play size={20} aria-hidden="true" /> {t(`Ξεκίνα ${todayMinutes}′`, `Start ${todayMinutes} min`)}
                  </button>
                </div>
              )}

              {activeTab === "check" && (
                <div className="uni-tab-panel" role="tabpanel">
                  <span className="uni-panel-kicker">{t("Έλεγχος 3 λεπτών", "3-minute check")}</span>
                  <h4>{t("Τι θυμάσαι χωρίς να κοιτάς;", "What do you remember without looking?")}</h4>
                  <p>{t("Γράψε τα λάθη ή τα σημεία που κόλλησες. Θα γυρίσουν στην Επανάληψη.", "Write mistakes or sticking points. They will return in Review.")}</p>
                  <textarea className="uni-textarea" rows="4" maxLength="1200" value={mistakeDraft}
                    onChange={(e) => setMistakeDraft(e.target.value)}
                    placeholder={t("Π.χ. μπερδεύω τον ορισμό…", "E.g. I mix up the definition…")}
                    aria-label={t("Λάθη και σημεία που κόλλησες", "Mistakes and sticking points")} />
                  <span className="uni-label">{t("Πόσο σίγουρος είσαι;", "How confident are you?")}</span>
                  <div className="uni-chips">
                    {[1,2,3,4,5].map((n) => (
                      <button key={n} type="button" aria-pressed={activeCheck?.confidence === n}
                        className={"uni-chip" + (activeCheck?.confidence === n ? " is-on" : "")}
                        onClick={() => {
                          const next = { ...checks, [activeItem.course.id]: { mistakes: mistakeDraft.trim(), confidence: n, updatedAt: new Date().toISOString() } };
                          setChecks(next); persistProgress({ done: doneState, readiness, checks: next, reviews, mocks });
                        }}>{n}</button>
                    ))}
                  </div>
                  <button type="button" className="uni-btn uni-btn-primary uni-panel-cta" onClick={() => {
                    const next = { ...checks, [activeItem.course.id]: { mistakes: mistakeDraft.trim(), confidence: activeCheck?.confidence || null, updatedAt: new Date().toISOString() } };
                    setChecks(next); persistProgress({ done: doneState, readiness, checks: next, reviews, mocks }); setActiveTab("review");
                  }}><Check size={20} aria-hidden="true" /> {t("Αποθήκευσε έλεγχο", "Save check")}</button>
                </div>
              )}

              {activeTab === "review" && (
                <div className="uni-tab-panel" role="tabpanel">
                  <span className="uni-panel-kicker">{t("Επανάληψη 5 λεπτών", "5-minute review")}</span>
                  <h4>{activeCheck?.mistakes ? t("Τα λάθη σου, έτοιμα για αύριο.", "Your mistakes, ready for tomorrow.") : t("Δεν υπάρχουν λάθη ακόμα.", "No mistakes saved yet.")}</h4>
                  {activeCheck?.mistakes
                    ? <div className="uni-review-box">{activeCheck.mistakes}</div>
                    : <p>{t("Κάνε πρώτα έναν Έλεγχο και γράψε τι κόλλησε.", "Do a Check first and write what stuck.")}</p>}
                  {reviews[activeItem.course.id] && <p className="uni-success">{t("Έγινε επανάληψη ✓", "Reviewed ✓")}</p>}
                  <button type="button" className="uni-btn uni-btn-primary uni-panel-cta" disabled={!activeCheck?.mistakes}
                    onClick={() => {
                      const next = { ...reviews, [activeItem.course.id]: new Date().toISOString() };
                      setReviews(next); persistProgress({ done: doneState, readiness, checks, reviews: next, mocks });
                    }}><RotateCcw size={20} aria-hidden="true" /> {t("Το επανέλαβα", "I reviewed it")}</button>
                </div>
              )}

              {activeTab === "mock" && (
                <div className="uni-tab-panel" role="tabpanel">
                  <span className="uni-panel-kicker">{t("Mock exam", "Mock exam")}</span>
                  <h4>{activeItem.days != null && activeItem.days <= 7 ? t("Εβδομάδα εξέτασης: ώρα για mock.", "Exam week: mock time.") : t("Κράτα το mock για την τελευταία εβδομάδα.", "Keep the mock for the final week.")}</h4>
                  <p>{t("Βάλε σκορ από παλιά θέματα ή δικό σου τεστ. Δεν είναι βαθμός, είναι σήμα.", "Enter a score from past papers or your own test. It is a signal, not a grade.")}</p>
                  <div className="uni-mock-row">
                    <label>{t("Σωστά", "Correct")}<input inputMode="numeric" value={mockScore} onChange={(e) => setMockScore(e.target.value.replace(/[^0-9]/g, ""))} /></label>
                    <span>/</span>
                    <label>{t("Σύνολο", "Total")}<input inputMode="numeric" value={mockTotal} onChange={(e) => setMockTotal(e.target.value.replace(/[^0-9]/g, ""))} /></label>
                  </div>
                  {activeMock && <p className="uni-success">{t(`Τελευταίο mock: ${activeMock.score}/${activeMock.total}`, `Latest mock: ${activeMock.score}/${activeMock.total}`)}</p>}
                  <button type="button" className="uni-btn uni-btn-primary uni-panel-cta"
                    disabled={!mockScore || !mockTotal || Number(mockTotal) <= 0 || Number(mockScore) > Number(mockTotal)}
                    onClick={() => {
                      const next = { ...mocks, [activeItem.course.id]: { score: Number(mockScore), total: Number(mockTotal), updatedAt: new Date().toISOString() } };
                      setMocks(next); persistProgress({ done: doneState, readiness, checks, reviews, mocks: next });
                    }}><FileQuestion size={20} aria-hidden="true" /> {t("Αποθήκευσε mock", "Save mock")}</button>
                </div>
              )}
            </section>
          )}

          <section className="uni-account" aria-label={t("Αποθήκευση στον λογαριασμό", "Account save")}>
            <div>
              <span className="uni-eyebrow">{t("Λογαριασμός Nepsis", "Nepsis account")}</span>
              <h3>{accountUser ? t("Αποθήκευση προόδου στον λογαριασμό σου", "Save progress to your account") : t("Συνδέσου στο Nepsis για αποθήκευση", "Sign in to Nepsis to save")}</h3>
              <p>{t(
                "Μόνο με δική σου επιλογή αποθηκεύονται μαθήματα προτεραιότητας, πρόγραμμα, έλεγχοι, επαναλήψεις και mock. Ο κωδικός φοιτητολογίου δεν αποθηκεύεται ποτέ.",
                "Only with your explicit choice do priority courses, programme, checks, reviews and mocks save. Your university password is never saved."
              )}</p>
            </div>
            {accountUser ? (
              <>
                <label className="uni-consent">
                  <input type="checkbox" checked={accountConsent} onChange={(e) => setAccountConsent(e.target.checked)} />
                  <span>{t("Αποθήκευση στον λογαριασμό μου", "Save to my account")}</span>
                </label>
                <div className="uni-row">
                  <button type="button" className="uni-btn uni-btn-primary" disabled={!accountConsent || accountBusy} onClick={saveToAccount}>
                    <CloudUpload size={20} aria-hidden="true" /> {accountBusy ? t("Αποθηκεύεται…", "Saving…") : t("Αποθήκευσε", "Save")}
                  </button>
                  {remotePlan && <button type="button" className="uni-btn uni-btn-ghost" onClick={loadFromAccount}>{t("Φόρτωσε αποθηκευμένο", "Load saved")}</button>}
                </div>
              </>
            ) : (
              <a className="uni-btn uni-btn-primary uni-account-link" href="my-nepsis.html">{t("Σύνδεση Nepsis", "Sign in to Nepsis")}</a>
            )}
            {accountStatus && <p className="uni-account-status" role="status">{accountStatus}</p>}
          </section>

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
        {t("Διαγραφή αποθηκευμένων μαθημάτων και προόδου", "Delete saved courses and progress")}
      </button>
    </div>
  );
}
