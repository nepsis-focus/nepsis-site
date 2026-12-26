import test from "node:test"; import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
test("v207: no bottom menu anywhere, top navigation only",()=>{
 const v11=readFileSync("assets/js/v11.js","utf8");
 assert.doesNotMatch(v11,/createElement\("nav"\)[\s\S]{0,200}v11-pill/);
 assert.doesNotMatch(v11,/pill\.className|document\.body\.append\(pill\)/);
 const css=readFileSync("assets/css/simple-v207.css","utf8");
 assert.match(css,/\.v11-pill[^{]*\{display:none!important\}/);
 assert.match(css,/\.study-push-trigger/);
 for(const f of readdirSync(".").filter(x=>x.endsWith(".html")&&x!=="google10c8a8f5b89c30d9.html")){
  const s=readFileSync(f,"utf8");
  assert.match(s,/simple-v207\.css\?v=209/,f+" css");
  assert.match(s,/simple-v207\.js\?v=209/,f+" js");
  assert.doesNotMatch(s,/class="[^"]*(bottom-nav|tab-bar)/,f);
 }
 const premium=readFileSync("premium.html","utf8");
 for(const price of ["€6,99","€49,99","LAUNCH100","€24,99"])assert.ok(premium.includes(price),price);
 assert.match(readFileSync("sw.js","utf8"),/nepsis-v209/);
});
