// v153: inglese per i dipendenti, testi rimasti in italiano trovati con il telefono vero il 19/12/2026:
// "Prossimo turno", le spiegazioni "i" (si vede il testo di data-tip), "14 h fa" da solo, "Notifiche · 2 da leggere",
// "Tutto l'hotel", "40h/5gg"; e "14 h fa" che diventava "14 h Aug" ("ago" letto come agosto).
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x??'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,errs}=await boot({role:'emp'});const doc=w.document;await wait(300);
w.eval("D.me.lang='en'");await w.eval("caricaLingua('en')");
// traduce un pezzo di pagina come fa l'app dopo ogni render
const tr=html=>{const el=doc.createElement('div');el.innerHTML=html;doc.querySelector('#app main').appendChild(el);w.traduci(el);const out=el.textContent.replace(/\s+/g,' ').trim();return {el,out}};

console.log('Tempi ("fa")');
for(const [it,en] of [['· 14 h fa','· 14 h ago'],['14 h fa','14 h ago'],['adesso','just now'],['· 5 min fa','· 5 min ago'],['3 g fa','3 d ago'],
  ['3 g fa · Ho la febbre, domani non vengo','3 d ago · Ho la febbre, domani non vengo'],
  ['2 gg · 14 h fa','2 d · 14 h ago'],['Versione 3 · 2 h fa. Conferma di averli visti.','Version 3 · 2 h ago. Please confirm you have seen it.'],
  ['Malattia · 2 h fa','Sick leave · 2 h ago'],['Scambio diretto · adesso','Direct swap · just now'],['· tua nota, 5 min fa','· your note, 5 min ago']])
  {const {out}=tr(`<small>${it}</small>`);ok(`"${it}" → "${en}"`,out===en,out)}
ok('una data di agosto resta agosto: "Ven 14 ago · Mattina" → "Fri 14 Aug · Morning"',tr('<b>Ven 14 ago · Mattina</b>').out==='Fri 14 Aug · Morning',tr('<b>Ven 14 ago · Mattina</b>').out);

console.log('Notifiche, chat, contratto');
ok('"Notifiche · 2 da leggere" → "Notifications · 2 unread"',tr('<h4>Notifiche · <span>2 da leggere</span></h4>').out==='Notifications · 2 unread',tr('<h4>Notifiche · <span>2 da leggere</span></h4>').out);
{const {el}=tr('<i class="nd" aria-label="da leggere"></i><i class="nd" aria-label="letta"></i>');const a=[...el.querySelectorAll('i')].map(i=>i.getAttribute('aria-label'));
 ok('pallino della campanella: "unread" / "read"',a[0]==='unread'&&a[1]==='read',a)}
ok('"Tutto l\'hotel" → "Whole hotel"',tr("<b>Tutto l'hotel</b>").out==='Whole hotel',tr("<b>Tutto l'hotel</b>").out);
ok('"Prossimo turno" → "Next shift"',tr('<small>Prossimo turno</small>').out==='Next shift',tr('<small>Prossimo turno</small>').out);
ok('"Il mio prossimo turno" → "My next shift"',tr('<h4>Il mio prossimo turno</h4>').out==='My next shift',tr('<h4>Il mio prossimo turno</h4>').out);
{const s='Full time 40h/5gg · maturate 26 di 26 gg, usate 0',e='Full time 40h/5d · accrued 26 of 26 days, used 0';ok(`"${s}" → "${e}"`,tr(`<div>${s}</div>`).out===e,tr(`<div>${s}</div>`).out)}

console.log('Spiegazioni "i"');
{const it="Per una visita, un esame o un impegno: scegli il giorno e le ore. Il resto del giorno puoi lavorare. Non conta nel limite dei 'non posso'. Utile anche a chi fa le notti: con il riposo niente notte prima e niente mattina dopo.";
 const en=w.eval('EN')[it];const {el}=tr(`<span class="tipi" data-tip="${it.replace(/"/g,'&quot;')}">i</span>`);const t=el.querySelector('.tipi');
 ok('la frase c\'è nel dizionario inglese',!!en);
 ok('testo della "i" in inglese',t.dataset.tip===en,t.dataset.tip.slice(0,60));
 t.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));await wait(30);const box=doc.querySelector('.tipbox');
 ok('toccando la "i" il riquadro è in inglese',!!box&&box.textContent===en,box&&box.textContent.slice(0,60));
 await wait(30);ok('anche il testo al passaggio del mouse (title) è in inglese',t.title===en,t.title.slice(0,60))}

// Value: protects=quello che scrivono le persone resta com'è, anche quando è uguale a una frase dell'app; fails_when=si toglie data-notr da chat,
//   consegne, annunci e note, o si torna a tradurre i nomi; why_new=le altre prove traducono solo testi dell'app; seam=finto server; no_claim=il traduttore del browser
console.log('Parole delle persone');
{w.eval(`window.__MS=[{id:'x1',member_id:'m2',mine:false,text:'Va bene',created_at:new Date().toISOString(),deleted:false},{id:'x2',member_id:'m3',mine:false,text:'',created_at:new Date().toISOString(),deleted:true}];
  const _c=api;api=async(a,p={})=>{if(!a.startsWith('chat_'))return _c(a,p);
   if(a==='chat_list')return{days:90,info_ack:true,threads:[{id:'th',kind:'hotel',title:'Tutto l\\'hotel',unread:0,last:{text:'Va bene',at:new Date().toISOString(),member_id:'m2'}}]};
   if(a==='chat_messages')return{thread_id:'th',kind:'hotel',muted:false,days:90,messages:window.__MS};return{ok:true}};
  localStorage.setItem('turnario:chatinfo:'+D.me.id,'1');window.__CH.started=false;window.__CH.list=null;ui.tab='chat';render()`);await wait(250);
 const row=doc.querySelector('#app [data-act="chatopen"]');if(row){row.click();await wait(250)}
 const box=()=>(doc.getElementById('chat-msgs')||{}).textContent||'';
 ok('chat: il messaggio di un collega resta "Va bene"',/Va bene/.test(box())&&!/All right|Fine\b|OK, /.test(box()),box().slice(0,200));
 ok('chat: la scritta dell\'app "Messaggio cancellato" è in inglese',/Message deleted/.test(box())&&!/Messaggio cancellato/.test(box()),box().slice(0,200));
 w.eval('window.__chatTick()');await wait(150);ok('… e resta così dopo l\'aggiornamento automatico',/Va bene/.test(box())&&/Message deleted/.test(box()),box().slice(0,200));
 w.eval("window.__MS=[];window.__chatTick()");await wait(150);ok('chat vuota: "No messages yet. Write the first one!"',/No messages yet\. Write the first one!/.test(box()),box());
 ok('una nota segnata come testo di una persona non si traduce, il resto sì',tr('<b>Riposo</b> <small data-notr>Riposo</small>').out.replace(/^\S+( \S+)? /,'')==='Riposo'&&!/^Riposo/.test(tr('<b>Riposo</b> <small data-notr>Riposo</small>').out),tr('<b>Riposo</b> <small data-notr>Riposo</small>').out);
 ok('una casella con il testo di una persona non cambia (altrimenti si salverebbe tradotta)',tr('<textarea>Riposo</textarea>').out==='Riposo',tr('<textarea>Riposo</textarea>').out);
 w.eval("D.members[2].name='Immacolata Prova';D={...D};ui.tab='dashboard';render()");
 ok('il nome di una collega uguale a una festa resta un nome',tr('<b>Immacolata</b>').out==='Immacolata',tr('<b>Immacolata</b>').out)}

// Value: protects=chi usa l'app in inglese non trova più italiano nella chat, nell'avviso "Notifiche spente" e nella pagina del mese;
//   fails_when=si toglie una voce o una regola, o i pezzi aggiunti dopo il disegno non passano più dal traduttore;
//   why_new=trovato sul telefono vero il 22/12/2026: la chat non era mai stata aperta in inglese; seam=finto server; no_claim=i messaggi scritti dal server
console.log('Chat, avviso delle notifiche e pagina del mese');
{const oggi=new w.Date(),ieri=new w.Date(w.Date.now()-3*86400e3);w.__MS2=[{id:'y1',member_id:'m2',mine:false,text:'Ci vediamo a Dicembre',created_at:ieri.toISOString(),deleted:false},{id:'y2',member_id:'m1',mine:true,text:'Va bene',created_at:oggi.toISOString(),deleted:false},
   {id:'y3',member_id:'uscito',mine:false,text:'Riposo',created_at:oggi.toISOString(),deleted:false}];
 w.eval("window.__MS=window.__MS2;window.__CH.list.threads=[['th','hotel','m1','Va bene'],['t2','dm','m2','Ci vediamo a Dicembre'],['t3','dm','m3',''],['t4','dm','m4','🎤']].map(([id,kind,who,text],i)=>({id,kind,title:kind==='hotel'?\"Tutto l'hotel\":undefined,other_id:kind==='dm'?who:undefined,unread:0,muted:i===0,last:{text,deleted:i===2,at:new Date().toISOString(),member_id:who}}));window.__CH.open=null;window.__CH.at=Date.now();ui.tab='chat';render()");await wait(120);
 const main=()=>doc.querySelector('#app main'),flat=e=>(e?e.textContent:'').replace(/\s+/g,' ').trim();
 const italiano=e=>{const L=[],tw=doc.createTreeWalker(e,w.NodeFilter.SHOW_TEXT);let n;while((n=tw.nextNode()))if(!n.parentElement.closest('[data-notr]')&&/notifiche|scrivi|messaggi|silenzi|fino a|sparisce|\btu\b|vocal|registr|alleg|segnala|cancell|motivo|direzione|collega|annulla|chiudi|cerca|togli/i.test(n.nodeValue))L.push(n.nodeValue.trim());
  e.querySelectorAll('[title],[aria-label],[placeholder]').forEach(x=>{for(const a of['title','aria-label','placeholder']){const v=x.getAttribute(a);if(v&&/notifiche|scrivi|messaggio|opzioni|alleg|registra|cerca|chiudi|es\. /i.test(v))L.push(a+'='+v)}});return L};
 const righe=[...doc.querySelectorAll('#app .chat-row small')].map(flat);
 ok('elenco delle chat: "You:", messaggio cancellato e vocale in inglese, le parole dei colleghi no',righe[0]==='You: Va bene'&&/: Ci vediamo a Dicembre$/.test(righe[1])&&/: message deleted$/.test(righe[2])&&/: 🎤 Voice message$/.test(righe[3]),righe);
 ok('elenco delle chat: niente italiano',!italiano(main()).length,italiano(main()));
 doc.querySelector('#app [data-act="chatopen"][data-v="th"]').click();await wait(200);
 const testa=[...doc.querySelectorAll('#chat-msgs .cm small')].map(flat);
 ok('conversazione: "You · 18:42", la data "21 Dec 14:05" e "Former colleague"',/^You · \d\d:\d\d$/.test(testa[1])&&/ · \d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d\d:\d\d$/.test(testa[0])&&/^Former colleague · /.test(testa[2]),testa);
 ok('conversazione: niente italiano, anche in pulsanti e casella',!italiano(main()).length,italiano(main()));
 ok('… e i messaggi restano come scritti',['Ci vediamo a Dicembre','Va bene','Riposo'].every((t,i)=>flat(doc.querySelectorAll('#chat-msgs .cb')[i])===t),flat(doc.getElementById('chat-msgs')));
 {const scritta=()=>flat(doc.querySelector('#app [data-act="chatmute"]')),giusta=()=>w.eval('window.__CH.muted')?'🔕 Muted':'🔔 Notifications',S=[scritta(),giusta()];
  doc.querySelector('#app [data-act="chatmute"]').click();await wait(120);S.push(scritta(),giusta());w.eval('window.__chatTick()');await wait(120);S.push(scritta(),giusta());
  ok('"Silenziata" e "Notifiche" in inglese, sempre con lo stato giusto e anche senza ridisegnare la pagina',S[0]===S[1]&&S[2]===S[3]&&S[4]===S[5]&&S[0]!==S[2],S)}
 for(const [id,re] of [['y1',/^✕?Report to management/],['y2',/^✕?Your message/]]){doc.querySelector('#app [data-act="chatmsg"][data-v="'+id+'"]').click();await wait(60);const b=doc.querySelector('#modal .box');ok('finestra "'+(id==='y1'?'Segnala':'Il tuo messaggio')+'" in inglese, con il messaggio come scritto',re.test(flat(b))&&!italiano(b).length&&flat(b.querySelector('[data-notr]'))===(id==='y1'?'Ci vediamo a Dicembre':'Va bene'),[flat(b).slice(0,120),italiano(b)]);w.eval('closeModal()')}
 w.eval("D.me.lang='it';render()");await wait(100);ok('in italiano resta tutto come prima ("Tu", "Ex collega")',/^Tu · /.test(flat(doc.querySelectorAll('#chat-msgs .cm small')[1]))&&/^Ex collega · /.test(flat(doc.querySelectorAll('#chat-msgs .cm small')[2])),[...doc.querySelectorAll('#chat-msgs .cm small')].map(flat));
 // l'avviso in alto entra dopo la traduzione della pagina
 w.PushManager=function(){};w.Notification={permission:'default'};Object.defineProperty(w.navigator,'serviceWorker',{configurable:true,value:{getRegistration:async()=>({pushManager:{getSubscription:async()=>null}}),ready:Promise.resolve({})}});
 w.eval("D.me.lang='en';window.__CH.open=null;ui.pushHere=false;ui.tab='dashboard';render()");await wait(120);const bar=doc.getElementById('pn-bar');
 ok('avviso "Notifiche spente" in inglese',flat(bar)==="🔕 Notifications are off on this computer. You won't be told about shifts, swaps and requests.🔔 Turn onNot now",flat(bar));
 w.eval("ui.pushHere=true;render()");
 const PRE='0 preferenze. Il responsabile le vede quando crea i turni.',EPRE='0 preferences. Your manager sees them when creating the shifts.';
 for(const [it,en] of [['0/4 "non posso" nel mese · '+PRE+' Raccolta chiusa il 20 dicembre: quello che segni adesso vale come "preferirei libero".','0/4 "I can\'t" days this month · '+EPRE+' Collection closed on 20 December: from now on your choices count as "I\'d rather be off".'],
   ['1/4 "non posso" nel mese, 1/2 nella settimana del Lun 4 gen · 1 preferenze. Il responsabile le vede quando crea i turni. Raccolta chiusa il 20 dicembre: i "non posso" che segni adesso li approva il responsabile.','1/4 "I can\'t" days this month, 1/2 in the week of Mon 4 Jan · 1 preference. Your manager sees them when creating the shifts. Collection closed on 20 December: your manager approves any "I can\'t" days you add now.'],
   ['0/4 "non posso" nel mese, massimo 2 a settimana · '+PRE+' Raccolta chiusa il 20 dicembre.','0/4 "I can\'t" days this month, at most 2 a week · '+EPRE+' Collection closed on 20 December.'],
   ['3 non posso · '+PRE+' I turni escono entro il 25.','3 "I can\'t" days · '+EPRE+' Shifts are published by day 25.']])ok('mese: "'+it.slice(0,46)+'…"',tr('<p>'+it+'</p>').out===en,tr('<p>'+it+'</p>').out);
 const iniziali=async(l,tab,sel)=>{w.eval("D.me.lang='"+l+"';ui.tab='"+tab+"';render()");await wait(120);return[...doc.querySelectorAll('#app '+sel)].map(flat).join('')};
 {const I={};for(const l of['it','en'])for(const[tab,sel]of[['mese','.avg>b'],['calendario','.cal7>.hd']])I[l+' '+tab]=await iniziali(l,tab,sel);
  ok('iniziali dei giorni sopra i calendari: "MTWTFSS" in inglese, "LMMGVSD" in italiano',I['en mese']==='MTWTFSS'&&I['en calendario']==='MTWTFSS'&&I['it mese']==='LMMGVSD'&&I['it calendario']==='LMMGVSD',I)}
 w.eval("ui.tab='mese';render()");await wait(120);const pn=doc.querySelector('#app [data-act="patnew"]');ok('c\'è il pulsante della settimana tipo',!!pn);
 if(pn){pn.click();await wait(80);const nomi=[...doc.querySelectorAll('#modal [data-pag]')].map(c=>(c.getAttribute('aria-labelledby')||'').split(' ').map(i=>flat(doc.getElementById(i))).join(' '));
  ok('settimana tipo: ogni casella ha il suo nome, in inglese ("Monday Morning…")',nomi.length===21&&/^Monday Morning/.test(nomi[0])&&/^Sunday Night/.test(nomi[20])&&new Set(nomi).size===21,nomi.slice(0,4));
  const tt=[...doc.querySelectorAll('#modal .wkg th[title]')].map(x=>x.title);ok('… e l\'orario al passaggio del mouse',/^Morning 07:00/.test(tt[0]),tt);w.eval('closeModal()')}}

console.log('Pagine vere');
{w.eval(`D.notifs=[{id:'n1',text:'Shifts published',read:false,created_at:new Date(Date.now()-2*3600e3).toISOString()}];ui.tab='dashboard';render()`);await wait(150);
 const tile=[...doc.querySelectorAll('#app .tile')].find(x=>x.dataset.act==='notifs');
 ok('Home: riquadro "Notifications · 1 unread" con "· 2 h ago"',!!tile&&/^Notifications · 1 unread/.test(tile.textContent.replace(/\s+/g,' ').trim())&&/· 2 h ago/.test(tile.textContent),tile&&tile.textContent.replace(/\s+/g,' ').trim().slice(0,120));
 w.eval(`D.notifs.push({id:'n2',text:'Old news',read:true,created_at:new Date(Date.now()-3*86400e3).toISOString()});A.notifs()`);await wait(150);
 const md=(doc.querySelector('#modal .box')||{}).textContent||'';const flat=md.replace(/\s+/g,' ');
 ok('campanella: "Notifications", "1 unread · tap one to mark it as read", "Mark all as read"',/Notifications/.test(flat)&&/1 unread · tap one to mark it as read/.test(flat)&&/Mark all as read/.test(flat),flat.slice(0,200));
 ok('campanella: tempi e pulsante "Mark as unread" in inglese, niente italiano',/2 h ago/.test(flat)&&/3 d ago/.test(flat)&&/Mark as unread/.test(flat)&&!/da leggere|lette|letta|tocca| fa\b/.test(flat),flat.slice(0,300));
 w.eval('closeModal()');await wait(50);
 w.eval("ui.tab='mese';render()");await wait(150);const hero=doc.querySelector('#app .next small');
 ok('I miei turni: scheda del prossimo turno in inglese',!!hero&&/^(Next shift|Today)$/.test(hero.textContent.trim()),hero&&hero.textContent)}
ok('nessun errore',!errs.length,errs.join(' | '));
console.log(bad?`INGLESE DIPENDENTI: ${bad} PROBLEMI`:'INGLESE DIPENDENTI: TUTTO OK');process.exit(bad?1:0);
