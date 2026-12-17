/* Tests για pre-publish audit + daily numbers diff (3/5, 2026-12-17).
   Τρέχουν με: node --test scripts/pre-publish-audit.test.mjs */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  auditSite, spellingIssues, imgAltIssues, isRedirectStub
} from "./pre-publish-audit.mjs";
import { diffSnapshots, formatReport } from "./daily-numbers-diff.mjs";

test("ορθογραφία: πιάνει διπλή λέξη/placeholder, σέβεται ό,τι και check in in", () => {
  assert.ok(spellingIssues("ξεκίνα ξεκίνα τώρα").length >= 1);
  assert.ok(spellingIssues("lorem ipsum dolor").length >= 1);
  assert.equal(spellingIssues("ό,τι θυμηθείς, γράψ' το").length, 0);
  assert.equal(spellingIssues("then check in in the evening").length, 0);
  assert.equal(spellingIssues("βήμα βήμα, μία μέρα τη φορά").length, 0);
});

test("alt: img χωρίς alt σφάλμα, κενό alt με aria-hidden ΟΚ", () => {
  assert.equal(imgAltIssues('<img src="a.png">', "x.html")[0].level, "error");
  assert.equal(imgAltIssues('<img src="a.png" alt="" aria-hidden="true">', "x.html").length, 0);
  assert.equal(imgAltIssues('<img src="a.png" alt="Κάρτα Nepsis">', "x.html").length, 0);
  assert.equal(
    imgAltIssues("'<img src=\"' + s + '\" alt=\"κάρτα\">'", "x.js").length, 0);
});

test("redirect stub αναγνωρίζεται", () => {
  assert.ok(isRedirectStub('<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=../a.html">'));
  assert.ok(!isRedirectStub("<title>Nepsis</title>"));
});

test("audit σε fixture: broken link, κακό anchor, διπλό id, λείπει description", async () => {
  const root = await mkdtemp(join(tmpdir(), "nepsis-audit-"));
  await mkdir(join(root, "assets/js"), { recursive: true });
  await writeFile(join(root, "index.html"), `<!DOCTYPE html><html lang="el"><head>
    <title>Nepsis</title></head><body id="top"><p id="top">x</p>
    <a href="missing.html">broken</a><a href="#nope">anchor</a>
    <a href="practice.html#stage-5">δυναμικό anchor ΟΚ</a>
    <img src="index.html"></body></html>`);
  await writeFile(join(root, "practice.html"), `<!DOCTYPE html><html lang="el"><head>
    <title>Nepsis</title><meta name="description" content="timer"></head>
    <body></body></html>`);
  const { errors } = await auditSite(root);
  const all = errors.join("\n");
  assert.match(all, /broken link "missing\.html"/);
  assert.match(all, /anchor "#nope"/);
  assert.match(all, /διπλό id="top"/);
  assert.match(all, /λείπει meta description/);
  assert.match(all, /χωρίς alt/);
  assert.doesNotMatch(all, /stage-5/);
});

test("daily diff: διαφορά, unavailable μένει —, 2-3 προτάσεις", () => {
  const y = { date: "2026-12-16", metrics: { timer_starts: 10, visitors: 40, instagram_followers: null } };
  const t = { date: "2026-12-17", metrics: { timer_starts: 14, visitors: 38, instagram_followers: 120 } };
  const { rows, suggestions } = diffSnapshots(y, t);
  assert.equal(rows.find(r => r.key === "timer_starts").delta, 4);
  assert.equal(rows.find(r => r.key === "instagram_followers").delta, null);
  assert.ok(suggestions.length >= 2 && suggestions.length <= 3);
  assert.match(formatReport(y, t), /unavailable/);
  assert.doesNotMatch(formatReport(y, t), /Instagram followers: 0/);
});
