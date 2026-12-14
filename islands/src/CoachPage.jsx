import React from "react";

export default function CoachPage() {
  return (
    <>
      <section className="coach-hero wp-head">
        <div className="wp-head__copy">
          <span className="wp-eyebrow" data-el="Nepsis · AI Coach" data-en="Nepsis · AI Coach">
            Nepsis · AI Coach
          </span>
          <h1>
            <span data-el="Ένα καθαρό" data-en="One clear">Ένα καθαρό</span>{" "}
            <em data-el="επόμενο βήμα." data-en="next step.">επόμενο βήμα.</em>
          </h1>
          <p
            className="wp-sub"
            data-el="Ο AI Coach θα σου κάνει τρεις σύντομες ερωτήσεις και θα προτείνει ένα ρεαλιστικό πλάνο συγκέντρωσης."
            data-en="The AI Coach will ask three short questions and suggest a realistic focus plan."
          >
            Ο AI Coach θα σου κάνει τρεις σύντομες ερωτήσεις και θα προτείνει ένα ρεαλιστικό πλάνο συγκέντρωσης.
          </p>
          <p
            className="coach-ai-disclaimer"
            data-el="Είσαι σε συνομιλία με τεχνητή νοημοσύνη (AI), όχι με άνθρωπο. Οι απαντήσεις σου αποστέλλονται με ασφάλεια στον server μόνο όταν ζητηθεί πλάνο."
            data-en="You are chatting with artificial intelligence (AI), not a person. Your answers are sent securely to the server only when a plan is requested."
          >
            Είσαι σε συνομιλία με τεχνητή νοημοσύνη (AI), όχι με άνθρωπο. Οι απαντήσεις σου αποστέλλονται με ασφάλεια στον server μόνο όταν ζητηθεί πλάνο.
          </p>
        </div>
        <svg className="wp-head__art" viewBox="0 0 200 180" aria-hidden="true">
          <rect x="14" y="22" width="122" height="70" rx="26" fill="#fff" />
          <path d="M42 90l-8 22 26-20z" fill="#fff" />
          <g fill="#A592D6">
            <circle cx="52" cy="57" r="7" />
            <circle cx="75" cy="57" r="7" />
            <circle cx="98" cy="57" r="7" />
          </g>
          <g className="wp-float">
            <rect x="70" y="96" width="116" height="60" rx="24" fill="#A592D6" />
            <path d="M160 154l8 20-26-18z" fill="#A592D6" />
            <rect x="90" y="116" width="62" height="7" rx="3.5" fill="#fff" />
            <rect x="90" y="130" width="40" height="7" rx="3.5" fill="#fff" opacity=".7" />
          </g>
        </svg>
      </section>

      <div className="coach-conversation-grid">
        <section id="coachChatCard" className="coach-card coach-chat-card" aria-labelledby="chatTitle">
          <div className="coach-card-heading">
            <span className="coach-step-number" aria-hidden="true">01</span>
            <div>
              <div className="coach-kicker" data-el="Η συζήτησή μας" data-en="Our conversation">Η συζήτησή μας</div>
              <h2 id="chatTitle" data-el="Ας ξεκινήσουμε" data-en="Let’s begin">Ας ξεκινήσουμε</h2>
            </div>
          </div>
          <div id="chatMessages" className="coach-chat-messages" role="log" aria-live="polite" aria-relevant="additions" />
          <div id="coachChoices" className="coach-choice-list" hidden />
          <label id="coachConsentRow" className="coach-consent" hidden>
            <input id="coachConsent" type="checkbox" />
            <span
              data-el="Συμφωνώ να σταλούν οι απαντήσεις μου στον AI Coach για τη δημιουργία πλάνου."
              data-en="I agree to send my answers to the AI Coach to create a plan."
            >
              Συμφωνώ να σταλούν οι απαντήσεις μου στον AI Coach για τη δημιουργία πλάνου.
            </span>
          </label>
          <form id="coachForm" className="coach-chat-form" autoComplete="off">
            <label id="coachInputLabel" htmlFor="coachInput" className="coach-privacy" data-el="Η απάντησή σου" data-en="Your answer">
              Η απάντησή σου
            </label>
            <textarea
              id="coachInput"
              rows="2"
              maxLength="1000"
              placeholder="Γράψε την απάντησή σου…"
              data-placeholder-el="Γράψε την απάντησή σου…"
              data-placeholder-en="Write your answer…"
            />
            <div className="coach-chat-actions">
              <small id="coachCharCount" className="coach-privacy">0 / 1000</small>
              <button className="coach-btn" id="coachSend" type="submit" data-el="Συνέχεια" data-en="Continue">Συνέχεια</button>
            </div>
          </form>
          <p id="coachStatus" className="coach-status" role="status" aria-live="polite" />
          <p id="coachUsage" className="coach-privacy" aria-live="polite" />
        </section>

        <section id="coachPlan" className="coach-card coach-result coach-plan-card" hidden aria-live="polite">
          <div className="coach-result-top">
            <div>
              <div className="coach-kicker" data-el="Η πρότασή σου" data-en="Your suggestion">Η πρότασή σου</div>
              <h2 data-el="Το πλάνο σου" data-en="Your plan">Το πλάνο σου</h2>
            </div>
            <span className="coach-timer-pill" id="coachPlanPill" />
          </div>
          <div id="coachPlanMessage" className="coach-plan-message" />
          <div className="coach-plan-preview">
            <span className="coach-kicker" data-el="Προγραμματισμένα μπλοκ" data-en="Planned blocks">Προγραμματισμένα μπλοκ</span>
            <p id="coachPlanBlocks" />
          </div>
          <a id="coachPlanStart" className="coach-btn" href="practice.html#stageGrid" data-el="Ξεκίνα το πλάνο στο Nepsis" data-en="Start this plan in Nepsis">
            Ξεκίνα το πλάνο στο Nepsis
          </a>
          <div id="coachLibrarySuggestion" className="coach-library-suggestion" hidden />
          <form id="coachAdjustForm" className="coach-adjust-form">
            <label htmlFor="coachAdjustInput" data-el="Θέλεις να αλλάξουμε κάτι;" data-en="Would you like to change anything?">
              Θέλεις να αλλάξουμε κάτι;
            </label>
            <textarea
              id="coachAdjustInput"
              rows="2"
              maxLength="1000"
              placeholder="π.χ. θέλω μικρότερα μπλοκ…"
              data-placeholder-el="π.χ. θέλω μικρότερα μπλοκ…"
              data-placeholder-en="e.g. I would prefer shorter blocks…"
            />
            <button type="submit" className="coach-btn coach-btn-secondary" data-el="Προσαρμογή πλάνου" data-en="Adjust the plan">
              Προσαρμογή πλάνου
            </button>
          </form>
          <p id="coachAdjustStatus" className="coach-status" role="status" aria-live="polite" />
        </section>

        <section id="coachCrisis" className="coach-card coach-crisis-card" hidden aria-live="assertive">
          <div className="coach-kicker" data-el="Υποστήριξη τώρα" data-en="Support now">Υποστήριξη τώρα</div>
          <h2 data-el="Σταματάμε εδώ τη μελέτη." data-en="We are stopping the study flow here.">Σταματάμε εδώ τη μελέτη.</h2>
          <p id="coachCrisisText" />
          <ul>
            <li><a href="tel:1018" data-el="1018 — ΚΛΙΜΑΚΑ" data-en="1018 — Klimaka">1018 — ΚΛΙΜΑΚΑ</a></li>
            <li><a href="tel:10306" data-el="10306 — Γραμμή ψυχοκοινωνικής υποστήριξης" data-en="10306 — Psychosocial support line">10306 — Γραμμή ψυχοκοινωνικής υποστήριξης</a></li>
            <li><a href="https://10306.gr/" target="_blank" rel="noopener noreferrer" data-el="Επίσημη ιστοσελίδα 10306" data-en="Official 10306 website">Επίσημη ιστοσελίδα 10306</a></li>
            <li><a href="tel:112" data-el="112 — Επείγουσα βοήθεια" data-en="112 — Emergency help">112 — Επείγουσα βοήθεια</a></li>
          </ul>
          <p
            data-el="Αν μπορείς, επικοινώνησε τώρα με κάποιον που εμπιστεύεσαι και ζήτησέ του να μείνει μαζί σου."
            data-en="If you can, contact someone you trust now and ask them to stay with you."
          >
            Αν μπορείς, επικοινώνησε τώρα με κάποιον που εμπιστεύεσαι και ζήτησέ του να μείνει μαζί σου.
          </p>
          <div className="coach-crisis-sources">
            <a href="https://www.klimaka.org.gr/kentro-imeras-gia-tin-prolipsi-tis-autoktonias/" target="_blank" rel="noopener noreferrer" data-el="Πληροφορίες για τη γραμμή 1018" data-en="Information about the 1018 line">
              Πληροφορίες για τη γραμμή 1018
            </a>
            <a href="https://10306.gr/" target="_blank" rel="noopener noreferrer" data-el="Πληροφορίες για τη γραμμή 10306" data-en="Information about the 10306 line">
              Πληροφορίες για τη γραμμή 10306
            </a>
            <a href="https://www.gov.gr/el/sdg/healthcare/national-emergency-numbers/general/112" target="_blank" rel="noopener noreferrer" data-el="Πληροφορίες για το 112" data-en="Information about 112">
              Πληροφορίες για το 112
            </a>
          </div>
        </section>

        <section id="coachUpsell" className="coach-card coach-upsell" hidden>
          <div className="coach-kicker" data-el="Προαιρετικό" data-en="Optional">Προαιρετικό</div>
          <h2 data-el="Το μηνιαίο όριο AI ολοκληρώθηκε" data-en="Your monthly AI limit has been reached">Το μηνιαίο όριο AI ολοκληρώθηκε</h2>
          <p data-el="Τα πλάνα και το χρονόμετρο παραμένουν διαθέσιμα. Το Nepsis+ περιλαμβάνει περισσότερα πλάνα AI." data-en="Plans and the timer remain available. Nepsis+ includes more AI plans.">
            Τα πλάνα και το χρονόμετρο παραμένουν διαθέσιμα. Το Nepsis+ περιλαμβάνει περισσότερα πλάνα AI.
          </p>
          <a className="coach-btn coach-link wp-btn--whop" href="https://whop.com/nepsis-focus" target="_blank" rel="noopener noreferrer" data-el="Δες το Nepsis+" data-en="See Nepsis+">
            Δες το Nepsis+
          </a>
        </section>

        <section id="coachOffTopic" className="coach-card" hidden>
          <p id="coachOffTopicText" />
          <button type="button" id="coachRestart" className="coach-btn" data-el="Ξεκίνα ξανά" data-en="Start again">Ξεκίνα ξανά</button>
        </section>

        <section id="coachReflection" className="coach-card coach-reflection-card" hidden>
          <div className="coach-kicker" data-el="Μετά τη συνεδρία" data-en="After the session">Μετά τη συνεδρία</div>
          <h2 data-el="Πώς πήγε αυτή η συνεδρία;" data-en="How did that session go?">Πώς πήγε αυτή η συνεδρία;</h2>
          <p id="coachReflectionContext" className="coach-note" />
          <form id="coachReflectionForm">
            <label htmlFor="coachReflectionInput" className="coach-privacy" data-el="Μία σύντομη σκέψη" data-en="A short reflection">Μία σύντομη σκέψη</label>
            <textarea id="coachReflectionInput" maxLength="1000" rows="3" required />
            <button type="submit" className="coach-btn" data-el="Ολοκλήρωση" data-en="Finish">Ολοκλήρωση</button>
          </form>
          <p id="coachReflectionThanks" className="coach-status" hidden data-el="Ευχαριστώ. Μπορείς να συνεχίσεις με τον δικό σου ρυθμό." data-en="Thank you. You can continue at your own pace.">
            Ευχαριστώ. Μπορείς να συνεχίσεις με τον δικό σου ρυθμό.
          </p>
        </section>
      </div>
      <p className="coach-foot" data-el="Ο AI Coach παρέχει εκπαιδευτική υποστήριξη για οργάνωση και συγκέντρωση. Δεν παρέχει ιατρικές συμβουλές και δεν αντικαθιστά επαγγελματική ή επείγουσα υποστήριξη." data-en="The AI Coach provides educational support for planning and focus. It does not provide medical advice or replace professional or emergency support.">
        Ο AI Coach παρέχει εκπαιδευτική υποστήριξη για οργάνωση και συγκέντρωση. Δεν παρέχει ιατρικές συμβουλές και δεν αντικαθιστά επαγγελματική ή επείγουσα υποστήριξη.
      </p>
    </>
  );
}
