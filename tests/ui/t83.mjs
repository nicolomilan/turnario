// v154: un dipendente che ha scelto l'inglese trova in inglese anche cambi, meeting, comunicazioni della direzione, festivi, turni a
// chiamata, corsi e i messaggi dopo ogni tocco; nomi, titoli e note restano come li ha scritti una persona.
import {boot} from './h.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,errs,T}=await boot({role:'emp',published:true}),doc=w.document;await wait(200);
const io='m1',t0='2026-12-18T09:00:00Z',P=(id,o)=>({id,created_at:t0,...o});
// una collega si chiama come un giorno di festa, un'altra come un turno: sono nomi, non parole da tradurre
T.members.find(m=>m.id==='m2').name='Natale Mattina';T.members.find(m=>m.id==='m3').name='Domenica Riposo';T.members.find(m=>m.id===io).lang='en';
const prop=(id,from,day,o={})=>P(id,{request_id:'r'+id,request_day_id:'x'+id,from_member:from,to_member:io,day,shift_code:'M',type:'cover',status:'pending',...o});
T.offers.push(prop('o1','m2','2026-12-22',{type:'swap',day2:'2026-12-26',shift2_code:'P'}),{...prop('o1b','m2','2026-12-22'),request_id:'ro1',request_day_id:'xo1',to_member:'m4'},
 prop('o2','m3','2026-12-27',{shift_code:'P',forced:true,warn:'Persona 1 è in ferie quel giorno'}),prop('o3','m3','2026-12-28',{shift_code:'P',forced:true,warn:'con questo cambio Persona 1 supera qualche limite (riposi o giorni di fila)'}));
const STATI=['pending','awaiting_manager','approved','failed','rejected','cancelled'];
T.requests.push(P('q1',{member_id:io,date_from:'2026-12-08',date_to:'2026-12-13',kind:'libero',note:'Riposo'}));
STATI.forEach((s,i)=>T.request_days.push({id:'y'+i,request_id:'q1',member_id:io,day:'2026-12-'+String(8+i).padStart(2,'0'),shift_code:'M',status:s,covered_by:s==='approved'?'m2':null}));
['pending','accepted','declined','expired','withdrawn','superseded'].forEach((s,i)=>T.offers.push(P('z'+i,{request_id:'q1',request_day_id:'y0',from_member:io,to_member:i%2?'m2':'m3',day:'2026-12-08',shift_code:'M',type:'cover',status:s})));
T.events.push({id:'e1',name:'Festa di Natale',date_from:'2026-12-20',date_to:'2026-12-23',impact:'busy',adjustments:[{department_id:'d1',shift_code:'M',delta:1}]});
w.__D={meet_list:{canNew:false,people:[],meetings:[{id:'k1',title:'Turni di Natale',day:'2026-12-28',time_from:'15:00',time_to:'16:00',place:'Sala',notes:'Riposo',author:'Natale Mattina',guest:true,answer:null,count:3,yes:1}]},
 inc_mine:{items:[{id:'i1',status:'ask',title:'Ritardo',occurred_at:'2026-12-10T10:00:00Z',ask_at:'2026-12-11T10:00:00Z',ask_text:'Che cosa è successo?',files:[]},
  {id:'i2',status:'notified',title:'Ritardo',occurred_at:'2026-12-01T10:00:00Z',alert_at:'2026-12-10T10:00:00Z',notified_at:'2026-12-10T10:00:00Z',deadline_at:'2026-12-30T10:00:00Z',notice_method:'raccomandata',method_label:'raccomandata con avviso di ricevimento',letter:'Lettera',files:[]},
  {id:'i3',status:'closed',title:'Assenza',occurred_at:'2026-11-01T10:00:00Z',alert_at:'2026-11-10T10:00:00Z',notified_at:'2026-11-10T10:00:00Z',deadline_at:'2026-11-16T10:00:00Z',notice_method:'mano',method_label:'consegna a mano',ack_at:'2026-11-11T10:00:00Z',ack_kind:'ricevuta',outcome:'richiamo scritto',letter:'Lettera',files:[]}]},
 my_calls:{call:true,items:[['23','pending'],['24','ok'],['25','no']].map(([d,status])=>({department_id:'d1',day:'2026-12-'+d,code:'M',status}))},my_loans:{items:[{day:'2026-12-23',department_id:'d1',code:'M'}]},
 course_my:{items:[{course_id:'c2',title:'Lingua inglese',days:['2026-12-28','2026-12-29'],start:'14:00',end:'16:00',mode:'extra',mandatory:false,location_type:'other_site',location:'Sala',travel_min:30,status:'invited'}]},
 att_my:{items:[{id:'n1',day:'2026-12-08',kind:'late',status:'asked',note:'Tardi',answer:null}]},
 my_prefs:{prefs:[{id:'pp',text:'Riposo il lunedì',created_at:t0}],rules:[{id:'r1',kind:'avoid_shift',shift_code:'N',weight:2,source:'pref',label:'Evitare: Notte'},{id:'r2',kind:'max_per_month',shift_code:'N',value:3,weight:3,source:'pref',label:'Max 3 Notte al mese'},{id:'r3',kind:'unavailable_weekday',weekday:6,weight:3,source:'pref',label:'Mai di sabato'}]},
 my_pref_report:{ok:true,month:'2026-12',mix:{met:82,rows:[{code:'M',name:'Mattina',color:'#D97706',want:60,got:52}]},prefDays:{asked:3,ok:2},noDays:{asked:2,ok:2},partDays:{asked:1,ok:1},rest:{single_off:'never',singles:2,off_block:3,longest:2}},
 calendar_history:{teams:[{department_id:'d1',name:'Front Office',published:true,published_at:'2026-11-24T10:00:00Z',published_by:'Natale Mattina',groups:[{batch:'b1',at:'2026-12-01T10:00:00Z',source:'manuale',actor:'Natale Mattina',note:null,items:[{member_id:io,member:'Persona 1',day:'2026-12-01',from:'M',to:'R'}]},{batch:'b2',at:'2026-12-02T10:00:00Z',source:'scambio',actor:null,note:null,items:[{member_id:io,member:'Persona 1',day:'2026-12-02',from:'R',to:'P'}]}]}]},
 my_bugs:{items:[]},
 my_patterns:{items:[{id:'p1',member_id:io,label:'Riposo',date_from:'2027-01-11',date_to:'2027-01-31',grid:{1:['M'],3:[]},status:'pending'}]}};
w.eval(`{const _c=api;api=async(a,p={})=>window.__D[a]?JSON.parse(JSON.stringify(window.__D[a])):_c(a,p);
 EMP.next='2027-01';EMP.polls=[{id:'p1',department_id:'d1',title:'Chi si propone per lavorare a Natale (25 dicembre)?',day:'2026-12-25',need:2,status:'open',closes_at:'2026-12-24T10:00:00Z'}];EMP.votes=[];
 EMP.board=[{id:'b1',department_id:'d1',member_id:'m2',day:'2026-12-23',code:'M',note:'Riposo',status:'open'}];EMP.av=[{member_id:'m1',day:'2027-01-14',kind:'no',status:'ok',ask:{from:'08:00',to:'12:00',by:'Natale Mattina',msg:'Va bene?'}}];loadEmp=async()=>{if(!EMP.ok){EMP.ok=true;setTimeout(render,0)}};
 ['mt','incMine','ml','cl','tcl','myPat'].forEach(k=>ui[k]=null);ui.month='2026-12';loadAll().then(()=>render())}`);await wait(400);
// una mattina che comincia prima del solito e un pomeriggio con l'orario deciso il giorno prima
w.eval(`{const b=D.business;b.rules={...(b.rules||{}),tbd:{d1:['P']}};const a=D.assignments.find(x=>x.member_id==='m2'&&x.code==='M'&&x.day>='2026-12-20');a.custom_start='06:30';a.custom_end='14:30';window.__D.custom=a.day}`);
const flat=e=>(e?e.textContent:'').replace(/\s+/g,' ').trim(),main=()=>doc.querySelector('#app main');
const vai=async(tab,l='en')=>{w.eval(`D.me.lang='${l}';closeModal();ui.tab='${tab}';render()`);await wait(110);return flat(main())};
// testo dell'app rimasto in italiano: si guarda parola per parola, fuori da quello che ha scritto una persona (data-notr)
const IT=/(^|[^a-zà-ù])(il|lo|gli|le|una?|uno|del|della|dei|delle|al|alla|dal|dalla|nel|nella|per|con|non|che|chi|sei|sono|hai|ha|puoi|tuo|tua|tuoi|questo|questa|quando|dopo|prima|ogni|giorn[oi]|turn[oi]|ferie|permess[oi]|richiest[ae]|messaggi|nessun[oa]?|collega|colleghi|scrivi|salva|annulla|chiudi|apri|tocca|invia|oggi|domani|mese|settimana|ancora|poi|anche|solo|tutt[oie]|mattina|pomeriggio|notte|riposo|libero|rispondi|accett[ao]|rifiut[ao]|approvat[ao]|attesa|scegli|malattia|scambio|cambio|copri|grazie|confermat?[oa]?|corso|sede|fa|lun|gio|ven|sab|dom|gen|mag|giu|lug|ago|ott|dic)(?=[^a-zà-ù]|$)/i;
// i nomi dei colleghi si tolgono (uno si chiama Domenica), "per team" e AL (annual leave) sono inglese
const NOMI=T.members.map(m=>m.name),pulito=s=>NOMI.reduce((r,n)=>r.replaceAll(n,''),s).replace(/\bper team\b|\bAL\b/g,'');
const italiano=root=>{const L=[],tw=root.ownerDocument.createTreeWalker(root,4);let n;while((n=tw.nextNode())){const s=n.nodeValue.replace(/\s+/g,' ').trim();if(s&&!n.parentElement.closest('[data-notr],textarea,script,style')&&IT.test(pulito(s).replace(/\d+ (min|h|d) ago/,'')))L.push(s)}
 root.querySelectorAll('[title],[aria-label],[placeholder],[data-tip]').forEach(e=>{if(!e.closest('[data-notr]'))for(const a of['title','aria-label','placeholder','data-tip']){const v=e.getAttribute(a);if(v&&IT.test(pulito(v).replace(/\([^)]*\)/g,'')))L.push(a+'='+v)}});return L};

// Value: protects=chi sceglie l'inglese capisce che cosa gli si chiede prima di accettare un cambio, rispondere alla direzione o dire se c'è;
//   fails_when=una pagina nuova mostra testo senza traduzione, o si toglie una regola; why_new=fino alla v153 queste pagine erano in italiano;
//   seam=finto server dell'app; no_claim=come si vede sul telefono
// la barra in basso ha cinque voci: sul telefono una voce lunga va su due righe
for(const[l,voci]of[['it','Home · I miei turni · Chiedi libero · Richieste · Menu'],['en','Home · My shifts · Day off · Requests · Menu']]){await vai('dashboard',l);const b=[...doc.querySelectorAll('nav.bottom button>span')].map(flat).join(' · ');ok('barra in basso ('+l+'): voci corte',b===voci,b)}
console.log('Nessuna scritta dell\'app in italiano');
const PAGINE=w.eval("[...new Set(navItems().map(x=>x.id).concat('comdir'))]"),con=tab=>['valuta','chat','storico','prefs'].includes(tab)?150:0;
// l'elenco di parole non le conosce tutte: una scritta identica nella pagina italiana e in quella inglese non è stata tradotta
// (il nome di una collega vince sulla festa che si chiama uguale: "Natale" resta com'è)
const NEUTRE=/^(Front Office|Hotel Demo Riviera|DRHTL|Home|Menu|Chat|Report|Meeting|Online|Occ\. %|OK)$/,SOLO_NOMI=new Set(T.members.map(m=>m.name.split(' ')[0]));
const scritte=root=>{const S=new Set(),tw=root.ownerDocument.createTreeWalker(root,4);let n;while((n=tw.nextNode()))if(!n.parentElement.closest('[data-notr],textarea,script,style'))S.add(n.nodeValue.replace(/\s+/g,' ').trim());
 root.querySelectorAll('[title],[aria-label],[placeholder],[data-tip]').forEach(e=>{if(!e.closest('[data-notr]'))for(const a of['title','aria-label','placeholder','data-tip'])S.add((e.getAttribute(a)||'').trim())});return S};
const uguali=(it,en)=>[...en].filter(s=>it.has(s)&&!NEUTRE.test(s)&&!SOLO_NOMI.has(s)&&/[a-zà-ù]{3}/i.test(pulito(s).replace(/^· [\d:–]+ · Online$/,'')));
for(const tab of PAGINE){await vai(tab,'it');await wait(con(tab));const it=scritte(main());await vai(tab);await wait(con(tab));const L=italiano(main()),U=uguali(it,scritte(main()));ok(tab,!L.length&&!U.length,[...L.slice(0,6),...U.slice(0,6)])}

console.log('Cambi e richieste');
{const s=await vai('richieste'),c=(re,n)=>ok(n,re.test(s),s.slice(0,700));
 c(/Natale Mattina is asking you for a swap/,'chi chiede: il nome resta un nome ("Natale Mattina is asking you for a swap")');
 c(/You work ?Tue 22 Dec ?Morning 07:00–15:00/,'che cosa lavoreresti: "You work Tue 22 Dec, Morning 07:00–15:00"');c(/In return you're offSat 26 DecNatale works your Afternoon shift/,'che cosa avresti in cambio: "In return you\'re off Sat 26 Dec"');
 c(/✓ Follows the rules: 11h rest, max \d days in a row, \d days off after nights/,'le regole rispettate');c(/Also asked: Persona\. The first to accept gets the swap\./,'chi altro è stato chiesto');
 c(/⚠️ Persona 1 is on holiday that day\. If you accept, you come back just for this day: your leave for that day is removed\./,'avviso: sei in ferie quel giorno, e che cosa succede se accetti');
 c(/⚠️ with this swap Persona 1 goes over some limits \(rest or days in a row\)\. Your manager has been told\./,'avviso: il cambio supera un limite');
 c(/Domenica pending · Natale accepted ✓ · Domenica declined · Natale didn't reply in time · Domenica withdrawn · Natale no longer needed/,'a che punto sono le risposte dei colleghi, con i loro nomi');
 c(/1 d ago · Riposo ?Tue 8 Dec · Morning/,'la mia richiesta: "1 d ago", e la nota resta com\'è');
 const m=await vai('mese');ok('nel mese: "Off ✓ thanks to Natale"',/Off ✓ thanks to Natale/.test(m),m.slice(900,1700))}

console.log('Meeting e comunicazioni della direzione');
{const s=await vai('meeting');ok('meeting: titolo, posto e note come scritti, il resto in inglese',/Dec ?28 ?Mon ?Turni di Natale ?15:00–16:00 · Sala · by Natale Mattina ?Riposo ?I'll be there ?Maybe ?I can't make it ?1 of 3 coming/.test(s),s.slice(0,500));
 const c=await vai('comdir');ok('chiarimenti: si capisce che non è una contestazione',/This is not a formal disciplinary notice and not a sanction: management only wants to understand\. Replying is optional\./.test(c)&&/Che cosa è successo\?/.test(c),c.slice(0,600));
 ok('contestazione chiusa: l\'esito',/Outcome: ?written warning/i.test(c),c.slice(-600));ok('contestazione: come è stata consegnata e fino a quando si risponde',/registered letter/i.test(c)&&/30 Dec(ember)? 2026|30\/12\/2026/.test(c)&&!/raccomandata con avviso/.test((()=>{const m=main().cloneNode(true);m.querySelectorAll('.itorig').forEach(x=>x.remove());return m.textContent})()),c.slice(0,1500));
 const d=await vai('dashboard');ok('Home: "Management asks you to confirm 2 messages"',/📩 Management asks you to confirm 2 messages ?Open it and confirm that you received it\./.test(d)&&/Upcoming meetings ?Turni di Natale Mon 28 Dec · 15:00 · reply/.test(d),d.slice(0,1500))}

console.log('Festivi, chiamate, prestiti, corsi, settimana tipo');
{const s=await vai('mese'),c=(re,n)=>ok(n,re.test(s),s.slice(0,3000));
 c(/Who volunteers to work on Christmas Day \(25 December\)\?/,'"Who volunteers to work on Christmas Day (25 December)?"');c(/On-call shifts to confirm.*Wed 23 Dec ?M ?To confirm ?Confirm ?I can't ?Fri 25 Dec ?M ?Can't/,'turni a chiamata: da confermare, o "Can\'t"');
 c(/Days in another team ?Wed 23 Dec/,'giorni in un altro reparto');c(/Lingua inglese ?Mon 28 Dec → Tue 29 Dec · 14:00–16:00 · Sala · 30 min travel/,'corso: date, orario, posto e viaggio');
 c(/Riposo · from Mon 11 Jan to Sun 31 Jan ?Waiting for your manager: for now it counts as a preference ?Mon: Morning only · Wed: off/,'settimana tipo: il nome resta, i giorni e i turni in inglese');
 c(/Natale Mattina asks: on Thu 14 Jan, can you work if you're only busy from 08:00 to 12:00\?.*"Va bene\?"/,'domanda del responsabile: il suo messaggio resta com\'è');
 c(/Jan ?160 ?165 ?-5 ?Feb ?160 ?165 ?-5 ?Mar ?160 ?165 ?-5 ?Apr/,'saldo ore: "Mar" è marzo ("Mar"), non martedì ("Tue")');
 const r=await vai('reparto');ok('orari diversi dal solito: chi, quando e di quanto',/📝 Notes on hours · December 2026/.test(r)&&/Hours to be confirmed ?\(shifts decided the day before\):/.test(r)&&/ · Afternoon · hours confirmed the day before/.test(r)&&/Natale Mattina: 06:30–14:30 \(Morning shift 07:00–15:00 · starts 30 min earlier\)/.test(r),r.slice(-900));
 const h=await vai('storico');await wait(150);const hs=flat(main());ok('storico: che cosa è cambiato e chi l\'ha cambiato',/Manual change/.test(hs)&&/Swap accepted/.test(hs)&&/Tue 1 Dec: ?M ?→ ?day off/.test(hs)&&/Natale Mattina/.test(hs),hs.slice(0,900))}

console.log('Preferenze e finestre che si aprono solo in certi momenti');
{await vai('prefs');await wait(150);const s=flat(main());
 ok('le mie regole in inglese, il testo come l\'ho scritto',/Avoid: Night · medium · from you/.test(s)&&/At most 3 Night shifts a month · from you/.test(s)&&/Never on Saturday · from you/.test(s)&&/Riposo il lunedì/.test(s),s.slice(-900));
 // quello che si salva lo legge il responsabile: l'etichetta della regola parte in italiano
 w.eval("{const _a=api;window.__pref=null;api=async(a,p={})=>{if(a==='add_preference'){window.__pref=p;return{ok:true}}return _a(a,p)}}");
 w.eval("document.getElementById('pref-text').value='Al massimo 3 notti al mese.';document.querySelector('[data-act=\"prefparse\"]').click()");await wait(60);const b=flat(main());
 w.eval("document.querySelector('[data-act=\"prefsave\"]').click()");await wait(120);const pr=w.eval('JSON.stringify(window.__pref)');
 ok('la bozza si legge in inglese, al responsabile arriva in italiano',/This is what I understood: ?At most 3 Night shifts a month/.test(b)&&/"label":"Max 3 Notte al mese"/.test(pr||''),[b.slice(-400),pr]);
 const finestra=async js=>{w.eval(js);await wait(120);return flat(doc.querySelector('#modal .box'))};
 w.eval("D.business.rules={...D.business.rules,availabilityOverflow:'leave'};window.__D.set_availability={ok:false,need_leave:true,message:'Hai già 4 giorni \"non posso\" in questo mese.'}");
 const f1=await finestra("A.avtap('2027-01-20')");ok('troppi "non posso": propone le ferie',/You already have 4 "I can't" days this month\. ?For Wed 20 Jan I've prepared a leave request: your manager approves it\. If you prefer, mark the day as "I'd rather be off"\. ?I'd rather be off ?Review the request ?Send the leave request/.test(f1),f1);
 w.eval('delete window.__D.set_availability;closeModal()');
 const f2=await finestra("window.TKP=[{id:'g',text:'Riposo sbagliato',status:'fixed'}];A.bugko('g')");ok('segnalazione che si ripete',/The problem is still there ?We're sorry\. Your report stays open/.test(f2)&&/Reopen the report/.test(f2),f2);w.eval('closeModal()');
 w.eval("session.user.user_metadata={must_change:true};render()");await wait(60);const o=doc.getElementById('force-pw');ok('primo accesso con la password temporanea',/Choose your password ?You're using a temporary password\. Choose your own to continue: only you will know it\. ?New password ?Repeat it ?Save and continue/.test(flat(o)),flat(o));
 w.eval("document.getElementById('fp1').value=document.getElementById('fp2').value='corta';document.querySelector('#force-pw form').dispatchEvent(new Event('submit',{cancelable:true}))");await wait(30);ok('e il suo errore',/At least 8 characters\./.test(flat(o)),flat(o));
 w.eval("document.getElementById('force-pw').remove();session.user.user_metadata={}")}

// Value: protects=dopo un tocco si capisce se è andata bene; fails_when=il messaggio del server cambia parole e la voce inglese non lo segue;
//   why_new=questi messaggi arrivano dal server in italiano e si traducono nella pagina; seam=finto server; no_claim=tutti i messaggi possibili
console.log('Messaggi dopo un tocco');
{await vai('richieste');const MSG=[["Turno preso, i turni sono aggiornati.",'Shift taken, the schedule is updated.'],["Accettato! Manca l'approvazione del responsabile.",'Accepted! Your manager still has to approve it.'],['Hai già una richiesta in corso per mar 22 dic.','You already have a request in progress for Tue 22 Dec.'],['Hai già una richiesta in corso per gio 11 mar.','You already have a request in progress for Thu 11 Mar.'],
  ['Meeting creato: lo vedono 4 persone.','Meeting created: 4 people can see it.'],['Natale lavora già quel giorno: non può prendere anche il tuo turno.',"Natale is already working that day: they can't take your shift too."],['Richiesta inviata (1 giorni).','Request sent (1 day).'],
  ["Conferma prima l'avviso: Natale è in ferie quel giorno.",'Confirm the warning first: Natale is on holiday that day.'],['Non disturbare attivo dalle 22:00 alle 07:00.','Do not disturb is on from 22:00 to 07:00.'],
  ['Sei offline: riprova quando torna la rete.',"You're offline: try again when you're back online."],['Hai già 4 "non posso": segnato come preferenza','You already have 4 "I can\'t" days: marked as a preference']];
 for(const[it,en]of MSG){w.eval(`toast(${JSON.stringify(it)})`);await wait(30);const s=flat(doc.getElementById('toast'));ok(en,s===en,s)}}

console.log('In italiano tutto come prima');
{const s=await vai('richieste','it');ok('cambi e richieste',/Natale Mattina ti chiede un cambio/.test(s)&&/In cambio sei libero\/aSab 26 dicNatale fa il tuo Pomeriggio/.test(s)&&/✓ Rispetta le regole: 11h di riposo, max \d giorni di fila, \d liberi dopo le notti/.test(s)&&/Chiesto anche a Persona: il primo che accetta ottiene il cambio\./.test(s)&&/⚠️ Persona 1 è in ferie quel giorno\. Se accetti, rientri solo per questo giorno/.test(s),s.slice(0,900));
 const m=await vai('mese','it');ok('il mese',/Chi si propone per lavorare a Natale \(25 dicembre\)\?/.test(m)&&/Riposo · dal Lun 11 gen al Dom 31 gen ?In attesa del responsabile: per ora vale come preferenza ?Lun: solo Mattina · Mer: libero/.test(m)&&/Sala · 30′ di viaggio/.test(m)&&/Natale Mattina ti chiede: il Gio 14 gen puoi lavorare/.test(m),m.slice(0,2500));
 await vai('reparto','it');const r=flat(doc.querySelector('#app main h2')),c=await vai('comdir','it'),me=await vai('meeting','it');ok('titoli, esito e risposte ai meeting',r==='Turni Front Office'&&/Esito: ?richiamo scritto/.test(c)&&/Ci sono ?Forse ?Non ci sono/.test(me),[r,c.slice(-300),me.slice(0,300)]);
 await vai('prefs','it');await wait(150);const p=flat(main());ok('le mie regole',/Evitare: Notte · media · dal dipendente/.test(p)&&/Max 3 Notte al mese · dal dipendente/.test(p),p.slice(-500));
 const d=await vai('dashboard','it');ok('il saluto',/Ciao Persona/.test(d)&&/Hi Persona/.test(await vai('dashboard')),d.slice(0,200))}

// Value: protects=un capo reparto che usa l'inglese capisce che cosa approva, a chi manda un annuncio e che cosa stampa; fails_when=una frase di queste
//   pagine cambia e la voce inglese non la segue, o una regola larga spezza una frase a metà; why_new=fino alla v153 erano pezzi in italiano dentro pagine inglesi;
//   seam=finto server dell'app; no_claim=le pagine per fare i turni (Turni, Regole, Corsi, Report), che restano in italiano per scelta
console.log('Capo reparto: richieste, ferie del team, settimana, annunci, assenze, foglio stampato');
{const C=await boot({role:'fom',published:true}),cw=C.w,cd=cw.document,qui=()=>cd.querySelector('#app main');await wait(200);const cap=(n,re,s)=>ok(n,re.test(s),s.slice(0,1200));
 C.T.members.find(m=>m.id==='boss').lang='en';C.T.leaves.push({id:'lv1',business_id:'b1',member_id:'m2',kind:'ferie',date_from:'2026-12-21',date_to:'2026-12-22',days:2,status:'approved'});
 C.T.requests.push(P('qc',{member_id:'m4',date_from:'2026-12-21',date_to:'2026-12-21',kind:'libero'}),P('qd',{member_id:'m5',date_from:'2026-12-22',date_to:'2026-12-22',kind:'libero'}));
 C.T.request_days.push({id:'yc',request_id:'qc',member_id:'m4',day:'2026-12-21',shift_code:'M',status:'awaiting_manager',covered_by:'m2'},{id:'yd',request_id:'qd',member_id:'m5',day:'2026-12-22',shift_code:'M',status:'failed'});
 C.T.offers.push(P('oc',{request_id:'qd',request_day_id:'yd',from_member:'m5',to_member:'m3',day:'2026-12-22',shift_code:'M',type:'swap',day2:'2026-12-26',shift2_code:'P',status:'expired',rank:1}));
 cw.eval("ui.month='2026-12';loadAll().then(()=>render())");await wait(400);
 const apri=async tab=>{cw.eval(`closeModal();ui.tab='${tab}';render()`);await wait(260);return flat(qui())},fin=async js=>{cw.eval(js);await wait(60);return flat(cd.querySelector('#modal .box'))},pulita=(n,el)=>{const L=italiano(el);ok(n+': niente in italiano',!L.length,L.slice(0,8))};
 let s=await apri('richieste');pulita('Richieste',qui());cap('da gestire, con le opzioni pronte',/To deal with.*Approve ?Decline.*Ready options: ?Persona: swap with Sat 26 Dec ?Try again with everyone ?Mark as dealt with/,s);
 cap('ferie da approvare, giorni e saldo',/Leave to approve ?Persona 3 · Holiday ?Thu 1 Jul → Sat 10 Jul · 8 days/,s);
 s=await apri('ferie');pulita('Ferie',qui());cap('la riga da approvare',/P?ersona 3 · Holiday ?Thu 1 Jul → Sat 10 Jul · 8 days · 20 left · last summer 4 days ?Another colleague is away on the same days ?No ?Approve/,s);
 cap('i saldi del team',/Team balances 2026 ?Person[a-z]* ?Contract ?Leave today ?Year end ?Pending ?Time off ?Payslip ?Persona 2 ?Part time 24h · Mon Wed Fri/,s);cap('il mio saldo resta una frase intera',/Full time 40h\/5d · accrued 23\.83 of 26 days, used 5/,s);
 s=await fin("document.querySelector('[data-act=\"lvbal\"]').click()");pulita('finestra del contratto',cd.querySelector('#modal'));cap('contratto',/Hours a week ?Working days a week ?Hired on \(optional\).*Leave left from the year before \(days\)/,s);
 s=await apri('settimana');pulita('Settimana',qui());cap('giorni, sigle e commenti',/All teams' week.*14 Dec – 20 Dec 2026.*Mon 14 ?120 rooms.*AL = leave, TO = time off.*Managers' comments.*Tue 15 Dec · everyone ?Gruppo in arrivo/,s);
 s=await apri('annunci');pulita('Annunci',qui());cap('chi non ha ancora letto',/Sent ?Nuovo menu ?The whole hotel.*5\/7 have read it ?Still to read: Persona 1, Persona 2 ?Remind those who haven't ?Remove/,s);
 s=await fin("A.annnew()");pulita('nuovo annuncio',cd.querySelector('#modal'));s=await apri('oggi');pulita('Oggi',qui());s=await fin("A.absent('m2|18')");cap('segno un\'assenza',/Persona 2 is absent ?I record the sick leave and straight away ask the colleagues who are off/,s);
 s=await apri('stampa');pulita('Stampa',qui());cw.print=()=>{};cw.eval("A.print('col')");await wait(80);const f=flat(cd.getElementById('print'));
 cap('il foglio stampato: titolo, sigle e legenda',/Hotel Demo Riviera · Shifts for December 2026 ?Published · printed on \d\d\/\d\d\/\d{4} · in colour ?Front Office ?December 2026 ?T1W2T3F4S5S6M7.*Persona 2.*?AL.*?Persona 3.*M Morning 07:00–15:00.*· day off ?AL leave · TO time off · SL sick leave/,f);
 cw.eval("closeModal();D.me.lang='it';A.print('col')");await wait(80);cap('il foglio stampato in italiano come prima',/Hotel Demo Riviera · Turni Dicembre 2026 ?Pubblicati · stampato il \d.*· a colori.*· riposo ?Fe ferie · Pe permesso · Ma malattia/,flat(cd.getElementById('print')));
 cw.eval("D.months=[];D.assignments=[];D.me.lang='en'");ok('capo reparto: nessun errore',!C.errs.length,C.errs.join(' | '))}
{const s=w.eval("D.me.lang='en';D.months=[];ui.month='2027-03';ui.tab='reparto';render();document.querySelector('#app main').textContent");ok('mese senza turni: la frase non si spezza a metà',/Front Office shifts(?! shifts).*(?<! )Shifts not published yet\./s.test(s),String(s).slice(0,300))}
// Value: protects=un capo reparto che usa l'inglese capisce le regole che scrive e che cosa chiedono le persone; fails_when=una scritta di queste pagine si aggiunge
//   solo in italiano, o la regola di un altro dice "from you"; why_new=trovate da un controllore separato; seam=finto server dell'app; no_claim=le regole si
//   scrivono ancora in italiano, perché l'assistente capisce solo quello
console.log('Capo reparto: note e regole del team, eventi');
{const K=await boot({role:'fom',published:true}),kw=K.w,kd=kw.document,qui=()=>kd.querySelector('#app main');await wait(200);const cap=(n,re,s)=>ok(n,re.test(s),s.slice(0,1500));K.T.members.find(m=>m.id==='boss').lang='en';
 K.T.events.push({id:'e1',name:'Festa di Natale',date_from:'2026-12-20',date_to:'2026-12-23',impact:'busy',adjustments:[{department_id:'d1',shift_code:'M',delta:1}]},{id:'e2',name:'Eventi',date_from:'2026-12-24',date_to:'2026-12-24',impact:'info',adjustments:[]});
 kw.__D={team_personal:{notes:[{id:'n1',member_id:'m4',author:'boss',text:'Riposo',created_at:t0}],prefs:[{id:'f1',member_id:'m4',text:'Permesso',created_at:t0}],rules:[{id:'r1',member_id:'m3',kind:'avoid_shift',shift_code:'N',weight:2,source:'pref',label:'Evitare: Notte'},{id:'r2',member_id:'m4',kind:'max_per_month',shift_code:'N',value:3,weight:3,source:'manager',label:'Max 3 Notte al mese'}],
   prefDef:{on:true,weight:60},profiles:[{side:'emp',member_id:'m3',mix:{M:80,P:20},off_block:2,single_off:'no',rhythm:'high'},{side:'emp',member_id:'m4',mix:{N:90},off_block:1,single_off:'avoid',rhythm:'low'},{side:'mgr',member_id:'m4',mix:{M:100},strength:70}],controls:[{member_id:'m4',enabled:true,weight:30},{member_id:'m5',enabled:false}]},
  team_patterns:{items:[{id:'p2',member_id:'m4',name:'Persona 4',department_id:'d1',label:'Riposo',date_from:'2027-01-11',date_to:null,grid:{1:['M'],3:[]},status:'pending'}]}};
 kw.eval("{const _c=api;api=async(a,p={})=>window.__D[a]?JSON.parse(JSON.stringify(window.__D[a])):_c(a,p)}ui.month='2026-12';loadAll().then(()=>render())");await wait(400);
 const apri=async(tab,l='en')=>{kw.eval("closeModal();D.me.lang='"+l+"';ui.tab='"+tab+"';render()");await wait(220);return flat(qui())},fin=async(a,v)=>{kd.querySelector('#app main [data-act="'+a+'"]'+(v?'[data-v="'+v+'"]':'')).click();await wait(60);return flat(kd.querySelector('#modal .box'))};
 // l'esempio nella casella resta in italiano: l'assistente capisce solo l'italiano
 const pulita=(n,el)=>{const L=italiano(el).filter(x=>!x.startsWith('placeholder=In Italian, e.g.'));ok(n+': niente in italiano',!L.length,L.slice(0,8))};
 // una scritta identica nelle due lingue non è stata tradotta (il mestiere è un dato dell'hotel)
 const pari=async(n,vedi)=>{const S={};for(const l of['it','en']){await vedi(l);S[l]=scritte(kd.querySelector('#modal .box')||qui())}const L=uguali(S.it,S.en).filter(x=>!/^(Receptionist|Persona \d)$/.test(x));ok(n+': tutto tradotto',S.en.size>8&&!L.length,L.slice(0,8))};
 await pari('Note e regole del team',l=>apri('perso',l));await pari('regola a mano',async l=>{await apri('perso',l);await fin('ruleadd','m4')});await pari('preferenze di una persona',async l=>{await apri('perso',l);await fin('pfopen','m4')});
 await pari('calendario del capo',l=>apri('calendario',l));await pari('nuovo evento',async l=>{await apri('calendario',l);await fin('evnew')});
 let s=await apri('perso');pulita('Note e regole del team',qui());
 cap('che cosa chiede una persona, che cosa dico io, chi ha scritto la regola',/Asks for: Morning 80% · Afternoon 20% · 2 days off in a row · never a single day off · changes of hours are hard for them · they count for 60% \(same as everyone\) ?Avoid: Night · medium · from the employee/,s);
 cap('le mie indicazioni contro le sue; note e preferenze restano come scritte',/Your instructions: Morning 100% · followed 70% ?⚠️ Your instructions go against theirs: yours win ?At most 3 Night shifts a month✕ ?“Permesso” · Persona's preference, 1 d ago ?Riposo · your note, 1 d ago ?delete/,s);
 cap('la settimana tipo da decidere',/Typical weeks.*Persona 4 · Riposo from Mon 11 Jan ?To decide ?Mon: Morning only · Wed: off ?Approve ?Decline/,s);
 s=await fin('ruleadd','m4');pulita('regola a mano',kd.querySelector('#modal'));cap('regola a mano',/Rule for Persona 4.*If the colleague.*works the shift ?Morning ?Afternoon ?Night ?…then Persona 4 works the shift chosen below\..*Sunday ?Monday/,s);await apri('perso');
 s=await fin('pfopen','m4');pulita('preferenze di una persona',kd.querySelector('#modal'));cap('preferenze di una persona',/Persona 4's preferences ?What Persona asks for ?Night 100%.*Your instructions are different from what Persona asks for \(100% difference\)\. Yours win: Persona will get shifts that aren't the ones they would like/,s);
 s=await apri('calendario');pulita('calendario del capo',qui());cap('eventi',/\+ Event.*Festa di Natale ?Sun 20 Dec → Wed 23 Dec · Busier ?Front Office · Morning \+1.*After adding or changing an event, plan the shifts again to apply it\. ?Plan again with the events/,s);
 s=await fin('evnew');pulita('nuovo evento',kd.querySelector('#modal'));cap('nuovo evento',/New event ?Name.*What changes in the shifts ?For each shift, how many more \(\+\) or fewer \(−\) people than usual.*\+ Add a row/,s);
 s=await apri('perso','it');cap('in italiano come prima',/^Persone e regole ?Personalizza.*Chiede: Mattina 80% · Pomeriggio 20% · 2 giorni liberi di fila · mai un giorno libero da solo · i cambi di orario gli pesano molto · contano 60% \(come per tutti\) ?Evitare: Notte · media · dal dipendente.*“Permesso” · preferenza di Persona, 1 g fa ?Riposo · tua nota, 1 g fa/,s);
 K.T.events.length=0;kw.eval("D.me.lang='en';loadAll().then(()=>render())");await wait(250);await pari('calendario senza eventi',l=>apri('calendario',l));cap('calendario senza eventi',/No events this month/,await apri('calendario'));
 ok('note, regole ed eventi: nessun errore',!K.errs.length,K.errs.join(' | '))}
// Value: protects=chi usa l'inglese legge in inglese ogni turno proposto dall'app, e il nome di un collega uguale a un turno resta il suo; fails_when=l'app propone un
//   turno nuovo senza la voce inglese, o una frase con data e nome passa intera dal traduttore; why_new="Giornata" e "Centrale" restavano in italiano, e l'autrice
//   "Natale Mattina" diventava "Natale Morning"; seam=finto server dell'app; no_claim=i turni inventati dall'hotel, che restano come li ha scritti
console.log('Nomi dei turni');
{const N=await boot({role:'emp',published:true}),nw=N.w,nd=nw.document,L=[];await wait(200);['Giornata','Centrale','Early'].forEach((n,i)=>{N.T.shift_types[i].name=n});N.T.members.find(m=>m.id===io).lang='en';N.T.members.find(m=>m.id==='m2').name='Marco Cena';N.T.members.find(m=>m.id==='m3').name='Natale Mattina';
 nw.eval("{const _a=api;api=async(a,p={})=>a==='ann_list'?{mine:['Marco Cena','Natale Mattina'].map((author,i)=>({id:'a'+i,title:'Riunione',body:'Alle 15',need_ack:true,read:false,author,created_at:'2026-12-18T10:00:00Z'})),sent:[]}:_a(a,p)}ui.ann=null;ui.month='2026-12';loadAll().then(()=>render())");await wait(400);
 const apri=async tab=>{nw.eval(`closeModal();ui.tab='${tab}';render()`);await wait(220);return nd.querySelector('#app main')},etichette=m=>[...m.querySelectorAll('[aria-label],[title]')].flatMap(e=>[e.getAttribute('aria-label'),e.getAttribute('title')]).filter(Boolean);
 for(const tab of['mese','richiedi','prefs','reparto','richieste']){const m=await apri(tab);for(const x of[...scritte(m),...etichette(m)])if(/Giornata|Centrale|^Solo |^Quanto /.test(x))L.push(tab+': '+x)}
 ok('turni proposti dall\'app: in inglese in ogni pagina',!L.length,L.slice(0,8));
 const pr=await apri('prefs'),s=flat(pr);ok('preferenze: "Solo …" e "Quanto …" con qualsiasi turno',/Day only.*Midday only.*Early only/.test(s)&&['How much Day','How much Midday','How much Early'].every(x=>etichette(pr).includes(x)),s.slice(0,400));
 const an=flat(await apri('annunci'));ok('annuncio: il nome di chi scrive non cambia, la data sì',/Marco Cena · 18 Dec/.test(an)&&/Natale Mattina · 18 Dec/.test(an),an.slice(0,300));
 const senza=nw.eval("JSON.stringify([...new Set([...Object.values(WZPRESET).flatMap(l=>l.flatMap(p=>p[1].map(s=>s[0]))),...Object.values(WZSEC).flatMap(l=>l.map(s=>s[0]))])].filter(n=>!EN[n]))");ok('ogni turno proposto alla creazione di un reparto ha la voce inglese ("Aperitivo" si dice così)',senza==='["Aperitivo"]',senza);
 ok('nomi dei turni: nessun errore',!N.errs.length,N.errs.join(' | '))}
ok('nessun errore',!errs.length,errs.join(' | '));
console.log(bad?`PAGINE IN INGLESE: ${bad} PROBLEMI`:'PAGINE IN INGLESE: TUTTO OK');process.exit(bad?1:0);
