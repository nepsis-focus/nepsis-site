
/* v207: no bottom menu, simple first screen, rest closed below. Functions stay. */
(function(){
"use strict";
function init(){
if(document.body.dataset.simple207)return;document.body.dataset.simple207="1";
document.querySelectorAll(".v11-pill,.v11-sheet,.v11-sheetbg,.study-push-trigger,.mobile-cta").forEach(e=>e.remove());
new MutationObserver(()=>document.querySelectorAll(".v11-pill,.study-push-trigger,.mobile-cta").forEach(e=>e.remove()))
 .observe(document.body,{childList:true});
const page=(location.pathname.split("/").pop()||"index").replace(".html","")||"index";
const el=document.documentElement.lang!=="en";
const T=(a,b)=>el?a:b;
/* UI order review 25/12: top row same order every page —
   left menu + house + back, right language then profile/sign-in. */
document.querySelectorAll("header").forEach(h=>{
 const langEl=h.querySelector(".lang,.language-switch,.home-nav__lang");
 const acc=h.querySelector(".acc-btn,.account-btn,#accBtn,#accountBtn");
 if(langEl&&acc&&langEl.parentElement===acc.parentElement&&
    (acc.compareDocumentPosition(langEl)&Node.DOCUMENT_POSITION_FOLLOWING))
   acc.parentElement.insertBefore(langEl,acc);
});
function fold(label,nodes){
 if(!nodes.length)return null;
 const d=document.createElement("details");d.className="simple207-fold";
 const s=document.createElement("summary");s.textContent=label;d.appendChild(s);
 nodes[0].before(d);nodes.forEach(n=>d.appendChild(n));
 d.addEventListener("toggle",()=>{if(d.open)window.dispatchEvent(new Event("resize"))});
 return d;
}
function sections(){return [...document.querySelectorAll("main section")].filter(s=>!s.parentElement.closest("section"))}
if(page==="my-nepsis"){
 const main=document.querySelector("main");if(!main)return;
 const steps=el?["Άνοιξε αυτό που αναβάλλεις. Μόνο η πρώτη σελίδα.","Βάλε το κινητό μακριά. Άνοιξε μόνο το πρώτο πράγμα.","Γράψε το επόμενο μικρό βήμα. Μόνο αυτό."]:
   ["Open what you keep putting off. Just the first page.","Put your phone away. Open only the first thing.","Write the next small step. Just that."];
 let i=+(localStorage.getItem("nepsis-today-step")||0)%steps.length;
 const hero=document.createElement("section");hero.className="simple207-hero";
 hero.innerHTML=`<h1>${T("Σήμερα κάνε αυτό","Today, do this")}</h1><p>${T("Μόνο αυτό. Μετά βλέπεις.","Just this. Then you see.")}</p>
 <div class="simple207-step" id="s207step"></div>
 <button class="simple207-btn btn-primary" id="s207start">${T("Ξεκίνα το βήμα","Start the step")}</button>
 <div class="simple207-times" id="s207times"><strong style="width:100%">${T("Πόση ώρα θες;","How long do you want?")}</strong>
 ${[5,10,25,45,60].map(m=>`<a href="practice#stage-${m}">${m}′</a>`).join("")}</div>
 <div class="simple207-quiet"><button id="s207change">${T("Άλλαξε βήμα","Change step")}</button>
 <button id="s207done">${T("Έγινε ✓","Done ✓")}</button></div>`;
 let kids=[...main.children].filter(n=>n.id!=="dailyCard");
 if(kids.length===1&&kids[0].children.length>3)kids=[...kids[0].children];
 main.prepend(hero);
 const stepEl=hero.querySelector("#s207step");const show=()=>stepEl.textContent=steps[i];show();
 hero.querySelector("#s207change").onclick=()=>{i=(i+1)%steps.length;localStorage.setItem("nepsis-today-step",i);show()};
 hero.querySelector("#s207done").onclick=()=>{stepEl.textContent=T("Έγινε. Αυτό αρκεί για τώρα.","Done. That is enough for now.")};
 hero.querySelector("#s207start").onclick=()=>hero.querySelector("#s207times").classList.toggle("open");
 // Everything real stays, closed below in named groups.
 const groups=[[T("Η πρόοδός μου","My progress"),[]],[T("Ημερολόγιο","Calendar"),[]],
  [T("Στόχοι & ρουτίνα","Goals & routine"),[]],[T("Προφίλ & σύνδεση","Profile & sign-in"),[]]];
 kids.forEach(n=>{
  const txt=(n.textContent||"").toLowerCase();
  let g=0;
  if(/ημερολόγ|diary|calendar/.test(txt)&&n.querySelector("a[href*='diary'],.calendar"))g=1;
  else if(/στόχ|αποστολή|ρουτίνα|παράσημ|goal|mission|routine/.test(txt))g=2;
  else if(/προφίλ|σύνδεση|φίλ|ομάδ|μάθημ|profile|sign/.test(txt))g=3;
  groups[g][1].push(n);
 });
 // keep original order inside page: append folds after hero in group order
 groups.forEach(([label,nodes])=>{const d=fold(label,nodes);if(d)main.appendChild(d)});
}
else if(page==="practice"){const s=sections();fold(T("Υπόλοιπα","More"),s.slice(2));}
else if(page==="premium"){const s=sections();
 /* Order: title, plans, Books vs Plus visible; everything after folds.
    Injected stat sections must not push Books into the fold. */
 const book=s.find(x=>x.classList.contains("book-vs-plus"));
 const stats=s.find(x=>x.classList.contains("rb-section"));
 if(book&&stats&&stats.compareDocumentPosition(book)&Node.DOCUMENT_POSITION_FOLLOWING)
   stats.before(book);
 const keep=book?s.indexOf(book):1;
 fold(T("Όλα τα υπόλοιπα","Everything else"),s.filter((x,i)=>i>keep&&x!==book||x===stats));}
else if(page==="library"){const s=sections();fold(T("Υπόλοιπα","More"),s.slice(2));}
else if(page==="faq"){document.querySelectorAll("details[open]").forEach(d=>d.removeAttribute("open"));
 const s=sections();fold(T("Περισσότερα","More"),s.slice(1,-1));}
else if(["coach","community","how","reset","focus-zone","card","about","research","desktop","break"].includes(page)){
 const s=sections();fold(T("Υπόλοιπα","More"),s.slice(2));}
else if(page==="more"){
 const seen=new Set();
 document.querySelectorAll("main a[href]").forEach(a=>{
  const k=a.getAttribute("href")+"|"+a.textContent.trim();
  if(seen.has(k))a.style.display="none";else seen.add(k);});
}
/* A link to a section inside a closed fold opens that fold, so
   faq#phone-down-ritual etc. land on visible content. */
function openHash(){
 if(!location.hash)return;
 let t=null;try{t=document.querySelector(location.hash)}catch(e){}
 if(!t)return;
 let d=t.closest("details");while(d){d.open=true;d=d.parentElement&&d.parentElement.closest("details")}
 t.scrollIntoView({block:"start"});
}
openHash();window.addEventListener("hashchange",openHash);
}
/* Simple first screen as soon as DOM is ready; second pass after load
   only if another script re-rendered main and dropped folds/hero. */
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);
else init();
/* Islands may re-render main after init and drop the folds/hero:
   watch for that and re-apply immediately, not only after load. */
const FOLD_PAGES=["my-nepsis","practice","premium","library","faq","coach","community","how","reset","focus-zone","card","about","research","desktop","break"];
function lost(){return document.querySelector("main")&&!document.querySelector(".simple207-fold,.simple207-hero")&&
 FOLD_PAGES.includes((location.pathname.split("/").pop()||"").replace(".html",""));}
let reapplying=false;
function reapply(){if(reapplying||!lost())return;reapplying=true;
 delete document.body.dataset.simple207;init();reapplying=false;}
const mo=new MutationObserver(()=>{if(lost())setTimeout(reapply,30);});
mo.observe(document.body,{childList:true});
const mainEl=document.querySelector("main");
if(mainEl)mo.observe(mainEl,{childList:true,subtree:true});
window.addEventListener("load",()=>setTimeout(reapply,650));
})();
