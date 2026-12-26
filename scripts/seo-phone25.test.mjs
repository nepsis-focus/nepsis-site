import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=(f)=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("phone-in-another-room: one-screen start above research, same URL/title",()=>{
  const s=read("tips/phone-in-another-room.html");
  assert.match(s,/Διάβασμα χωρίς κινητό: βάλε το σε άλλο δωμάτιο \| Nepsis/);
  assert.match(s,/canonical" href="https:\/\/nepsis\.dev\/tips\/phone-in-another-room"/);
  const start=s.indexOf("seo-phone-start"), research=s.indexOf("Τι λέει πραγματικά η έρευνα");
  assert.ok(start>0 && start<research,"start block before research");
  assert.equal((s.match(/seo-phone-start/g)||[]).length,1,"one start block");
  // Primary + secondary deep links, inside .tip-action so article CTA
  // attribution (consent-only) carries the slug to timer_started.
  assert.match(s,/tip-action seo-phone-cta"><a class="btn" href="\.\.\/practice\?start=25#stage-25"/);
  assert.match(s,/Ξεκίνα 25′ χωρίς κινητό/); assert.match(s,/Start 25′ without your phone/);
  assert.match(s,/tip-action seo-phone-alt"><a (?:class="tap" )?href="\.\.\/practice\?start=5#stage-5"/);
  assert.match(s,/Δεν μπορώ 25′ — ξεκίνα 5′/);
  for(const step of ["Διάλεξε ένα πράγμα.","Κινητό σε άλλο δωμάτιο.","Πάτα έναρξη."]) assert.match(s,new RegExp(step.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
  // Lower protocol CTA deep-links too, no bare practice link left as timer CTA.
  assert.doesNotMatch(s,/tip-action"><a class="btn" href="\.\.\/practice\.html"/);
});
test("phone-in-another-room: FAQ + internal links, research untouched",()=>{
  const s=read("tips/phone-in-another-room.html");
  for(const q of ["Κι αν περιμένω κάτι επείγον;","Δεν έχω άλλο δωμάτιο, τι κάνω;","25′ είναι πολλά, από πού ξεκινώ;"])
    assert.match(s,new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")));
  assert.match(s,/href="active-recall"/);
  assert.match(s,/href="\.\.\/faq#reset-2"/);
  assert.match(s,/brain drain/); assert.match(s,/Ruiz Pardo/);
  assert.equal((s.match(/class="tip-plus"/g)||[]).length,1,"quiet Nepsis+ line kept");
});
test("practice start deep link selects stage, never auto-starts",()=>{
  const s=read("assets/js/pages/practice-1.js");
  assert.match(s,/handleStartLink/);
  assert.match(s,/params\.get\("start"\)/);
  assert.match(s,/goToStage\(min, false\)/);
  // Scoped: growthStart/quick taps auto-start by design (v194 two-tap);
  // the ?start= deep link itself must never auto-start.
  const fn=s.slice(s.indexOf("function handleStartLink"),s.indexOf("function handleStartLink")+900);
  assert.doesNotMatch(fn,/params\.get\("start"\)[\s\S]*goToStage\(min, true\)/);
});
