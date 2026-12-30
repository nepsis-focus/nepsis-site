/* A calendar file made in the visitor's own browser. Source of assets/js/vendor/ics.min.js, see README.md. */
import { createEvents } from "ics";

/* events: [{uid, title, day: "YYYY-MM-DD", url, description}], each one a whole day. */
export function calendar(events) {
  const sequence = Math.floor(Date.now() / 60000); // a newer file updates the same events in the calendar
  const { error, value } = createEvents(events.map(({ day, ...event }) => ({
    ...event, sequence, start: day.split("-").map(Number), duration: { days: 1 }, productId: "nepsis.dev", busyStatus: "FREE",
  })));
  if (error) throw error;
  return value;
}
