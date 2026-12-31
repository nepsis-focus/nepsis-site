/* The page that sets up a question before an app opens: copy the link of the timer. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const say = (el, en) => (document.documentElement.lang === "el" ? el : window.NepsisI18n ? window.NepsisI18n.t(en) : en);
  $("askGo").addEventListener("click", () => {
    $("askSaid").textContent = say("Στο iPhone το μενού κλείνει και μένεις στο Instagram.", "On your iPhone the menu closes and you stay in Instagram.");
  });
  $("askCopy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText($("askLink").value);
      $("askStatus").textContent = say("Αντιγράφηκε. Θα τον επικολλήσεις στο βήμα 5.", "Copied. You will paste it in step 5.");
    } catch (error) {
      $("askLink").focus();
      $("askLink").select();
      $("askStatus").textContent = say("Ο σύνδεσμος είναι επιλεγμένος. Αντίγραψέ τον από εκεί.", "The link is selected. Copy it from there.");
    }
  });
})();
