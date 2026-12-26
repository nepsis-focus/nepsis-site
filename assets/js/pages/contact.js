/* Contact: the form prepares an email; the visitor picks where to send it from. Nothing is sent by this page. */
(function () {
  "use strict";
  var TO = "nepsis.corp@gmail.com";
  var $ = function (id) { return document.getElementById(id); };
  var form = $("contactForm");
  function t(el, en) {
    if (document.documentElement.lang === "el") return el;
    return window.NepsisI18n && window.NepsisI18n.t ? window.NepsisI18n.t(en) : en;
  }

  var reasons = document.querySelectorAll(".contact-reason");
  reasons.forEach(function (button) {
    button.setAttribute("aria-pressed", String(button.classList.contains("on")));
    button.addEventListener("click", function () {
      reasons.forEach(function (b) {
        b.classList.toggle("on", b === button);
        b.setAttribute("aria-pressed", String(b === button));
      });
      $("contactTopic").value = button.dataset.topic;
    });
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var name = $("contactName"), email = $("contactEmail"), message = $("contactMsg"), error = $("contactEmailError");
    var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
    var missing = !emailOk ? email : !name.value.trim() ? name : !message.value.trim() ? message : null;
    email.toggleAttribute("aria-invalid", false);
    error.hidden = !missing;
    if (missing) {
      if (!emailOk) email.setAttribute("aria-invalid", "true");
      error.textContent = !emailOk
        ? t("Γράψε ένα σωστό email, π.χ. onoma@example.com — αλλιώς δεν μπορούμε να σου απαντήσουμε.",
            "Write a valid email, e.g. name@example.com — otherwise we cannot reply to you.")
        : t("Συμπλήρωσε όνομα, email και μήνυμα (με *).", "Fill in your name, email and message (marked *).");
      missing.focus();
      return;
    }
    choose("[Nepsis] " + $("contactTopic").value,
      message.value.trim() + "\n\n— " + name.value.trim() + " (" + email.value.trim() + ")");
  });

  function choose(subject, body) {
    var enc = encodeURIComponent;
    var options = [
      ["gmail", "Gmail", t("Ανοίγει το Gmail έτοιμο", "Opens Gmail ready to send"),
        "https://mail.google.com/mail/?view=cm&fs=1&to=" + enc(TO) + "&su=" + enc(subject) + "&body=" + enc(body)],
      ["outlook", "Outlook", t("Ανοίγει το Outlook έτοιμο", "Opens Outlook ready to send"),
        "https://outlook.live.com/mail/0/deeplink/compose?to=" + enc(TO) + "&subject=" + enc(subject) + "&body=" + enc(body)],
      ["app", t("Εφαρμογή email", "Email app"), t("iPhone Mail ή ό,τι έχεις συνδέσει", "iPhone Mail or whatever you use"),
        "mailto:" + TO + "?subject=" + enc(subject) + "&body=" + enc(body)]
    ];
    // Native <dialog>: focus stays inside, Esc closes, focus returns to the button.
    var dialog = document.createElement("dialog");
    dialog.className = "nepsis-dialog send-with";
    dialog.setAttribute("aria-labelledby", "sendWithTitle");
    var make = function (tag, text, parent, cls) {
      var node = document.createElement(tag);
      node.textContent = text;
      if (cls) node.className = cls;
      parent.appendChild(node);
      return node;
    };
    make("h2", t("Στείλε με", "Send with"), dialog).id = "sendWithTitle";
    make("p", t("Το μήνυμά σου ανοίγει έτοιμο εκεί — πάτα «Αποστολή» εκεί για να φύγει.",
      "Your message opens ready there — press Send there to send it."), dialog, "muted");
    var list = make("div", "", dialog, "links");
    options.forEach(function (o) {
      var link = make("a", "", list);
      link.href = o[3];
      link.dataset.choice = o[0];
      if (o[0] !== "app") { link.target = "_blank"; link.rel = "noopener"; }
      make("strong", o[1], link);
      make("span", o[2], link);
    });
    var actions = make("div", "", dialog, "actions");
    var copy = make("button", t("Αντιγραφή μηνύματος", "Copy message"), actions, "btn-quiet");
    copy.type = "button";
    copy.addEventListener("click", function () {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(body).then(function () { copy.textContent = t("Αντιγράφηκε", "Copied"); }, function () {});
    });
    var cancel = make("button", t("Ακύρωση", "Cancel"), actions, "btn-quiet");
    cancel.type = "button";
    cancel.addEventListener("click", function () { dialog.close(); });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener("close", function () { dialog.remove(); });
    document.body.appendChild(dialog);
    dialog.showModal();
  }
})();
