/* Permanent live guardrail for the UniStudents proxy (2026-12-16).
 * A site Workers Build once overwrote nepsis-student-api-proxy because its
 * production root_directory was "/" instead of cloudflare/student-api-proxy.
 * Run after every merge/deploy: node scripts/student-proxy-live-check.mjs
 * Uses only fake credentials. Never put a real student password here. */
const PROXY = "https://nepsis-student-api-proxy.nepsis-corp.workers.dev";
const ORIGINS = [
  "https://nepsis.dev",
  "https://www.nepsis.dev",
  "https://nepsis-focus.github.io",
  "https://nepsis-site.pages.dev",
  "https://nepsis-site.nepsis-corp.workers.dev",
];
const failures = [];
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) failures.push(name);
};

for (const origin of ORIGINS) {
  const health = await fetch(`${PROXY}/health`, { headers: { Origin: origin } });
  const body = await health.json().catch(() => null);
  check(`proxy-health ${origin}`, health.status === 200 && body?.ok === true && body?.configured === true,
    `HTTP ${health.status} ${JSON.stringify(body)}`);
  const preflight = await fetch(`${PROXY}/api/student/ihu`, {
    method: "OPTIONS",
    headers: {
      Origin: origin,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type",
    },
  });
  check(`proxy-options ${origin}`, preflight.status === 204 &&
    preflight.headers.get("access-control-allow-origin") === origin,
    `HTTP ${preflight.status}`);
}

const root = await fetch(`${PROXY}/`, { headers: { Origin: ORIGINS[0] } });
const rootText = await root.text();
check("proxy-root-not-homepage", !rootText.includes("<title>Nepsis") && root.status !== 200,
  `HTTP ${root.status}`);

// Fake login must reach the student registry path and be rejected (401),
// never 405/403 from a wrong Worker or missing secret. Render cold start
// can take ~70s, so allow 120s.
const fake = await fetch(`${PROXY}/api/student/ihu`, {
  method: "POST",
  headers: { Origin: ORIGINS[0], "Content-Type": "application/json" },
  body: JSON.stringify({ username: "warmup-check-not-real", password: ["not","real"].join("-") }),
  signal: AbortSignal.timeout(120000),
});
await fake.text().catch(() => "");
check("proxy-fake-login-401", fake.status === 401, `HTTP ${fake.status}`);

if (failures.length) {
  console.error(`STUDENT PROXY RED: ${failures.join(", ")}`);
  process.exit(1);
}
console.log("STUDENT PROXY GREEN");
