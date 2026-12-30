/* What someone has done so far, counted from the sessions this site already keeps.
   My space fills its shelf with it, the end of a session says what is new, home knows a first visit.
   It only reads. Nothing is sent anywhere. */
(() => {
  "use strict";
  const DAY = 86400000;
  const keyOf = (d) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
  const noon = (key) => new Date(key + "T12:00:00").getTime();
  const minutesOf = (list) => (list || []).reduce((sum, n) => sum + (Number(n) || 0), 0);

  function count(days, goals) {
    const active = Object.keys(days || {}).filter((key) => (days[key] || []).length).sort();
    let run = 0, streak = 0, comeback = 0;
    active.forEach((key, i) => {
      const gap = i ? Math.round((noon(key) - noon(active[i - 1])) / DAY) : 0;
      run = gap === 1 ? run + 1 : 1;
      streak = Math.max(streak, run);
      if (gap >= 7) comeback = 1;
    });
    return {
      sessions: active.reduce((sum, key) => sum + days[key].length, 0),
      minutes: active.reduce((sum, key) => sum + minutesOf(days[key]), 0),
      days: active.length, streak, comeback,
      goal: (goals || []).some((goal) => goal && goal.done) ? 1 : 0
    };
  }

  /* Nine goals, nine objects. */
  const THINGS = [
    { id: "timer", of: "sessions", need: 1, el: "Πρώτη συνεδρία", en: "First session" },
    { id: "abacus", of: "sessions", need: 5, el: "5 συνεδρίες", en: "5 sessions" },
    { id: "hourglass", of: "minutes", need: 60, el: "60 λεπτά", en: "60 minutes" },
    { id: "mugs", of: "streak", need: 3, el: "3 μέρες σερί", en: "3 days in a row" },
    { id: "notebook", of: "goal", need: 1, el: "Ένας δικός σου στόχος", en: "A goal of your own" },
    { id: "cubes", of: "days", need: 10, el: "10 μέρες", en: "10 days" },
    { id: "plane", of: "comeback", need: 1, el: "Γύρισες μετά από καιρό", en: "You came back after a while" },
    { id: "books", of: "sessions", need: 25, el: "25 συνεδρίες", en: "25 sessions" },
    { id: "lens", of: "minutes", need: 300, el: "300 λεπτά", en: "300 minutes" }
  ];
  const earned = (stats) => THINGS.filter((thing) => stats[thing.of] >= thing.need).map((thing) => thing.id);

  /* What stands on someone's shelf and which goal is the nearest one in the row. who: "guest" or "user:<id>". */
  const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
  function shelf(who) {
    /* Signed in, the timer and My space each keep their own copy of the days. The fuller one of each day counts. */
    const days = {};
    for (const key of who === "guest" ? ["guest"] : [who, "guest:" + who]) {
      for (const [day, list] of Object.entries(read("nepsis-progress:" + key).days || {})) {
        if ((list || []).length > (days[day] || []).length) days[day] = list;
      }
    }
    const stats = count(days), had = read("nepsis-shelf:" + who), now = earned(stats);
    const mine = THINGS.filter((thing) => had[thing.id] || now.includes(thing.id));
    const next = THINGS.find((thing) => !mine.includes(thing) && !["goal", "comeback"].includes(thing.of));
    return { mine, next, at: next ? stats[next.of] : 0 };
  }

  /* Monday to Sunday. offset -1 is last week. */
  function week(days, offset) {
    const monday = new Date();
    monday.setHours(12, 0, 0, 0);
    monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7 + 7 * (offset || 0));
    const all = [...Array(7)].map((_, i) => {
      const date = new Date(monday);
      date.setDate(date.getDate() + i);
      const list = (days || {})[keyOf(date)] || [];
      return { date, minutes: minutesOf(list), sessions: list.length };
    });
    return { all, minutes: all.reduce((s, d) => s + d.minutes, 0), sessions: all.reduce((s, d) => s + d.sessions, 0), active: all.filter((d) => d.sessions).length };
  }

  window.NepsisJourney = { THINGS, count, earned, shelf, week, keyOf };
})();
