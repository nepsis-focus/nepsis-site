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
  assert.doesNotMatch(js, /localStorage|sessionStorage|document\\.cookie/);
  assert.doesNotMatch(js, /posthog|umami|analytics/i);
  assert.match(js, /username\\.value = ""/);
  assert.match(js, /password\\.value = ""/);
  assert.match(js, /credentials:\\s*"omit"/);
  assert.match(js, /cache:\\s*"no-store"/);
});

test("Student Portal is enabled only through the deployed Cloudflare Worker", async () => {
  const config = await read("../assets/js/student-portal-config.js");
  assert.match(config, /enabled:\\s*true/);
  assert.match(config, /apiBaseUrl:\\s*"https:\\/\\/nepsis-student-api-proxy\\.nepsis-corp\\.workers\\.dev"/);
  assert.doesNotMatch(config, /API_PROXY_SECRET|X-Nepsis-Proxy-Secret/);
});

test("Cloudflare proxy validates origin, institutions, payload, shared secret and rate limits", async () => {
  const worker = await read("../cloudflare/student-api-proxy/src/index.js");
  const wrangler = await read("../cloudflare/student-api-proxy/wrangler.toml");
  assert.match(worker, /https:\\/\\/nepsis-focus\\.github\\.io/);
  assert.doesNotMatch(worker, /nepsis-corp\\.workers\\.dev/);
  assert.match(worker, /ALLOWED_UNIVERSITIES/);
  assert.match(worker, /rawBody\\.length > 16384/);
  assert.match(worker, /API_PROXY_SECRET/);
  assert.match(worker, /X-Nepsis-Proxy-Secret/);
  assert.match(worker, /STUDENT_PORTAL_LIMITER\\.limit/);
  assert.match(worker, /CF-Connecting-IP/);
  assert.match(worker, /status: 429/);
  assert.match(wrangler, /name = "STUDENT_PORTAL_LIMITER"/);
  assert.match(wrangler, /limit = 10/);
  assert.match(wrangler, /period = 60/);
  assert.match(worker, /new URL\\("\\/api\\/student\\/" \\+ match\\[1\\], apiOrigin\\)/);
  assert.doesNotMatch(worker, /console\\.(log|error|warn)/);
});

test("Render API build pins upstream and protects API routes", async () => {
  const docker = await read("../services/unistudents-api/Dockerfile");
  const filter = await read("../services/unistudents-api/ProxySecretFilter.java");
  const logger = await read("../services/unistudents-api/Logger.java");
  assert.match(docker, /vendor\\/unistudents-api/);
  assert.match(docker, /mvn -B clean package/);
  assert.match(filter, /X-Nepsis-Proxy-Secret/);
  assert.match(filter, /MessageDigest\\.isEqual/);
  assert.match(logger, /Intentionally disabled/);
});