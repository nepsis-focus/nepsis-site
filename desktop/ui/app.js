(function () {
  var pack = null;
  var strings = null;
  var current = { phase: "idle", label: "", remainingMs: 0 };
  var notice = null;
  var invalid = false;
  var customOpen = false;
  var settingsOpen = false;
  var settings = { sound: false, notification: true, autostart: false };

  var title = document.getElementById("title");
  var message = document.getElementById("message");
  var clock = document.getElementById("clock");
  var picker = document.getElementById("picker");
  var durations = document.getElementById("durations");
  var customToggle = document.getElementById("custom-toggle");
  var customForm = document.getElementById("custom-form");
  var minutesLabel = document.getElementById("minutes-label");
  var minutesInput = document.getElementById("minutes");
  var minutesHint = document.getElementById("minutes-hint");
  var startButton = document.getElementById("start");
  var running = document.getElementById("running");
  var pauseButton = document.getElementById("pause");
  var stopButton = document.getElementById("stop");
  var settingsPanel = document.getElementById("settings");
  var soundInput = document.getElementById("sound");
  var notifyInput = document.getElementById("notify");
  var autostartInput = document.getElementById("autostart");
  var soundLabel = document.getElementById("sound-label");
  var notifyLabel = document.getElementById("notify-label");
  var autostartLabel = document.getElementById("autostart-label");
  var settingsBack = document.getElementById("settings-back");
  var settingsButton = document.getElementById("settings-open");
  var openSiteButton = document.getElementById("open-site");
  var exitButton = document.getElementById("exit");

  function invoke(command, args) {
    var tauri = window.__TAURI__;
    if (!tauri || !tauri.core || !tauri.core.invoke) {
      return Promise.reject(new Error("unavailable"));
    }
    return tauri.core.invoke(command, args || {});
  }

  function parseMinutes(raw) {
    var text = String(raw == null ? "" : raw).trim();
    if (!/^[0-9]+$/.test(text)) return null;
    var value = Number(text);
    if (value < pack.minMinutes || value > pack.maxMinutes) return null;
    return value;
  }

  function messageText() {
    if (invalid) return strings.minutesInvalid;
    if (current.phase === "running") return strings.during;
    if (current.phase === "paused") return strings.paused;
    if (notice === "finished") return strings.finished;
    if (notice === "stoppedEarly") return strings.stoppedEarly;
    return strings.empty;
  }

  function render() {
    var idle = current.phase === "idle" && !settingsOpen;
    title.textContent = strings.title;
    message.hidden = settingsOpen;
    message.textContent = messageText();
    clock.hidden = settingsOpen || current.phase === "idle" || !current.label;
    clock.textContent = current.label;
    picker.hidden = !idle;
    durations.hidden = !idle || customOpen;
    customToggle.hidden = !idle;
    customForm.hidden = !idle || !customOpen;
    running.hidden = current.phase === "idle" || settingsOpen;
    settingsPanel.hidden = !settingsOpen;
    settingsButton.hidden = settingsOpen || customOpen;
    pauseButton.textContent = current.phase === "paused" ? strings.resume : strings.pause;
  }

  function applyView(view) {
    current = view || current;
    if (current.phase !== "idle") {
      notice = null;
      invalid = false;
      customOpen = false;
    }
    render();
  }

  function applySettings(value) {
    settings = {
      sound: !!(value && value.sound),
      notification: !value || value.notification !== false,
      autostart: !!(value && value.autostart)
    };
    soundInput.checked = settings.sound;
    notifyInput.checked = settings.notification;
    autostartInput.checked = settings.autostart;
  }

  function saveSettings() {
    var next = {
      sound: soundInput.checked,
      notification: notifyInput.checked,
      autostart: autostartInput.checked
    };
    invoke("set_settings", { settings: next })
      .then(applySettings)
      .catch(function () {
        invoke("get_settings").then(applySettings).catch(function () {});
      });
  }

  function startMinutes(minutes) {
    return invoke("start_timer", { minutes: minutes }).then(function (view) {
      customOpen = false;
      applyView(view);
      return invoke("hide_menu");
    });
  }

  function boot(loaded) {
    pack = loaded;
    strings = loaded[loaded.locale] || loaded.el;
    document.documentElement.lang = loaded.locale || "el";
    document.title = strings.title;
    customToggle.textContent = strings.custom;
    minutesLabel.textContent = strings.minutesLabel;
    minutesHint.textContent = strings.minutesHint;
    minutesInput.setAttribute("aria-label", strings.minutesLabel);
    startButton.textContent = strings.start;
    stopButton.textContent = strings.stop;
    soundLabel.textContent = strings.sound;
    notifyLabel.textContent = strings.notification;
    autostartLabel.textContent = strings.autostart;
    settingsBack.textContent = strings.back;
    settingsButton.textContent = strings.settings;
    openSiteButton.textContent = strings.openSite;
    exitButton.textContent = strings.exit;

    (loaded.durations || []).forEach(function (minutes) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = String(minutes) + strings.prime;
      button.addEventListener("click", function () {
        startMinutes(minutes).catch(function () {});
      });
      durations.appendChild(button);
    });

    customToggle.addEventListener("click", function () {
      customOpen = !customOpen;
      invalid = false;
      render();
      if (customOpen) minutesInput.focus();
    });

    customForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var minutes = parseMinutes(minutesInput.value);
      if (minutes === null) {
        invalid = true;
        render();
        return;
      }
      startMinutes(minutes).catch(function () {
        invalid = true;
        render();
      });
    });

    minutesInput.addEventListener("input", function () {
      if (invalid) {
        invalid = false;
        render();
      }
    });

    pauseButton.addEventListener("click", function () {
      var command = current.phase === "paused" ? "resume_timer" : "pause_timer";
      invoke(command).then(applyView).catch(function () {});
    });

    stopButton.addEventListener("click", function () {
      invoke("stop_timer").then(applyView).catch(function () {});
    });

    settingsButton.addEventListener("click", function () {
      settingsOpen = true;
      customOpen = false;
      render();
    });

    settingsBack.addEventListener("click", function () {
      settingsOpen = false;
      render();
    });

    soundInput.addEventListener("change", saveSettings);
    notifyInput.addEventListener("change", saveSettings);
    autostartInput.addEventListener("change", saveSettings);

    openSiteButton.addEventListener("click", function () {
      invoke("open_site").catch(function () {});
    });

    exitButton.addEventListener("click", function () {
      invoke("quit_app").catch(function () {});
    });

    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      if (settingsOpen) {
        settingsOpen = false;
        render();
        return;
      }
      if (customOpen) {
        customOpen = false;
        invalid = false;
        render();
        return;
      }
      invoke("hide_menu").catch(function () {});
    });

    document.addEventListener("contextmenu", function (event) {
      event.preventDefault();
    });

    window.addEventListener("blur", function () {
      if (!notice) return;
      notice = null;
      render();
    });

    var tauri = window.__TAURI__;
    if (tauri && tauri.event && tauri.event.listen) {
      tauri.event.listen("timer-state", function (event) {
        applyView(event.payload);
      });
      tauri.event.listen("timer-notice", function (event) {
        notice = event.payload;
        render();
      });
    }

    invoke("get_settings").then(applySettings).catch(function () {});
    invoke("timer_state").then(applyView).catch(function () {
      render();
    });
  }

  fetch("strings.json")
    .then(function (response) {
      return response.json();
    })
    .then(boot);
})();
