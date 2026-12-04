import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth, signInWithCustomToken, signOut } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCrZ_JM0XBVD2Jcr-eJSfvUG7BiXM4gaUI",
  authDomain: "nepsis-d6371.firebaseapp.com",
  projectId: "nepsis-d6371",
  storageBucket: "nepsis-d6371.firebasestorage.app",
  messagingSenderId: "891136469064",
  appId: "1:891136469064:web:2dbfcc587ef5dd429a507d"
};
const SUPABASE_URL = "https://emhukqvetlhjgadgskbl.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_sdWqagLvXYQsmveUrmmw9g_neLoRMCl";
const GUEST_KEY = "nepsis-consistency:v1";
const MILESTONES = [3, 7, 14, 30];
const supabase = window.nepsisSupabaseClient || null;
const state = { uid: null, session: null, readyUid: null };
let sessionQueue = Promise.resolve();

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T12:00:00");
  return Number.isFinite(date.getTime())
    && date.getFullYear() === Number(value.slice(0, 4))
    && date.getMonth() + 1 === Number(value.slice(5, 7))
    && date.getDate() === Number(value.slice(8, 10));
}
function emptyRecord() {
  return { version: 1, checkIns: [], graceDays: [], longestStreak: 0, unlocked: [] };
}
function normalizeRecord(value) {
  if (!value || typeof value !== "object") return emptyRecord();
  const checkIns = Array.isArray(value.checkIns) ? [...new Set(value.checkIns.filter(validDate))].sort().slice(-4000) : [];
  const graceDays = Array.isArray(value.graceDays)
    ? [...new Set(value.graceDays.filter(validDate))].filter((day) => !checkIns.includes(day)).sort().slice(-600)
    : [];
  const longest = Number(value.longestStreak);
  const longestStreak = Number.isInteger(longest) ? Math.min(4000, Math.max(0, longest)) : 0;
  return { version: 1, checkIns, graceDays, longestStreak, unlocked: MILESTONES.filter((m) => longestStreak >= m) };
}
function mergeRecords(...values) {
  const records = values.map(normalizeRecord);
  const checkIns = [...new Set(records.flatMap((record) => record.checkIns))].sort().slice(-4000);
  const graceDays = [...new Set(records.flatMap((record) => record.graceDays))]
    .filter((day) => !checkIns.includes(day)).sort().slice(-600);
  const longestStreak = Math.max(0, ...records.map((record) => record.longestStreak));
  return { version: 1, checkIns, graceDays, longestStreak, unlocked: MILESTONES.filter((m) => longestStreak >= m) };
}
function readLocal(key) {
  try { return normalizeRecord(JSON.parse(localStorage.getItem(key) || "null")); }
  catch { return emptyRecord(); }
}
function writeLocal(key, record) {
  try { localStorage.setItem(key, JSON.stringify(normalizeRecord(record))); return true; }
  catch { return false; }
}
function userStorageKey(uid) { return GUEST_KEY + ":user:" + uid; }
function storedSupabaseUid() {
  try {
    const session = JSON.parse(localStorage.getItem("sb-emhukqvetlhjgadgskbl-auth-token") || "null");
    return typeof session?.user?.id === "string" ? session.user.id : null;
  } catch { return null; }
}
function storageKey() {
  // Fail closed to guest storage if the persisted Supabase session is absent.
  const uid = storedSupabaseUid();
  return uid ? userStorageKey(uid) : GUEST_KEY;
}
function announceUpdate() {
  window.dispatchEvent(new CustomEvent("nepsis:consistency-updated"));
}
const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const db = getFirestore(app);

async function firebaseSignIn(session) {
  const uid = session?.user?.id;
  if (!uid) throw new Error("supabase_session_missing");
  if (auth.currentUser?.uid === uid) return auth.currentUser;
  const response = await fetch(SUPABASE_URL + "/functions/v1/firebase-custom-token", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + session.access_token,
      "apikey": SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json"
    },
    body: "{}",
    cache: "no-store"
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || typeof result.token !== "string" || result.uid !== uid) {
    throw new Error(result.error || "firebase_custom_token_failed");
  }
  const credential = await signInWithCustomToken(auth, result.token);
  if (credential.user.uid !== uid) throw new Error("firebase_uid_mismatch");
  return credential.user;
}
async function readCloud(uid) {
  const snapshot = await getDoc(doc(db, "users", uid, "consistency", "current"));
  return snapshot.exists() ? normalizeRecord(snapshot.data()) : emptyRecord();
}
async function writeCloud(uid, record) {
  await setDoc(doc(db, "users", uid, "consistency", "current"), normalizeRecord(record), { merge: false });
}
async function applySession(session) {
  if (!session?.user?.id) {
    state.uid = null;
    state.session = null;
    state.readyUid = null;
    await signOut(auth).catch(() => {});
    announceUpdate();
    return;
  }
  const uid = session.user.id;
  if (state.uid !== uid) {
    state.uid = uid;
    state.readyUid = null;
    announceUpdate();
  }
  state.session = session;
  if (state.readyUid === uid && auth.currentUser?.uid === uid) return;

  await firebaseSignIn(session);
  const merged = mergeRecords(
    readLocal(userStorageKey(uid)),
    readLocal(GUEST_KEY),
    await readCloud(uid)
  );
  if (!writeLocal(userStorageKey(uid), merged)) throw new Error("local_storage_unavailable");
  await writeCloud(uid, merged);
  // Remove guest data only after it has been safely merged and written to Firestore.
  try { localStorage.removeItem(GUEST_KEY); } catch {}
  if (state.uid === uid) state.readyUid = uid;
  announceUpdate();
}
function enqueueSession(session) {
  sessionQueue = sessionQueue
    .then(() => applySession(session))
    .catch((error) => {
      console.warn("[Nepsis] Consistency cloud sync is unavailable.", error?.message || "unknown_error");
    });
  return sessionQueue;
}
async function getCurrentSession() {
  if (!supabase?.auth?.getSession) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session || null;
}
async function sync(record) {
  const session = await getCurrentSession();
  if (!session?.user?.id) return { synced: false, reason: "guest" };
  await enqueueSession(session);
  const uid = session.user.id;
  if (state.readyUid !== uid || auth.currentUser?.uid !== uid) {
    throw new Error("firebase_session_not_ready");
  }
  const merged = mergeRecords(readLocal(userStorageKey(uid)), record, await readCloud(uid));
  if (!writeLocal(userStorageKey(uid), merged)) throw new Error("local_storage_unavailable");
  await writeCloud(uid, merged);
  announceUpdate();
  return { synced: true };
}

window.NepsisConsistencySync = { storageKey, sync };
window.NepsisConsistencySyncReady = (async () => {
  if (supabase?.auth?.onAuthStateChange) {
    supabase.auth.onAuthStateChange((_event, session) => {
      // Defer work outside Supabase's auth callback to avoid holding its internal lock.
      Promise.resolve().then(() => enqueueSession(session));
    });
    await enqueueSession(await getCurrentSession());
  } else {
    await signOut(auth).catch(() => {});
  }
  window.dispatchEvent(new CustomEvent("nepsis:consistency-sync-ready"));
  return true;
})();
