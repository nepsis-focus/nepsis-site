(function () {
  "use strict";
  const GOAL_KEY = "nepsis-study-goal";
  let dialog;
  function lang() { return document.documentElement.lang === "el" ? "el" : "en"; }
  function ensureDialog() {
    if (dialog) return dialog;
    dialog = document.createElement("dialog");
    dialog.className = "study-prep";
    dialog.innerHTML = '<form method="dialog"><button class="study-prep__close" aria-label="Close">×</button></form><p class="study-prep__eyebrow"></p><h2></h2><p class="study-prep__hint"></p><label class="study-prep__goal"><span></span><input maxlength="120" type="text"></label><fieldset><legend></legend><label><input type="checkbox" name="phone"><span></span></label><label><input type="checkbox" name="tabs"><span></span></label><label><input type="checkbox" name="water"><span></span></label></fieldset><div class="study-prep__actions"><button type="button" class="study-skip"></button><button type="button" class="study-begin"></button></div>';
    document.body.append(dialog);
    dialog.addEventListener("cancel", e => { e.preventDefault(); dialog.close("skip"); });
    dialog.querySelector(".study-prep__close").addEventListener("click", () => dialog.close("skip"));
    dialog.querySelector(".study-skip").addEventListener("click", () => dialog.close("skip"));
    dialog.querySelector(".study-begin").addEventListener("click", () => {
      const value = dialog.querySelector("input[type=text]").value.trim();
      try { if (value) localStorage.setItem(GOAL_KEY, value); else localStorage.removeItem(GOAL_KEY); } catch (_) {}
      dialog.close("start");
    });
    return dialog;
  }
  function localize() {
    if (!dialog) return;
    const en = lang() === "en";
    const text = en ? {
      title:"Take a moment to settle in", hint:"A tiny plan is enough. You can skip this anytime.",
      goal:"What is one small thing you want to work on?", placeholder:"e.g. read two pages",
      checklist:"If it helps, get ready", phone:"Put my phone away", tabs:"Close extra tabs", water:"Bring some water",
      skip:"Skip", begin:"Start calmly", push:"I need a gentle push", pushTitle:"You can return to your small step.",
      pushBody:"Take one breath, then choose the next tiny action. Pausing is okay too.", pushClose:"Got it"
    } : {
      title:"Πάρε μια στιγμή να ξεκινήσεις ήρεμα", hint:"Ένα μικρό πλάνο αρκεί. Μπορείς πάντα να το παραλείψεις.",
      goal:"Ποιο μικρό πράγμα θέλεις να κάνεις;", placeholder:"π.χ. να διαβάσω δύο σελίδες",
      checklist:"Αν σε βοηθά, ετοιμάσου", phone:"Άφησε το κινητό στην άκρη", tabs:"Κλείσε τις άλλες καρτέλες", water:"Φέρε λίγο νερό",
      skip:"Παράλειψη", begin:"Ξεκίνα ήρεμα", push:"Χρειάζομαι ένα push", pushTitle:"Μπορείς να επιστρέψεις στο μικρό σου βήμα.",
      pushBody:"Πάρε μια ανάσα και διάλεξε την επόμενη μικρή κίνηση. Είναι εντάξει και να κάνεις παύση.", pushClose:"Εντάξει"
    };
    dialog.querySelector(".study-prep__eyebrow").textContent=en?"NEPSIS · START":"NEPSIS · ΕΝΑΡΞΗ";
    dialog.querySelector("h2").textContent=text.title;
    dialog.querySelector(".study-prep__hint").textContent=text.hint;
    dialog.querySelector(".study-prep__goal span").textContent=text.goal;
    dialog.querySelector(".study-prep__goal input").placeholder=text.placeholder;
    dialog.querySelector("legend").textContent=text.checklist;
    const labels=dialog.querySelectorAll("fieldset label span");
    [text.phone,text.tabs,text.water].forEach((v,i)=>labels[i].textContent=v);
    dialog.querySelector(".study-skip").textContent=text.skip;
    dialog.querySelector(".study-begin").textContent=text.begin;
  }
  function beforeStart(state) {
    if (state._studySupportReady) return Promise.resolve(true);
    ensureDialog(); localize();
    try { dialog.querySelector("input[type=text]").value=localStorage.getItem(GOAL_KEY)||""; } catch (_) {}
    return new Promise(resolve => {
      dialog.addEventListener("close", function onClose() {
        dialog.removeEventListener("close",onClose);
        resolve(true);
      });
      dialog.showModal();
      dialog.querySelector("input[type=text]").focus();
    });
  }
  function showPush() {
    const goal=(()=>{try{return localStorage.getItem(GOAL_KEY)||""}catch(_){return ""}})();
    const en=lang()==="en";
    const d=document.createElement("dialog");
    d.className="study-prep study-push";
    d.innerHTML='<form method="dialog"><button class="study-prep__close" aria-label="Close">×</button></form><p class="study-prep__eyebrow">NEPSIS · '+(en?"A GENTLE RESET":"ΜΙΑ ΗΡΕΜΗ ΕΠΑΝΑΦΟΡΑ")+'</p><h2></h2><p class="study-prep__hint"></p><button class="study-begin"></button>';
    d.querySelector("h2").textContent=en?"You can return to your small step.":"Μπορείς να επιστρέψεις στο μικρό σου βήμα.";
    d.querySelector(".study-prep__hint").textContent=goal?(en?"Your intention: ":"Η πρόθεσή σου: ")+goal:(en?"Take one breath, then choose the next tiny action. Pausing is okay too.":"Πάρε μια ανάσα και διάλεξε την επόμενη μικρή κίνηση. Είναι εντάξει και να κάνεις παύση.");
    d.querySelector(".study-begin").textContent=en?"Got it":"Εντάξει";
    d.querySelector(".study-begin").onclick=()=>d.close();
    d.querySelector(".study-prep__close").onclick=()=>d.close();
    document.body.append(d);d.showModal();d.addEventListener("close",()=>d.remove(),{once:true});
  }
  function syncPush() {
    let button=document.querySelector(".study-push-trigger");
    const active=document.body.classList.contains("zen-active");
    if (active && !button) {
      button=document.createElement("button");button.type="button";button.className="study-push-trigger";
      button.addEventListener("click",showPush);document.body.append(button);
    }
    if (button) { button.textContent=lang()==="en"?"I need a gentle push":"Χρειάζομαι ένα push";button.hidden=!active; }
  }
  new MutationObserver(syncPush).observe(document.body,{attributes:true,attributeFilter:["class"]});
  new MutationObserver(syncPush).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  window.NepsisStudySupport={beforeStart};
  syncPush();
})();