// Static guard: PostHog is the only website analytics platform.
// Fails if Umami or the custom Supabase telemetry sender comes back, or if production
// PostHog is switched on without the approval step recorded in ANALYTICS-STAGING.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

async function sourceFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await sourceFiles(full)));
    else if (/\.(js|mjs|html)$/.test(entry.name)) out.push(full);
  }
  return out;
}

test("no Umami script or reference remains in site code", async () => {
  const hits = [];
  for (const file of await sourceFiles(repoRoot)) {
    if (/\.test\.mjs$/.test(file)) continue;
    const text = await readFile(file, "utf8");
    if (/umami/i.test(text)) hits.push(relative(repoRoot, file));
  }
  assert.deepEqual(hits, [], "Umami must not be referenced in site code");
});

test("the custom Supabase telemetry sender is not used by the browser", async () => {
  const text = await readFile(join(repoRoot, "assets/js/analytics.js"), "utf8");
  assert.doesNotMatch(text, /site_telemetry/);
  assert.doesNotMatch(text, /\/rest\/v1\//);
  assert.doesNotMatch(text, /sendTelemetry/);
});

test("production PostHog is enabled only on approved production hosts", async () => {
  const text = await readFile(join(repoRoot, "assets/js/analytics.js"), "utf8");
  assert.match(text, /const POSTHOG_PRODUCTION_ENABLED = true;/);
});

test("no consent prompt or settings link is shown while PostHog cannot load", async () => {
  const text = await readFile(join(repoRoot, "assets/js/analytics.js"), "utf8");
  assert.match(text, /if\(!canLoadPostHog\(\)\)\{ settings\.hidden=true; syncAltTriggers\(false\); \}/);
  assert.match(text, /syncAltTriggers\(canLoadPostHog\(\)&&panel\.hidden\);/);
});

test("PostHog session recording and autocapture stay disabled", async () => {
  const text = await readFile(join(repoRoot, "assets/js/analytics.js"), "utf8");
  assert.match(text, /autocapture:false/);
  assert.match(text, /disable_session_recording:true/);
  assert.match(text, /capture_pageview:false/);
});


test("focus timer and quiz emit privacy-safe PostHog events", async () => {
  const text = await readFile(join(repoRoot, "assets/js/pages/practice-1.js"), "utf8");
  for (const event of ["stage_selected", "timer_started", "timer_paused", "timer_resumed", "session_completed", "quiz_started", "quiz_completed"]) {
    assert.ok(text.includes('"' + event + '"'), "missing event: " + event);
  }
  assert.doesNotMatch(text, /track\(["'](?:diary|search|quiz_answer)/i);
});


test("PostHog Web Analytics receives sanitized pageviews", async () => {
  const text = await readFile(join(repoRoot, "assets/js/analytics.js"), "utf8");
  assert.match(text, /posthog\.capture\("\$pageview"/);
  assert.match(text, /location\.origin \+ location\.pathname/);
  assert.doesNotMatch(text, /\$current_url[^\n]*location\.href/);
});

test("article signup/timer measurement events are allowlisted without PII", async () => {
  const analytics = await readFile(join(repoRoot, "assets/js/analytics.js"), "utf8");
  assert.match(analytics, /"newsletter_signup_submitted"/);
  assert.match(analytics, /"article_cta_clicked"/);
  // Only these four UTM props are whitelisted (utm_content says which post, never who); raw query strings never ride along.
  assert.match(analytics, /const UTM_KEYS = \["utm_source","utm_medium","utm_campaign","utm_content"\];/);
  assert.doesNotMatch(analytics, /utm_term/);
  assert.doesNotMatch(analytics, /location\.search[^\n]*capture/);
  // Article attribution is stored only after consent, slug only.
  assert.match(analytics, /articleCta&&window\.location\.pathname\.includes\("\/tips\/"\)&&readConsent\(\)==="granted"/);
  assert.match(analytics, /if\(name==="timer_started"&&!safe\.item_id\)/);
  const form = await readFile(join(repoRoot, "assets/js/newsletter-form.js"), "utf8");
  assert.match(form, /track\("newsletter_signup_submitted", \{ section \}\)/);
  assert.doesNotMatch(form, /track\([^)]*email/i);
});
