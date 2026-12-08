import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/migrations/20261208010000_supabase_security_hardening.sql", import.meta.url),
  "utf8"
);

test("Community membership checks cannot inspect arbitrary user IDs", () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION private\.community_is_member/);
  assert.match(migration, /p_user IS NOT DISTINCT FROM auth\.uid\(\)/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION private\.community_is_member\(uuid, uuid\) TO authenticated/);
  assert.match(migration, /REVOKE EXECUTE ON FUNCTION public\.community_is_member\(uuid, uuid\)[\s\S]*FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /ALTER POLICY "community teams: members read"[\s\S]*private\.community_is_member/);
  assert.match(migration, /ALTER POLICY "community team members: members read"[\s\S]*private\.community_is_member/);
  assert.match(migration, /ALTER POLICY "community messages: members read, hide blocked senders"[\s\S]*private\.community_is_member/);
});

test("All nine missing foreign-key indexes are added without deleting data or indexes", () => {
  const indexes = migration.match(/CREATE INDEX IF NOT EXISTS idx_community_[a-z_]+/g) || [];
  assert.equal(indexes.length, 9);
  assert.doesNotMatch(migration, /DROP TABLE|TRUNCATE|DELETE FROM|DROP INDEX/i);
});

test("The telemetry insert policy uses a statement-stable auth.uid expression", () => {
  assert.match(migration, /ALTER POLICY "site_telemetry_insert_authenticated"/);
  assert.match(migration, /user_id = \(SELECT auth\.uid\(\)\)/);
});
