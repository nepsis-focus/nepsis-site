if ("__TAURI__" in window) {
  var __TAURI_PLUGIN_OPENER__ = (function (exports, core) {
    "use strict";
    exports.openUrl = function (url, openWith) {
      return core.invoke("plugin:opener|open_url", { url: url, with: openWith });
    };
    exports.openPath = function (path, openWith) {
      return core.invoke("plugin:opener|open_path", { path: path, with: openWith });
    };
    return exports;
  })({}, window.__TAURI__.core);
  Object.defineProperty(window.__TAURI__, "opener", { value: __TAURI_PLUGIN_OPENER__ });
}
