import React, { useState } from "react";
import { motion } from "motion/react";
import { Home, Layers, Timer, LineChart, Trophy, Menu } from "lucide-react";

/* BottomNavBar (Αλέξανδρος) adapted to Nepsis: vertical left morphing pill
   (2026-12-15, everywhere, so it never sits on the hero), palette tokens,
   Nunito, Lucide, motion spring. Icons only on mobile/tablet; on desktop
   the active/hovered item shows its label. Height is fixed by design:
   6 items x 44px + 5 gaps x 2px + 12px padding = 286px, centred with a
   negative margin so motion transforms never fight the centring. */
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
  const itemStyle = (isActive) => ({
    position: "relative", display: "flex", alignItems: "center", gap: 6,
    minHeight: 44, minWidth: 44, padding: "0 12px", borderRadius: 999,
    textDecoration: "none", boxSizing: "border-box",
    color: isActive ? "#8F250C" : "#FBBA72", fontWeight: 800, fontSize: 14,
    whiteSpace: "nowrap",
  });
  return (
    <motion.nav
      className="nepsis-top-nav"
      aria-label={el ? "Κύρια πλοήγηση" : "Main navigation"}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ type: "spring", stiffness: 400, damping: 30, mass: 1.2 }}
      style={{
        position: "fixed", top: "50%", left: 12, marginTop: -143, zIndex: 1006,
        display: "flex", flexDirection: "column", alignItems: "stretch",
        gap: 2, padding: 6, borderRadius: 999, width: "fit-content",
        background: "#8F250C", boxShadow: "0 12px 32px rgba(143,37,12,.35)",
        fontFamily: "Nunito, sans-serif",
      }}
      onMouseLeave={() => setHover(null)}
    >
      {ITEMS.map(({ label, en, href, page: p, Icon }) => {
        const isActive = active === p;
        return (
          <motion.a
            key={p} href={href} aria-current={page === p ? "page" : undefined}
            aria-label={el ? label : en} title={el ? label : en}
            onMouseEnter={() => setHover(p)} whileTap={{ scale: 0.94 }}
            style={itemStyle(isActive)}
          >
            {isActive && (
              <motion.span className="nepsis-nav-indicator" layoutId="nepsis-nav-active" aria-hidden="true"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
                style={{ position: "absolute", inset: 0, borderRadius: 999, background: "#FBBA72" }} />
            )}
            <Icon size={19} style={{ position: "relative", flex: "none" }} />
            {isActive && (
              <span className="nepsis-nav-label" style={{ position: "relative" }}>{el ? label : en}</span>
            )}
          </motion.a>
        );
      })}
      <motion.button
        type="button" whileTap={{ scale: 0.94 }}
        aria-label={el ? "Μενού" : "Menu"} title={el ? "Μενού" : "Menu"}
        onMouseEnter={() => setHover("menu")}
        onClick={() => document.getElementById("v11MenuBtn")?.click()}
        style={{
          ...itemStyle(active === "menu"),
          border: 0, background: "transparent", cursor: "pointer",
          fontFamily: "inherit",
        }}
      >
        {active === "menu" && (
          <motion.span className="nepsis-nav-indicator" layoutId="nepsis-nav-active" aria-hidden="true"
            transition={{ type: "spring", stiffness: 500, damping: 38 }}
            style={{ position: "absolute", inset: 0, borderRadius: 999, background: "#FBBA72" }} />
        )}
        <Menu size={19} style={{ position: "relative", flex: "none" }} />
        {active === "menu" && (
          <span className="nepsis-nav-label" style={{ position: "relative" }}>{el ? "Μενού" : "Menu"}</span>
        )}
      </motion.button>
      <style>{`@media (max-width:1023px){.nepsis-nav-label{display:none}}@media (max-width:640px){.nepsis-top-nav{left:8px!important}}`}</style>
    </motion.nav>
  );
}
