import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
const read=(f)=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("every article ends with quiet Nepsis+ line to premium",()=>{
  for(const f of readdirSync(new URL("../tips/",import.meta.url)).filter(x=>x.endsWith(".html")&&x!=="index.html")){
    const s=read("tips/"+f);
    assert.equal((s.match(/class="tip-plus"/g)||[]).length,1,f+" one line");
    assert.match(s,/tip-plus[\s\S]*?href="\.\.\/premium\.html" data-whop-upsell="article"/,f+" premium link+tracking");
    assert.match(s,/Θες ρυθμό κάθε μέρα;/,f+" EL");
    assert.match(s,/Want a daily rhythm\?/,f+" EN");
  }
});
test("premium Whop CTAs tracked, prices 6.99/49.99",()=>{
  const s=read("premium.html");
  for(const k of ["premium-monthly","premium-annual","premium-workbooks"])
    assert.match(s,new RegExp('href="https://whop\\.com/nepsis-focus"[^>]*data-whop-upsell="'+k+'"'),k);
  assert.match(s,/€6,99/); assert.match(s,/€49,99/); assert.match(s,/LAUNCH100/);
  assert.doesNotMatch(s,/€29,99|€3,99\s*\/\s*μήνα|€3\.99\s*\/\s*month/); // €3,99 now = small book one-time
});
