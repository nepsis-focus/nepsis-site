import React, { useEffect } from "react";

function Copy({ lang, el, en, as: Tag = "span", ...props }) {
  return (
    <Tag data-el={el} data-en={en} {...props}>
      {lang === "el" ? el : en}
    </Tag>
  );
}

export default function DiaryPage() {
  const lang = document.documentElement.lang === "el" ? "el" : "en";

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "assets/js/pages/diary-1.js";
    document.body.appendChild(script);
    return () => script.remove();
  }, []);

  return (
    <main className="wrap">
      <section className="hero wp-head">
        <div className="wp-head__copy">
          <Copy className="wp-eyebrow" lang={lang} el="Ημερολόγιο · μόνο για σένα" en="Diary · just for you" />
          <h1>
            <Copy lang={lang} el="Ο προσωπικός σου" en="Your personal" />{" "}
            <em>
              <Copy lang={lang} el="χώρος." en="space." />
            </em>
          </h1>
          <Copy
            className="wp-sub"
            lang={lang}
            as="p"
            el="Γράψε ελεύθερα, χωρίς βαθμολογία, στόχους ή πίεση. Αυτός ο χώρος ανήκει μόνο σε σένα."
            en="Write freely, without scores, goals or pressure. This space belongs only to you."
          />
          <div className="privacy">
            <span aria-hidden="true">🔒</span>
            <div>
              <Copy
                as="strong"
                lang={lang}
                el="Ξεχωριστό από το Nepsis AI"
                en="Separate from Nepsis AI"
              />
              <Copy
                lang={lang}
                el="Οι καταχωρίσεις κρυπτογραφούνται στη συσκευή σου. Δεν ανεβαίνουν στο Supabase, δεν συγχρονίζονται με λογαριασμό και δεν διαβάζονται από λειτουργίες AI. Χρειάζεσαι τη φράση πρόσβασης για να τις ανοίξεις. Το ημερολόγιο κλειδώνει μετά από 5 λεπτά αδράνειας ή όταν φύγεις από τη σελίδα."
                en="Entries are encrypted on your device. They are not uploaded to Supabase, are not synced to an account, and are not read by AI features. You need your passphrase to open them. The diary locks after 5 minutes of inactivity or when you leave the page."
              />
            </div>
          </div>
        </div>
        <svg className="wp-head__art" viewBox="0 0 200 180" aria-hidden="true">
          <rect x="34" y="20" width="118" height="146" rx="18" fill="#fff" />
          <rect x="34" y="20" width="22" height="146" rx="10" fill="#C9A673" />
          <g fill="#EADBC4">
            <rect x="72" y="52" width="62" height="7" rx="3.5" />
            <rect x="72" y="72" width="54" height="7" rx="3.5" />
            <rect x="72" y="92" width="64" height="7" rx="3.5" />
            <rect x="72" y="112" width="40" height="7" rx="3.5" />
          </g>
          <g className="wp-float">
            <path d="M168 56l14 14-58 58-18 4 4-18z" fill="#B8501A" />
            <path d="M168 56l14 14 6-6-14-14z" fill="#CA5310" />
          </g>
        </svg>
      </section>

      <section className="panel lock-panel" id="setupPanel" hidden>
        <Copy as="h2" lang={lang} el="Δημιούργησε τη φράση πρόσβασης" en="Create your passphrase" />
        <Copy
          className="muted"
          as="p"
          lang={lang}
          el="Χρησιμοποίησε τουλάχιστον 10 χαρακτήρες. Δεν αποθηκεύουμε τη φράση σου. Αν τη χάσεις, δεν υπάρχει τρόπος ανάκτησης των καταχωρίσεων — κράτησε ασφαλές αντίγραφο."
          en="Use at least 10 characters. We do not store your passphrase. If you lose it, your entries cannot be recovered — keep a safe backup."
        />
        <form id="setupForm">
          <Copy className="field" as="label" htmlFor="newPass" lang={lang} el="Φράση πρόσβασης" en="Passphrase" />
          <input id="newPass" type="password" minLength="10" autoComplete="new-password" required />
          <Copy className="field" as="label" htmlFor="confirmPass" lang={lang} el="Επανάλαβε τη φράση" en="Confirm passphrase" />
          <input id="confirmPass" type="password" minLength="10" autoComplete="new-password" required />
          <div className="actions">
            <Copy className="primary" as="button" type="submit" lang={lang} el="Δημιουργία ημερολογίου" en="Create diary" />
          </div>
          <p className="message" id="setupMessage" aria-live="polite" />
        </form>
      </section>

      <section className="panel lock-panel" id="unlockPanel" hidden>
        <Copy as="h2" lang={lang} el="Καλώς επέστρεψες" en="Welcome back" />
        <Copy
          className="muted"
          as="p"
          lang={lang}
          el="Βάλε τη φράση πρόσβασης για να ανοίξεις το ημερολόγιό σου."
          en="Enter your passphrase to unlock your diary."
        />
        <form id="unlockForm">
          <Copy className="field" as="label" htmlFor="unlockPass" lang={lang} el="Φράση πρόσβασης" en="Passphrase" />
          <input id="unlockPass" type="password" autoComplete="current-password" required />
          <div className="actions">
            <Copy className="primary" as="button" type="submit" lang={lang} el="Άνοιγμα" en="Unlock" />
          </div>
          <p className="message" id="unlockMessage" aria-live="polite" />
        </form>
      </section>

      <section id="diaryApp" hidden>
        <div className="app-grid">
          <article className="panel">
            <Copy
              as="h2"
              id="editorHeading"
              lang={lang}
              el="Μια νέα καταχώριση"
              en="A new entry"
            />
            <Copy
              className="muted"
              as="p"
              lang={lang}
              el="Δεν χρειάζεται να είναι τέλειο. Αρκεί να είναι δικό σου."
              en="It does not need to be perfect. It only needs to be yours."
            />
            <form id="entryForm">
              <Copy className="field" as="label" htmlFor="entryDate" lang={lang} el="Ημερομηνία" en="Date" />
              <input id="entryDate" type="date" required />
              <Copy className="field" as="label" htmlFor="entryTitle" lang={lang} el="Τίτλος (προαιρετικά)" en="Title (optional)" />
              <input
                id="entryTitle"
                maxLength="90"
                data-placeholder-el="Μια σκέψη, μια στιγμή…"
                data-placeholder-en="A thought, a moment…"
                placeholder={lang === "el" ? "Μια σκέψη, μια στιγμή…" : "A thought, a moment…"}
              />
              <Copy className="field" as="label" htmlFor="entryBody" lang={lang} el="Οι σκέψεις σου" en="Your thoughts" />
              <textarea
                id="entryBody"
                maxLength="12000"
                required
                data-placeholder-el="Γράψε ό,τι θέλεις. Αυτός ο χώρος είναι δικός σου."
                data-placeholder-en="Write whatever you like. This space is yours."
                placeholder={lang === "el" ? "Γράψε ό,τι θέλεις. Αυτός ο χώρος είναι δικός σου." : "Write whatever you like. This space is yours."}
              />
              <div className="actions">
                <Copy className="primary" as="button" type="submit" lang={lang} el="Αποθήκευση" en="Save entry" />
                <Copy className="secondary" as="button" type="button" id="cancelEdit" hidden lang={lang} el="Ακύρωση επεξεργασίας" en="Cancel edit" />
              </div>
              <p className="message" id="entryMessage" aria-live="polite" />
            </form>
          </article>
          <aside className="panel">
            <div className="entries-head">
              <div>
                <Copy as="h2" lang={lang} el="Οι καταχωρίσεις μου" en="My entries" />
                <p className="muted" id="entryCount">0</p>
              </div>
            </div>
            <Copy
              className="field"
              as="label"
              htmlFor="searchEntries"
              lang={lang}
              el="Αναζήτηση"
              en="Search"
            />
            <input
              id="searchEntries"
              type="search"
              data-placeholder-el="Αναζήτησε στις σκέψεις σου…"
              data-placeholder-en="Search your entries…"
              placeholder={lang === "el" ? "Αναζήτησε στις σκέψεις σου…" : "Search your entries…"}
            />
            <div className="entries" id="entriesList" style={{ marginTop: 12 }} />
            <div className="toolbar">
              <Copy as="button" type="button" id="exportBackup" lang={lang} el="Εξαγωγή κρυπτογραφημένου backup" en="Export encrypted backup" />
              <Copy as="label" htmlFor="importBackup" lang={lang} el="Εισαγωγή backup" en="Import backup" />
              <input id="importBackup" type="file" accept="application/json,.json" />
              <Copy as="button" type="button" id="lockDiary" lang={lang} el="Κλείδωμα" en="Lock diary" />
            </div>
            <p className="message" id="backupMessage" aria-live="polite" />
          </aside>
        </div>
      </section>
    </main>
  );
}
