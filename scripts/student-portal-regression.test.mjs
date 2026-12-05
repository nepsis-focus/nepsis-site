import test from "node:test";
import assert from "node:assert/strict";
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

test("Student Portal has no stale 'not yet enabled' notice", async () => {
  const html = await read("../my-nepsis.html");
  assert.ok(!html.includes("ασφαλής εγκατάσταση της υπηρεσίας"));
  assert.ok(!html.includes("secure deployment is complete"));
});
