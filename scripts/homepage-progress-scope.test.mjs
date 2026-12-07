// Runs the shipped homepage script (assets/js/pages/index-1.js) in a sandbox with a stubbed DOM
// and a stubbed Supabase auth client, then checks which progress record the homepage shows.
// It covers: two accounts on one device, guest then login, logout then another account,
// and a failed session refresh. No network and no real Supabase access is used.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../assets/js/pages/index-1.js", import.meta.url), "utf8");

function todayKey() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
function record(minutes) {
  return JSON.stringify({ days: { [todayKey()]: [minutes] }, distractions: {} });
}

// Any unknown DOM call returns a chainable no-op; elements that the script reads back keep their text.
function chain() {
  return new Proxy(function () {}, {
    get: (_t, k) => (k === Symbol.toPrimitive ? () => "" : k === "then" ? undefined : chain()),
    apply: () => chain(),
    set: () => true
  });
}
function recorder() {
  const store = {};
  return new Proxy(function () {}, {
    get: (_t, k) => {
      if (k === "textContent" || k === "innerHTML" || k === "value") return store[k] ?? "";
      if (k in store) return store[k];
      return chain();
    },
    set: (_t, k, v) => { store[k] = v; return true; },
    apply: () => chain()
  });
}

function boot(storageEntries) {
  const values = new Map(Object.entries(storageEntries));
  const localStorage = {
    get length() { return values.size; },
    key(i) { return [...values.keys()][i] ?? null; },
    getItem(k) { return values.has(k) ? values.get(k) : null; },
    setItem(k, v) { values.set(k, String(v)); },
    removeItem(k) { values.delete(k); }
  };
  const elements = new Map();
  const document = {
    documentElement: chain(),
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, recorder());
      return elements.get(id);
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {}
  };
  let authCallback = null;
  const client = { auth: { onAuthStateChange(cb) { authCallback = cb; return { data: {} }; } } };
  const window = {
    supabase: { createClient: () => client },
    NepsisGoogleAuth: { clientOptions: () => ({}), watchPopupCompletion() {}, signIn() {} },
    matchMedia: () => ({ matches: false }),
    addEventListener() {},
    location: { origin: "https://example.test", pathname: "/" },
    localStorage
  };
  const context = {
    window, document, localStorage, console,
    navigator: { language: "el" },
    IntersectionObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 0,
    setTimeout: () => 0,
    URLSearchParams,
    Date, Math, JSON, Number, String, Array, Object, Promise
  };
  vm.runInNewContext(source, context);
  assert.ok(authCallback, "the homepage subscribes to Supabase auth changes");
  const minutesEl = elements.get("todayMinutes");
  return {
    emit: (event, session) => authCallback(event, session),
    minutes: () => Number(minutesEl.textContent)
  };
}

const GUEST = "nepsis-progress:guest";
const userKey = (id) => `nepsis-progress:user:${id}`;

test("the homepage shows only the guest record when nobody is signed in", () => {
  const app = boot({ [GUEST]: record(10), [userKey("a")]: record(40) });
  app.emit("INITIAL_SESSION", null);
  assert.equal(app.minutes(), 10);
});

test("two accounts on one device each see only their own minutes, never the highest value", () => {
  const app = boot({ [userKey("a")]: record(40), [userKey("b")]: record(25) });
  app.emit("INITIAL_SESSION", { user: { id: "a" } });
  assert.equal(app.minutes(), 40, "account A sees A's minutes, not the higher or combined value");
  app.emit("SIGNED_OUT", null);
  app.emit("SIGNED_IN", { user: { id: "b" } });
  assert.equal(app.minutes(), 25, "account B sees B's minutes, not A's 40");
});

test("guest progress stays separate after login", () => {
  const app = boot({ [GUEST]: record(10), [userKey("a")]: record(40) });
  app.emit("INITIAL_SESSION", null);
  assert.equal(app.minutes(), 10);
  app.emit("SIGNED_IN", { user: { id: "a" } });
  assert.equal(app.minutes(), 40, "the account record is shown, the guest minutes are not added in");
});

test("logout returns to the guest record and never keeps the previous account's minutes", () => {
  const app = boot({ [GUEST]: record(10), [userKey("a")]: record(40) });
  app.emit("SIGNED_IN", { user: { id: "a" } });
  assert.equal(app.minutes(), 40);
  app.emit("SIGNED_OUT", null);
  assert.equal(app.minutes(), 10);
});

test("a failed token refresh keeps the current identity and does not clear or merge records", () => {
  const app = boot({ [GUEST]: record(10), [userKey("a")]: record(40) });
  app.emit("SIGNED_IN", { user: { id: "a" } });
  app.emit("TOKEN_REFRESH_FAILED", null);
  assert.equal(app.minutes(), 40);
});

test("a stored record that is not valid JSON shows zero instead of breaking the page", () => {
  const app = boot({ [userKey("a")]: "{not json" });
  app.emit("SIGNED_IN", { user: { id: "a" } });
  assert.equal(app.minutes(), 0);
});

test("the homepage never takes a maximum across records", () => {
  assert.doesNotMatch(source, /Math\.max\(largest/);
  assert.doesNotMatch(source, /localStorage\.length[\s\S]{0,200}nepsis-progress/);
});
