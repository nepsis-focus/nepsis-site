import React, { useRef } from "react";

/* Circular dial timer: keep rotating to add hours, centre number only,
   three gradient rings in the Nepsis palette. Own implementation. */

function Ring({ r, frac, width, gradId }) {
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, frac));
  return (
    <>
      <circle cx="110" cy="110" r={r} fill="none" stroke="rgba(143,37,12,.12)" strokeWidth={width} />
      <circle
        cx="110" cy="110" r={r} fill="none" stroke={`url(#${gradId})`}
        strokeWidth={width} strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - clamped)}
        transform="rotate(-90 110 110)"
        style={{ transition: "stroke-dashoffset .25s ease" }}
      />
    </>
  );
}

export default function Dial({ minutes, setMinutes, lang, max = 720, idPrefix = "uni" }) {
  const ref = useRef(null);
  const lastAngle = useRef(null);
  const fracRef = useRef(0); // fractional minutes, so slow turns are not rounded away
  const angleOf = (event) => {
    const rect = ref.current.getBoundingClientRect();
    const x = event.clientX - (rect.left + rect.width / 2);
    const y = event.clientY - (rect.top + rect.height / 2);
    return Math.atan2(y, x);
  };
  const onDown = (event) => {
    lastAngle.current = angleOf(event);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onMove = (event) => {
    if (lastAngle.current == null) return;
    const angle = angleOf(event);
    let delta = angle - lastAngle.current;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;
    lastAngle.current = angle;
    // One full turn = 60 minutes. Keep rotating to add more; no visible limit.
    // Accumulate fractions: rounding each move would lose slow rotations.
    fracRef.current += (delta / (2 * Math.PI)) * 60;
    const whole = Math.trunc(fracRef.current);
    if (whole !== 0) {
      fracRef.current -= whole;
      setMinutes((m) => Math.max(5, Math.min(max, m + whole)));
    }
  };
  const end = () => { lastAngle.current = null; };
  const label = minutes >= 60
    ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`
    : `${minutes}′`;
  const handleAngle = ((minutes % 60) / 60) * 2 * Math.PI - Math.PI / 2;
  const hx = 110 + 96 * Math.cos(handleAngle);
  const hy = 110 + 96 * Math.sin(handleAngle);
  return (
    <div className="uni-dial-wrap">
      <svg
        ref={ref} className="uni-dial" viewBox="0 0 220 220" role="slider"
        aria-label={lang === "el" ? "Διάρκεια μελέτης σε λεπτά" : "Study duration in minutes"}
        aria-valuemin="5" aria-valuemax={max} aria-valuenow={minutes} tabIndex="0"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={end} onPointerCancel={end}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") setMinutes((m) => Math.min(max, m + 5));
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") setMinutes((m) => Math.max(5, m - 5));
        }}
      >
        <defs>
          <linearGradient id={`${idPrefix}GradOuter`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FBBA72" /><stop offset="100%" stopColor="#CA5310" />
          </linearGradient>
          <linearGradient id={`${idPrefix}GradMid`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#CA5310" /><stop offset="100%" stopColor="#BB4D00" />
          </linearGradient>
          <linearGradient id={`${idPrefix}GradInner`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#BB4D00" /><stop offset="100%" stopColor="#8F250C" />
          </linearGradient>
        </defs>
        <Ring r={96} frac={(minutes % 60) / 60 || (minutes >= 60 ? 1 : minutes / 60)} width={13} gradId={`${idPrefix}GradOuter`} />
        <Ring r={76} frac={Math.min(1, minutes / 180)} width={11} gradId={`${idPrefix}GradMid`} />
        <Ring r={58} frac={(minutes % 25) / 25 || 1} width={9} gradId={`${idPrefix}GradInner`} />
        <circle cx={hx} cy={hy} r="13" fill="#FFF7EC" stroke="#CA5310" strokeWidth="4" />
        <text x="110" y="122" textAnchor="middle" className="uni-dial-number">{label}</text>
      </svg>
    </div>
  );
}

