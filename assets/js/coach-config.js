/* Timer handoff switch (Telegram bots era, 2026-12-17). No secrets. */
(function (window) {
  "use strict";
  window.NepsisFeatureFlags = Object.assign({}, window.NepsisFeatureFlags || {}, {
    timerHandoff: true
  });
})(window);
