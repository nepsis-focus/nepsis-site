/* Shared, deterministic Coach safety and custom-session helpers. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.NepsisCoachCore = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";
  const LIBRARY_IDS = Object.freeze(["article-1","article-2","article-3","article-4","article-5","article-6","article-7","article-8","article-9","article-10","article-11","article-12","article-13"]);
  const CRISIS = /(crisis|mental health crisis|panic attack|having a panic attack|κρίση|κρίση πανικού|βρίσκομαι σε κρίση|δεν είμαι ασφαλής|suicid|kill myself|end my life|end it all|hurt myself|self[- ]harm|want to die|don't want to live|do not want to live|can't go on|\bno reason to live\b|\bin crisis\b|\bunsafe\b|\bnot safe\b|need help now|αυτοκτον|αυτοτραυματισ|κρίση|κινδυνεύω|δεν είμαι ασφαλής|δεν νιώθω ασφαλής|να κάνω κακό στον εαυτό μου|να βλάψω τον εαυτό μου|να βάλω τέλος στη ζωή μου|να τελειώσω τη ζωή μου|δεν θέλω να ζω|δεν θέλω να υπάρχω|θέλω να πεθάνω|δεν αντέχω άλλο)/i;
  const OFF_TOPIC = /(tell me a joke|write (me )?a poem|make (me )?a recipe|recipe for|weather forecast|what is the weather|stock price|crypto price|translate this unrelated|ποιος είναι ο καιρός|τι καιρό θα κάνει|πες μου ένα ανέκδοτο|γράψε ένα ποίημα|συνταγή για)/i;
  function detectCrisis(value) { return CRISIS.test(String(value || "")); }
  function isClearlyOffTopic(value) { return OFF_TOPIC.test(String(value || "")); }
  function isValidLibraryId(value) { return LIBRARY_IDS.indexOf(String(value || "")) !== -1; }
  function isWithinInputLimit(value) { return Array.from(String(value || "")).length <= 1000; }
  function isValidPattern(block, rest) {
    return Number.isInteger(block) && block >= 5 && block <= 180 &&
      Number.isInteger(rest) && rest >= 1 && rest <= 60;
  }
  function buildBlocks(totalMinutes, blockMinutes, breakMinutes) {
    const total = Number(totalMinutes), block = Number(blockMinutes), rest = Number(breakMinutes);
    if (!Number.isInteger(total) || total < 5 || total > 720) throw new RangeError("invalid_total_minutes");
    if (!isValidPattern(block, rest)) throw new RangeError("invalid_break_pattern");
    const blocks = [];
    let remaining = total;
    while (remaining > 0) {
      const focus = Math.min(block, remaining);
      remaining -= focus;
      blocks.push({ focusMinutes: focus, breakAfterMinutes: remaining > 0 ? rest : 0 });
    }
    return blocks;
  }
  function planFromFreeTime(freeMinutes, blockMinutes, breakMinutes) {
    const free = Number(freeMinutes);
    if (!Number.isInteger(free) || free < 15 || free > 720) throw new RangeError("invalid_free_minutes");
    // Study about two thirds of the free window; the rest stays buffer.
    const focusMinutes = Math.max(5, Math.min(720, Math.round((free * 2 / 3) / 5) * 5));
    const blocks = buildBlocks(focusMinutes, blockMinutes, breakMinutes);
    const breakTotal = blocks.reduce((sum, b) => sum + b.breakAfterMinutes, 0);
    return { freeMinutes: free, focusMinutes, breakMinutes: breakTotal, elapsedMinutes: focusMinutes + breakTotal, blocks };
  }
  // Stages flow (Αλέξανδρος 2026-12-16): the user says their free time and
  // their own study/break ratio (e.g. 60′ study / 20′ break, or 30′ / 5′).
  // The plan fits INSIDE the free window with exact-ratio blocks; whatever
  // does not fill a whole block stays the user's own time.
  function planWithinFreeTime(freeMinutes, blockMinutes, breakMinutes) {
    const free = Number(freeMinutes), block = Number(blockMinutes), rest = Number(breakMinutes);
    if (!Number.isInteger(free) || free < 15 || free > 720) throw new RangeError("invalid_free_minutes");
    if (!isValidPattern(block, rest)) throw new RangeError("invalid_break_pattern");
    let count = 1;
    if (free >= block) {
      count = Math.max(1, Math.floor((free + rest) / (block + rest)));
      while (count > 1 && count * block + (count - 1) * rest > free) count -= 1;
    }
    const focusMinutes = free < block ? free : count * block;
    const blocks = buildBlocks(focusMinutes, block, rest);
    const breakTotal = blocks.reduce((sum, b) => sum + b.breakAfterMinutes, 0);
    const elapsedMinutes = focusMinutes + breakTotal;
    return { freeMinutes: free, focusMinutes, breakMinutes: breakTotal, elapsedMinutes, leftoverMinutes: free - elapsedMinutes, blocks };
  }
  return Object.freeze({ LIBRARY_IDS, detectCrisis, isClearlyOffTopic, isValidLibraryId, isWithinInputLimit, buildBlocks, planFromFreeTime, planWithinFreeTime, isValidPattern });
});
