import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("premium: Nepsis Books €5/month vs Nepsis+ €6,99, EL+EN, Whop CTAs", () => {
  const s = read("premium.html");
  assert.equal((s.match(/class="book-vs-plus"/g) || []).length, 1, "one book-vs-plus section");
  for (const t of ["Nepsis Books", "€5", "€6,99", "€49,99", 'data-el="τον μήνα" data-en="a month"', "τον χρόνο", "a year",
    "Με €2 παραπάνω τον μήνα", "For €2 more a month", "Το δωρεάν Nepsis μένει ανοιχτό", "Free Nepsis stays open"])
    assert.ok(s.includes(t), "missing: " + t);
  assert.match(s, /href="https:\/\/whop\.com\/nepsis-focus\/nepsis-books\/"/);
  assert.doesNotMatch(s, /€3,99|€3\.99|μία φορά|one-time/, "no one-time small book price left");
  // One dominant primary in the section; the book CTA stays quiet.
  assert.equal((s.match(/bvp-cta-primary/g) || []).length, 1, "exactly one primary CTA");
  assert.equal((s.match(/bvp-cta-quiet/g) || []).length, 1, "exactly one quiet book CTA");
  // LAUNCH100 untouched by this section.
  assert.match(s, /LAUNCH100[^<]*€24,99/);
});
