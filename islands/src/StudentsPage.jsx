import React, { useEffect, useMemo, useState } from "react";
import Dial from "./Dial.jsx";
import { Button } from "./components/ui/button.jsx";
import { CalendarCheck, ClipboardCheck, RotateCcw, FileQuestion, CloudUpload, Play, Check, GraduationCap, ArrowLeft, LockKeyhole, ExternalLink, PenLine } from "lucide-react";

/* UniStudents study programme.
   Free for everyone. Local by default; account save only after explicit
   consent. Everything lives on the Students page: the only separate
   screen is the academic sign-in, and its password is never stored or
   included in saved study data. */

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

const UNIVERSITIES = [
  ["aspete", "Α.Σ.ΠΑΙ.Τ.Ε.", "ASPETE"],
  ["auth", "Αριστοτέλειο Πανεπιστήμιο Θεσσαλονίκης", "Aristotle University of Thessaloniki"],
  ["aua", "Γεωπονικό Πανεπιστήμιο Αθηνών", "Agricultural University of Athens"],
  ["duth", "Δημοκρίτειο Πανεπιστήμιο Θράκης", "Democritus University of Thrace"],
  ["ihu", "Διεθνές Πανεπιστήμιο Ελλάδος", "International Hellenic University"],
  ["ntua", "Εθνικό Μετσόβιο Πολυτεχνείο", "National Technical University of Athens"],
  ["uoa", "Εθνικό και Καποδιστριακό Πανεπιστήμιο Αθηνών", "National and Kapodistrian University of Athens"],
  ["hmu", "Ελληνικό Μεσογειακό Πανεπιστήμιο", "Hellenic Mediterranean University"],
  ["ionio", "Ιόνιο Πανεπιστήμιο", "Ionian University"],
  ["aueb", "Οικονομικό Πανεπιστήμιο Αθηνών", "Athens University of Economics and Business"],
  ["aegean", "Πανεπιστήμιο Αιγαίου", "University of the Aegean"],
  ["uniwa", "Πανεπιστήμιο Δυτικής Αττικής", "University of West Attica"],
  ["uowm", "Πανεπιστήμιο Δυτικής Μακεδονίας", "University of Western Macedonia"],
  ["uoi", "Πανεπιστήμιο Ιωαννίνων", "University of Ioannina"],
  ["uoc", "Πανεπιστήμιο Κρήτης", "University of Crete"],
  ["upatras", "Πανεπιστήμιο Πατρών", "University of Patras"],
  ["unipi", "Πανεπιστήμιο Πειραιώς", "University of Piraeus"],
  ["uop", "Πανεπιστήμιο Πελοποννήσου", "University of the Peloponnese"],
  ["panteion", "Πάντειο Πανεπιστήμιο", "Panteion University"],
  ["tuc", "Πολυτεχνείο Κρήτης", "Technical University of Crete"],
  ["teiwest", "Πρώην ΤΕΙ Δυτικής Ελλάδας", "Former Technological Educational Institute of Western Greece"],
  ["hua", "Χαροκόπειο Πανεπιστήμιο", "Harokopio University"],
  ["york", "York University", "York University"],
];

// Official student portals verified live (HTTP 200) 2026-12-16. Only
// institutions with a verified official destination get a portal button;
// the rest use automatic import or manual courses, never a guessed link.
const OFFICIAL_PORTALS = {
  ihu: "https://uniportal.ihu.gr/",
  auth: "https://sis.auth.gr/",
  uoa: "https://my-uni.uoa.gr/",
  upatras: "https://progress.upatras.gr/",
  uoi: "https://classweb.uoi.gr/",
  uowm: "https://sis.uowm.gr/",
  york: "https://wrem.sis.yorku.ca/Apps/WebObjects/ydml.woa/wa/DirectAction/document?name=GradeReportv1%2F",
};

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
  const [view, setView] = useState("students"); // students | academic-connect
  const [connectStatus, setConnectStatus] = useState("");
  const [connectBusy, setConnectBusy] = useState(false);
  const [connectUniversity, setConnectUniversity] = useState("");
  const [accountEmail, setAccountEmail] = useState("");
  const [signInBusy, setSignInBusy] = useState(false);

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
    if (client && window.NepsisGoogleAuth?.watchPopupCompletion) window.NepsisGoogleAuth.watchPopupCompletion(client);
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

  const openAcademicConnect = () => {
    setConnectStatus("");
    setView("academic-connect");
    requestAnimationFrame(() => window.scrollTo(0, 0));
  };
  const closeAcademicConnect = () => {
    setView("students");
    requestAnimationFrame(() => window.scrollTo(0, 0));
  };
  const openManualCourses = () => {
    setView("students");
    setStep(0);
    requestAnimationFrame(() => {
      const input = document.getElementById("uniManualName");
      if (input) { input.scrollIntoView({ block: "center" }); input.focus({ preventScroll: true }); }
    });
  };
  const importAcademicCourses = (payload) => {
    const student = payload?.student || {};
    const pools = [];
    if (Array.isArray(student.grades?.semesters)) pools.push(student.grades.semesters);
    if (Array.isArray(student.progress?.semesters)) pools.push(student.progress.semesters);
    const incoming = [];
    pools.forEach((semesters) => semesters.forEach((semester) => {
      (Array.isArray(semester.courses) ? semester.courses : []).forEach((course) => {
        const name = String(course?.name || "").trim().slice(0, 120);
        if (!name) return;
        const passed = course.isExempted === true || course.latestExamGrade?.isPassed === true ||
          (typeof course.grade === "number" && course.grade >= 5) ||
          (typeof course.latestExamGrade?.grade === "number" && course.latestExamGrade.grade >= 5);
        incoming.push({
          id: String(course.id || course.displayCode || name).toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 64) || name,
          name, ects: validEcts(course.ects), examDate: "", status: passed ? "passed" : "owed",
        });
      });
    }));
    const owed = incoming.filter((c) => c.status !== "passed");
    if (!owed.length) return 0;
    setCourses((current) => {
      const known = new Set(current.map((c) => c.id));
      const knownNames = new Set(current.map((c) => c.name.toLocaleLowerCase("el")));
      const fresh = owed.filter((c) => !known.has(c.id) && !knownNames.has(c.name.toLocaleLowerCase("el")));
      const next = [...current, ...fresh.map(({ status, ...c }) => c)];
      try {
        const parsed = JSON.parse(localStorage.getItem(COURSE_KEY) || "null") || { courses: [] };
        const stored = Array.isArray(parsed.courses) ? parsed.courses : [];
        const storedIds = new Set(stored.map((c) => String(c.id)));
        parsed.courses = [...stored, ...fresh.filter((c) => !storedIds.has(c.id)).map((c) => ({ ...c, minutes: 0 }))];
        localStorage.setItem(COURSE_KEY, JSON.stringify(parsed));
      } catch (e) {}
      return next;
    });
    return owed.length;
  };
  const submitAcademicConnect = async (event) => {
    event.preventDefault();
    if (connectBusy) return;
    const form = event.currentTarget;
    const university = form.elements.university.value;
    const usernameInput = form.elements.username;
    const passwordInput = form.elements.password;
    if (university === "york") {
      window.open(OFFICIAL_PORTALS.york, "_blank", "noopener,noreferrer");
      setConnectStatus(t("Άνοιξε η επίσημη αναφορά York. Μετά πρόσθεσε τα μαθήματα χειροκίνητα.", "York official report opened. Then add courses manually."));
      return;
    }
    const config = window.NepsisStudentPortalConfig || {};
    if (config.enabled !== true || typeof config.apiBaseUrl !== "string" || !config.apiBaseUrl.startsWith("https://")) {
      setConnectStatus(t("Η σύνδεση δεν είναι διαθέσιμη αυτή τη στιγμή.", "Connection is not available right now."));
      return;
    }
    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    if (!university || !username || !password) {
      setConnectStatus(t("Συμπλήρωσε πανεπιστήμιο, όνομα χρήστη και κωδικό.", "Choose your university and enter username and password."));
      return;
    }
    setConnectBusy(true);
    setConnectStatus(t("Συνδέεται… Μπορεί να πάρει λίγο.", "Connecting… This can take a moment."));
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 90000);
    try {
      const response = await fetch(config.apiBaseUrl.replace(/\/+$/, "") + "/api/student/" + encodeURIComponent(university), {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ username, password }),
        credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", redirect: "error",
        signal: controller.signal,
      });
      let body = null;
      try { body = await response.json(); } catch (e) { body = null; }
      if (response.status === 401) throw new Error("invalid");
      if (response.status === 429) throw new Error("rate");
      if ([403, 404, 405, 502, 503, 504].includes(response.status)) throw new Error("service");
      if (response.status === 408 || response.status === 504) throw new Error("timeout");
      if (response.status === 400 && body?.captchaSystem) throw new Error("captcha");
      if (!response.ok || !body?.student) throw new Error("failed");
      const count = importAcademicCourses(body);
      usernameInput.value = "";
      passwordInput.value = "";
      setStep(0);
      setView("students");
      setConnectStatus(count
        ? t(`Συνδέθηκες. ${count} μαθήματα είναι εδώ. Διάλεξε έως 3.`, `Connected. ${count} courses are here. Choose up to 3.`)
        : t("Συνδέθηκες, αλλά δεν βρέθηκαν μαθήματα για πρόγραμμα.", "Connected, but no courses were found for a programme."));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      passwordInput.value = "";
      setConnectStatus(error?.message === "invalid"
        ? t("Λάθος στοιχεία. Έλεγξε όνομα χρήστη και κωδικό.", "Wrong details. Check username and password.")
        : error?.message === "captcha"
          ? t("Το φοιτητολόγιο ζήτησε επιπλέον επαλήθευση.", "The portal asked for extra verification.")
          : error?.message === "timeout" || error?.name === "AbortError"
            ? t("Η σύνδεση άργησε. Δοκίμασε ξανά ή βάλε τα μαθήματα χειροκίνητα.", "Connection timed out. Try again or add courses manually.")
            : error?.message === "rate"
              ? t("Πολλές προσπάθειες. Περίμενε ένα λεπτό.", "Too many attempts. Wait a minute.")
              : t("Η υπηρεσία σύνδεσης είναι κάτω αυτή τη στιγμή. Δεν φταίνε τα στοιχεία σου. Δοκίμασε αργότερα ή βάλε τα μαθήματα χειροκίνητα.", "The connection service is down right now. Your details are not the problem. Try later or add courses manually."));
    } finally {
      window.clearTimeout(timeout);
      setConnectBusy(false);
    }
  };
  const signInGoogleInline = async (event) => {
    const client = supabaseClient();
    if (!client || !window.NepsisGoogleAuth?.signIn) {
      setAccountStatus(t("Η σύνδεση Nepsis δεν είναι διαθέσιμη αυτή τη στιγμή.", "Nepsis sign-in is not available right now."));
      return;
    }
    await window.NepsisGoogleAuth.signIn({
      client, button: event.currentTarget, lang,
      onMessage: (text) => setAccountStatus(text || ""),
      onError: () => setAccountStatus(t("Δεν έγινε η σύνδεση. Δοκίμασε ξανά.", "Sign-in failed. Try again.")),
    });
  };
  const signInEmailInline = async (event) => {
    event.preventDefault();
    const client = supabaseClient();
    const email = accountEmail.trim();
    if (!client || !email) return;
    setSignInBusy(true);
    const { error } = await client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: new URL("students.html", window.location.href).toString() },
    });
    setSignInBusy(false);
    setAccountStatus(error
      ? t("Δεν στάλθηκε ο σύνδεσμος. Έλεγξε το email.", "The link was not sent. Check the email.")
      : t("Στάλθηκε σύνδεσμος στο email σου.", "A sign-in link is on its way to your email."));
  };

  const plan = step === chosen.length + 2 ? saved : null;
  const activeItem = plan?.items?.find((i) => i.course.id === activeCourseId) || plan?.items?.[0] || null;
  const todayMinutes = activeItem?.perDay ? Math.max(5, Math.round(activeItem.perDay * 60)) : 25;
  const activeCheck = activeItem ? checks[activeItem.course.id] : null;
  const activeMock = activeItem ? mocks[activeItem.course.id] : null;

  if (view === "academic-connect") {
    return (
      <div className="uni-page uni-connect-page">
        <button type="button" className="uni-back" onClick={closeAcademicConnect}>
          <ArrowLeft size={20} aria-hidden="true" /> {t("Πίσω στα μαθήματα", "Back to courses")}
        </button>
        <section className="uni-connect-screen" aria-label={t("Σύνδεση ακαδημαϊκού λογαριασμού", "Academic account sign-in")}>
          <div className="uni-connect-copy">
            <span className="uni-eyebrow">{t("Φοιτητές", "Students")}</span>
            <h1>{t("Σύνδεση πανεπιστημίου", "Connect university")}</h1>
            <p>{t("Μόνο για να έρθουν τα μαθήματά σου εδώ.", "Only to bring your courses here.")}</p>
            <p className="uni-connect-safe"><LockKeyhole size={18} aria-hidden="true" /> {t("Ο κωδικός δεν αποθηκεύεται.", "Your password is not stored.")}</p>
          </div>
          <form className="uni-connect-form" autoComplete="off" onSubmit={submitAcademicConnect}>
            <label htmlFor="uniUniversity">{t("Πανεπιστήμιο", "University")}</label>
            <select id="uniUniversity" name="university" required value={connectUniversity} onChange={(e) => setConnectUniversity(e.target.value)}>
              <option value="">{t("Διάλεξε πανεπιστήμιο", "Choose university")}</option>
              {UNIVERSITIES.map(([value, el, en]) => <option key={value} value={value}>{t(el, en)}</option>)}
            </select>
            <label htmlFor="uniUsername">{t("Όνομα χρήστη", "Username")}</label>
            <input id="uniUsername" name="username" type="text" maxLength="160" autoComplete="off" autoCapitalize="none" spellCheck="false" required />
            <label htmlFor="uniPassword">{t("Κωδικός", "Password")}</label>
            <input id="uniPassword" name="password" type="password" maxLength="256" autoComplete="new-password" required />
            <button type="submit" className="uni-btn uni-btn-primary uni-connect-submit" disabled={connectBusy} aria-busy={connectBusy}>
              <GraduationCap size={21} aria-hidden="true" /> {connectBusy ? t("Συνδέεται…", "Connecting…") : t("Σύνδεση", "Connect")}
            </button>
            {connectStatus && <p className="uni-connect-status" role="status" aria-live="polite">{connectStatus}</p>}
          </form>
          <div className="uni-connect-alt">
            <span>{t("Ή αλλιώς", "Or another way")}</span>
            {OFFICIAL_PORTALS[connectUniversity] ? (
              <a className="uni-alt-btn" href={OFFICIAL_PORTALS[connectUniversity]} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={20} aria-hidden="true" /> {t("Άνοιξε το portal της σχολής σου", "Open your university portal")}
              </a>
            ) : (
              <p>{connectUniversity
                ? t("Για αυτή τη σχολή δεν έχουμε επαληθευμένο portal link ακόμα.", "No verified portal link for this university yet.")
                : t("Διάλεξε πανεπιστήμιο για το επίσημο portal του, όπου υπάρχει.", "Choose a university for its official portal, where available.")}</p>
            )}
            <button type="button" className="uni-alt-btn" onClick={openManualCourses}>
              <PenLine size={20} aria-hidden="true" /> {t("Βάλε μαθήματα χειροκίνητα", "Add courses manually")}
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="uni-page">
      <header className="uni-hero">
        <span className="uni-eyebrow">{t("Φοιτητές", "Students")}</span>
        <h1>{t("Τα μαθήματά σου.", "Your courses.")}</h1>
        <p>{t("Συνδέσου. Διάλεξε. Ξεκίνα.", "Connect. Choose. Start.")}</p>
        <button type="button" className="uni-connect" onClick={openAcademicConnect}>
          <GraduationCap size={22} aria-hidden="true" />
          {t("Σύνδεση πανεπιστημίου", "Connect university")}
        </button>
        {connectStatus && <p className="uni-connect-return" role="status">{connectStatus}</p>}
        <a className="uni-faq-link" href="faq.html#unistudents">
          {t("Πώς δουλεύει;", "How does it work?")}
        </a>
      </header>

      {step === 0 && (
        <section className="uni-card" aria-label={t("Διάλεξε μαθήματα", "Pick courses")}>
          <h2>{t("Διάλεξε έως 3 μαθήματα", "Choose up to 3 courses")}</h2>
          {courses.length === 0 && (
            <p className="uni-empty">{t("Συνδέσου ή πρόσθεσε μάθημα.", "Connect or add a course.")}</p>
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
          <h3 className="uni-manual-title">{t("Χειροκίνητα μαθήματα", "Manual courses")}</h3>
          <div className="uni-add">
            <input id="uniManualName"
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
          <h2>{t("Διάλεξε μάθημα", "Choose a course")}</h2>
          {plan.totalPerDay > plan.hoursPerDay && (
            <p className="uni-warn">{t(
              `Οι ώρες δεν βγαίνουν με ${plan.hoursPerDay} ώρες/μέρα. Χρειάζεσαι περίπου ${plan.totalPerDay.toFixed(1)} ώρες/μέρα, ή λιγότερα μαθήματα, ή πιο ρεαλιστικό στόχο.`,
              `This does not fit in ${plan.hoursPerDay}h/day. You need about ${plan.totalPerDay.toFixed(1)}h/day, fewer courses, or a more realistic goal.`
            )}</p>
          )}
          {activeItem && (
            <section className="uni-workspace" aria-label={t("Μάθημα", "Course")}>
              <div className="uni-workspace-head">
                <div>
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
                  <h4>{t(`Διάβασε ${todayMinutes}′`, `Study ${todayMinutes} min`)}</h4>
                  {activeItem.days != null && (
                    <p className="uni-days">{activeItem.days < 0
                      ? t("η εξέταση πέρασε", "Exam date has passed")
                      : t(`Εξέταση σε ${activeItem.days} μέρες`, `Exam in ${activeItem.days} days`)}</p>
                  )}
                  <button type="button" className="uni-btn uni-btn-primary uni-panel-cta" onClick={() => startTimer(todayMinutes)}>
                    <Play size={20} aria-hidden="true" /> {t(`Ξεκίνα ${todayMinutes}′`, `Start ${todayMinutes} min`)}
                  </button>
                </div>
              )}

              {activeTab === "check" && (
                <div className="uni-tab-panel" role="tabpanel">
                  <h4>{t("Τι κόλλησε;", "What stuck?")}</h4>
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
                  <h4>{activeCheck?.mistakes ? t("Επανάλαβε αυτά.", "Review these.") : t("Τίποτα ακόμα.", "Nothing yet.")}</h4>
                  {activeCheck?.mistakes
                    ? <div className="uni-review-box">{activeCheck.mistakes}</div>
                    : <p>{t("Κάνε πρώτα Έλεγχο.", "Do a Check first.")}</p>}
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
                  <h4>{t("Mock σκορ", "Mock score")}</h4>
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

          <section className="uni-account" aria-label={t("Αποθήκευση", "Save")}>
            <h3>{t("Αποθήκευση προόδου", "Save progress")}</h3>
            {accountUser ? (
              <>
                <label className="uni-consent">
                  <input type="checkbox" checked={accountConsent} onChange={(e) => setAccountConsent(e.target.checked)} />
                  <span>{t("Στον λογαριασμό μου", "To my account")}</span>
                </label>
                <div className="uni-row">
                  <button type="button" className="uni-btn uni-btn-primary" disabled={!accountConsent || accountBusy} onClick={saveToAccount}>
                    <CloudUpload size={20} aria-hidden="true" /> {accountBusy ? t("Αποθηκεύεται…", "Saving…") : t("Αποθήκευσε", "Save")}
                  </button>
                  {remotePlan && <button type="button" className="uni-btn uni-btn-ghost" onClick={loadFromAccount}>{t("Φόρτωσε", "Load")}</button>}
                </div>
              </>
            ) : (
              <div className="uni-inline-signin">
                <button type="button" className="uni-btn uni-btn-primary" onClick={signInGoogleInline}>
                  {t("Συνέχεια με Google", "Continue with Google")}
                </button>
                <form className="uni-email-signin" onSubmit={signInEmailInline}>
                  <input type="email" value={accountEmail} onChange={(e) => setAccountEmail(e.target.value)}
                    placeholder={t("Το email σου", "Your email")} autoComplete="email" inputMode="email" required
                    aria-label={t("Email για σύνδεση Nepsis", "Email for Nepsis sign-in")} />
                  <button type="submit" className="uni-btn uni-btn-ghost" disabled={signInBusy}>
                    {signInBusy ? t("Στέλνεται…", "Sending…") : t("Στείλε σύνδεσμο", "Send link")}
                  </button>
                </form>
              </div>
            )}
            {accountStatus && <p className="uni-account-status" role="status">{accountStatus}</p>}
          </section>

          <button type="button" className="uni-btn uni-btn-ghost" onClick={() => setStep(0)}>
            {t("Αλλαγή μαθημάτων", "Change courses")}
          </button>
        </section>
      )}

      <section className="uni-card uni-timer-card" aria-label={t("Χρονόμετρο", "Timer")}>
        <h2>{t("Χρονόμετρο", "Timer")}</h2>
        <Dial minutes={dialMinutes} setMinutes={setDialMinutes} lang={lang} max={720} />
        <Button type="button" size="lg" className="uni-start" onClick={startTimer}>
          {t("Ξεκίνα", "Start")}
        </Button>
      </section>

      <button type="button" className="uni-delete" onClick={deleteData}>
        {t("Διαγραφή δεδομένων", "Delete data")}
      </button>
    </div>
  );
}
