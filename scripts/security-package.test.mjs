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

// Secret scan + Dependabot in CI.
assert.ok(read(".github/workflows/secret-scan.yml").includes("gitleaks"), "secret scan workflow missing gitleaks");
assert.ok(read(".github/workflows/secret-scan.yml").includes("fetch-depth: 0"), "secret scan must scan full history");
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

// Display name must never reach innerHTML (stored self-XSS sink fixed v116).
const v11 = read("assets/js/v11.js");
assert.ok(!v11.includes('tag.innerHTML = "<strong>" + name'), "profile tag innerHTML sink is back");
assert.ok(v11.includes("strong.textContent = name"), "profile tag must use textContent");

// SECURITY.md is real, not the GitHub template.
const security = read("SECURITY.md");
assert.ok(security.includes("nepsis.corp@gmail.com"), "SECURITY.md contact missing");
assert.ok(!security.includes("Tell them where to go"), "SECURITY.md still template");

console.log("security-package: ok");
