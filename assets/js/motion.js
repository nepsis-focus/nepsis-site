/* Movement with weight. GSAP (assets/js/vendor, our own copy) is fetched after the page is ready and only by the pages
   that ask for it. With reduced motion or data saver it never is, and everything works without it. */
(() => {
  "use strict";
  const own = new URL(document.currentScript.src);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches || Boolean(navigator.connection?.saveData);
  const get = (name) => new Promise((done, fail) => {
    const script = document.createElement("script");
    script.src = new URL("vendor/" + name + ".js" + own.search, own).href;
    script.onload = done;
    script.onerror = fail;
    document.head.append(script);
  });
  const ready = new Promise((done) => { if (document.readyState === "complete") done(); else addEventListener("load", done, { once: true }); });
  const calm = () => new Promise((done) => (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(done, { timeout: 1200 }));
  let asked = null;

  /* gsap, or null when the page has to stay still or the file did not arrive */
  function load() {
    if (still) return Promise.resolve(null);
    return asked ||= ready.then(calm).then(() => get("gsap.min")).then(() => get("InertiaPlugin.min"))
      .then(() => { window.gsap.registerPlugin(window.InertiaPlugin); return window.gsap; }).catch(() => null);
  }

  /* Runs once, when the element is really in front of someone. */
  function whenSeen(element, act, share = 0.6) {
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      seen.disconnect();
      act();
    }, { threshold: share });
    seen.observe(element);
  }

  window.NepsisMotion = { still, load, get, ready, whenSeen };
})();
