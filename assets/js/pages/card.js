/* Nepsis card: wallet-style preview + QR to a public progress view.
   Privacy: the share link carries ONLY the name and the stats the user
   left switched on. Nothing is uploaded; progress is read locally. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var lang = (localStorage.getItem("nepsis-lang") || "el") === "en" ? "en" : "el";
  function t(el, en) { return lang === "en" ? en : el; }
  var params = new URLSearchParams(location.search);
  var isPublic = params.has("n");

  function dayKey(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function localStats() {
    var days = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf("nepsis-progress:") !== 0) continue;
        var data = JSON.parse(localStorage.getItem(k) || "{}");
        Object.keys(data.days || {}).forEach(function (d) {
          var arr = data.days[d] || [];
          if (arr.length > (days[d] || []).length) days[d] = arr;
        });
      }
    } catch (e) {}
    var dates = Object.keys(days).filter(function (d) { return days[d].length; });
    var sessions = dates.reduce(function (n, d) { return n + days[d].length; }, 0);
    var minutes = dates.reduce(function (n, d) {
      return n + days[d].reduce(function (a, b) { return a + (Number(b) || 0); }, 0);
    }, 0);
    var d = new Date();
    if (!(days[dayKey(d)] || []).length) d.setDate(d.getDate() - 1);
    var streak = 0;
    while ((days[dayKey(d)] || []).length) { streak++; d.setDate(d.getDate() - 1); }
    return { streak: streak, minutes: minutes, sessions: sessions };
  }

  var stats = localStats();
  var nameInput = $("cardName");
  var toggles = { s: $("showStreak"), m: $("showMinutes"), t: $("showSessions") };

  function currentCard() {
    if (isPublic) {
      return {
        name: (params.get("n") || "").slice(0, 40),
        streak: params.has("s") ? Math.max(0, parseInt(params.get("s"), 10) || 0) : null,
        minutes: params.has("m") ? Math.max(0, parseInt(params.get("m"), 10) || 0) : null,
        sessions: params.has("t") ? Math.max(0, parseInt(params.get("t"), 10) || 0) : null
      };
    }
    return {
      name: (nameInput.value || "").trim().slice(0, 40),
      streak: toggles.s.checked ? stats.streak : null,
      minutes: toggles.m.checked ? stats.minutes : null,
      sessions: toggles.t.checked ? stats.sessions : null
    };
  }
  function shareUrl(card) {
    var u = new URL("card.html", location.href);
    u.search = "";
    u.searchParams.set("n", card.name || "Nepsis");
    if (card.streak !== null) u.searchParams.set("s", String(card.streak));
    if (card.minutes !== null) u.searchParams.set("m", String(card.minutes));
    if (card.sessions !== null) u.searchParams.set("t", String(card.sessions));
    return u.toString();
  }
  function statHtml(value, el, en) {
    return '<div class="wc-stat"><strong>' + value + "</strong><span>" + t(el, en) + "</span></div>";
  }
  function render() {
    var card = currentCard();
    $("wcName").textContent = card.name || t("Το όνομά σου", "Your name");
    var html = "";
    if (card.streak !== null) html += statHtml(card.streak, "μέρες σερί", "day streak");
    if (card.minutes !== null) html += statHtml(card.minutes, "λεπτά εστίασης", "focus minutes");
    if (card.sessions !== null) html += statHtml(card.sessions, "συνεδρίες", "sessions");
    $("wcStats").innerHTML = html || statHtml("1", "πράγμα κάθε φορά", "thing at a time");
    try {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];
      var qr = qrcode(0, "M");
      qr.addData(shareUrl(card));
      qr.make();
      $("wcQr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
    } catch (e) { $("wcQr").textContent = ""; }
    return card;
  }

  if (isPublic) {
    $("cardBuilder").hidden = true;
    $("cardPublic").hidden = false;
    var name = (params.get("n") || "").slice(0, 40);
    $("cardTitle").textContent = t("Η πρόοδος του/της " + name, name + "'s progress");
    $("cardLead").textContent = t(
      "Μικρά στάδια, μία μέρα τη φορά. Ξεκίνα κι εσύ με ένα πράγμα.",
      "Small stages, one day at a time. Start with one thing too.");
  } else {
    try { nameInput.value = localStorage.getItem("nepsis-card-name") || ""; } catch (e) {}
    nameInput.addEventListener("input", function () {
      try { localStorage.setItem("nepsis-card-name", nameInput.value); } catch (e) {}
      render();
    });
    [toggles.s, toggles.m, toggles.t].forEach(function (el) {
      el.addEventListener("change", render);
    });
    $("shareBtn").addEventListener("click", function () {
      var url = shareUrl(render());
      if (navigator.share) {
        navigator.share({ title: "Nepsis", text: t("Η κάρτα Nepsis μου", "My Nepsis card"), url: url }).catch(function () {});
      } else { copy(url); }
    });
    $("copyBtn").addEventListener("click", function () { copy(shareUrl(render())); });
    function copy(url) {
      var done = function () { flash($("copyBtn"), t("Αντιγράφηκε ✓", "Copied ✓")); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done).catch(function () { window.prompt(t("Αντίγραψε τον σύνδεσμο:", "Copy the link:"), url); });
      } else { window.prompt(t("Αντίγραψε τον σύνδεσμο:", "Copy the link:"), url); }
    }
    function flash(btn, text) {
      var old = btn.innerHTML;
      btn.textContent = text;
      setTimeout(function () { btn.innerHTML = old; }, 1800);
    }
    /* Wallet passes need accounts we do not have yet. Be exact about it,
       and prepare the Google pass payload so it is one signature away. */
    function googlePayload(card) {
      return {
        iss: "REPLACE_WITH_SERVICE_ACCOUNT_EMAIL",
        aud: "google",
        typ: "savetowallet",
        payload: {
          genericClasses: [{
            id: "REPLACE_WITH_ISSUER_ID.nepsis_focus_card",
            classTemplateInfo: { cardTemplateOverride: { cardRowTemplateInfos: [] } }
          }],
          genericObjects: [{
            id: "REPLACE_WITH_ISSUER_ID.nepsis_" + Date.now(),
            classId: "REPLACE_WITH_ISSUER_ID.nepsis_focus_card",
            state: "ACTIVE",
            cardTitle: { defaultValue: { language: lang === "en" ? "en" : "el", value: "Nepsis" } },
            header: { defaultValue: { language: lang === "en" ? "en" : "el", value: card.name || "Nepsis" } },
            barcode: { type: "QR_CODE", value: shareUrl(card) },
            hexBackgroundColor: "#BB4D00"
          }]
        }
      };
    }
    function showNote(html) {
      var note = $("walletNote");
      note.innerHTML = html;
      note.hidden = false;
      note.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    $("googleWalletBtn").addEventListener("click", function () {
      showNote("<strong>" + t("Google Wallet: σχεδόν έτοιμο.", "Google Wallet: almost ready.") + "</strong> " +
        t("Η κάρτα και το QR δουλεύουν ήδη από εδώ. Για να μπαίνει η κάρτα μέσα στο Google Wallet χρειάζεται δωρεάν Google Wallet issuer λογαριασμός και κλειδί υπογραφής, που δεν έχουμε ακόμα — χωρίς αυτά η Google δεν δέχεται κάρτα. Το έτοιμο περιεχόμενο της κάρτας είναι προετοιμασμένο:",
          "The card and QR already work from here. Putting the card inside Google Wallet needs a free Google Wallet issuer account and signing key, which we do not have yet — without them Google will not accept a pass. The pass content is prepared:") +
        '<br><button type="button" class="card-btn" id="payloadBtn">' +
        t("Αντιγραφή έτοιμου Google pass (JSON)", "Copy prepared Google pass (JSON)") + "</button>");
      $("payloadBtn").addEventListener("click", function () {
        var text = JSON.stringify(googlePayload(render()), null, 2);
        if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {});
        flash(this, t("Αντιγράφηκε ✓", "Copied ✓"));
      });
    });
    $("appleWalletBtn").addEventListener("click", function () {
      showNote("<strong>" + t("Apple Wallet: θέλει λογαριασμό.", "Apple Wallet: needs an account.") + "</strong> " +
        t("Η Apple δέχεται κάρτες μόνο υπογεγραμμένες από Apple Developer λογαριασμό (99 δολάρια/χρόνο), που δεν έχουμε και δεν αγοράσαμε. Μέχρι τότε, δείξε αυτή την κάρτα από το κινητό ή πρόσθεσε τη σελίδα στην αρχική οθόνη — το QR σκανάρεται κανονικά.",
          "Apple only accepts passes signed by an Apple Developer account (99 dollars/year), which we do not have and did not buy. Until then, show this card from your phone or add the page to your home screen — the QR scans normally."));
    });
  }
  render();
})();
