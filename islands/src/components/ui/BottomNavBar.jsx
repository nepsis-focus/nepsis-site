import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Home, Layers, Timer, LineChart, Trophy, Menu } from "lucide-react";

/* Nepsis home pill (Αλέξανδρος 2026-12-15, confirmed «Ναι, έτσι κάντο»):
   the vertical left bar is gone — it ate space and shrank every page.
   Only a small «Αρχική» pill sits top-left, beside the Nepsis logo
   (the logo shifts a little right where there is no room). Tapping it
   opens a small panel with the main destinations + Μενού; Μενού opens
   the existing general menu sheet, while which this pill hides.
   Palette tokens, Nunito, Lucide, motion spring, reduced-motion safe. */
const ITEMS = [
  { label: "Αρχική", en: "Home", href: "index.html", page: "index", Icon: Home },
  { label: "Στάδια", en: "Stages", href: "practice.html#stageGrid", page: "practice", Icon: Layers },
  { label: "Timer", en: "Timer", href: "practice.html#nepsisMiniTimer", page: "timer", Icon: Timer },
  { label: "Πρόοδος", en: "Progress", href: "my-nepsis.html", page: "my-nepsis", Icon: LineChart },
  { label: "Nepsis+", en: "Nepsis+", href: "premium.html", page: "premium", Icon: Trophy },
];

export default function BottomNavBar() {
  const el = document.documentElement.lang === "el";
  const page = (location.pathname.split("/").pop() || "index.html").replace(".html", "") || "index";
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 12, top: 12 });
  const navRef = useRef(null);
  const btnRef = useRef(null);
  const reduce = useReducedMotion();

  /* Sit immediately left of the header logo, vertically centred on it.
     Where the logo starts too far left (mobile, narrow headers), shift
     the logo right by exactly the missing space — page stays full
     width, nothing is covered. Re-measured on resize and after the
     shell script finishes decorating the header. */
  useEffect(() => {
    const place = () => {
      const btn = btnRef.current;
      if (!btn) return;
      const btnW = btn.getBoundingClientRect().width || 108;
      const logo = document.querySelector(
        "header .logo, header .wordmark, header .coach-brand"
      );
      if (!logo) { setPos({ left: 12, top: 12 }); return; }
      if (logo.dataset.homePillMargin === undefined) {
        logo.dataset.homePillMargin = logo.style.marginLeft || "";
      }
      logo.style.marginLeft = logo.dataset.homePillMargin;
      let r = logo.getBoundingClientRect();
      if (!r.width || !r.height || r.top > 90) {
        setPos({ left: 12, top: 12 });
        return;
      }
      const desiredLogoLeft = btnW + 24; // 12 page edge + pill + 12 gap
      if (r.left < desiredLogoLeft) {
        const orig = parseFloat(getComputedStyle(logo).marginLeft) || 0;
        logo.style.marginLeft = `${orig + (desiredLogoLeft - r.left)}px`;
        r = logo.getBoundingClientRect();
      }
      const left = Math.max(8, Math.round(r.left - btnW - 12));
      const top = Math.min(40, Math.max(8, Math.round(r.top + r.height / 2 - 22)));
      setPos((p) => (Math.abs(p.left - left) > 1 || Math.abs(p.top - top) > 1 ? { left, top } : p));
    };
    place();
    const timers = [120, 350, 800, 1500].map((ms) => setTimeout(place, ms));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
    window.addEventListener("resize", place);
    return () => { timers.forEach(clearTimeout); window.removeEventListener("resize", place); };
  }, []);

  /* Tap outside or Escape closes the panel back to the small pill. */
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const itemStyle = (isActive) => ({
    position: "relative", display: "flex", alignItems: "center", gap: 10,
    minHeight: 44, padding: "0 14px", borderRadius: 999,
    textDecoration: "none", boxSizing: "border-box", width: "100%",
    color: isActive ? "#8F250C" : "#FBBA72", fontWeight: 800, fontSize: 14,
    whiteSpace: "nowrap", fontFamily: "inherit",
  });

  return (
    <motion.nav
      ref={navRef}
      className="nepsis-top-nav nepsis-home-nav"
      data-open={open ? "true" : "false"}
      aria-label={el ? "Κύρια πλοήγηση" : "Main navigation"}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 30, mass: 1.2 }}
      style={{
        position: "fixed", top: pos.top, left: pos.left, zIndex: 1006,
        fontFamily: "Nunito, sans-serif", pointerEvents: "none",
      }}
    >
      <motion.button
        ref={btnRef}
        type="button"
        className="nepsis-home-pill"
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls="nepsisHomeNavPanel"
        aria-label={el ? "Αρχική — άνοιγμα πλοήγησης" : "Home — open navigation"}
        onClick={() => setOpen((o) => !o)}
        whileTap={reduce ? undefined : { scale: 0.94 }}
        style={{
          display: "flex", alignItems: "center", gap: 7,
          minHeight: 44, padding: "0 14px", borderRadius: 999, border: 0,
          background: "#8F250C", color: "#FBBA72", cursor: "pointer",
          fontFamily: "inherit", fontWeight: 800, fontSize: 14,
          boxShadow: "0 10px 28px rgba(143,37,12,.35)",
          pointerEvents: "auto", boxSizing: "border-box",
        }}
      >
        <Home size={18} style={{ flex: "none" }} />
        <span>{el ? "Αρχική" : "Home"}</span>
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div
            id="nepsisHomeNavPanel"
            className="nepsis-home-panel"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
            transition={reduce ? { duration: 0.12 } : { type: "spring", stiffness: 500, damping: 38 }}
            style={{
              position: "absolute", top: 52, left: 0, width: 200,
              display: "flex", flexDirection: "column", gap: 2, padding: 6,
              borderRadius: 24, background: "#8F250C",
              boxShadow: "0 16px 40px rgba(143,37,12,.4)",
              transformOrigin: "top left", pointerEvents: "auto",
              boxSizing: "border-box",
            }}
          >
            {ITEMS.map(({ label, en, href, page: p, Icon }) => {
              const isActive = page === p;
              return (
                <motion.a
                  key={p} href={href} aria-current={isActive ? "page" : undefined}
                  aria-label={el ? label : en}
                  onClick={() => setOpen(false)}
                  whileTap={reduce ? undefined : { scale: 0.97 }}
                  style={itemStyle(isActive)}
                >
                  {isActive && (
                    <span className="nepsis-nav-indicator" aria-hidden="true"
                      style={{ position: "absolute", inset: 0, borderRadius: 999, background: "#FBBA72" }} />
                  )}
                  <Icon size={19} style={{ position: "relative", flex: "none" }} />
                  <span className="nepsis-nav-label" style={{ position: "relative" }}>{el ? label : en}</span>
                </motion.a>
              );
            })}
            <motion.button
              type="button"
              className="nepsis-home-menu"
              aria-label={el ? "Μενού" : "Menu"}
              onClick={() => {
                setOpen(false);
                document.getElementById("v11MenuBtn")?.click();
              }}
              whileTap={reduce ? undefined : { scale: 0.97 }}
              style={{
                ...itemStyle(false),
                border: 0, background: "transparent", cursor: "pointer", textAlign: "left",
              }}
            >
              <Menu size={19} style={{ position: "relative", flex: "none" }} />
              <span className="nepsis-nav-label" style={{ position: "relative" }}>{el ? "Μενού" : "Menu"}</span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
}
