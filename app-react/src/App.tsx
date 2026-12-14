import { useEffect, useState } from 'react';
import Shell, { type Route } from './components/Shell';
import Home from './pages/Home';

function routeFromHash(): Route {
  const h = location.hash.replace(/^#\/?/, '');
  return h || 'home';
}

const PLACEHOLDER_TITLES: Record<string, string> = {
  timer: 'Timer', progress: 'Πρόοδος', plus: 'Nepsis+',
};

export default function App() {
  const [route, setRoute] = useState<Route>(routeFromHash);
  useEffect(() => {
    const onHash = () => { setRoute(routeFromHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return (
    <Shell route={route}>
      {route === 'home' ? <Home /> : (
        <main id="top" className="wh-main">
          <section className="wh-hero">
            <div className="wh-wrap">
              <div className="wh-hero__copy">
                <span className="wh-eyebrow">React preview</span>
                <h1>{PLACEHOLDER_TITLES[route] ?? route}</h1>
                <p className="wh-lead">Αυτή η σελίδα έρχεται στο επόμενο βήμα της μετατροπής, ίδια όπως στο live.</p>
                <div className="wh-cta"><a className="wh-btn" href="#/"><span>Πίσω στην Αρχική</span><b aria-hidden="true">→</b></a></div>
              </div>
            </div>
          </section>
        </main>
      )}
    </Shell>
  );
}
