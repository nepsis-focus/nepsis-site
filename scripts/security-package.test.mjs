import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

// Secrets never committed, never uploaded as public Cloudflare assets.
const gitignore = read(".gitignore");
for (const pattern of [".env*", "*.pem", "*.key", "*.p12", "credentials*.json", ".dev.vars", ".npmrc", ".netrc"]) {
  assert.ok(gitignore.includes(pattern), `.gitignore missing ${pattern}`);
}
const assetsignore = read(".assetsignore");
for (const pattern of [".env*", "*.pem", "*.key", "credentials*", ".dev.vars*", "services", "cloudflare", "islands", "firestore.rules"]) {
  assert.ok(assetsignore.includes(pattern), `.assetsignore missing ${pattern}`);
}
assert.ok(existsSync(new URL("../.env.example", import.meta.url)), ".env.example missing");
assert.ok(!/=\S+/.test(read(".env.example").replace(/^#.*$/gm, "")), ".env.example must hold names only");

// Secret scan + Dependabot in CI. The GitHub App has no `workflows`
// permission (403 verified 2026-12-15), so the gate runs in CI via
// site-watchdog.mjs and the gitleaks workflow file is kept ready for
// manual addition; either location satisfies this check.
const workflowPath = existsSync(new URL("../.github/workflows/secret-scan.yml", import.meta.url))
  ? ".github/workflows/secret-scan.yml"
  : "docs/security/secret-scan-workflow.yml";
assert.ok(read(workflowPath).includes("gitleaks"), "secret scan workflow missing gitleaks");
assert.ok(read(workflowPath).includes("fetch-depth: 0"), "secret scan must scan full history");
assert.ok(read("scripts/site-watchdog.mjs").includes("secret-scan.mjs"), "watchdog must run the secret scan gate");
assert.ok(read("scripts/secret-scan.mjs").includes("SECRET SCAN RED"), "secret scan script missing");
const dependabot = read(".github/dependabot.yml");
for (const eco of ["npm", "github-actions", "cargo"]) {
  assert.ok(dependabot.includes(eco), `dependabot missing ${eco}`);
}

// Security headers: report-only CSP first, hard headers enforced.
const headers = read("_headers");
assert.ok(headers.includes("X-Content-Type-Options: nosniff"), "nosniff missing");
assert.ok(headers.includes("Referrer-Policy:"), "referrer policy missing");
assert.ok(headers.includes("Permissions-Policy:"), "permissions policy missing");
assert.ok(headers.includes("Content-Security-Policy-Report-Only:"), "CSP report-only missing");
assert.ok(headers.includes("object-src 'none'"), "CSP object-src missing");
assert.ok(headers.includes("frame-ancestors 'none'"), "CSP frame-ancestors missing");
// Browsers ignore this directive in a report-only policy and log an error on
// every page, which kept the live watchdog red from 2026-12-18. It belongs in
// the enforced policy (docs/security/csp-enforce-plan.md).
const reportOnly = headers.match(/Content-Security-Policy-Report-Only:.*/)[0];
assert.ok(!reportOnly.includes("upgrade-insecure-requests"), "upgrade-insecure-requests does nothing in a report-only CSP and turns the live watchdog red");
const enforced = headers.match(/Content-Security-Policy:.*/);
assert.ok(!enforced || enforced[0].includes("upgrade-insecure-requests"), "enforced CSP must carry upgrade-insecure-requests");
assert.ok(!headers.includes("unsafe-eval"), "CSP must never allow unsafe-eval");

// Every external script is version-pinned with SRI (CDN supply chain).
import { readdirSync } from "node:fs";
const htmlFiles = [];
(function walk(dir) {
  for (const e of readdirSync(new URL("../" + dir, import.meta.url), { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = dir ? dir + "/" + e.name : e.name;
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".html")) htmlFiles.push(p);
  }
})("");
let externalScripts = 0;
for (const file of htmlFiles) {
  for (const m of read(file).matchAll(/<script\b[^>]*\bsrc="(https:[^"]+)"[^>]*>/g)) {
    externalScripts += 1;
    assert.ok(m[0].includes('integrity="sha384-'), `${file}: external script without SRI: ${m[1]}`);
    assert.ok(m[0].includes('crossorigin="anonymous"'), `${file}: SRI script without crossorigin: ${m[1]}`);
    assert.ok(/@\d+\.\d+\.\d+\//.test(m[1]), `${file}: external script not version-pinned: ${m[1]}`);
  }
}
// None since v228: the sign-in library is served from our own files. If one ever comes back, the rules above hold for it, and this asks for a decision.
assert.equal(externalScripts, 0, "a page loads a script from an outside host");

// Display name must never reach innerHTML (stored self-XSS sink fixed v116).
assert.match(read("assets/js/pages/today.js"), /tag\.textContent = "#nepsis-"/, "profile tag must use textContent");

// SECURITY.md is real, not the GitHub template.
const security = read("SECURITY.md");
assert.ok(security.includes("nepsis.corp@gmail.com"), "SECURITY.md contact missing");
assert.ok(!security.includes("Tell them where to go"), "SECURITY.md still template");

// README/SECURITY stay current: canonical domain, no removed features
// presented as live, private reporting route.
const readme = read("README.md");
assert.ok(readme.includes("https://nepsis.dev"), "README canonical domain missing");
assert.ok(!readme.includes("coach.html`: AI Coach"), "README still presents AI Coach as live");
assert.ok(readme.includes("SECURITY.md"), "README must link SECURITY.md");
assert.ok(security.includes("Do **not** open a public GitHub issue"), "SECURITY private reporting missing");
assert.ok(!security.includes("student API proxy seriously"), "SECURITY scope is stale");

// Workflows: least-privilege permissions declared, never pull_request_target
// (which would run untrusted PR code with repo secrets).
import { readdirSync as readdir2 } from "node:fs";
for (const f of readdir2(new URL("../.github/workflows/", import.meta.url))) {
  if (!f.endsWith(".yml")) continue;
  const wf = read(".github/workflows/" + f);
  assert.ok(!wf.includes("pull_request_target"), `${f}: pull_request_target is forbidden`);
  assert.ok(wf.includes("permissions:"), `${f}: permissions block missing`);
}

// The sign-in library is supabase-js 2.45.4 as published, byte for byte.
const { createHash } = await import("node:crypto");
const library = readFileSync(new URL("../assets/js/supabase.min.js", import.meta.url));
assert.equal(createHash("sha384").update(library).digest("base64"), "0w2KAL2YHP6wKOkUDzkCDGgVvfmHnj02DHeQ6XcHOgTfFsGyonKOpShMH1x6nk9o", "supabase.min.js is not supabase-js 2.45.4 as published");

console.log("security-package: ok");
