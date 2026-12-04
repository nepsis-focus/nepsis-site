import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL("../" + path, import.meta.url), "utf8");
const [migration, page, logic, dock, navigation, serviceWorker, practicePage] = await Promise.all([
  read("supabase/migrations/20261203010000_focus_rooms.sql"),
  read("focus-rooms.html"),
  read("assets/js/pages/focus-rooms.js"),
  read("assets/js/site-dock.js"),
  read("assets/js/site-navigation.js"),
  read("sw.js"),
  read("practice.html")
]);

test("Focus Rooms are server-authoritative and require an authenticated account", () => {
  for (const [room, minutes] of [["quick-5", 5], ["silent-25", 25], ["deep-50", 50]]) {
    assert.ok(migration.includes("'" + room + "'"));
    assert.ok(migration.includes("duration_minutes = " + minutes));
  }
  assert.match(migration, /SECURITY DEFINER[\s\S]*SET search_path = ''/);
  assert.match(migration, /auth\.uid\(\)/);
  assert.match(migration, /ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /REVOKE ALL ON TABLE public\.nepsis_focus_room_members FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.nepsis_focus_room_action[\s\S]*TO authenticated/);
});

test("Room snapshots expose aggregate counts without participant identities", () => {
  const snapshot = migration.slice(
    migration.indexOf("CREATE OR REPLACE FUNCTION public.nepsis_focus_room_snapshot"),
    migration.indexOf("CREATE OR REPLACE FUNCTION public.nepsis_focus_room_action")
  );
  assert.match(snapshot, /'participants'/);
  assert.match(snapshot, /'push_count'/);
  assert.match(snapshot, /'phone_count'/);
  assert.doesNotMatch(snapshot, /jsonb_build_object\(\s*'user_id'/);
  assert.match(migration, /last_seen_at <[\s\S]*INTERVAL '2 hours'/);
});

test("The room timer, schedule, nudges and phone-free option are connected", () => {
  assert.match(page, /data-room-card="quick-5"/);
  assert.match(page, /data-room-card="silent-25"/);
  assert.match(page, /data-room-card="deep-50"/);
  assert.match(page, /name="scheduled"/);
  assert.match(logic, /nepsis_focus_room_snapshot/);
  assert.match(logic, /toggle_push/);
  assert.match(logic, /toggle_phone/);
  assert.match(logic, /\/functions\/v1\/focus-timer/);
  assert.match(logic, /stage_type: room\.minutes === 50 \? "custom" : "standard"/);
  assert.match(logic, /nepsis_timer_claim/);
});

test("Focus Rooms are discoverable and their assets are cached", () => {
  assert.match(dock, /href: "community\\.html"/);
  assert.match(practicePage, /href="focus-rooms\\.html"/);
  assert.match(navigation, /focus-rooms\.html/);
  assert.match(serviceWorker, /nepsis-v39/);
  assert.match(serviceWorker, /asset\('focus-rooms\.html'\)/);
  assert.match(serviceWorker, /asset\('assets\/js\/pages\/focus-rooms\.js'\)/);
  assert.match(serviceWorker, /asset\('assets\/css\/pages\/focus-rooms\.css'\)/);
});
