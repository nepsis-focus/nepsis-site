// Runs the shipped home script (assets/js/pages/home.js) in a sandbox with a stubbed DOM
// and a stubbed Supabase auth client, then checks whose next step the home page shows.
// It covers: two accounts on one device, guest then login, logout then another account,
// and a failed session refresh. No network and no real Supabase access is used.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../assets/js/pages/home.js", import.meta.url), "utf8");

const journey = await readFile(new URL("../assets/js/journey.js", import.meta.url), "utf8");

const record = (nextStep) => JSON.stringify({ nextStep });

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
  const elements = new Map(), cueText = recorder(), cueLink = recorder();
  const cue = { hidden: true, querySelector: (tag) => (tag === "span" ? cueText : cueLink) };
  elements.set("homeCue", cue);
  const document = {
    documentElement: { lang: "en" },
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, recorder());
      return elements.get(id);
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => recorder(),
    addEventListener() {}
  };
  let authCallback = null;
  const client = { auth: { onAuthStateChange(cb) { authCallback = cb; return { data: {} }; } } };
  const window = {
    NepsisTimeDial: () => ({ studs: [] }),
    NepsisExamDays: { next: () => undefined },
    NepsisMotion: { load: () => Promise.resolve(null) },
    supabase: { createClient: () => client },
    NepsisGoogleAuth: { clientOptions: () => ({}), watchPopupCompletion() {}, signIn() {} },
    matchMedia: () => ({ matches: false }),
    addEventListener() {},
    location: { origin: "https://example.test", pathname: "/" },
    localStorage
  };
  const context = {
    window, document, localStorage, console, location: window.location, matchMedia: window.matchMedia,
    navigator: { language: "el" },
    MutationObserver: class { observe() {} },
    IntersectionObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 0,
    setTimeout: () => 0,
    URLSearchParams,
    Date, Math, JSON, Number, String, Array, Object, Promise
  };
  vm.createContext(context);
  vm.runInContext(journey, context);
  vm.runInContext(source, context);
  assert.ok(authCallback, "the homepage subscribes to Supabase auth changes");
  return {
    emit: (event, session) => authCallback(event, session),
    shelf: () => elements.get("winTitle").textContent,
    step: () => (cue.hidden ? null : cueText.textContent.replace("Your next step: ", ""))
  };
}

const GUEST = "nepsis-continue:guest";
const userKey = (id) => `nepsis-continue:user:${id}`;

test("home shows only the guest's next step when nobody is signed in", () => {
  const app = boot({ [GUEST]: record("guest"), [userKey("a")]: record("A") });
  app.emit("INITIAL_SESSION", null);
  assert.equal(app.step(), "guest");
});

test("two accounts on one device each see only their own next step", () => {
  const app = boot({ [userKey("a")]: record("A"), [userKey("b")]: record("B") });
  app.emit("INITIAL_SESSION", { user: { id: "a" } });
  assert.equal(app.step(), "A");
  app.emit("SIGNED_OUT", null);
  assert.equal(app.step(), null, "nothing of account A stays on screen");
  app.emit("SIGNED_IN", { user: { id: "b" } });
  assert.equal(app.step(), "B");
});

test("logout returns to the guest record", () => {
  const app = boot({ [GUEST]: record("guest"), [userKey("a")]: record("A") });
  app.emit("SIGNED_IN", { user: { id: "a" } });
  assert.equal(app.step(), "A");
  app.emit("SIGNED_OUT", null);
  assert.equal(app.step(), "guest");
});

test("a failed token refresh keeps the current identity", () => {
  const app = boot({ [GUEST]: record("guest"), [userKey("a")]: record("A") });
  app.emit("SIGNED_IN", { user: { id: "a" } });
  app.emit("TOKEN_REFRESH_FAILED", null);
  assert.equal(app.step(), "A");
});

test("a stored record that is not valid JSON shows nothing instead of breaking the page", () => {
  const app = boot({ [userKey("a")]: "{not json" });
  app.emit("SIGNED_IN", { user: { id: "a" } });
  assert.equal(app.step(), null);
});

test("home never looks through other people's records", () => {
  assert.doesNotMatch(source, /localStorage\.(length|key)/);
});

test("the shelf on home belongs to whoever is signed in", () => {
  const days = (n) => JSON.stringify({ days: { "2026-12-01": Array(n).fill(10) } });
  const app = boot({ "nepsis-progress:user:a": days(1), "nepsis-progress:guest:user:b": days(6) });
  app.emit("INITIAL_SESSION", { user: { id: "a" } });
  assert.equal(app.shelf(), "Your shelf: 1 of 9");
  app.emit("SIGNED_IN", { user: { id: "b" } });
  assert.equal(app.shelf(), "Your shelf: 3 of 9");
  app.emit("SIGNED_OUT", null);
  assert.equal(app.shelf(), "Your shelf: 0 of 9");
});
