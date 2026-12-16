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
  function buildBlocks(totalMinutes, blockMinutes, breakMinutes) {
    const total = Number(totalMinutes), block = Number(blockMinutes), rest = Number(breakMinutes);
    if (!Number.isInteger(total) || total < 5 || total > 720) throw new RangeError("invalid_total_minutes");
    if (!((block === 25 && rest === 5) || (block === 50 && rest === 10))) throw new RangeError("invalid_break_pattern");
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
  return Object.freeze({ LIBRARY_IDS, detectCrisis, isClearlyOffTopic, isValidLibraryId, isWithinInputLimit, buildBlocks, planFromFreeTime });
});
