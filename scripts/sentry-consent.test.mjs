// Sentry error tracking: consent-gated, scrubbed, no identity/replay.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
test("Sentry starts only after consent on production hosts", async () => {
  const text = await readFile(join(root, "assets/js/analytics.js"), "utf8");
  assert.match(text, /function startSentry\(\) \{\s+if \(sentryStarted \|\| readConsent\(\) !== "granted" \|\| !isProductionHost\) return;/);
  assert.match(text, /ingest\.de\.sentry\.io/);
  assert.doesNotMatch(text, /Sentry\.init|replayIntegration|breadcrumbs:\s*\[/i);
});
test("Sentry payload is scrubbed and capped", async () => {
  const text = await readFile(join(root, "assets/js/analytics.js"), "utf8");
  assert.match(text, /function scrubText/);
  assert.match(text, /sentrySent >= 5/);
  assert.match(text, /request: \{ url: location\.origin \+ location\.pathname \}/);
  assert.match(text, /credentials: "omit"/);
});
test("consent copy and privacy mention Sentry", async () => {
  const js = await readFile(join(root, "assets/js/analytics.js"), "utf8");
  const privacy = await readFile(join(root, "privacy.html"), "utf8");
  assert.match(js, /Sentry/);
  assert.match(privacy, /Sentry \(EU endpoint\)/);
});
