/* SEO extensionless gate (v194): sitemap/canonical/og/internal links use
   extensionless URLs, anchors/query preserved, /card in sitemap.
   Exceptions: 404 handling, external URLs, asset files (sw.js cache list),
   localhost stub fallback. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const repo = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const failures = [];
const check = (n, ok, d="") => { console.log((ok?"PASS ":"FAIL ")+n+(d?" — "+d:"")); if(!ok) failures.push(n); };
const read = p => fs.readFileSync(path.join(repo,p),"utf8");

const sitemap = read("sitemap.xml");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
check("sitemap extensionless", locs.every(u=>!u.endsWith(".html")), locs.join(","));
check("sitemap includes /card", locs.includes("https://nepsis.dev/card"));
check("sitemap lastmod each", (sitemap.match(/<lastmod>/g)||[]).length === locs.length);

function fileFor(url){
  const rel = url.replace("https://nepsis.dev/","");
  if (rel==="") return "index.html";
  if (rel.endsWith("/")) return rel+"index.html";
  return rel+".html";
}
for (const loc of locs) {
  const f = fileFor(loc);
  if (!fs.existsSync(path.join(repo,f))) { check(`sitemap target exists ${loc}`, false, f); continue; }
  const html = read(f);
  const canon = (html.match(/rel="canonical" href="([^"]+)"/)||[])[1];
  check(`canonical = sitemap ${loc}`, canon === loc, `${f} canonical=${canon}`);
}
const pages = [...fs.readdirSync(repo).filter(f=>f.endsWith(".html")&&!f.startsWith("google")&&f!=="404.html"&&f!=="offline.html"),
               ...fs.readdirSync(path.join(repo,"tips")).filter(f=>f.endsWith(".html")).map(f=>"tips/"+f)];
let badHref = [], badOg = [];
for (const p of pages) {
  const html = read(p);
  for (const m of html.matchAll(/\bhref="([^"]*)"/g)) {
    const u = m[1];
    if (/^(https?:)?\/\//.test(u) && !u.includes("nepsis.dev")) continue;
    if (/\.html([?#]|$)/.test(u)) badHref.push(`${p}: ${u}`);
  }
  for (const m of html.matchAll(/property="og:url" content="([^"]+)"/g))
    if (m[1].endsWith(".html")) badOg.push(`${p}: ${m[1]}`);
  const canon = (html.match(/rel="canonical" href="([^"]+)"/)||[])[1] || "";
  if (/\.html([?#]|$)/.test(canon)) badOg.push(`${p}: canonical ${canon}`);
}
check("no .html internal href", badHref.length===0, badHref.slice(0,8).join(" | "));
check("no .html canonical/og", badOg.length===0, badOg.slice(0,8).join(" | "));
// Anchors/query preserved on key deep links
const index = read("index.html");
check("home growthStart anchor+query preserved", index.includes('href="practice?growthStart=25#stage-25"'));
check("faq brick anchor extensionless", read("focus-zone.html").includes('href="faq#phone-down-ritual"'));
for (const js of ["assets/js/shell.js","assets/js/pages/home.js","assets/js/pages/my-nepsis-1.js","assets/js/pages/break.js"]) {
  const src = read(js);
  const links = [...src.matchAll(/["']([a-z][a-z0-9\-/]*\.html(?:[?#][^"']*)?)["']/g)].map(m=>m[1]);
  check(`${js} no .html link strings`, links.length===0, links.join(","));
}
if (failures.length) { console.error("SEO-EXTENSIONLESS RED: "+failures.join("; ")); process.exit(1); }
console.log("SEO-EXTENSIONLESS GREEN");
