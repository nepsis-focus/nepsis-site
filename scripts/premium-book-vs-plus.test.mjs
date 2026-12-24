import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("premium: small book €3,99 vs Nepsis+ €6,99, EL+EN, Whop CTAs", () => {
  const s = read("premium.html");
  assert.equal((s.match(/class="book-vs-plus"/g) || []).length, 1, "one book-vs-plus section");
  for (const t of ["Ένα βιβλίο, ή όλα μέσα;", "One book, or everything included?",
    "€3,99", "€3.99", "€6,99/μήνα", "€6.99/month", "€49,99/χρόνο", "€49.99/year",
    "Με €3 παραπάνω τον πρώτο μήνα", "For €3 more in the first month",
    "Το δωρεάν Nepsis μένει ανοιχτό", "Free Nepsis stays open"])
    assert.ok(s.includes(t), "missing: " + t);
  assert.match(s, /href="https:\/\/whop\.com\/nepsis-focus\/the-last-train-at-11-47-small-book\/"/);
  // One dominant primary in the section; the book CTA stays quiet.
  assert.equal((s.match(/bvp-cta-primary/g) || []).length, 1, "exactly one primary CTA");
  assert.equal((s.match(/bvp-cta-quiet/g) || []).length, 1, "exactly one quiet book CTA");
  // LAUNCH100 untouched by this section.
  assert.match(s, /LAUNCH100[^<]*€24,99/);
});

test("premium book-vs-plus CSS: no borders/white boxes, mobile Plus first", () => {
  const css = read("assets/css/brandy-night.css");
  const start = css.indexOf("Premium book vs Plus");
  const rest = css.slice(start);
  const end = rest.indexOf("\n/*", 10);
  const block = end > 0 ? rest.slice(0, end) : rest;
  assert.ok(block.length > 200, "css block present");
  assert.doesNotMatch(block, /border:\s*[1-9]/, "no border frames");
  assert.doesNotMatch(block, /#fff\b|#ffffff|background:\s*white/i, "no white boxes");
  assert.doesNotMatch(block, /rgba\(0,0,0/, "no black shadows");
  assert.match(block, /\.bvp-plus\{order:-1\}/, "Plus first on mobile");
  assert.match(block, /prefers-reduced-motion/);
});
