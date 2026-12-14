import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  House, Timer, ChartColumn, Crown, Menu, X, Mic, CalendarDays, BookOpen,
  GraduationCap, Users, Leaf, Gamepad2, Monitor, Sun, Route, CircleHelp,
  FlaskConical, Mail, Lock, FileText, Music, MessageCircle,
} from 'lucide-react';

export type Route = 'home' | 'timer' | 'progress' | 'plus' | string;

const PILL = [
  { route: 'home', label: 'Αρχική', Icon: House },
  { route: 'timer', label: 'Timer', Icon: Timer },
  { route: 'progress', label: 'Πρόοδος', Icon: ChartColumn },
  { route: 'plus', label: 'Nepsis+', Icon: Crown },
];

/* Same menu, same order/text as assets/js/v11.js MENU. */
const MENU = [
  { route: 'home', Icon: House, title: 'Αρχική', sub: 'Ξεκίνα από εδώ', hot: true },
  { route: 'timer', Icon: Timer, title: 'Timer / Practice', sub: 'Πρόθεση και συνεδρία' },
  { route: 'coach', Icon: Mic, title: 'Coach', sub: 'Πες τι έχεις μπροστά σου' },
  { route: 'progress', Icon: ChartColumn, title: 'Πρόοδος', sub: 'Charts και σερί' },
  { route: 'diary', Icon: CalendarDays, title: 'Ημερολόγιο', sub: 'Οι μέρες σου' },
  { route: 'library', Icon: BookOpen, title: 'Βιβλιοθήκη / Άρθρα', sub: 'Διάβασε ήρεμα' },
  { route: 'exams', Icon: GraduationCap, title: 'Εξετάσεις', sub: 'Πλάνο χωρίς πανικό' },
  { route: 'community', Icon: Users, title: 'Κοινότητα / Discord', sub: 'Μαζί με άλλους' },
  { route: 'reset', Icon: Leaf, title: 'Μικρή παύση', sub: 'Ανάσα και επιστροφή' },
  { route: 'break', Icon: Gamepad2, title: 'Το Διάλειμμα', sub: '10 μικρά παιχνίδια' },
  { route: 'desktop', Icon: Monitor, title: 'Χρονόμετρο Windows', sub: 'Στη γραμμή εργασιών' },
  { route: 'about', Icon: Sun, title: 'Τι είναι το Nepsis', sub: 'Η ιδέα πίσω από αυτό' },
  { route: 'how', Icon: Route, title: 'Πώς δουλεύει', sub: 'Στάδια και ρυθμός' },
  { route: 'faq', Icon: CircleHelp, title: 'Συχνές ερωτήσεις', sub: 'Απαντήσεις γρήγορα' },
  { route: 'research', Icon: FlaskConical, title: 'Έρευνα', sub: 'Τι λέει η επιστήμη' },
  { route: 'plus', Icon: Crown, title: 'Nepsis+', sub: '€3.99 / €29.99', hot: true },
  { route: 'progress', Icon: GraduationCap, title: 'Φοιτητές', sub: 'Ο χώρος σου' },
  { route: 'contact', Icon: Mail, title: 'Επικοινωνία', sub: 'Get in touch' },
  { route: 'privacy', Icon: Lock, title: 'Απόρρητο', sub: '' },
  { route: 'terms', Icon: FileText, title: 'Όροι χρήσης', sub: '' },
];

export function go(route: Route) {
  location.hash = route === 'home' ? '#/' : `#/${route}`;
}

export default function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accOpen, setAccOpen] = useState(false);
  const pillRef = useRef<HTMLElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const navigating = useRef(false);

  const moveIndicator = useCallback((el: HTMLElement | null, instant = false) => {
    const pill = pillRef.current, ind = indicatorRef.current;
    if (!pill || !ind || !el) return;
    ind.classList.toggle('no-transition', instant);
    ind.style.width = `${el.offsetWidth}px`;
    ind.style.transform = `translateX(${el.offsetLeft}px)`;
    ind.classList.add('is-visible');
  }, []);

  useEffect(() => {
    document.body.className = 'home-page home-sage v11';
    const current = pillRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    moveIndicator(current ?? null, true);
    const onResize = () => moveIndicator(
      pillRef.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? null, true);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [route, moveIndicator]);

  const press = (el: HTMLElement, target: Route) => {
    moveIndicator(el);
    if (target === route || navigating.current) return;
    navigating.current = true;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => { navigating.current = false; go(target); }, reduced ? 0 : 320);
  };

  return (
    <>
      <header className="site-header">
        <div className="site-header__inner">
          <div className="site-header__start">
            <span className="np-start">
              <button className="np-menu-toggle" type="button" aria-expanded={menuOpen}
                aria-controls="v11MenuSheet" aria-label="Άνοιγμα μενού"
                onClick={() => setMenuOpen(!menuOpen)}>
                <span></span><span></span><span></span>
              </button>
              <a className="wordmark" href="#/" aria-label="Αρχική Nepsis">
                <span className="wordmark__mark" aria-hidden="true"></span>
                <span className="v11-wordmark">NEPSIS</span>
              </a>
            </span>
          </div>
          <div className="site-header__actions">
            <div className="home-nav__lang" role="group" aria-label="Γλώσσα">
              <button type="button" className="nepsis-lang-select nepsis-lang-btn"
                aria-label="Γλώσσα" aria-haspopup="menu" aria-expanded="false">
                <span>Ελληνικά</span><span aria-hidden="true">⌄</span>
              </button>
            </div>
            <button className="v11-profile" type="button" onClick={() => setAccOpen(true)}>Προφίλ</button>
          </div>
        </div>
      </header>

      {children}

      <div className={`acc-scrim${accOpen ? ' open' : ''}`} id="accScrim" aria-hidden="true"
        onClick={() => setAccOpen(false)}></div>
      <div className={`acc-modal${accOpen ? ' open' : ''}`} id="accModal" role="dialog" aria-modal="true"
        aria-labelledby="accTitle" aria-hidden={!accOpen}>
        <div className="acc-card">
          <button type="button" id="accClose" aria-label="Κλείσιμο" onClick={() => setAccOpen(false)}>×</button>
          <p className="eyebrow">Ο ΧΩΡΟΣ ΣΟΥ</p>
          <h2 id="accTitle">Συνέχισε με ηρεμία</h2>
          <button type="button" id="accGoogle" aria-busy="false">
            <span id="accGoogleLabel">Συνέχεια με Google</span>
          </button>
          <p id="accMsg" role="status" aria-live="polite"></p>
        </div>
      </div>

      <footer>
        <span className="wordmark"><span className="wordmark__mark" aria-hidden="true"></span>Nepsis</span>
        <span>Μικρά βήματα. Μία μέρα τη φορά.</span>
        <span>© 2026 · <a href="#/privacy">Απόρρητο</a> · <a href="#/terms">Όροι</a> ·{' '}
          <a href="#/about">Τι είναι το Nepsis</a> · <a href="#/library">Βιβλιοθήκη</a> ·{' '}
          <a href="#/desktop">Χρονόμετρο για Windows</a> · <a href="#/plus">Nepsis+</a> ·{' '}
          <span>€3,99/μήνα ή €29,99/έτος</span></span>
        <nav className="footer-social" aria-label="Κοινωνικά δίκτυα Nepsis">
          <a href="https://www.instagram.com/nepsis.io/" target="_blank" rel="noopener noreferrer" aria-label="Instagram @nepsis.io">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" /></svg>
            <span>Instagram</span></a>
          <a href="https://www.tiktok.com/@nepsis.io" target="_blank" rel="noopener noreferrer" aria-label="TikTok @nepsis.io">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 4v10.5a3.75 3.75 0 1 1-3.75-3.75" /><path d="M14 4c.4 2.6 2 4.4 5 4.8" /></svg>
            <span>TikTok</span></a>
          <a href="https://www.youtube.com/@nepsisio" target="_blank" rel="noopener noreferrer" aria-label="YouTube @nepsisio">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="2.5" y="6" width="19" height="12" rx="3.5" /><path d="M10.5 9.8v4.4L14.5 12z" fill="currentColor" stroke="none" /></svg>
            <span>YouTube</span></a>
          <a href="https://discord.gg/aqcTJFuMac" target="_blank" rel="noopener noreferrer" aria-label="Discord Nepsis">
            <span>Discord</span></a>
        </nav>
        <a className="v11-touch" href="#/contact">
          <span className="eyes" aria-hidden="true">
            <span className="eye"><span className="pupil"></span></span>
            <span className="eye"><span className="pupil"></span></span>
          </span>Get in touch</a>
        <span className="v11-build">Nepsis v90</span>
      </footer>

      {createPortal(
        <>
          <div className={`v11-sheetbg${menuOpen ? ' open' : ''}`} onClick={() => setMenuOpen(false)}></div>
          <div className={`v11-sheet${menuOpen ? ' open' : ''}`} id="v11MenuSheet" role="dialog"
            aria-label="Μενού Nepsis" hidden={!menuOpen}>
            <div className="v11-sheet__head">
              <div><h3>Όλο το Nepsis</h3><p className="v11-sub">Όλες οι σελίδες, από ένα σημείο.</p></div>
              <button type="button" className="v11-close" aria-label="Κλείσιμο"
                onClick={() => setMenuOpen(false)}>✕</button>
            </div>
            <div className="v11-menugrid">
              {MENU.map((m, i) => (
                <a key={i} className={`v11-menuitem${m.hot ? ' hot' : ''}`}
                  href={m.route === 'home' ? '#/' : `#/${m.route}`}
                  onClick={() => setMenuOpen(false)}>
                  <span className="ic" aria-hidden="true">
                    <m.Icon className="v11-ic" strokeWidth={1.9} />
                  </span>
                  <strong>{m.title}</strong>
                  {m.sub ? <small>{m.sub}</small> : null}
                </a>
              ))}
              <button type="button" className="v11-menuitem" id="v11Music">
                <span className="ic" aria-hidden="true"><Music className="v11-ic" strokeWidth={1.9} /></span>
                <strong>Μουσική / ήχοι</strong><small>Διακριτικά, από εδώ</small>
              </button>
              <button type="button" className="v11-menuitem" id="v11CoachChat">
                <span className="ic" aria-hidden="true"><MessageCircle className="v11-ic" strokeWidth={1.9} /></span>
                <strong>AI Coach chat</strong><small>Ρώτα κάτι γρήγορα</small>
              </button>
            </div>
          </div>
          <nav className="v11-pill" aria-label="Κύρια πλοήγηση" ref={pillRef}>
            <span className="v11-pill__indicator" aria-hidden="true" ref={indicatorRef}></span>
            {PILL.map(({ route: r, label, Icon }) => (
              <a key={r} href={r === 'home' ? '#/' : `#/${r}`}
                aria-current={route === r ? 'page' : undefined}
                onPointerDown={(e) => { if (e.button === 0) moveIndicator(e.currentTarget); }}
                onClick={(e) => { e.preventDefault(); press(e.currentTarget, r); }}>
                <Icon className="v11-pill-ic" strokeWidth={1.9} aria-hidden="true" />
                <span>{label}</span>
              </a>
            ))}
            <button type="button" id="v11MenuBtn" aria-expanded={menuOpen} aria-controls="v11MenuSheet"
              onPointerDown={(e) => moveIndicator(e.currentTarget)}
              onClick={(e) => { moveIndicator(e.currentTarget); setMenuOpen(!menuOpen); }}>
              <span className="v11-menu-icon" aria-hidden="true">
                {menuOpen
                  ? <X className="v11-pill-ic" strokeWidth={1.9} />
                  : <Menu className="v11-pill-ic" strokeWidth={1.9} />}
              </span>
              <span>Μενού</span>
            </button>
          </nav>
        </>,
        document.body,
      )}
    </>
  );
}
