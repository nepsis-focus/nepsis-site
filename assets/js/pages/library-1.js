(() => {
 let lang='el',active='all',saved=new Set();
 try{const stored=JSON.parse(localStorage.getItem('nepsis-saved-knowledge')||'[]');if(Array.isArray(stored))saved=new Set(stored.filter(x=>typeof x==='string'));}catch(e){}
 const WHOP_URL='https://whop.com/nepsis-focus';
 const WHOP_EL='Θέλεις το πλήρες εγχειρίδιο και τα εκτυπώσιμα τετράδια εργασίας; Δες τα μαθήματα στο Whop →';
 const WHOP_EN='Want the full handbook and printable workbooks? See the course on Whop →';
 const cards=[...document.querySelectorAll('article.card[data-save-id]')],search=document.getElementById('search'),empty=document.getElementById('empty');
 function updateSaveButton(card,button){const isSaved=saved.has(card.dataset.saveId);button.textContent=isSaved?(lang==='el'?'Αποθηκεύτηκε ★':'Saved ★'):(lang==='el'?'Αποθήκευση ☆':'Save ☆');button.setAttribute('aria-pressed',String(isSaved));button.setAttribute('aria-label',isSaved?(lang==='el'?'Αφαίρεση από τα αποθηκευμένα':'Remove from saved'):(lang==='el'?'Αποθήκευση άρθρου':'Save article'));}
 function attachWhopUpsell(){
  if(document.querySelector('.whop-upsell')||!cards.length)return;
  const banner=document.createElement('div');
  banner.className='whop-upsell';
  const link=document.createElement('a');
  link.href=WHOP_URL;
  link.target='_blank';
  link.rel='noopener noreferrer';
  link.dataset.el=WHOP_EL;
  link.dataset.en=WHOP_EN;
  link.dataset.whopUpsell='library';
  link.textContent=lang==='en'?WHOP_EN:WHOP_EL;
  banner.appendChild(link);
  cards[0].parentNode.insertAdjacentElement('afterend',banner);
 }
 // StaticPage re-renders <main> from serialized markup and re-runs this
 // script; drop serialized save buttons/upsell so exactly one live copy remains.
 document.querySelectorAll('.save-article,.whop-upsell').forEach(el=>el.remove());
 cards.forEach(card=>{const button=document.createElement('button');button.type='button';button.className='save-article';button.addEventListener('click',()=>{const id=card.dataset.saveId;if(saved.has(id))saved.delete(id);else{saved.add(id);if(window.nepsisAnalytics)window.nepsisAnalytics.track('library_saved',{item_id:id});}try{localStorage.setItem('nepsis-saved-knowledge',JSON.stringify([...saved]));}catch(e){}updateSaveButton(card,button);filter();});card.querySelector('.meta').append(button);updateSaveButton(card,button);});
 attachWhopUpsell();
 // Article folder (2026-12-15): v11.js inserted this before the React
 // StaticPage re-render replaced <main>, so the folder vanished and the
 // grid stayed display:none with no way to open it. This script re-runs
 // after that re-render, so it owns the folder and its tap handler.
 const cardsGrid=document.getElementById('cards');
 let folder=document.querySelector('.v11-folder');
 function openCards(){if(cardsGrid)cardsGrid.classList.add('v11-open');if(folder)folder.setAttribute('aria-expanded','true');}
 if(cardsGrid&&!folder){
  folder=document.createElement('button');
  folder.type='button';folder.className='v11-folder';
  folder.setAttribute('aria-expanded','false');folder.setAttribute('aria-controls','cards');
  folder.innerHTML='<span class="tab" data-el="Τα άρθρα μου" data-en="My articles">Τα άρθρα μου</span>'+
   '<h2 data-el="Ένας φάκελος, όλα μέσα" data-en="One folder, everything inside">Ένας φάκελος, όλα μέσα</h2>'+
   '<p data-el="Συγκέντρωση · Συνήθειες · Εξετάσεις — πάτα για να ανοίξει." data-en="Focus · Habits · Exams — tap to open.">Συγκέντρωση · Συνήθειες · Εξετάσεις — πάτα για να ανοίξει.</p>';
  cardsGrid.parentNode.insertBefore(folder,cardsGrid);
 }
 // A serialized folder survives the re-render without its listener, so
 // bind on every run; the expando property (never serialized) prevents
 // double-binding when the same element persists.
 if(folder&&!folder.__nepsisFolderBound){
  folder.__nepsisFolderBound=true;
  folder.addEventListener('click',()=>{const open=cardsGrid.classList.toggle('v11-open');folder.setAttribute('aria-expanded',String(open));});
 }
 if(cardsGrid&&location.hash==='#cards')openCards();
 function filter(){const q=search.value.trim().toLocaleLowerCase();let visible=0;cards.forEach(card=>{const okCat=active==='all'||(active==='saved'?saved.has(card.dataset.saveId):card.dataset.category===active);const searchable=card.dataset.search+' '+[...card.querySelectorAll('h2,p,.try,.source')].map(el=>el.textContent).join(' ');const okText=!q||searchable.toLocaleLowerCase().includes(q);card.hidden=!(okCat&&okText);if(!card.hidden)visible++;});empty.hidden=visible!==0;}
 document.querySelectorAll('[data-filter]').forEach(btn=>btn.addEventListener('click',()=>{openCards();active=btn.dataset.filter;document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('active',b===btn));filter();}));
 search.addEventListener('input',()=>{if(search.value.trim())openCards();filter();});search.addEventListener('change',()=>{if(window.nepsisAnalytics&&search.value.trim())window.nepsisAnalytics.track('library_searched',{section:'knowledge_library'});});
 function setLang(next){lang=next;document.documentElement.lang=next;document.querySelectorAll('[data-el][data-en]').forEach(el=>{el.innerHTML=el.dataset[next];});search.placeholder=search.dataset['placeholder'+(next==='el'?'El':'En')];document.querySelectorAll('[data-lang]').forEach(b=>b.classList.toggle('active',b.dataset.lang===next));cards.forEach(card=>{const button=card.querySelector('.save-article');if(button)updateSaveButton(card,button);});filter();}
 document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>setLang(b.dataset.lang)));
 try{if(localStorage.getItem('nepsis-lang')==='en')setLang('en');}catch(e){}
 const suggestedId=new URLSearchParams(location.search).get('item');
 if(suggestedId&&/^article-(?:[1-9]|1[0-3])$/.test(suggestedId)){
  const suggested=cards.find(card=>card.dataset.saveId===suggestedId);
  if(suggested){openCards();suggested.classList.add('coach-library-highlight');setTimeout(()=>suggested.scrollIntoView({behavior:'smooth',block:'center'}),120);}
 }
 // Language switch reloads the page with ?lang= (i18n.js). Carry the open
 // folder, active filter and search across that reload (2026-12-15 QA: the
 // folder closed and the filter went back to «Όλα»). Saved on pagehide,
 // restored only on a ?lang= load of the same page within a few seconds.
 const CARRY_KEY='nepsis-library-carry';
 window.addEventListener('pagehide',()=>{try{sessionStorage.setItem(CARRY_KEY,JSON.stringify({path:location.pathname,open:!!(cardsGrid&&cardsGrid.classList.contains('v11-open')),active:active,q:search.value||'',at:Date.now()}));}catch(e){}});
 try{
  const carry=JSON.parse(sessionStorage.getItem(CARRY_KEY)||'null');
  if(carry&&new URLSearchParams(location.search).has('lang')&&carry.path===location.pathname&&Date.now()-carry.at<15000){
   const btn=typeof carry.active==='string'?[...document.querySelectorAll('[data-filter]')].find(b=>b.dataset.filter===carry.active):null;
   if(btn){active=carry.active;document.querySelectorAll('[data-filter]').forEach(b=>b.classList.toggle('active',b===btn));}
   if(typeof carry.q==='string'&&carry.q)search.value=carry.q.slice(0,200);
   if(carry.open)openCards();
  }
 }catch(e){}
 filter();
})();
