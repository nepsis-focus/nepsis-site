/* Full-screen hello on the home page. Any tap, click or key closes it and shows the home screen. */
(() => {
  const splash = document.getElementById("welcomeSplash");
  if (!splash) return;
  let open = true;
  const prevOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";
  // index-1.js applies the saved language before this button is parsed, so do it here as well.
  const english = (() => { try { return localStorage.getItem("nepsis-lang") === "en"; } catch (e) { return document.documentElement.lang === "en"; } })();
  splash.querySelectorAll("[data-el][data-en]").forEach((node) => { node.textContent = english ? node.dataset.en : node.dataset.el; });
  splash.hidden = false;
  splash.focus({ preventScroll: true });

  const dismiss = () => {
    if (!open) return;
    open = false;
    splash.classList.add("is-leaving");
    document.documentElement.style.overflow = prevOverflow;
    window.setTimeout(() => { splash.hidden = true; }, 350);
  };
  splash.addEventListener("click", dismiss);
  document.addEventListener("keydown", (e) => { if (open) { e.preventDefault(); dismiss(); } }, { once: true });
})();
