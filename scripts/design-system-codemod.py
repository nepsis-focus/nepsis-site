#!/usr/bin/env python3
"""Phase 1 design-system codemod: scattered CSS values -> tokens.css vars.
Idempotent. Run: python3 scripts/design-system-codemod.py
"""
import re, pathlib, collections

ROOT = pathlib.Path(__file__).resolve().parent.parent
stats = collections.Counter()

COLORS = {
    # palette
    "fbba72": "--ds-caramel", "ca5310": "--ds-bronze",
    "bb4d00": "--ds-ember", "8f250c": "--ds-brandy",
    # near-palette oranges -> the palette colour they approximate
    "b8501a": "--ds-bronze", "b84e14": "--ds-bronze", "b9552a": "--ds-bronze",
    "b85222": "--ds-bronze", "c9634a": "--ds-bronze", "d97706": "--ds-bronze",
    "d9a21b": "--ds-bronze", "a84a0d": "--ds-ember", "a84a12": "--ds-ember",
    "9a3f12": "--ds-ember", "e8452c": "--ds-ember", "c2452d": "--ds-danger",
    "d96c2c": "--ds-bronze-400", "e86f12": "--ds-bronze-400",
    "db5f1d": "--ds-bronze-400", "f4b27a": "--ds-caramel-300",
    "e9a55a": "--ds-caramel-300", "f3c79c": "--ds-caramel-300",
    "ffc233": "--ds-caramel", "ffe58a": "--ds-caramel",
    "f0c94f": "--ds-caramel", "fff0b8": "--ds-caramel-100",
    # creams / surfaces
    "fffdf8": "--ds-canvas", "ffffff": "--ds-surface",
    "fdf0dc": "--ds-surface-warm", "fdf3df": "--ds-surface-warm",
    "fdebd3": "--ds-surface-warm", "fff1e3": "--ds-surface-warm",
    "ffe6cf": "--ds-caramel-100", "fbe3c8": "--ds-caramel-100",
    "fbe9cf": "--ds-caramel-100", "fbe1dc": "--ds-caramel-100",
    "ece5f8": "--ds-caramel-50", "a592d6": "--ds-caramel-300",
    "fdfaf0": "--ds-surface-soft", "fff8ee": "--ds-surface-soft",
    "fff6e8": "--ds-surface-soft", "fffbf6": "--ds-surface-soft",
    "fffaf4": "--ds-surface-soft", "fff8ec": "--ds-surface-soft",
    "f6eee4": "--ds-surface-soft", "fbf5ec": "--ds-surface-soft",
    "fbf6ef": "--ds-surface-soft", "f7f0e6": "--ds-surface-soft",
    "f7d8b6": "--ds-caramel-200", "fbe0ba": "--ds-caramel-200",
    "ede4d8": "--ds-border", "eadccb": "--ds-border", "eedcc8": "--ds-border",
    # ink / muted
    "25211e": "--ds-ink", "27221f": "--ds-ink", "1e1510": "--ds-ink",
    "2a1408": "--ds-ink", "3a2418": "--ds-ink-warm",
    "4a1e0a": "--ds-brandy-900", "4a1e08": "--ds-brandy-900",
    "6e655c": "--ds-muted", "716960": "--ds-muted", "7a5f50": "--ds-muted",
    "8a6f5e": "--ds-muted", "6b5a4e": "--ds-muted", "5a5148": "--ds-muted",
    "c9a673": "--ds-caramel-300", "e88f83": "--ds-caramel-300",
}

def sub_colors(css):
    def rep(m):
        key = m.group(1).lower()
        if key in COLORS:
            stats["color"] += 1
            return f"var({COLORS[key]})"
        return m.group(0)
    return re.sub(r"#([0-9a-fA-F]{6})\b", rep, css)

def sub_fonts(css):
    def rep(m):
        val = m.group(1)
        if "var(--ds-font" in val or val.strip() == "inherit":
            return m.group(0)
        imp = " !important" if "!important" in val else ""
        stats["font"] += 1
        if "monospace" in val:
            return f"font-family: var(--ds-font-mono){imp}"
        return f"font-family: var(--ds-font-sans){imp}"
    return re.sub(r"font-family\s*:\s*([^;}]+)", rep, css)

def radius_value(v):
    def rep(m):
        n = float(m.group(1))
        if n >= 99:
            stats["radius"] += 1
            return "var(--ds-radius-pill)"
        if n >= 18:
            stats["radius"] += 1
            return "var(--ds-radius-card)"
        if n >= 10:
            stats["radius"] += 1
            return "var(--ds-radius-control)"
        if n >= 6:
            stats["radius"] += 1
            return "var(--ds-radius-sm)"
        return m.group(0)
    # only px lengths outside var(...)
    parts = re.split(r"(var\([^)]*\))", v)
    return "".join(p if p.startswith("var(") else re.sub(r"(\d+(?:\.\d+)?)px", rep, p) for p in parts)

def sub_radii(css):
    def rep(m):
        return m.group(1) + radius_value(m.group(2))
    return re.sub(r"(border(?:-(?:top|bottom)-(?:left|right))?-radius\s*:\s*)([^;}]+)", rep, css)

def sub_shadows(css):
    def rep(m):
        val = m.group(2).strip()
        imp = ""
        if val.endswith("!important"):
            imp, val = " !important", val[: -len("!important")].strip()
        if val in ("none", "inherit", "initial") or "var(" in val or "inset" in val:
            return m.group(0)
        blurs = [float(x) for x in re.findall(r"(\d+(?:\.\d+)?)px", val)]
        blur = max(blurs) if blurs else 0
        tok = "--ds-shadow-sm" if blur <= 12 else "--ds-shadow-md" if blur <= 36 else "--ds-shadow-lg"
        stats["shadow"] += 1
        return f"{m.group(1)}var({tok}){imp}"
    return re.sub(r"(box-shadow\s*:\s*)([^;}]+)", rep, css)

def dur_token(ms):
    return "var(--ds-duration-fast)" if ms <= 230 else "var(--ds-duration-base)" if ms <= 365 else "var(--ds-duration-slow)"

def sub_transitions(css):
    def fix_segment(seg):
        # first duration in the segment is the duration; later ones are delays
        m = re.search(r"(\d+(?:\.\d+)?|\.\d+)(ms|s)\b", seg)
        if m:
            ms = float(m.group(1)) * (1 if m.group(2) == "ms" else 1000)
            if ms > 0:
                seg = seg[: m.start()] + dur_token(ms) + seg[m.end():]
                stats["duration"] += 1
        seg2 = re.sub(r"cubic-bezier\([^)]*\)", "var(--ds-ease)", seg)
        seg2 = re.sub(r"(?<![-\w])(ease-in-out|ease-in|ease-out|ease|linear)(?![-\w])", "var(--ds-ease)", seg2)
        if seg2 != seg:
            stats["ease"] += 1
        return seg2

    def rep(m):
        val = m.group(2)
        if "var(--ds-duration" in val and "cubic-bezier" not in val:
            return m.group(0)
        # split top-level commas
        segs, depth, cur = [], 0, ""
        for ch in val:
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
            if ch == "," and depth == 0:
                segs.append(cur); cur = ""
            else:
                cur += ch
        segs.append(cur)
        return m.group(1) + ",".join(fix_segment(s) for s in segs)
    css = re.sub(r"(transition\s*:\s*)([^;}]+)", rep, css)

    def rep_dur(m):
        val = m.group(2)
        mm = re.search(r"(\d+(?:\.\d+)?|\.\d+)(ms|s)\b", val)
        if not mm:
            return m.group(0)
        ms = float(mm.group(1)) * (1 if mm.group(2) == "ms" else 1000)
        if ms == 0:
            return m.group(0)
        stats["duration"] += 1
        return m.group(1) + val[: mm.start()] + dur_token(ms) + val[mm.end():]
    css = re.sub(r"(transition-duration\s*:\s*)([^;}]+)", rep_dur, css)
    css = re.sub(r"(?<!@supports \()(transition-timing-function\s*:\s*)([^;}]+)",
                 lambda m: m.group(1) + "var(--ds-ease)" + (" !important" if "!important" in m.group(2) else ""), css)
    return css

files = [p for p in (ROOT / "assets/css").rglob("*.css")
         if p.name not in ("tokens.css", "islands.css")]
files += list((ROOT / "islands/src").rglob("*.css"))
for p in sorted(files):
    css = p.read_text()
    out = sub_transitions(sub_shadows(sub_radii(sub_fonts(sub_colors(css)))))
    if out != css:
        p.write_text(out)
        stats["files"] += 1
print(dict(stats))
