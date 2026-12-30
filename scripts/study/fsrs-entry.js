/* When to review a topic again, by how the last review went. Source of assets/js/vendor/fsrs.min.js, see README.md.
   What is kept for a topic is plain numbers in the visitor's own browser: {s, d, state, reps, lapses, last}. */
import { createEmptyCard, fsrs, Rating } from "ts-fsrs";

const engine = fsrs({ enable_fuzz: false, enable_short_term: false });
const noon = (day) => new Date(day + "T12:00:00Z");
const GRADES = { again: Rating.Again, hard: Rating.Hard, good: Rating.Good };

/* memory: what rate() gave last time, or null. today: "YYYY-MM-DD". Gives the new memory and the days until the next review. */
export function rate(memory, today, grade) {
  const now = noon(today);
  let card = createEmptyCard(now);
  if (memory) {
    const last = noon(memory.last);
    card = { ...card, stability: memory.s, difficulty: memory.d, state: memory.state, reps: memory.reps, lapses: memory.lapses, last_review: last, due: now };
  }
  const { card: next } = engine.next(card, now, GRADES[grade]);
  return {
    memory: { s: +next.stability.toFixed(4), d: +next.difficulty.toFixed(4), state: next.state, reps: next.reps, lapses: next.lapses, last: today },
    days: Math.max(1, next.scheduled_days),
  };
}
