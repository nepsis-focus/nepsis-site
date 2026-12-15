import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("Student Portal renders the documented UniStudents response schema", async () => {
  const js = await read("../assets/js/student-portal.js");
  for (const field of [
    "student.info", "student.grades", "info.firstName", "info.lastName",
    "info.department", "info.registrationYear", "info.semester",
    "grades.totalPassedCourses", "grades.totalAverageGrade", "grades.totalEcts",
    "semester.courses", "course.name", "course.grade", "course.examPeriod"
  ]) {
    assert.ok(js.includes(field), `missing response field mapping: ${field}`);
  }
  assert.ok(!js.includes("progress.averageGrade"));
  assert.ok(!js.includes("progress.passedCourses"));
});

test("Student Portal never persists student credentials or sends them to analytics", async () => {
  const js = await read("../assets/js/student-portal.js");
  for (const forbidden of ["localStorage", "sessionStorage", "document.cookie", "posthog", "umami", "analytics"]) {
    assert.ok(!js.toLowerCase().includes(forbidden.toLowerCase()), `unexpected credential persistence or analytics reference: ${forbidden}`);
  }
  assert.ok(js.includes('username.value = ""'));
  assert.ok(js.includes('password.value = ""'));
  assert.ok(js.includes('credentials: "omit"'));
  assert.ok(js.includes('cache: "no-store"'));
});

test("York University never sends credentials to the UniStudents API", async () => {
  const html = await read("../my-nepsis.html");
  const js = await read("../assets/js/student-portal.js");
  assert.ok(html.includes('<option value="york"'));
  assert.ok(html.includes('id="studentYorkPortalLink"'));
  assert.ok(html.includes('href="https://wrem.sis.yorku.ca/Apps/WebObjects/ydml.woa/wa/DirectAction/document?name=GradeReportv1%2F"'));
  assert.ok(html.includes('rel="noopener noreferrer"'));
  assert.ok(js.includes('university.value === "york"'));
  assert.ok(js.includes('selectedUniversity === "york"'));
  assert.ok(js.includes('username.required = !isYork'));
  assert.ok(js.includes('password.required = !isYork'));
});

test("Student Portal is enabled only through the deployed Cloudflare Worker", async () => {
  const config = await read("../assets/js/student-portal-config.js");
  assert.ok(config.includes("enabled: true"));
  assert.ok(config.includes('apiBaseUrl: "https://nepsis-student-api-proxy.nepsis-corp.workers.dev"'));
  assert.ok(!config.includes("API_PROXY_SECRET"));
  assert.ok(!config.includes("X-Nepsis-Proxy-Secret"));
});

test("Cloudflare proxy validates origin, institutions, payload, shared secret and rate limits", async () => {
  const worker = await read("../cloudflare/student-api-proxy/src/index.js");
  const wrangler = await read("../cloudflare/student-api-proxy/wrangler.toml");
  for (const expected of [
    'https://nepsis-focus.github.io', "ALLOWED_UNIVERSITIES", "rawBody.length > 16384",
    "API_PROXY_SECRET", "X-Nepsis-Proxy-Secret", "STUDENT_PORTAL_LIMITER.limit",
    "CF-Connecting-IP", 'rate_limited', '}, 429,', 'new URL("/api/student/" + match[1], apiOrigin)'
  ]) assert.ok(worker.includes(expected), `missing Worker protection: ${expected}`);
  assert.ok(worker.includes('"https://nepsis-site.nepsis-corp.workers.dev"'));
  assert.ok(worker.includes('"https://nepsis-focus.github.io"'));
  assert.ok(!worker.includes("https://*."));
  assert.ok(worker.includes("async scheduled(controller, env, ctx)"));
  assert.ok(worker.includes('UPSTREAM_WARMUP_PATH = "/health"'));
  assert.ok(worker.includes("warmUpstream(env)"));
  const warmup = worker.slice(worker.indexOf("async function warmUpstream"), worker.indexOf("export default"));
  assert.ok(!warmup.includes("X-Nepsis-Proxy-Secret"));
  assert.ok(!warmup.includes("/api/student"));
  for (const expected of ['name = "STUDENT_PORTAL_LIMITER"', 'limit = 20', 'period = 60', 'crons = ["*/10 * * * *"]']) {
    assert.ok(wrangler.includes(expected), `missing Wrangler setting: ${expected}`);
  }
  assert.ok(!worker.includes("console.log"));
  assert.ok(!worker.includes("console.error"));
  assert.ok(!worker.includes("console.warn"));
});

test("Render API build pins upstream and protects API routes", async () => {
  const docker = await read("../services/unistudents-api/Dockerfile");
  const filter = await read("../services/unistudents-api/ProxySecretFilter.java");
  const logger = await read("../services/unistudents-api/Logger.java");
  assert.ok(docker.includes("vendor/unistudents-api"));
  assert.ok(docker.includes("mvn -B clean package"));
  assert.ok(docker.includes("HealthController.java"));
  const health = await read("../services/unistudents-api/HealthController.java");
  assert.match(health, /@GetMapping\(value = "\/health"/);
  assert.ok(!health.includes("StudentService"));
  assert.ok(!health.includes('"/api/'));
  assert.ok(filter.includes("X-Nepsis-Proxy-Secret"));
  assert.ok(filter.includes("MessageDigest.isEqual"));
  assert.ok(logger.includes("Intentionally disabled"));
});

test("Student proxy does not forward the browser Origin to the API", async () => {
  const proxy = await read("../cloudflare/student-api-proxy/src/index.js");
  assert.ok(!proxy.includes('"Origin": origin'), "upstream fetch must not send the browser Origin");
});

test("Course focus is manual, local, and does not store credentials", async () => {
  const js = await read("../assets/js/course-focus.js");
  const portal = await read("../assets/js/student-portal.js");
  const page = await read("../my-nepsis.html");
  const practice = await read("../assets/js/pages/practice-1.js");
  const sw = await read("../sw.js");
  assert.ok(page.includes('id="courseFocus"'));
  assert.ok(page.includes('id="courseFocusAdd"'));
  assert.ok(page.includes('id="courseFocusPaste"'));
  assert.ok(page.includes('id="courseFocusFile"'));
  assert.ok(page.includes('id="courseFocusOwed"'));
  assert.ok(page.includes('id="courseFocusPassed"'));
  assert.ok(page.includes('id="courseFocusDemo"'));
  assert.ok(js.includes('REAL_KEY = "nepsis-course-focus"'));
  assert.ok(js.includes('get("demo") === "1"'));
  assert.ok(js.includes("sample-analysis"));
  assert.ok(js.includes("ingestPayload"));
  assert.ok(js.includes("Χρωστούμενα") || page.includes("Χρωστούμενα"));
  assert.ok(!js.includes("studentPassword"));
  assert.ok(!js.includes("studentUsername"));
  assert.ok(!js.includes("g-recaptcha"));
  assert.ok(!js.includes("captchaToken"));
  assert.ok(portal.includes("Λάθος στοιχεία"));
  assert.ok(portal.includes('throw new Error("invalid")'));
  assert.ok(portal.includes('throw new Error("captcha")'));
  assert.ok(portal.includes("NepsisCourseFocus.ingestPayload"));
  assert.ok(!portal.includes("localStorage"));
  assert.ok(practice.includes('dataset.courseFocus === "1"'));
  assert.ok(page.includes("Τα μαθήματά μου"));
  assert.ok(page.includes("My courses"));
  assert.ok(page.includes("Προσθήκη μαθήματος"));
  assert.ok(page.includes("Εισαγωγή CSV"));
  assert.ok(js.includes("Εστίαση σε αυτό"));
  assert.ok(js.includes("Focus on this"));
  assert.ok(js.includes("Τώρα διαβάζεις: "));
  assert.ok(js.includes("Now studying: "));
  assert.ok(js.includes("από "));
  assert.ok(js.includes(" of "));
  assert.ok(js.includes("Τι κάλυψες;"));
  assert.ok(js.includes("What did you cover?"));
  assert.ok(js.includes("Σταμάτησες εδώ: "));
  assert.ok(js.includes("You left off here: "));
  assert.ok(js.includes("Συνέχισε σε άλλο χρωστούμενο"));
  assert.ok(js.includes("Move on to another course"));
  assert.ok(page.includes('role="tablist"'));
  assert.ok(page.includes('id="courseTabOwed"'));
  assert.ok(page.includes('id="courseTabPassed"'));
  assert.ok(js.includes("Το ελάχιστο είναι 5 λεπτά."));
  assert.ok(js.includes("Minimum is 5 minutes."));
  assert.ok(js.includes("[5, 10, 25, 45, 60]"));
  assert.ok(js.includes("Προστέθηκε 1 μάθημα."));
  assert.ok(js.includes("Added 1 course."));
  assert.ok(js.includes("Αγνοήθηκε 1 γραμμή που δεν διαβάστηκε."));
  assert.ok(js.includes("Skipped 1 line that couldn't be read."));
  assert.ok(sw.includes("nepsis-v114"));
  assert.ok(sw.includes("assets/js/course-focus.js"));
});

test("Course import and UniStudents mapping stay local and credential-free", async () => {
  const code = await read("../assets/js/course-focus.js");
  const sandbox = { window: {}, URL, URLSearchParams };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  const api = sandbox.window.NepsisCourseFocus;
  const lines = api.parseImport("Ανάλυση Ι\nΦυσική");
  assert.equal(lines.length, 2);
  assert.equal(lines[0].status, "owed");
  assert.equal(lines[0].name, "Ανάλυση Ι");
  const csv = api.parseImport("name,ects,status,examDate,targetHours\nPhysics,5,passed,2026-06-01,4");
  assert.equal(csv.length, 1);
  assert.equal(csv[0].status, "passed");
  assert.equal(csv[0].ects, 5);
  assert.equal(csv[0].examDate, "2026-06-01");
  assert.equal(csv[0].targetHours, 4);
  const one = api.countImport("Φυσική\n");
  assert.equal(api.importMessage(one.added, one.skipped, "el"), "Προστέθηκε 1 μάθημα.");
  assert.equal(api.importMessage(one.added, one.skipped, "en"), "Added 1 course.");
  const mixed = api.countImport("name,ects,status\nGood course,4,owed\n,\n");
  assert.equal(mixed.added, 1);
  assert.equal(mixed.skipped, 1);
  assert.equal(api.importMessage(3, 1, "el"), "Προστέθηκαν 3 μαθήματα. Αγνοήθηκε 1 γραμμή που δεν διαβάστηκε.");
  assert.equal(api.importMessage(3, 2, "en"), "Added 3 courses. Skipped 2 lines that couldn't be read.");
  assert.equal(api.importMessage(2, 0, "en"), "Added 2 courses.");
  const rows = api.coursesFromPayload({
    username: "secret-user",
    password: "secret-pass",
    student: { progress: { semesters: [{ courses: [
      { id: "a", name: "Owed course", ects: 6, latestExamGrade: { isPassed: false, grade: 3 } },
      { id: "b", name: "Passed course", ects: 5, latestExamGrade: { isPassed: true, grade: 8 } }
    ] }] } }
  });
  assert.equal(rows[0].status, "owed");
  assert.equal(rows[1].status, "passed");
  assert.ok(!JSON.stringify(rows).includes("secret"));
  assert.ok(api.sampleCourses().every((course) => course.id.startsWith("sample-")));
  assert.ok(!code.includes("localStorage.setItem(\"nepsis-student"));
});

test("Course note is saved from the reflection card only for a tagged course", async () => {
  const reflection = await read("../assets/js/pages/reflection.js");
  const focus = await read("../assets/js/course-focus.js");
  const template = reflection.slice(reflection.indexOf("card.innerHTML"), reflection.indexOf("document.body.appendChild"));
  assert.ok(!template.includes("Τι κάλυψες;"));
  assert.ok(reflection.includes('dataset.courseFocus === "1"'));
  assert.ok(reflection.includes("What did you cover?"));
  assert.ok(reflection.includes("π.χ. Κεφάλαιο 3, ασκήσεις 1–5"));
  assert.ok(reflection.includes("e.g. Chapter 3, exercises 1–5"));
  assert.ok(reflection.includes("saveCoveredNote"));
  assert.ok(focus.includes("function saveCoveredNote"));
  const store = new Map();
  const sandbox = {
    window: {},
    URL,
    URLSearchParams,
    localStorage: {
      getItem: (key) => store.has(key) ? store.get(key) : null,
      setItem: (key, value) => store.set(key, String(value))
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(focus, sandbox);
  const id = "c123abc";
  sandbox.localStorage.setItem("nepsis-course-focus", JSON.stringify({
    courses: [{ id: id, name: "Analysis", ects: null, status: "owed", examDate: "", targetHours: null, minutes: 25, note: "", externalId: "" }]
  }));
  assert.equal(sandbox.window.NepsisCourseFocus.saveCoveredNote(id, "Κεφάλαιο 3"), true);
  assert.equal(sandbox.window.NepsisCourseFocus.noteFor(id), "Κεφάλαιο 3");
  const saved = JSON.parse(sandbox.localStorage.getItem("nepsis-course-focus"));
  assert.equal(saved.courses[0].note, "Κεφάλαιο 3");
  assert.ok(!JSON.stringify(saved).includes("password"));
});

test("Student Portal has no stale 'not yet enabled' notice", async () => {
  const html = await read("../my-nepsis.html");
  assert.ok(!html.includes("ασφαλής εγκατάσταση της υπηρεσίας"));
  assert.ok(!html.includes("secure deployment is complete"));
});
