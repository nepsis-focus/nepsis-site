(() => {
  const copy = {
    el: {
      placeholder: "name@example.com",
      loading: "Στέλνεται…",
      success: "Σχεδόν έτοιμο. Έλεγξε το inbox σου και επιβεβαίωσε την εγγραφή.",
      invalid: "Γράψε ένα έγκυρο email για να συνεχίσεις.",
      error: "Κάτι δεν πήγε καλά. Δοκίμασε ξανά σε λίγο."
    },
    en: {
      placeholder: "name@example.com",
      loading: "Sending…",
      success: "Almost there. Check your inbox and confirm your subscription.",
      invalid: "Enter a valid email address to continue.",
      error: "Something went wrong. Please try again in a moment."
    }
  };

  const currentLang = () =>
    String(document.documentElement.lang || "el").toLowerCase().startsWith("en") ? "en" : "el";

  document.querySelectorAll("[data-newsletter-form]").forEach((form) => {
    const input = form.querySelector('input[name="EMAIL"]');
    const button = form.querySelector('button[type="submit"]');
    const buttonLabel = button?.querySelector("[data-newsletter-button-label]");
    const locale = form.querySelector('input[name="locale"]');
    const status = form.querySelector("[data-newsletter-status]");
    if (!input || !button || !status) return;

    const originalButton = {
      el: buttonLabel?.dataset.el || "Θέλω να γραφτώ",
      en: buttonLabel?.dataset.en || "Count me in"
    };

    const syncLanguage = () => {
      const lang = currentLang();
      input.placeholder = copy[lang].placeholder;
      if (locale) locale.value = lang;
      if (!form.classList.contains("is-loading") && buttonLabel) {
        buttonLabel.textContent = originalButton[lang];
      }
    };

    const showStatus = (kind, message) => {
      status.hidden = false;
      status.className = `np-newsletter-status is-${kind}`;
      status.textContent = message;
    };

    syncLanguage();
    new MutationObserver(syncLanguage).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"]
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const lang = currentLang();
      const email = input.value.trim();
      input.value = email;
      input.removeAttribute("aria-invalid");

      if (!email || !input.checkValidity()) {
        input.setAttribute("aria-invalid", "true");
        showStatus("error", copy[lang].invalid);
        input.focus();
        return;
      }

      form.classList.add("is-loading");
      form.setAttribute("aria-busy", "true");
      button.disabled = true;
      if (buttonLabel) buttonLabel.textContent = copy[lang].loading;
      status.hidden = true;

      try {
        const body = new URLSearchParams(new FormData(form));
        body.set("EMAIL", email);
        body.set("locale", lang);
        const response = await fetch(form.action, {
          method: "POST",
          headers: {
            "Accept": "application/json",
            "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"
          },
          body
        });
        const data = await response.json().catch(() => null);
        if (!response.ok || !data || data.success === false) {
          throw new Error(data?.errors?.EMAIL || "newsletter-submit-failed");
        }
        form.reset();
        syncLanguage();
        showStatus("success", copy[lang].success);
        // Measurement only: article/page slug, never the email address.
        // Consent gating lives in analytics.js (no consent = nothing sent).
        try {
          const section = (window.location.pathname.split("/").filter(Boolean).pop() || "index")
            .replace(/\.html?$/i, "").replace(/[^a-z0-9_-]/gi, "").toLowerCase() || "index";
          window.nepsisAnalytics?.track("newsletter_signup_submitted", { section });
        } catch (_) {}
      } catch (_) {
        input.setAttribute("aria-invalid", "true");
        showStatus("error", copy[lang].error);
      } finally {
        form.classList.remove("is-loading");
        form.removeAttribute("aria-busy");
        button.disabled = false;
        if (buttonLabel) buttonLabel.textContent = originalButton[currentLang()];
      }
    });
  });
})();
