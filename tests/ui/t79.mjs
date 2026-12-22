// v153: inglese per i dipendenti, testi rimasti in italiano trovati con il telefono vero il 19/12/2026:
// "Prossimo turno", le spiegazioni "i" (si vede il testo di data-tip), "14 h fa" da solo, "Notifiche · 2 da leggere",
// "Tutto l'hotel", "40h/5gg"; e "14 h fa" che diventava "14 h Aug" ("ago" letto come agosto).
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x??'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,errs}=await boot({role:'emp'});const doc=w.document;await wait(300);
w.eval("D.me.lang='en'");
// traduce un pezzo di pagina come fa l'app dopo ogni render
const tr=html=>{const el=doc.createElement('div');el.innerHTML=html;doc.querySelector('#app main').appendChild(el);w.translateEN(el);const out=el.textContent.replace(/\s+/g,' ').trim();return {el,out}};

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
 w.eval("D.members[2].name='Immacolata Prova';ui.tab='dashboard';render()");
 ok('il nome di una collega uguale a una festa resta un nome',tr('<b>Immacolata</b>').out==='Immacolata',tr('<b>Immacolata</b>').out)}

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
 if(hero)ok('I miei turni: scheda del prossimo turno in inglese',/^(Next shift|Today)$/.test(hero.textContent.trim()),hero.textContent);
 else console.log('  (nessun prossimo turno nei dati finti: controllato sopra con il pezzo di pagina)')}
ok('nessun errore',!errs.length,errs.join(' | '));
console.log(bad?`INGLESE DIPENDENTI: ${bad} PROBLEMI`:'INGLESE DIPENDENTI: TUTTO OK');process.exit(bad?1:0);
