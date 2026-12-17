#!/usr/bin/env node
/* Nepsis daily numbers diff (2026-12-17, saved-collection 3/5).
 *
 * Παίρνει δύο snapshots αριθμών (χθες/σήμερα) και βγάζει διαφορά ανά
 * δείκτη + 2-3 συγκεκριμένες προτάσεις ενέργειας. Δεν τραβάει δεδομένα
 * μόνο του και δεν αλλάζει κανένα setting: το daily health check /
 * Monday dashboard που ήδη υπάρχουν του δίνουν τους αριθμούς
 * (PostHog consent-only = πάτωμα, Brevo λίστα 3, social insights).
 *
 * Μορφή snapshot (JSON):
 *   { "date": "2026-12-17",
 *     "metrics": { "timer_starts": 12, "visitors": 40,
 *                  "newsletter_confirmed": 1, "instagram_followers": null } }
 * null = unavailable. Unavailable ΔΕΝ γίνεται 0 (κανόνας Αλέξανδρου):
 * δείχνεται «—» και δεν βγαίνει συμπέρασμα από αυτό.
 *
 * Χρήση: node scripts/daily-numbers-diff.mjs χθες.json σήμερα.json
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const LABELS = {
  visitors: "Επισκέπτες (PostHog, πάτωμα)",
  timer_starts: "Timer starts",
  newsletter_confirmed: "Newsletter επιβεβαιωμένοι (Brevo λίστα 3)",
  signups: "Νέες εγγραφές λογαριασμού",
  instagram_followers: "Instagram followers",
  tiktok_followers: "TikTok followers",
  youtube_subscribers: "YouTube subscribers",
  discord_members: "Discord μέλη",
  nepsis_plus_members: "Nepsis+ μέλη"
};

export function diffSnapshots(yesterday, today) {
  const keys = [...new Set([
    ...Object.keys(yesterday.metrics || {}),
    ...Object.keys(today.metrics || {})
  ])];
  const rows = keys.map(key => {
    const before = yesterday.metrics?.[key] ?? null;
    const now = today.metrics?.[key] ?? null;
    const delta = (typeof before === "number" && typeof now === "number")
      ? now - before : null;
    const pct = (delta !== null && before !== 0)
      ? Math.round((delta / Math.abs(before)) * 100) : null;
    return { key, label: LABELS[key] || key, before, now, delta, pct };
  });
  return { rows, suggestions: suggest(rows) };
}

/* Προτάσεις από κανόνες, μόνο πάνω σε πραγματικές διαφορές.
   Ποτέ εφευρεμένο συμπέρασμα από unavailable νούμερο. */
export function suggest(rows) {
  const by = Object.fromEntries(rows.map(r => [r.key, r]));
  const out = [];
  const starts = by.timer_starts;
  const visitors = by.visitors;

  if (starts?.delta !== null && starts?.delta !== undefined) {
    if (starts.delta > 0) {
      out.push(`Timer starts +${starts.delta}: κράτα το format/hook που έτρεξε χθες και κάνε μία νέα παραλλαγή του ίδιου θέματος (νέες σκηνές, όχι ίδιο clip).`);
    } else if (starts.delta < 0) {
      out.push(`Timer starts ${starts.delta}: έλεγξε πρώτα αν το site/timer δουλεύει παντού (daily health), μετά άλλαξε hook — όχι και τα δύο μαζί.`);
    } else {
      out.push("Timer starts ίδιο με χθες: μία αλλαγή τη φορά — νέο hook στο επόμενο βίντεο, ίδιο CTA «ξεκίνα 5′».");
    }
  }
  if (visitors?.delta > 0 && starts?.delta !== null && starts?.delta <= 0) {
    out.push("Επισκέπτες ανέβηκαν αλλά τα timer starts όχι: το πρόβλημα είναι η πρώτη οθόνη/CTA, όχι η κίνηση — προτεραιότητα στο «Ξεκίνα» κουμπί.");
  }
  const news = by.newsletter_confirmed;
  if (news?.delta > 0) {
    out.push(`+${news.delta} επιβεβαιωμένη εγγραφή newsletter: δες από ποια σελίδα ήρθε και βάλε την ίδια φόρμα/κείμενο και στο επόμενο άρθρο.`);
  } else if (news?.delta === 0 && visitors?.delta > 0) {
    out.push("Κίνηση χωρίς νέα εγγραφή newsletter: έλεγξε ότι η φόρμα φαίνεται χωρίς scroll στο άρθρο της ημέρας.");
  }
  const social = ["instagram_followers", "tiktok_followers", "youtube_subscribers"]
    .map(k => by[k]).filter(r => r?.delta !== null && r?.delta !== undefined);
  const best = social.sort((a, b) => b.delta - a.delta)[0];
  if (best?.delta > 0) {
    out.push(`${best.label} +${best.delta}, η καλύτερη πλατφόρμα χθες: διπλασίασε εκεί το θέμα που έφερε follows (μετράμε follows/post).`);
  }
  if (out.length < 2) {
    out.push("Λίγα δεδομένα για συμπέρασμα σήμερα: κράτα το πρόγραμμα όπως είναι και ξαναδές αύριο με δύο πλήρεις μέρες.");
  }
  return out.slice(0, 3);
}

export function formatReport(yesterday, today) {
  const { rows, suggestions } = diffSnapshots(yesterday, today);
  const fmt = v => (typeof v === "number" ? String(v) : "— (unavailable)");
  const lines = [
    `Αριθμοί Nepsis: ${yesterday.date || "χθες"} → ${today.date || "σήμερα"}`,
    ...rows.map(r => {
      const d = r.delta === null ? "διαφορά —"
        : `διαφορά ${r.delta >= 0 ? "+" : ""}${r.delta}${r.pct !== null ? ` (${r.pct >= 0 ? "+" : ""}${r.pct}%)` : ""}`;
      return `- ${r.label}: ${fmt(r.before)} → ${fmt(r.now)} (${d})`;
    }),
    "Προτάσεις:",
    ...suggestions.map((s, i) => `${i + 1}. ${s}`)
  ];
  return lines.join("\n");
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [a, b] = process.argv.slice(2);
  if (!a || !b) {
    console.error("Χρήση: node scripts/daily-numbers-diff.mjs χθες.json σήμερα.json");
    process.exit(2);
  }
  const [yesterday, today] = await Promise.all([
    readFile(a, "utf8").then(JSON.parse),
    readFile(b, "utf8").then(JSON.parse)
  ]);
  console.log(formatReport(yesterday, today));
}
