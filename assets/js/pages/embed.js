/* The page that hands out the countdown: which school, the code for it, copy. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const say = (el, en) => (document.documentElement.lang === "el" ? el : window.NepsisI18n ? window.NepsisI18n.t(en) : en);
  const code = $("embedCode"), base = code.value;
  document.querySelectorAll("[data-kind]").forEach((button) => button.addEventListener("click", () => {
    const query = button.dataset.kind === "epal" ? "?type=epal" : "";
    document.querySelectorAll("[data-kind]").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    code.value = base.replace("embed/panellinies", "embed/panellinies" + query);
    $("embedFrame").src = $("embedFull").href = "panellinies" + query;
    $("embedStatus").textContent = "";
  }));
  $("embedCopy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code.value);
      $("embedStatus").textContent = say("Αντιγράφηκε. Επικολλήστε τον στη σελίδα σας.", "Copied. Paste it in your page.");
    } catch (error) {
      code.focus();
      code.select();
      $("embedStatus").textContent = say("Ο κώδικας είναι επιλεγμένος. Αντιγράψτε τον από εκεί.", "The code is selected. Copy it from there.");
    }
  });
})();
