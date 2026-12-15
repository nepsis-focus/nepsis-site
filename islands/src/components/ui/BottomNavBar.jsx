import React, { useState } from "react";
import { motion } from "motion/react";
import { Home, Layers, Timer, LineChart, Trophy, Menu } from "lucide-react";

/* BottomNavBar (Αλέξανδρος) adapted to Nepsis: top-left morphing pill,
   palette tokens, Nunito, Lucide, motion spring. */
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
  const [hover, setHover] = useState(null);
  const active = hover || page;
  return (
    <motion.nav
      className="nepsis-top-nav"
      aria-label={el ? "Κύρια πλοήγηση" : "Main navigation"}
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 400, damping: 30, mass: 1.2 }}
      style={{
        position: "fixed", top: 76, left: 12, zIndex: 1006,
        display: "flex", gap: 2, padding: 6, borderRadius: 999,
        background: "#8F250C", boxShadow: "0 12px 32px rgba(143,37,12,.35)",
        fontFamily: "Nunito, sans-serif", maxWidth: "calc(100vw - 24px)",
      }}
      onMouseLeave={() => setHover(null)}
    >
      {ITEMS.map(({ label, en, href, page: p, Icon }) => {
        const isActive = active === p;
        return (
          <motion.a
            key={p} href={href} aria-current={page === p ? "page" : undefined}
            onMouseEnter={() => setHover(p)} whileTap={{ scale: 0.94 }}
            style={{
              position: "relative", display: "flex", alignItems: "center", gap: 6,
              minHeight: 44, padding: "0 12px", borderRadius: 999, textDecoration: "none",
              color: isActive ? "#8F250C" : "#FBBA72", fontWeight: 800, fontSize: 14,
              whiteSpace: "nowrap",
            }}
          >
            {isActive && (
              <motion.span className="nepsis-nav-indicator" layoutId="nepsis-nav-active" aria-hidden="true"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
                style={{ position: "absolute", inset: 0, borderRadius: 999, background: "#FBBA72" }} />
            )}
            <Icon size={19} style={{ position: "relative" }} />
            <span className="nepsis-nav-label" style={{ position: "relative" }}>{el ? label : en}</span>
          </motion.a>
        );
      })}
      <motion.button
        type="button" whileTap={{ scale: 0.94 }}
        aria-label={el ? "Μενού" : "Menu"}
        onClick={() => document.getElementById("v11MenuBtn")?.click()}
        style={{
          display: "flex", alignItems: "center", gap: 6, minHeight: 44, padding: "0 12px",
          borderRadius: 999, border: 0, background: "transparent", cursor: "pointer",
          color: "#FBBA72", fontWeight: 800, fontSize: 14, fontFamily: "inherit",
        }}
      >
        <Menu size={19} /><span className="nepsis-nav-label">{el ? "Μενού" : "Menu"}</span>
      </motion.button>
      <style>{`@media (max-width:640px){.nepsis-nav-label{display:none}}`}</style>
    </motion.nav>
  );
}
