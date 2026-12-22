/* Lightweight, homepage-only countdown. It does not touch the Practice timer or saved progress. */
(() => {
  "use strict";
  const root = document.getElementById("heroMiniTimer");
  if (!root) return;

  const display = document.getElementById("heroTimerDisplay");
  const progress = document.getElementById("heroTimerProgress");
  const startButton = document.getElementById("heroTimerStart");
  const message = document.getElementById("heroTimerMessage");
  const presets = Array.from(root.querySelectorAll("[data-minutes]"));
  const circumference = 2 * Math.PI * 52;
  const copy = {
    el: {
      start: "Έναρξη", pause: "Παύση", resume: "Συνέχεια", again: "Ξανά",
      ready: "Πέντε λεπτά μόνο για σένα.",
      running: "Μείνε σε αυτό που κάνεις.",
      paused: "Η συνεδρία είναι σε παύση.",
      done: "Τέλος. Μπράβο — τώρα διάλειμμα."
    },
    en: {
      start: "Start", pause: "Pause", resume: "Resume", again: "Start again",
      ready: "Five minutes, just for you.",
      running: "Stay with what you are doing.",
      paused: "Your session is paused.",
      done: "Done. Well done — break now."
    }
  };

  let selectedMinutes = 5;
  let duration = selectedMinutes * 60;
  let remaining = duration;
  let endsAt = 0;
  let interval = null;
  let state = "idle";
  let audioContext = null;

  const language = () => document.documentElement.lang === "el" ? "el" : "en";
  const format = (seconds) => {
    const safe = Math.max(0, Math.ceil(seconds));
    return String(Math.floor(safe / 60)).padStart(2, "0") + ":" + String(safe % 60).padStart(2, "0");
  };
  function render() {
    display.textContent = format(remaining);
    progress.style.strokeDashoffset = String(circumference * (1 - remaining / duration));
    root.dataset.state = state;
    startButton.textContent = state === "running" ? copy[language()].pause
      : state === "paused" ? copy[language()].resume
      : state === "complete" ? copy[language()].again
      : copy[language()].start;
    message.textContent = state === "complete" ? copy[language()].done
      : state === "running" ? copy[language()].running
      : state === "paused" ? copy[language()].paused
      : copy[language()].ready;
    message.classList.toggle("is-complete", state === "complete");
    document.body.classList.remove("hero-focus-active");
    presets.forEach((button) => {
      const active = Number(button.dataset.minutes) === selectedMinutes;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
      button.disabled = state === "running";
    });
  }
  function stopTicking() {
    if (interval !== null) window.clearInterval(interval);
    interval = null;
  }
  function chime() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      audioContext = audioContext || new AudioContextClass();
      if (audioContext.state === "suspended") audioContext.resume();
      const now = audioContext.currentTime;
      [659.25, 783.99, 987.77].forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const start = now + index * 0.19;
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.055, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(start);
        oscillator.stop(start + 0.5);
      });
    } catch (error) {
      // Audio is optional; the completion message remains available.
    }
  }
  function complete() {
    stopTicking();
    remaining = 0;
    state = "complete";
    render();
    chime();
    try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
  }
  function tick() {
    remaining = Math.max(0, (endsAt - Date.now()) / 1000);
    if (remaining <= 0) complete();
    else render();
  }
  function start() {
    if (state === "complete") remaining = duration;
    if (state !== "paused" && state !== "complete") remaining = duration;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioContext = audioContext || new AudioContextClass();
        if (audioContext.state === "suspended") audioContext.resume();
      }
    } catch (error) {}
    endsAt = Date.now() + remaining * 1000;
    state = "running";
    render();
    stopTicking();
    interval = window.setInterval(tick, 200);
  }
  function pause() {
    remaining = Math.max(0, (endsAt - Date.now()) / 1000);
    state = "paused";
    stopTicking();
    render();
  }
  startButton.addEventListener("click", () => {
    if (state === "running") pause();
    else start();
  });
  presets.forEach((button) => button.addEventListener("click", () => {
    if (state === "running") return;
    selectedMinutes = Number(button.dataset.minutes) === 15 ? 15 : 5;
    duration = selectedMinutes * 60;
    remaining = duration;
    state = "idle";
    stopTicking();
    render();
  }));
  document.addEventListener("nepsis:language-change", render);
  const languageObserver = new MutationObserver(render);
  languageObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  render();
})();