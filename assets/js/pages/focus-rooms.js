(() => {
  "use strict";
  const SB_URL = "https://emhukqvetlhjgadgskbl.supabase.co";
  const SB_KEY = "sb_publishable_sdWqagLvXYQsmveUrmmw9g_neLoRMCl";
  const client = window.supabase && window.supabase.createClient
    ? window.supabase.createClient(SB_URL, SB_KEY, window.NepsisGoogleAuth ? window.NepsisGoogleAuth.clientOptions() : {})
    : null;
  const rooms = [
    { key: "quick-5", minutes: 5, title: { el: "Quick Start", en: "Quick Start" } },
    { key: "silent-25", minutes: 25, title: { el: "Silent Study", en: "Silent Study" } },
    { key: "deep-50", minutes: 50, title: { el: "Deep Work", en: "Deep Work" } }
  ];
  const state = { userId: null, snapshots: new Map(), refreshing: false, timerBusy: new Set(), timerChecked: new Map(), lastError: "" };
  const $ = (sel, root = document) => root.querySelector(sel);
  const lang = () => document.documentElement.lang === "en" ? "en" : "el";
  const text = (el, en) => lang() === "en" ? en : el;
  const rootMessage = $("#roomMessage");
  const gateMessage = $("#roomGateMessage");
  const gate = $("#roomGate");
  const app = $("#focusRoomsApp");

  function say(message, error) {
    rootMessage.textContent = message || "";
    rootMessage.classList.toggle("is-error", !!error);
  }
  function friendly(error) {
    const message = error && error.message || "";
    const map = {
      not_in_room: ["Μπες πρώτα στο δωμάτιο.", "Join the room first."],
      room_in_progress: ["Αυτή η συνεδρία έχει ήδη ξεκινήσει. Μπες στον επόμενο κύκλο.", "This session is already running. Join the next one."],
      room_full: ["Το δωμάτιο έφτασε το όριο συμμετεχόντων.", "This room has reached its participant limit."],
      room_is_running: ["Η συνεδρία έχει ξεκινήσει ή τρέχει ήδη. Ο στόχος αλλάζει μετά.", "The session has started or is already running. The goal can change after it ends."],
      room_not_running: ["Η συνεδρία μόλις ολοκληρώθηκε.", "The session has just finished."],
      room_cooldown: ["Συγχρονίζουμε την ολοκλήρωση της προηγούμενης συνεδρίας. Δοκίμασε σε λίγο.", "We are syncing the previous session. Try again shortly."],
      invalid_schedule: ["Διάλεξε έναρξη από 1 λεπτό έως 24 ώρες από τώρα.", "Choose a start time from 1 minute to 24 hours from now."],
      invalid_goal: ["Ο στόχος πρέπει να έχει έως 100 χαρακτήρες.", "The goal must be 100 characters or fewer."],
      not_authenticated: ["Συνδέσου ξανά για να συνεχίσεις.", "Sign in again to continue."]
    };
    for (const [key, values] of Object.entries(map)) if (message.includes(key)) return text(values[0], values[1]);
    return text("Δεν ήταν δυνατή η σύνδεση με τα δωμάτια. Δοκίμασε ξανά.", "Could not connect to Focus Rooms. Please try again.");
  }

  async function rpc(action, roomKey, extra = {}) {
    const { data, error } = await client.rpc("nepsis_focus_room_action", {
      p_action: action,
      p_room_key: roomKey,
      p_goal: extra.goal ?? null,
      p_scheduled_for: extra.scheduledFor ?? null
    });
    if (error) throw error;
    return data;
  }

  function memberKey(roomKey) { return "nepsis-room-session:" + state.userId + ":" + roomKey; }
  function readTimer(roomKey) {
    try {
      const value = JSON.parse(localStorage.getItem(memberKey(roomKey)) || "null");
      if (value && typeof value.token === "string" && /^[0-9a-f]{64}$/.test(value.token)) return value;
    } catch (_) {}
    return null;
  }
  function newToken() {
    if (!window.crypto || !window.crypto.getRandomValues) throw new Error("secure_random_unavailable");
    const bytes = new Uint8Array(32);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes).map(byte => byte.toString(16).padStart(2, "0")).join("");
  }
  function saveTimer(roomKey, timer) {
    try { localStorage.setItem(memberKey(roomKey), JSON.stringify(timer)); } catch (_) {}
  }

  async function timerRequest(action, room, timer) {
    const response = await fetch(SB_URL + "/functions/v1/focus-timer", {
      method: "POST",
      headers: { "Content-Type": "application/json", "apikey": SB_KEY },
      body: JSON.stringify({
        action,
        stage_minutes: room.minutes,
        stage_type: room.minutes === 50 ? "custom" : "standard",
        session_id: timer.session_id || null,
        token: timer.token
      })
    });
    let result;
    try { result = await response.json(); } catch (_) {}
    if (!response.ok || !result || result.ok !== true) throw new Error(result && result.error || "timer_request_failed");
    if (typeof result.session_id === "string") timer.session_id = result.session_id;
    timer.last_result = result.completed ? "completed" : "active";
    saveTimer(room.key, timer);
    if (timer.session_id && window.crypto && window.crypto.subtle && !timer.claimed) {
      const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(timer.token));
      const tokenHash = Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, "0")).join("");
      const claim = await client.rpc("nepsis_timer_claim", { p_session_id: timer.session_id, p_token_hash: tokenHash });
      if (claim.error) throw claim.error;
      timer.claimed = claim.data === true;
      saveTimer(room.key, timer);
    }
    return result;
  }

  async function syncPersonalTimer(snapshot) {
    const room = rooms.find(item => item.key === snapshot.room_key);
    if (!room) return;
    let timer = readTimer(room.key);
    const isCurrentSession = timer && timer.room_started_at === snapshot.started_at;
    if (snapshot.status === "running" && snapshot.joined && !isCurrentSession) {
      if (state.timerBusy.has(room.key)) return;
      state.timerBusy.add(room.key);
      try {
        timer = { token: newToken(), session_id: null, room_started_at: snapshot.started_at };
        saveTimer(room.key, timer);
        await timerRequest("start", room, timer);
        state.timerChecked.set(room.key, Date.now());
      } finally { state.timerBusy.delete(room.key); }
      return;
    }
    if (!timer || !isCurrentSession || timer.last_result === "completed" || state.timerBusy.has(room.key)) return;
    const checkedAt = state.timerChecked.get(room.key) || 0;
    const due = Date.now() - checkedAt >= 20000;
    if (!due) return;
    state.timerBusy.add(room.key);
    try {
      const result = await timerRequest(timer.session_id ? "status" : "start", room, timer);
      state.timerChecked.set(room.key, Date.now());
      if (result.completed) say(text("Η δική σου συνεδρία ολοκληρώθηκε και καταγράφηκε στην πρόοδό σου.", "Your session is complete and recorded in your progress."));
    } catch (error) {
      state.timerChecked.set(room.key, Date.now());
      if (state.lastError !== error.message) {
        state.lastError = error.message;
        say(text("Το κοινό χρονόμετρο συνεχίζεται, αλλά δεν μπορέσαμε να συγχρονίσουμε την προσωπική σου πρόοδο. Θα ξαναδοκιμάσουμε.", "The shared timer is running, but we could not sync your personal progress. We will try again."), true);
      }
    } finally { state.timerBusy.delete(room.key); }
  }

  function fmt(seconds) {
    const safe = Math.max(0, Math.ceil(seconds));
    return String(Math.floor(safe / 60)).padStart(2, "0") + ":" + String(safe % 60).padStart(2, "0");
  }
  function cardStatus(room) {
    const now = Date.now();
    if (room.status === "running" && room.started_at) {
      const end = Date.parse(room.started_at) + room.duration_minutes * 60000;
      return { label: fmt((end - now) / 1000), clock: fmt((end - now) / 1000), running: true };
    }
    if (room.status === "scheduled" && room.scheduled_for) {
      const starts = Date.parse(room.scheduled_for);
      return { label: text("Κοινή έναρξη σε ", "Group starts in ") + fmt((starts - now) / 1000), clock: fmt((starts - now) / 1000), scheduled: true };
    }
    const statuses = {
      waiting: ["Περιμένει την επόμενη κοινή έναρξη", "Waiting for the next group start"],
      completed: ["Η συνεδρία ολοκληρώθηκε · όποτε θέλεις ξανά", "Session complete · return whenever you like"],
    };
    const pair = statuses[room.status] || statuses.waiting;
    return { label: text(pair[0], pair[1]), clock: fmt(room.duration_minutes * 60) };
  }

  function renderRoom(room) {
    const card = document.querySelector('[data-room-card="' + room.room_key + '"]');
    if (!card) return;
    const joined = !!room.joined;
    const running = room.status === "running";
    const scheduled = room.status === "scheduled";
    const status = cardStatus(room);
    const cooldown = room.status === "completed" && room.started_at && Date.now() < Date.parse(room.started_at) + room.duration_minutes * 60000 + 30000;
    card.querySelector("[data-clock]").textContent = status.clock;
    card.querySelector("[data-state]").textContent = status.label;
    card.querySelector("[data-count]").textContent = String(room.participants || 0);
    card.querySelector("[data-push-count]").textContent = String(room.push_count || 0);
    card.querySelector("[data-phone-count]").textContent = String(room.phone_count || 0);
    const goal = card.querySelector("[data-goal]");
    if (document.activeElement !== card.querySelector('[name="goal"]')) {
      goal.textContent = room.goal || text("Διάλεξε έναν μικρό στόχο", "Choose a small goal");
      const input = card.querySelector('[name="goal"]');
      if (document.activeElement !== input) input.value = room.goal || "";
    }
    card.querySelector('[data-action="join"]').hidden = joined || running;
    card.querySelector('[data-action="leave"]').hidden = !joined;
    card.querySelector('[data-action="start"]').hidden = !joined || running || scheduled;
    card.querySelector('[data-action="start"]').disabled = !!cooldown;
    card.querySelector('[data-action="push"]').hidden = !joined || !running;
    card.querySelector('[data-action="phone"]').hidden = !joined || running;
    card.querySelector('[data-action="invite"]').hidden = !joined;
    card.querySelector('[data-action="schedule"]').hidden = !joined || running;
    card.querySelector('[data-action="goal"]').hidden = !joined || running;
    const push = card.querySelector('[data-action="push"]');
    push.textContent = room.my_needs_push ? text("Έχω το push μου", "I got my nudge") : text("Χρειάζομαι ένα push", "I need a gentle push");
    const phone = card.querySelector('[data-action="phone"]');
    phone.textContent = room.my_phone ? text("Έχω αφήσει το κινητό", "Phone stays away") : text("Συμμετέχω χωρίς κινητό", "Join the phone-free challenge");
    const cue = card.querySelector("[data-cue]");
    cue.hidden = !(running && room.push_count > 0);
    cue.textContent = text("Μικρή ώθηση: πάρε μια ανάσα και διάλεξε το επόμενο μικρό βήμα.", "A gentle nudge: take a breath and choose the next small step.");
    const scheduleInput = card.querySelector('[name="scheduled"]');
    if (!scheduled && document.activeElement !== scheduleInput) scheduleInput.value = "";
    if (scheduled && document.activeElement !== scheduleInput && room.scheduled_for) {
      const date = new Date(room.scheduled_for);
      scheduleInput.value = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }
    card.querySelector('[data-action="schedule"] button').textContent = scheduled ? text("Άλλαξε ώρα έναρξης", "Change start time") : text("Προγραμμάτισε", "Schedule");
  }

  async function refresh() {
    if (!client || state.refreshing || !state.userId) return;
    state.refreshing = true;
    try {
      const { data, error } = await client.rpc("nepsis_focus_room_snapshot");
      if (error) throw error;
      const list = Array.isArray(data) ? data : [];
      list.forEach(room => {
        state.snapshots.set(room.room_key, room);
        renderRoom(room);
      });
      await Promise.all(list.map(syncPersonalTimer));
      if (state.lastError && list.every(room => room.status !== "running")) state.lastError = "";
    } catch (error) {
      say(friendly(error), true);
    } finally { state.refreshing = false; }
  }

  async function perform(action, roomKey, extra = {}) {
    try {
      await rpc(action, roomKey, extra);
      say("");
      await refresh();
    } catch (error) { say(friendly(error), true); }
  }

  async function copyRoom(roomKey) {
    const url = new URL("focus-rooms.html?room=" + encodeURIComponent(roomKey), location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      say(text("Σύνδεσμος αντιγράφηκε. Στείλε τον στον φίλο σου για να συναντηθείτε στο ίδιο δωμάτιο.", "Room link copied. Share it with your friend to meet in the same room."));
    } catch (_) {
      window.prompt(text("Αντίγραψε τον σύνδεσμο:", "Copy this room link:"), url);
    }
  }

  async function onRoomClick(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const card = button.closest("[data-room-card]");
    if (!card) return;
    const action = button.dataset.action;
    const roomKey = card.dataset.roomCard;
    if (action === "invite") return copyRoom(roomKey);
    const rpcAction = action === "push" ? "toggle_push" : action === "phone" ? "toggle_phone" : action;
    await perform(rpcAction, roomKey);
  }

  async function onRoomSubmit(event) {
    const form = event.target.closest("form[data-action]");
    if (!form) return;
    event.preventDefault();
    const card = form.closest("[data-room-card]");
    const roomKey = card.dataset.roomCard;
    if (form.dataset.action === "goal") {
      const goal = form.elements.goal.value.trim();
      await perform("set_goal", roomKey, { goal });
    } else if (form.dataset.action === "schedule") {
      const value = form.elements.scheduled.value;
      if (!value) {
        say(text("Διάλεξε ημερομηνία και ώρα έναρξης.", "Choose a date and time."));
        return;
      }
      await perform("schedule", roomKey, { scheduledFor: new Date(value).toISOString() });
    }
  }

  function setScheduleBounds() {
    const now = new Date();
    const min = new Date(now.getTime() + 60000);
    const max = new Date(now.getTime() + 24 * 60 * 60000);
    document.querySelectorAll('[data-action="schedule"] input').forEach(input => {
      input.min = new Date(min.getTime() - min.getTimezoneOffset() * 60000).toISOString().slice(0,16);
      input.max = new Date(max.getTime() - max.getTimezoneOffset() * 60000).toISOString().slice(0,16);
    });
  }

  function localize() {
    document.querySelectorAll("[data-el][data-en]").forEach(el => {
      const value = lang() === "en" ? el.dataset.en : el.dataset.el;
      if (value != null && el.innerHTML !== value) el.innerHTML = value;
    });
    document.querySelectorAll("[data-placeholder-el][data-placeholder-en]").forEach(el => {
      el.placeholder = lang() === "en" ? el.dataset.placeholderEn : el.dataset.placeholderEl;
    });
    const title = document.querySelector("title");
    if (title && title.dataset.el && title.dataset.en) document.title = lang() === "en" ? title.dataset.en : title.dataset.el;
    rooms.forEach(room => {
      const snapshot = state.snapshots.get(room.key);
      if (snapshot) renderRoom(snapshot);
    });
  }

  async function enterApp(session) {
    if (state.userId) { await refresh(); return; }
    state.userId = session.user.id;
    gate.hidden = true;
    app.hidden = false;
    await refresh();
    setScheduleBounds();
    setInterval(refresh, 3000);
    setInterval(() => {
      state.snapshots.forEach(renderRoom);
      setScheduleBounds();
    }, 1000);
  }

  function signIn() {
    const button = $("#roomSignIn");
    if (!client || !window.NepsisGoogleAuth) {
      gateMessage.textContent = text("Η σύνδεση δεν είναι διαθέσιμη. Δοκίμασε ξανά αργότερα.", "Sign-in is unavailable. Try again later.");
      return;
    }
    window.NepsisGoogleAuth.signIn({
      client, button, lang: lang(),
      redirectTo: location.origin + location.pathname + location.search,
      onMessage: message => { gateMessage.textContent = message || ""; },
      onError: () => { gateMessage.textContent = text("Η σύνδεση δεν ολοκληρώθηκε.", "Sign-in did not complete."); }
    });
  }

  function boot() {
    if (!client) {
      gate.hidden = false;
      gateMessage.textContent = text("Τα Focus Rooms δεν είναι διαθέσιμα τώρα.", "Focus Rooms are unavailable right now.");
      return;
    }
    $("#roomSignIn").addEventListener("click", signIn);
    document.querySelectorAll("[data-lang]").forEach(button => button.classList.toggle("active", button.dataset.lang === lang()));
    $("#roomGrid").addEventListener("click", onRoomClick);
    $("#roomGrid").addEventListener("submit", onRoomSubmit);
    const search = new URLSearchParams(location.search);
    const target = search.get("room");
    if (target && document.querySelector('[data-room-card="' + target.replace(/[^a-z0-9-]/gi,"") + '"]')) {
      setTimeout(() => document.querySelector('[data-room-card="' + target.replace(/[^a-z0-9-]/gi,"") + '"]').scrollIntoView({ behavior: "smooth", block: "center" }), 400);
    }
    new MutationObserver(localize).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    client.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      if (data.session) return enterApp(data.session);
      gate.hidden = false;
      app.hidden = true;
    }).catch(() => {
      gate.hidden = false;
      gateMessage.textContent = text("Συνδέσου ξανά για να μπεις στα δωμάτια.", "Sign in again to join the rooms.");
    });
    client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") location.reload();
      if (event === "SIGNED_IN" && session && !state.userId) setTimeout(() => enterApp(session), 0);
    });
  }
  boot();
})();