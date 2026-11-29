(function () {
  var params = new URLSearchParams(location.search);
  var view = params.get("view") || "menu";
  var preview = params.get("preview");
  var pack = null;
  var strings = null;
  var current = { phase: "idle", label: "", remainingMs: 0, durationMs: 0 };
  var notice = null;
  var invalid = false;
  var settingsOpen = false;
  var settings = {
    sound: false,
    notification: true,
    autostart: true,
    guideSeen: false,
    lastMinutes: null,
    lastCustomMinutes: null
  };
  var ringLength = 2 * Math.PI * 52;

  function invoke(command, args) {
    var tauri = window.__TAURI__;
    if (!tauri || !tauri.core || !tauri.core.invoke) {
      return Promise.reject(new Error("unavailable"));
    }
    return tauri.core.invoke(command, args || {});
  }

  function openUrl(url) {
    var tauri = window.__TAURI__;
    if (tauri && tauri.opener && typeof tauri.opener.openUrl === "function") {
      return tauri.opener.openUrl(url);
    }
    return invoke("plugin:opener|open_url", { url: url });
  }

  function parseMinutes(raw) {
    var text = String(raw == null ? "" : raw).trim();
    if (!/^[0-9]+$/.test(text)) return null;
    var value = Number(text);
    if (!pack || value < pack.minMinutes || value > pack.maxMinutes) return null;
    return value;
  }

  function todayLine(summary) {
    var sessions = summary && summary.sessions ? summary.sessions : 0;
    var minutes = summary && summary.minutes ? summary.minutes : 0;
    var word = sessions === 1 ? strings.sessionOne : strings.sessionMany;
    return strings.todayPrefix + sessions + " " + word + " · " + minutes + strings.prime;
  }

  function messageText() {
    if (notice === "openFailed") return strings.openFailed;
    if (invalid) return strings.minutesInvalid;
    if (current.phase === "running") return strings.during;
    if (current.phase === "paused") return strings.paused;
    if (notice === "finished") return strings.finished;
    if (notice === "stoppedEarly") return strings.stoppedEarly;
    return strings.empty;
  }

  function paintRing() {
    var ring = document.getElementById("ring-value");
    if (!ring) return;
    var duration = current.durationMs || 0;
    var remaining = current.remainingMs || 0;
    var progress = duration > 0 ? Math.max(0, Math.min(1, 1 - remaining / duration)) : 0;
    ring.style.strokeDasharray = String(ringLength);
    ring.style.strokeDashoffset = String(ringLength * (1 - progress));
  }

  function render() {
    if (view !== "menu") return;
    var idle = current.phase === "idle" && !settingsOpen;
    document.getElementById("title").textContent = strings.title;
    document.getElementById("message").hidden = settingsOpen;
    document.getElementById("message").textContent = messageText();
    document.getElementById("picker").hidden = !idle;
    document.getElementById("running").hidden = current.phase === "idle" || settingsOpen;
    document.getElementById("settings").hidden = !settingsOpen;
    document.getElementById("today").hidden = settingsOpen;
    document.getElementById("clock").textContent = current.label || "0:00";
    document.getElementById("pause").textContent = current.phase === "paused" ? strings.resume : strings.pause;
    paintRing();
    fitMenu();
  }

  function fitMenu() {
    if (view !== "menu") return;
    var main = document.querySelector(".only-menu");
    if (!main) return;
    var height = Math.ceil(Math.max(main.scrollHeight, main.getBoundingClientRect().height));
    invoke("fit_menu", { height: height }).catch(function () {});
  }

  function renderCompact() {
    if (view !== "compact") return;
    document.getElementById("compact-clock").textContent = current.label || "0:00";
    document.getElementById("compact-pause").textContent = current.phase === "paused" ? strings.resume : strings.pause;
  }

  function applyView(next) {
    current = next || current;
    if (current.phase !== "idle" && notice !== "openFailed") {
      notice = null;
      invalid = false;
    }
    render();
    renderCompact();
  }

  function applySettings(value) {
    settings = {
      sound: !!(value && value.sound),
      notification: !value || value.notification !== false,
      autostart: !value || value.autostart !== false,
      guideSeen: !!(value && value.guideSeen),
      lastMinutes: value && value.lastMinutes ? value.lastMinutes : null,
      lastCustomMinutes: value && value.lastCustomMinutes ? value.lastCustomMinutes : null
    };
    var sound = document.getElementById("sound");
    var notify = document.getElementById("notify");
    var autostart = document.getElementById("autostart");
    var guideAutostart = document.getElementById("guide-autostart");
    if (sound) sound.checked = settings.sound;
    if (notify) notify.checked = settings.notification;
    if (autostart) autostart.checked = settings.autostart;
    if (guideAutostart) guideAutostart.checked = settings.autostart;
    var minutes = document.getElementById("minutes");
    if (minutes && settings.lastCustomMinutes && !minutes.value) {
      minutes.value = String(settings.lastCustomMinutes);
    }
  }

  function saveSettings() {
    invoke("set_settings", {
      settings: {
        sound: document.getElementById("sound").checked,
        notification: document.getElementById("notify").checked,
        autostart: document.getElementById("autostart").checked
      }
    }).then(function (value) { applySettings(value); }).catch(function () {
      invoke("get_settings").then(applySettings).catch(function () {});
    });
  }

  function refreshToday() {
    var offset = -new Date().getTimezoneOffset();
    invoke("today_totals", { offsetEastMinutes: offset }).then(function (summary) {
      var today = document.getElementById("today");
      if (today) today.textContent = todayLine(summary);
    }).catch(function () {});
  }

  function buildDurations(list) {
    var host = document.getElementById("durations");
    if (!host) return;
    host.textContent = "";
    (list || pack.durations || []).forEach(function (minutes, index) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = String(minutes) + strings.prime;
      if (index === 0 && settings.lastMinutes === minutes) button.className = "is-suggested";
      button.addEventListener("click", function () {
        startMinutes(minutes).catch(function () {});
      });
      host.appendChild(button);
    });
  }

  function startMinutes(minutes) {
    return invoke("start_timer", { minutes: minutes }).then(function (next) {
      settingsOpen = false;
      invalid = false;
      applyView(next);
      refreshToday();
      return invoke("menu_model").then(function (model) {
        applySettings(model.settings);
        buildDurations(model.durations);
      });
    });
  }

  function boot(loaded) {
    pack = loaded;
    strings = loaded[loaded.locale] || loaded.el;
    document.documentElement.lang = loaded.locale || "el";
    document.title = strings.title;

    if (preview && view === "menu") {
      showPreview(preview);
      return;
    }

    if (view === "guide") {
      document.getElementById("guide-title").textContent = strings.guideTitle;
      document.getElementById("guide-step-1").textContent = strings.guideStep1;
      document.getElementById("guide-step-2").textContent = strings.guideStep2;
      document.getElementById("guide-step-3").textContent = strings.guideStep3;
      document.getElementById("pin-button").textContent = strings.pinButton;
      document.getElementById("pin-help").textContent = strings.pinHelp;
      document.getElementById("guide-autostart-label").textContent = strings.startWithWindows;
      document.getElementById("guide-done").textContent = strings.guideDone;
      document.getElementById("pin-button").addEventListener("click", function () {
        document.getElementById("pin-help").hidden = false;
      });
      document.getElementById("guide-done").addEventListener("click", function () {
        invoke("finish_guide", { autostart: document.getElementById("guide-autostart").checked }).catch(function () {});
      });
      invoke("get_settings").then(applySettings).catch(function () {});
      return;
    }

    if (view === "compact") {
      document.getElementById("compact-pause").textContent = strings.pause;
      document.getElementById("compact-close").textContent = strings.compactClose;
      document.getElementById("compact-pause").addEventListener("click", function () {
        var command = current.phase === "paused" ? "resume_timer" : "pause_timer";
        invoke(command).then(applyView).catch(function () {});
      });
      document.getElementById("compact-close").addEventListener("click", function () {
        invoke("set_compact", { open: false }).catch(function () {});
      });
    }

    if (view === "menu") {
      document.getElementById("minutes-label").textContent = strings.custom;
      document.getElementById("minutes-hint").textContent = strings.minutesHint;
      document.getElementById("minutes").setAttribute("aria-label", strings.custom);
      document.getElementById("start").textContent = strings.start;
      document.getElementById("stop").textContent = strings.stop;
      document.getElementById("sound-label").textContent = strings.sound;
      document.getElementById("notify-label").textContent = strings.notification;
      document.getElementById("autostart-label").textContent = strings.autostart;
      document.getElementById("settings-back").textContent = strings.back;
      document.getElementById("settings-open").textContent = strings.settings;
      document.getElementById("compact-open").textContent = strings.compact;
      document.getElementById("open-site").textContent = strings.openSite;
      document.getElementById("exit").textContent = strings.exit;

      document.getElementById("custom-form").addEventListener("submit", function (event) {
        event.preventDefault();
        var minutes = parseMinutes(document.getElementById("minutes").value);
        if (minutes === null) {
          invalid = true;
          notice = null;
          render();
          return;
        }
        startMinutes(minutes).catch(function () {
          invalid = true;
          render();
        });
      });
      document.getElementById("minutes").addEventListener("input", function () {
        if (!invalid) return;
        invalid = false;
        render();
      });
      document.getElementById("pause").addEventListener("click", function () {
        var command = current.phase === "paused" ? "resume_timer" : "pause_timer";
        invoke(command).then(function (next) {
          applyView(next);
          refreshToday();
        }).catch(function () {});
      });
      document.getElementById("stop").addEventListener("click", function () {
        invoke("stop_timer").then(function (next) {
          applyView(next);
          refreshToday();
        }).catch(function () {});
      });
      document.getElementById("settings-open").addEventListener("click", function () {
        settingsOpen = true;
        render();
      });
      document.getElementById("settings-back").addEventListener("click", function () {
        settingsOpen = false;
        render();
      });
      document.getElementById("sound").addEventListener("change", saveSettings);
      document.getElementById("notify").addEventListener("change", saveSettings);
      document.getElementById("autostart").addEventListener("change", saveSettings);
      document.getElementById("compact-open").addEventListener("click", function () {
        invoke("set_compact", { open: true }).catch(function () {});
      });
      document.getElementById("open-site").addEventListener("click", function () {
        openUrl("https://nepsis-focus.github.io/nepsis-site/").catch(function () {
          notice = "openFailed";
          invalid = false;
          render();
        });
      });
      document.getElementById("exit").addEventListener("click", function () {
        invoke("quit_app").catch(function () {});
      });
      document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") return;
        if (settingsOpen) {
          settingsOpen = false;
          render();
          return;
        }
        invoke("hide_menu").catch(function () {});
      });
    }

    document.addEventListener("contextmenu", function (event) { event.preventDefault(); });
    window.addEventListener("blur", function () {
      if (view !== "menu" || !notice) return;
      if (notice === "finished" || notice === "stoppedEarly") {
        notice = null;
        render();
      }
    });

    var tauri = window.__TAURI__;
    if (tauri && tauri.event && tauri.event.listen) {
      tauri.event.listen("timer-state", function (event) { applyView(event.payload); });
      tauri.event.listen("timer-notice", function (event) {
        notice = event.payload;
        render();
        refreshToday();
      });
    }

    invoke("menu_model").then(function (model) {
      applySettings(model.settings);
      buildDurations(model.durations);
      render();
    }).catch(function () { render(); });
    invoke("timer_state").then(applyView).catch(function () { render(); renderCompact(); });
    refreshToday();
  }

  function showPreview(name) {
    document.getElementById("title").textContent = strings.title;
    document.getElementById("minutes-label").textContent = strings.custom;
    document.getElementById("minutes-hint").textContent = strings.minutesHint;
    document.getElementById("start").textContent = strings.start;
    document.getElementById("stop").textContent = strings.stop;
    document.getElementById("sound-label").textContent = strings.sound;
    document.getElementById("notify-label").textContent = strings.notification;
    document.getElementById("autostart-label").textContent = strings.autostart;
    document.getElementById("settings-back").textContent = strings.back;
    document.getElementById("settings-open").textContent = strings.settings;
    document.getElementById("compact-open").textContent = strings.compact;
    document.getElementById("open-site").textContent = strings.openSite;
    document.getElementById("exit").textContent = strings.exit;
    document.getElementById("today").textContent = todayLine({ sessions: 1, minutes: 25 });
    settings.lastMinutes = 25;
    buildDurations([25, 5, 15, 45]);
    if (name === "finished") notice = "finished";
    if (name === "custom") document.getElementById("minutes").value = "40";
    if (name === "running") {
      current = { phase: "running", label: "18:42", remainingMs: (18 * 60 + 42) * 1000, durationMs: 25 * 60000 };
    }
    if (name === "paused") {
      current = { phase: "paused", label: "⏸ 18:42", remainingMs: (18 * 60 + 42) * 1000, durationMs: 25 * 60000 };
    }
    render();
  }

  fetch("strings.json").then(function (response) { return response.json(); }).then(boot);
})();
