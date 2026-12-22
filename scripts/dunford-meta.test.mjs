import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=(f)=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("Dunford positioning home title/meta/English OG (v182)",()=>{
  const s=read("index.html");
  assert.match(s,/Ξεκίνα αυτό που αναβάλλεις — κινητό κάτω, πρώτο βήμα \| Nepsis/);
  assert.match(s,/Start what you keep putting off — phone down, first step \| Nepsis/);
  assert.match(s,/χρονόμετρο συγκέντρωσης 5–60′/);
  assert.match(s,/og:locale" content="en_US"/);
  assert.match(s,/og:locale:alternate" content="el_GR"/);
  assert.doesNotMatch(s,/og:title" content="[^"]*[Α-Ωα-ω]/);
  assert.doesNotMatch(s,/twitter:title" content="[^"]*[Α-Ωα-ω]/);
});
test("Premium positioning, no prices/AI coach in meta",()=>{
  const s=read("premium.html");
  assert.match(s,/Nepsis\+ — ρυθμός κάθε μέρα, όχι μόνο timer \| Nepsis/);
  assert.match(s,/Nepsis\+ — a daily rhythm, not just a timer \| Nepsis/);
  assert.match(s,/The free core stays free/);
  const head=s.slice(0,s.indexOf("</head>"));
  assert.doesNotMatch(head,/€|AI coach/i);
});
test("SEO keyword pages unchanged",()=>{
  assert.match(read("practice.html"),/Χρονόμετρο συγκέντρωσης για διάβασμα \| Nepsis/);
  assert.match(read("exams.html"),/Πρόγραμμα διαβάσματος εξεταστικής \| Nepsis/);
});
