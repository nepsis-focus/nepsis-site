/* Nepsis public site hosts.
   Primary (canonical / share / SEO): nepsis.dev (Cloudflare Pages).
   Mirrors (www, pages.dev, workers.dev, github.io): same content, canonical points at primary. */
(function (global) {
  "use strict";
  var PUBLIC_HOST = "nepsis.dev";
  var PUBLIC_ORIGIN = "https://nepsis.dev";
  var PUBLIC_BASE = "https://nepsis.dev/";
  var MIRROR_HOSTS = ["www.nepsis.dev", "nepsis-site.pages.dev", "nepsis-site.nepsis-corp.workers.dev", "nepsis-focus.github.io"];

  function hostOf(value) {
    return String(value || "").toLowerCase();
  }

  function isProductionHost(hostname) {
    var host = hostOf(hostname || (global.location && global.location.hostname));
    if (host === PUBLIC_HOST) return true;
    return MIRROR_HOSTS.indexOf(host) !== -1;
  }

  global.NepsisSite = {
    PUBLIC_HOST: PUBLIC_HOST,
    PUBLIC_ORIGIN: PUBLIC_ORIGIN,
    PUBLIC_BASE: PUBLIC_BASE,
    MIRROR_HOSTS: MIRROR_HOSTS.slice(),
    isProductionHost: isProductionHost
  };
})(typeof window !== "undefined" ? window : globalThis);
