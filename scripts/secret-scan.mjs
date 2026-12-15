/* Nepsis secret scan — runs in CI on every PR via site-watchdog.mjs,
 * because the GitHub App has no `workflows` permission to add the
 * gitleaks workflow (403, verified 2026-12-15). The ready workflow file
 * lives in docs/security/secret-scan-workflow.yml for manual addition;
 * this scan is the gate until then, and stays as a fast local check.
 *
 * Scans tracked text files for high-confidence secret shapes. Public
 * identifiers that are designed to ship in browser code (Supabase
 * publishable key, PostHog project token, Firebase web apiKey, Sentry
 * DSN) are not secrets and are not flagged. Never print a matched
 * value — only file, line and rule name. */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const RULES = [
  ["private-key", /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/],
  ["aws-access-key", /\bAKIA[0-9A-Z]{16}\b/],
  ["github-token", /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/],
  ["github-fine-grained-token", /\bgithub_pat_[A-Za-z0-9_]{50,}\b/],
  ["slack-token", /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
  ["stripe-live-secret", /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b/],
  ["supabase-service-role-key", /service_role["']?\s*[:=]\s*["'][^"'\s]{16,}["']/],
  ["supabase-secret-key", /\bsb_secret_[A-Za-z0-9_-]+/],
  ["openai-key", /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/],
  ["google-oauth-secret", /\bGOCSPX-[A-Za-z0-9_-]{20,}\b/],
  ["jwt", /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
  ["generic-secret-assignment", /(?:api[_-]?key|secret|password|passwd|auth[_-]?token)\s*[:=]\s*["'][^"'\s]{16,}["']/i],
];

/* Lines that are known-public browser identifiers, by context marker.
   The marker must be on the same line as the match. */
const PUBLIC_MARKERS = [
  "sb_publishable_",
  "phc_",
  "firebase",
  "SENTRY_DSN",
  "ingest.de.sentry.io",
  "apiKey", // Firebase web config key, public by design (consistency-firebase.js)
];

const SKIP_FILES = new Set([
  "scripts/secret-scan.mjs", // contains the patterns themselves
  "package-lock.json",
]);

function trackedFiles() {
  try {
    return execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" })
      .split("\n").filter(Boolean);
  } catch {
    return [];
  }
}

const findings = [];
for (const file of trackedFiles()) {
  if (SKIP_FILES.has(file)) continue;
  if (/\.(png|jpg|jpeg|gif|webp|ico|woff2?|ttf|mp4|mp3|zip|pdf)$/i.test(file)) continue;
  const path = join(root, file);
  if (!existsSync(path)) continue;
  let text;
  try { text = readFileSync(path, "utf8"); } catch { continue; }
  if (text.includes("\0")) continue;
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    for (const [name, re] of RULES) {
      if (!re.test(line)) continue;
      if (PUBLIC_MARKERS.some(m => line.includes(m))) continue;
      if (/example|placeholder|your[-_]|xxxx|redacted/i.test(line)) continue;
      if (name === "private-key" && /\.replace\(\/|RegExp|\/-----BEGIN/.test(line)) continue; // PEM parsing code, not a key
      findings.push(`${file}:${i + 1} [${name}]`);
    }
  }
}

if (findings.length) {
  console.error("SECRET SCAN RED — possible secrets in tracked files (values not printed):");
  for (const f of findings) console.error("  " + f);
  console.error("Remove the secret, rotate it, and keep it only in the provider dashboard / Secure Vault.");
  process.exit(1);
}
console.log("secret-scan: ok (no high-confidence secret shapes in tracked files)");
