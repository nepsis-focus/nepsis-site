/* Phone face down: the page that explains it, the card with credits and stamps, and the phone's side when it is
   paired to a computer. The timer itself is the one on practice (phone-down.js). */
(function () {
  "use strict";
  var phone = window.NepsisPhone;
  var $ = function (id) { return document.getElementById(id); };
  function t(el, en) { return document.documentElement.lang === "el" ? el : window.NepsisI18n ? window.NepsisI18n.t(en) : en; }

  /* ---- the card ---- */
  var card = { credits: 0, stamps: 0, sessions: 0 };
  try { card = Object.assign(card, JSON.parse(localStorage.getItem("nepsis-focus-card-v1") || "{}")); } catch (e) {}
  try { localStorage.removeItem("nepsis-focus-zone-session-v1"); } catch (e) {} // what the old, separate timer left open
  function renderCard() {
    var on = card.stamps % 10 || (card.stamps ? 10 : 0), row = "";
    for (var i = 0; i < 10; i++) row += '<span class="fz-stamp' + (i < on ? " on" : "") + '"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></span>';
    $("fzStamps").innerHTML = row;
    $("fzCredits").textContent = card.credits;
    $("fzStampText").textContent = (card.stamps % 10) + "/10 " + t("σφραγίδες", "stamps") +
      (card.stamps >= 10 ? " · " + Math.floor(card.stamps / 10) + " " + t("κάρτες γεμάτες", "full cards") : "");
  }
  renderCard();
  if (window.NepsisI18n) window.NepsisI18n.ready.then(renderCard);
  new MutationObserver(renderCard).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });

  /* ---- this phone, face down next to a computer ---- */
  var link = null, moves = null, main = document.querySelector("main"), box = $("fzCompanion"), field = $("fzCompanionCode");
  function say(line) { $("fzCompanionStatus").textContent = line; }
  function show(code) { main.hidden = true; box.hidden = false; if (code) field.value = code; window.scrollTo(0, 0); }
  function leave() {
    if (moves) moves.stop();
    if (link) link.close();
    moves = link = null; say("");
    box.hidden = true; main.hidden = false;
  }
  $("fzCodeLink").addEventListener("click", function () { show(""); });
  $("fzCompanionBack").addEventListener("click", leave);
  $("fzCompanionForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var code = field.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length < 6) { say(t("Γράψε τον κωδικό από την οθόνη του υπολογιστή.", "Type the code from the computer screen.")); return; }
    if (link) link.close();
    if (moves) moves.stop();
    moves = null;
    say(t("Συνδέομαι με τον υπολογιστή…", "Connecting to the computer…"));
    phone.askMotion().then(function (yes) {
      var ready = function () { if (link) link.send("phone-ready"); };
      link = phone.pair(code, {
        open: function () { say(t("Συνδέθηκα. Άφησέ με ανάποδα δίπλα στον υπολογιστή.", "Connected. Leave me face down next to the computer.")); ready(); setTimeout(ready, 1500); },
        fail: function () { say(t("Η σύνδεση δεν άνοιξε. Έλεγξε το ίντερνετ και ξαναπάτα.", "The connection did not open. Check the internet and tap again.")); },
        event: function (name) {
          if (name === "pc-start") say(t("Ξεκίνησε στον υπολογιστή. Μείνε ανάποδα.", "Started on the computer. Stay face down."));
          if (name === "pc-end") say(t("Τέλος. Μπορείς να με σηκώσεις.", "Done. You can pick me up."));
        }
      });
      if (yes) moves = phone.watch({
        up: function () { link.send("phone-pickup"); say(t("Με σήκωσες. Άφησέ με κάτω για να συνεχίσεις.", "You picked me up. Put me down to continue.")); },
        down: function () { link.send("phone-down"); say(t("Ωραία. Μείνε ανάποδα.", "Good. Stay face down.")); }
      });
      if (navigator.wakeLock) navigator.wakeLock.request("screen").catch(function () {});
    });
  });
  document.addEventListener("visibilitychange", function () {
    if (!link) return;
    link.send(document.hidden ? "phone-pickup" : "phone-down");
    if (!document.hidden && moves) moves.learn(3000);
  });
  var params = new URLSearchParams(location.search);
  if (params.get("role") === "phone" || params.get("pair")) show(params.get("pair") || "");
})();
