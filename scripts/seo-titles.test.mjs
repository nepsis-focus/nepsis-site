import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
const read=(f)=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("SEO titles keyword-first (v174)",()=>{
  assert.match(read("practice.html"),/Χρονόμετρο συγκέντρωσης για διάβασμα \| Nepsis/);
  assert.match(read("practice.html"),/στάδια 10′ και 25′/);
  assert.match(read("tips/phone-in-another-room.html"),/Διάβασμα χωρίς κινητό: βάλε το σε άλλο δωμάτιο \| Nepsis/);
  assert.match(read("exams.html"),/Πρόγραμμα διαβάσματος εξεταστικής \| Nepsis/);
  assert.match(read("library.html"),/Συμβουλές συγκέντρωσης και διαβάσματος \| Nepsis/);
  assert.match(read("tips/index.html"),/Συμβουλές συγκέντρωσης και διαβάσματος \| Nepsis/);
});
test("every tip links timer + 2 related",()=>{
  for(const f of readdirSync(new URL("../tips/",import.meta.url)).filter(x=>x.endsWith(".html")&&x!=="index.html")){
    const s=read("tips/"+f);
    assert.match(s,/tip-action/,f+" timer");
    const m=s.match(/tip-related[\s\S]*?<\/nav>/); assert.ok(m,f+" related");
    assert.equal((m[0].match(/<a href=/g)||[]).length,f==="phone-in-another-room.html"?4:2,f+" related");
  }
});
