(()=>{
const STORE="nepsis-diary-encrypted-v1",DRAFT_STORE="nepsis-diary-draft-encrypted-v1";let lang="el",key=null,entries=[],editing=null,lockTimer=null,draftTimer=null,draftRevision=0,draftSaveChain=Promise.resolve();const LOCK_AFTER=5*60*1000;
const $=id=>document.getElementById(id),today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const enc=new TextEncoder(),dec=new TextDecoder();
function b64(buf){let s="";new Uint8Array(buf).forEach(x=>s+=String.fromCharCode(x));return btoa(s)}
function un64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
async function derive(pass,salt){const material=await crypto.subtle.importKey("raw",enc.encode(pass),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:250000,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function seal(data,k,salt){const iv=crypto.getRandomValues(new Uint8Array(12)),plain=enc.encode(JSON.stringify(data)),cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},k,plain);return{version:1,salt:b64(salt),iv:b64(iv),ciphertext:b64(cipher),updatedAt:new Date().toISOString()}}
function validEntries(list){return Array.isArray(list)&&list.every(e=>e&&typeof e.id==="string"&&typeof e.date==="string"&&typeof e.title==="string"&&typeof e.body==="string"&&typeof e.updatedAt==="string")}
async function openEncrypted(box,k){const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(box.iv)},k,un64(box.ciphertext));return JSON.parse(dec.decode(plain))}
async function openBox(box,k){const parsed=await openEncrypted(box,k);if(!validEntries(parsed))throw new Error("Invalid diary data");return parsed}
async function openDraft(box,k){if(!box||box.version!==1||!box.iv||!box.ciphertext)throw new Error("Invalid draft");const draft=await openEncrypted(box,k);if(!draft||typeof draft.date!=="string"||typeof draft.title!=="string"||typeof draft.body!=="string")throw new Error("Invalid draft");return draft}
function record(){try{return JSON.parse(localStorage.getItem(STORE)||"null")}catch(e){return null}}
function show(which){$("setupPanel").hidden=which!=="setup";$("unlockPanel").hidden=which!=="unlock";$("diaryApp").hidden=which!=="app"}
function clearPlaintext(){entries=[];editing=null;try{$("entryForm").reset();$("searchEntries").value="";$("entriesList").replaceChildren();$("entryCount").textContent="0"}catch(e){}}
function lockDiary(message){if(lockTimer){clearTimeout(lockTimer);lockTimer=null}if(key)flushDraftSave();key=null;clearPlaintext();show(record()?"unlock":"setup");if(message)$("unlockMessage").textContent=message}
function armAutoLock(){if(lockTimer)clearTimeout(lockTimer);if(!key)return;lockTimer=setTimeout(()=>lockDiary(lang==="el"?"Το ημερολόγιο κλειδώθηκε μετά από 5 λεπτά αδράνειας.":"Diary locked after 5 minutes of inactivity."),LOCK_AFTER)}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function render(){const q=$("searchEntries").value.trim().toLocaleLowerCase();const filtered=[...entries].sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt.localeCompare(a.updatedAt)).filter(e=>(e.title+" "+e.body+" "+e.date).toLocaleLowerCase().includes(q));$("entryCount").textContent=entries.length+(lang==="el"?" καταχωρίσεις":" entries");const list=$("entriesList");list.innerHTML="";if(!filtered.length){const e=document.createElement("p");e.className="empty";e.textContent=entries.length?(lang==="el"?"Δεν βρέθηκαν καταχωρίσεις.":"No entries found."):(lang==="el"?"Οι σκέψεις σου θα εμφανιστούν εδώ.":"Your thoughts will appear here.");list.appendChild(e);return}filtered.forEach(e=>{const card=document.createElement("article");card.className="entry";card.innerHTML="<h3>"+escapeHTML(e.title|| (lang==="el"?"Χωρίς τίτλο":"Untitled"))+"</h3><time>"+new Date(e.date+"T12:00:00").toLocaleDateString(lang==="el"?"el-GR":"en-GB",{day:"numeric",month:"long",year:"numeric"})+"</time><p>"+escapeHTML(e.body)+"</p>";const actions=document.createElement("div");actions.className="entry-actions";const edit=document.createElement("button");edit.textContent=lang==="el"?"Επεξεργασία":"Edit";edit.addEventListener("click",()=>beginEdit(e.id));const del=document.createElement("button");del.textContent=lang==="el"?"Διαγραφή":"Delete";del.addEventListener("click",()=>removeEntry(e.id));actions.append(edit,del);card.append(actions);list.append(card)})}
async function persist(){const old=record();const salt=old?un64(old.salt):crypto.getRandomValues(new Uint8Array(16));const box=await seal(entries,key,salt);localStorage.setItem(STORE,JSON.stringify(box))}
function notifyParentDiaryReady(){try{if(window.opener&&!window.opener.closed)window.opener.postMessage({type:"nepsis-diary-ready"},window.location.origin)}catch(e){}}
const processedFocusRequests=new Set();
window.addEventListener("message",async event=>{
  if(event.origin!==window.location.origin||event.source!==window.opener||!event.data||event.data.type!=="nepsis-focus-entry")return;
  const requestId=typeof event.data.requestId==="string"?event.data.requestId:"";
  const data=event.data.payload;
  if(!key||!requestId||processedFocusRequests.has(requestId)||!data||typeof data.timestamp!=="string"||!Number.isFinite(Date.parse(data.timestamp))||!Number.isInteger(data.durationMinutes)||data.durationMinutes<1||data.durationMinutes>180||typeof data.intention!=="string"||typeof data.reflection!=="string"||data.intention.length>200||data.reflection.length>1200){
    try{event.source.postMessage({type:"nepsis-diary-save-error",requestId},event.origin)}catch(e){}
    return;
  }
  processedFocusRequests.add(requestId);
  const timestamp=new Date(data.timestamp),date=timestamp.getFullYear()+"-"+String(timestamp.getMonth()+1).padStart(2,"0")+"-"+String(timestamp.getDate()).padStart(2,"0");
  const isEl=lang==="el",minutes=data.durationMinutes;
  const title=isEl?"Συνεδρία εστίασης · "+minutes+" λεπτά":"Focus session · "+minutes+" min";
  const body=[
    (isEl?"Ημερομηνία και ώρα: ":"Date and time: ")+timestamp.toLocaleString(isEl?"el-GR":"en-GB"),
    (isEl?"Διάρκεια: ":"Duration: ")+minutes+(isEl?" λεπτά":" minutes"),
    (isEl?"Κύριος στόχος: ":"Main focus: ")+(data.intention.trim()||(isEl?"Δεν ορίστηκε":"Not specified")),
    (isEl?"Ανασκόπηση: ":"Reflection: ")+(data.reflection.trim()||(isEl?"Δεν προστέθηκε":"Not added"))
  ].join("\n");
  const entry={id:(crypto.randomUUID&&crypto.randomUUID())||("focus-"+Date.now()+"-"+Math.random().toString(36).slice(2)),date,title,body,updatedAt:new Date().toISOString(),kind:"focus-session",timestamp:data.timestamp,completedAt:typeof data.completedAt==="string"&&Number.isFinite(Date.parse(data.completedAt))?data.completedAt:data.timestamp,durationMinutes:minutes,intention:data.intention.trim(),reflection:data.reflection.trim()};
  const previous=entries;
  entries=entries.concat(entry);
  try{
    await persist();
  }catch(error){
    entries=previous;
    try{event.source.postMessage({type:"nepsis-diary-save-error",requestId},event.origin)}catch(e){}
    return;
  }
  render();
  armAutoLock();
  const message=$("entryMessage");
  if(message)message.textContent=isEl?"Η συνεδρία εστίασης προστέθηκε στο ημερολόγιο.":"Focus session added to your diary.";
  try{event.source.postMessage({type:"nepsis-diary-saved",requestId,entryId:entry.id},event.origin)}catch(e){}
});
function currentDraft(){return{id:editing,date:$("entryDate").value||today(),title:$("entryTitle").value,body:$("entryBody").value}}
function dropDraft(){draftRevision++;if(draftTimer){clearTimeout(draftTimer);draftTimer=null}try{localStorage.removeItem(DRAFT_STORE)}catch(e){}}
async function writeDraftSnapshot(draft,draftKey,revision){if(!draftKey||revision!==draftRevision)return;try{if(!draft.title&&!draft.body&&!draft.id){localStorage.removeItem(DRAFT_STORE);return}const old=record();if(!old||!old.salt)return;const box=await seal(draft,draftKey,un64(old.salt));if(revision!==draftRevision)return;localStorage.setItem(DRAFT_STORE,JSON.stringify(box))}catch(e){}}
function queueDraftSave(){if(!key)return;if(draftTimer)clearTimeout(draftTimer);const revision=++draftRevision,draft=currentDraft(),draftKey=key;draftTimer=setTimeout(()=>{draftTimer=null;draftSaveChain=draftSaveChain.then(()=>writeDraftSnapshot(draft,draftKey,revision),()=>writeDraftSnapshot(draft,draftKey,revision))},250)}
function flushDraftSave(){if(draftTimer){clearTimeout(draftTimer);draftTimer=null}const revision=++draftRevision,draft=currentDraft(),draftKey=key;draftSaveChain=draftSaveChain.then(()=>writeDraftSnapshot(draft,draftKey,revision),()=>writeDraftSnapshot(draft,draftKey,revision));return draftSaveChain}
async function restoreDraft(activeKey){try{const raw=localStorage.getItem(DRAFT_STORE);if(!raw){resetEditor();return}const draft=await openDraft(JSON.parse(raw),activeKey);if(draft.id&&!entries.some(e=>e.id===draft.id))draft.id=null;editing=draft.id||null;$("entryDate").value=draft.date||today();$("entryTitle").value=draft.title;$("entryBody").value=draft.body;$("editorHeading").textContent=editing?(lang==="el"?"Επεξεργασία καταχώρισης":"Edit entry"):(lang==="el"?"Μια νέα καταχώριση":"A new entry");$("cancelEdit").hidden=!editing}catch(e){try{localStorage.removeItem(DRAFT_STORE)}catch(err){}resetEditor()}}
function resetEditor(){dropDraft();editing=null;$("entryForm").reset();$("entryDate").value=today();$("editorHeading").textContent=lang==="el"?"Μια νέα καταχώριση":"A new entry";$("cancelEdit").hidden=true;$("entryMessage").textContent=""}
function beginEdit(id){const e=entries.find(x=>x.id===id);if(!e)return;editing=id;$("entryDate").value=e.date;$("entryTitle").value=e.title;$("entryBody").value=e.body;queueDraftSave();$("editorHeading").textContent=lang==="el"?"Επεξεργασία καταχώρισης":"Edit entry";$("cancelEdit").hidden=false;window.scrollTo({top:0,behavior:"smooth"})}
async function removeEntry(id){if(!confirm(lang==="el"?"Να διαγραφεί οριστικά αυτή η καταχώριση;":"Permanently delete this entry?"))return;entries=entries.filter(x=>x.id!==id);await persist();if(editing===id)resetEditor();render()}
$("setupForm").addEventListener("submit",async e=>{e.preventDefault();const a=$("newPass").value,b=$("confirmPass").value;if(a.length<10){$("setupMessage").textContent=lang==="el"?"Χρειάζονται τουλάχιστον 10 χαρακτήρες.":"Use at least 10 characters.";return}if(a!==b){$("setupMessage").textContent=lang==="el"?"Οι φράσεις δεν ταιριάζουν.":"Passphrases do not match.";return}try{const salt=crypto.getRandomValues(new Uint8Array(16));key=await derive(a,salt);entries=[];const box=await seal(entries,key,salt);localStorage.setItem(STORE,JSON.stringify(box));try{localStorage.removeItem(DRAFT_STORE)}catch(e){}$("newPass").value="";$("confirmPass").value="";show("app");resetEditor();render();armAutoLock();notifyParentDiaryReady()}catch(err){$("setupMessage").textContent=lang==="el"?"Δεν ήταν δυνατή η δημιουργία. Άνοιξε τη σελίδα μέσω HTTPS σε σύγχρονο πρόγραμμα περιήγησης.":"Could not create the diary. Open this page over HTTPS in a modern browser."}});
$("unlockForm").addEventListener("submit",async e=>{e.preventDefault();const pass=$("unlockPass").value,box=record();try{if(!box||box.version!==1)throw new Error("Missing diary");key=await derive(pass,un64(box.salt));entries=await openBox(box,key);$("unlockPass").value="";show("app");await restoreDraft(key);render();armAutoLock();notifyParentDiaryReady()}catch(err){key=null;entries=[];$("unlockPass").value="";$("unlockMessage").textContent=lang==="el"?"Η φράση δεν είναι σωστή ή το backup δεν είναι έγκυρο.":"Incorrect passphrase or invalid backup."}});
$("entryForm").addEventListener("input",queueDraftSave);$("entryForm").addEventListener("change",queueDraftSave);
$("entryForm").addEventListener("submit",async e=>{e.preventDefault();if(!key)return;const body=$("entryBody").value.trim();if(!body){$("entryMessage").textContent=lang==="el"?"Γράψε πρώτα το κείμενό σου.":"Write something first.";return}const now=new Date().toISOString(),entry={id:editing||((crypto.randomUUID&&crypto.randomUUID())||String(Date.now())),date:$("entryDate").value||today(),title:$("entryTitle").value.trim().slice(0,90),body,updatedAt:now};if(editing)entries=entries.map(x=>x.id===editing?entry:x);else entries.push(entry);try{await persist();resetEditor();render()}catch(err){$("entryMessage").textContent=lang==="el"?"Δεν αποθηκεύτηκε. Έλεγξε τον διαθέσιμο χώρο της συσκευής.":"Could not save. Check available device storage."}});
$("cancelEdit").addEventListener("click",resetEditor);$("searchEntries").addEventListener("input",render);
$("exportBackup").addEventListener("click",()=>{const box=record();if(!box)return;const blob=new Blob([JSON.stringify(box,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="nepsis-diary-encrypted-backup.json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$("backupMessage").textContent=lang==="el"?"Το κρυπτογραφημένο αντίγραφο εξήχθη.":"Encrypted backup exported."});
async function importBackupFile(e){const file=e.target.files&&e.target.files[0];if(!file)return;try{const box=JSON.parse(await file.text());if(box.version!==1||!box.salt||!box.iv||!box.ciphertext)throw new Error("Invalid");const pass=await window.NepsisDialogs.text({title:lang==="el"?"Φράση πρόσβασης backup":"Backup passphrase",type:"password",submit:lang==="el"?"Συνέχεια":"Continue",cancel:lang==="el"?"Άκυρο":"Cancel"});if(pass===null)return;const importedKey=await derive(pass,un64(box.salt)),data=await openBox(box,importedKey);if(record()&&!confirm(lang==="el"?"Το backup θα αντικαταστήσει το κρυπτογραφημένο ημερολόγιο σε αυτή τη συσκευή. Συνέχεια;":"This backup will replace the encrypted diary on this device. Continue?"))return;localStorage.setItem(STORE,JSON.stringify(box));key=importedKey;entries=data;show("app");resetEditor();render();notifyParentDiaryReady();$("backupMessage").textContent=lang==="el"?"Το backup εισήχθη με επιτυχία.":"Backup imported successfully."}catch(err){$("backupMessage").textContent=lang==="el"?"Δεν ήταν δυνατή η εισαγωγή. Έλεγξε το αρχείο και τη φράση πρόσβασης.":"Could not import. Check the file and passphrase."}finally{e.target.value=""}}
$("importBackup").addEventListener("change",importBackupFile);
$("lockDiary").addEventListener("click",()=>lockDiary(lang==="el"?"Το ημερολόγιο κλειδώθηκε.":"Diary locked."));
["pointerdown","keydown","input","touchstart"].forEach(type=>document.addEventListener(type,()=>{if(key)armAutoLock()},{passive:true}));
document.addEventListener("visibilitychange",()=>{if(document.hidden&&key)lockDiary(lang==="el"?"Το ημερολόγιο κλειδώθηκε επειδή έφυγες από τη σελίδα.":"Diary locked because you left the page.")});
window.addEventListener("pagehide",()=>{if(key)lockDiary(lang==="el"?"Το ημερολόγιο κλειδώθηκε.":"Diary locked.")});
function setLang(next){lang=next;document.documentElement.lang=next;document.querySelectorAll("[data-el][data-en]").forEach(el=>el.innerHTML=el.getAttribute(next==="el"?"data-el":"data-en"));document.querySelectorAll("[data-placeholder-el][data-placeholder-en]").forEach(el=>el.placeholder=el.getAttribute(next==="el"?"data-placeholder-el":"data-placeholder-en"));document.querySelectorAll("[data-lang]").forEach(b=>b.classList.toggle("active",b.dataset.lang===next));if(key)render();if(editing)$("editorHeading").textContent=lang==="el"?"Επεξεργασία καταχώρισης":"Edit entry"}
document.querySelectorAll("[data-lang]").forEach(b=>b.addEventListener("click",()=>setLang(b.dataset.lang)));

/* Daily function design 2026-12-16: show/hide passphrase + "I already have
   a diary" import on the setup panel, same style as the rest of the site. */
const EYE_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.9 4.6A9.8 9.8 0 0 1 12 4c6.5 0 10 8 10 8a17.6 17.6 0 0 1-3.2 3.9M6.6 6.9C3.6 8.6 2 12 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="m3 3 18 18"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
const passToggles=[];
function passToggleLabel(btn,input){
  const shown=input.type==="text";
  btn.innerHTML=(shown?EYE_OFF_SVG:EYE_SVG)+"<span>"+(shown?(lang==="el"?"Απόκρυψη":"Hide"):(lang==="el"?"Εμφάνιση":"Show"))+"</span>";
  btn.setAttribute("aria-pressed",shown?"true":"false");
  btn.setAttribute("aria-label",shown?(lang==="el"?"Απόκρυψη φράσης πρόσβασης":"Hide passphrase"):(lang==="el"?"Εμφάνιση φράσης πρόσβασης":"Show passphrase"));
}
["newPass","confirmPass","unlockPass"].forEach(id=>{
  const input=$(id);if(!input||input.closest(".pass-wrap"))return;
  const wrap=document.createElement("div");wrap.className="pass-wrap";
  input.parentNode.insertBefore(wrap,input);wrap.appendChild(input);
  const btn=document.createElement("button");btn.type="button";btn.className="pass-toggle";btn.dataset.passToggle=id;
  passToggleLabel(btn,input);
  btn.addEventListener("click",()=>{input.type=input.type==="password"?"text":"password";passToggleLabel(btn,input);input.focus()});
  wrap.appendChild(btn);passToggles.push({btn,input});
});
const setupForm=$("setupForm");
if(setupForm&&!$("haveDiary")){
  const box=document.createElement("div");box.className="have-diary";box.id="haveDiary";
  const text=document.createElement("p");text.id="haveDiaryText";
  const label=document.createElement("label");label.htmlFor="importBackupSetup";label.id="haveDiaryLabel";
  const file=document.createElement("input");file.type="file";file.id="importBackupSetup";file.accept="application/json,.json";
  file.addEventListener("change",importBackupFile);
  box.append(text,label,file);setupForm.after(box);
}
function refreshDiaryExtras(){
  passToggles.forEach(({btn,input})=>passToggleLabel(btn,input));
  const text=$("haveDiaryText"),label=$("haveDiaryLabel");
  if(text)text.textContent=lang==="el"?"Έχεις ήδη ημερολόγιο σε άλλη συσκευή; Εισήγαγε το κρυπτογραφημένο αντίγραφο ασφαλείας σου.":"Already have a diary on another device? Import your encrypted backup.";
  if(label)label.textContent=lang==="el"?"Εισαγωγή αντιγράφου":"Import backup";
}
refreshDiaryExtras();
document.querySelectorAll("[data-lang]").forEach(b=>b.addEventListener("click",()=>setTimeout(refreshDiaryExtras,0)));
if(!window.crypto||!crypto.subtle){show("setup");$("setupMessage").textContent=lang==="el"?"Η κρυπτογράφηση δεν υποστηρίζεται σε αυτό το πρόγραμμα περιήγησης.":"Encryption is not supported in this browser."}else show(record()?"unlock":"setup");
})();