import { useEffect } from 'react';

/* Αρχική: ίδιο markup/classes/κείμενα με live index.html (+ island/hero
   stickers που στο live προσθέτει JS). */
export default function Home() {
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const items = document.querySelectorAll('.wh-main .rv');
    const steps = document.querySelector('.wh-steps');
    if (reduce || !('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('in'));
      steps?.classList.add('wh-steps--in');
      return;
    }
    document.documentElement.classList.add('wh-motion');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12 });
    items.forEach((el) => io.observe(el));
    let io2: IntersectionObserver | undefined;
    if (steps) {
      io2 = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        steps.classList.add('wh-steps--in');
        io2?.unobserve(steps);
      }, { threshold: 0.25 });
      io2.observe(steps);
    }
    return () => { io.disconnect(); io2?.disconnect(); };
  }, []);

  const days = ['Τ', 'Τ', 'Π', 'Π', 'Σ', 'Κ', 'Δ'];

  return (
    <main id="top" className="wh-main">
      <section className="wh-hero" aria-labelledby="heroTitle">
        <div className="wh-wrap wh-hero__grid">
          <div className="wh-hero__copy">
            <span className="wh-eyebrow">Nepsis · χρονόμετρο συγκέντρωσης</span>
            <h1 id="heroTitle">Διάβασε <span className="out">χωρίς</span> διακοπές.<em>5 έως 60 λεπτά τη φορά.</em></h1>
            <p className="wh-lead">Ένα δωρεάν χρονόμετρο εστίασης, ένα ιδιωτικό ημερολόγιο που μένει στη συσκευή σου και έναν AI coach για όταν κολλάς.</p>
            <div className="wh-cta">
              <a className="wh-btn" href="#/timer"><span>Ξεκίνα μια συνεδρία</span><b aria-hidden="true">→</b></a>
            </div>
            <p className="wh-note">
              <span>Χωρίς εγγραφή για να ξεκινήσεις.</span>{' '}
              <span>Το ημερολόγιο μένει στη συσκευή σου.</span>
            </p>
            <div className="v11-stickers" aria-hidden="true">
              <span className="v11-sticker">μία πρόθεση</span>
              <span className="v11-sticker">ήρεμος ρυθμός</span>
              <span className="v11-sticker">χωρίς scroll</span>
            </div>
          </div>
        </div>
      </section>

      <div className="wh-wrap">
        <div id="nepsisHomeIsland">
          <section className="np-island np-island-home np:flex np:flex-col np:gap-5" aria-label="Η ΜΕΡΑ ΣΟΥ ΣΤΟ NEPSIS">
            <div className="np-island-blur-fade">
              <span className="np-island-eyebrow">Η ΜΕΡΑ ΣΟΥ ΣΤΟ NEPSIS</span>
              <h2 className="np-island-title">Η σημερινή σου συνεδρία σε περιμένει.</h2>
            </div>
            <div className="np-island-stats np:grid np:gap-4">
              <div className="np-island-stat np-island-blur-fade" style={{ animationDelay: '80ms' }}>
                <span className="np-island-ticker">0</span><span>λεπτά σήμερα</span>
              </div>
              <div className="np-island-stat np-island-blur-fade" style={{ animationDelay: '160ms' }}>
                <span className="np-island-ticker">0</span><span>μέρες στη σειρά</span>
              </div>
              <div className="np-island-stat np-island-blur-fade" style={{ animationDelay: '240ms' }}>
                <span className="np-island-ticker">5′</span><span>επόμενο στάδιο · Ξεκίνημα</span>
              </div>
            </div>
            <div className="np-island-week np-island-blur-fade" style={{ animationDelay: '280ms' }}>
              <div className="np-island-week-head">
                <span className="np-island-ticker">0</span><span>λεπτά τις τελευταίες 7 μέρες</span>
              </div>
              <div>
                <div className="np-island-week-bars" aria-hidden="true">
                  {days.map((d, i) => (
                    <span className="np-island-week-col" key={i}>
                      <span className="np-island-week-bar" style={{ height: '6%' }}></span>
                      <span className="np-island-week-day">{d}</span>
                    </span>
                  ))}
                </div>
                <p className="np-island-note">Η εβδομάδα σου ξεκινά με την πρώτη συνεδρία.</p>
              </div>
            </div>
            <div className="np-island-goal np-island-blur-fade" style={{ animationDelay: '320ms' }}>
              <div className="np-island-goal-track" role="progressbar" aria-valuemin={0}
                aria-valuemax={60} aria-valuenow={0} aria-label="από τον στόχο των 60 λεπτών">
                <span style={{ width: '0%' }}></span>
              </div>
              <a className="np-island-cta" href="#/timer">Ξεκίνα το στάδιο 5′ →</a>
            </div>
          </section>
        </div>
      </div>

      <section id="product" className="wh-sec" aria-labelledby="productTitle">
        <div className="wh-wrap">
          <div className="wh-sh rv">
            <span className="wh-eyebrow">Τι περιλαμβάνει</span>
            <h2 id="productTitle">Τι βρίσκεις <em>μέσα.</em></h2>
            <p>Όλα όσα χρειάζεσαι για μια συνεδρία, σε ένα μέρος.</p>
          </div>
          <div className="wh-prod">
            <a className="wh-card wh-pc wh-pc--1 rv" href="#/timer">
              <span className="wh-tag">Εστίαση</span><h3>Χρονόμετρο και στάδια</h3>
              <p>Διάλεξε ένα μικρό στάδιο και ξεκίνα με 5 λεπτά. Ανέβα σταδιακά μέχρι 60.</p>
              <span className="wh-go" aria-hidden="true">→</span></a>
            <a className="wh-card wh-pc wh-pc--2 rv" href="#/diary">
              <span className="wh-tag">Ημερολόγιο</span><h3>Ιδιωτικό ημερολόγιο</h3>
              <p>Κράτα σημειώσεις για τη μέρα σου. Μένουν στη συσκευή σου.</p>
              <span className="wh-go" aria-hidden="true">→</span></a>
            <a className="wh-card wh-pc wh-pc--3 rv" href="#/coach">
              <span className="wh-tag">AI Coach</span><h3>Ένας coach όταν κολλάς</h3>
              <p>Γράψε τι σε δυσκολεύει και πάρε μια ήρεμη, σύντομη απάντηση.</p>
              <span className="wh-go" aria-hidden="true">→</span></a>
            <a className="wh-card wh-pc wh-pc--4 rv" href="#/plus">
              <span className="wh-tag">Nepsis+</span><h3>Μαθήματα και PDF</h3>
              <p>Βαθύτερη δουλειά, όταν είσαι έτοιμος. Τα μαθήματα και τα PDF βρίσκονται στο Nepsis+.</p>
              <span className="wh-go" aria-hidden="true">→</span></a>
          </div>
          <p className="wh-prod-foot">
            <span>Θέλεις κάποιον να διαβάζει μαζί σου; Η </span>
            <a href="#/community"><span>κοινότητα στο Discord</span></a>
            <span> είναι εδώ.</span>
          </p>
        </div>
      </section>

      <section className="wh-sec wh-story" aria-labelledby="storyTitle">
        <div className="wh-wrap">
          <div className="wh-sh rv">
            <span className="wh-eyebrow">Πώς δουλεύει</span>
            <h2 id="storyTitle">Τρία βήματα. <em>Καμία βιασύνη.</em></h2>
          </div>
          <div className="wh-steps">
            <div className="wh-step rv"><div className="wh-n" aria-hidden="true">1</div>
              <h3>Διάλεξε ένα μικρό στάδιο</h3>
              <p>Ξεκίνα με 5 λεπτά. Δεν χρειάζεται να αλλάξεις όλη σου τη ζωή.</p></div>
            <div className="wh-step rv"><div className="wh-n" aria-hidden="true">2</div>
              <h3>Άφησε τον χρόνο να δουλέψει</h3>
              <p>Ο ήχος, η παύση και ο coach είναι εκεί αν τους χρειαστείς.</p></div>
            <div className="wh-step rv"><div className="wh-n" aria-hidden="true">3</div>
              <h3>Γύρνα αύριο, όπως μπορείς</h3>
              <p>Η επιστροφή είναι η πρόοδος. Χωρίς βαθμούς και χωρίς σύγκριση.</p></div>
          </div>
        </div>
      </section>
    </main>
  );
}
