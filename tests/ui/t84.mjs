// v154: i nomi di persone, reparti e hotel non si traducono mai, anche quando sono uguali a una parola dell'app: "Domenica", "Natale",
// "Di Maggio", il reparto "Eventi", l'"Hotel Primo Maggio". La stessa pagina si disegna due volte, con nomi quasi uguali che non vogliono
// dire niente ("Domenicx") e con quelli veri: devono cambiare solo i nomi.
import {boot} from './h.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const NOMI={boss:'Sabato Di Maggio',m1:'Pasqua Marzo',m2:'Natale Mattina',m3:'Domenica',m4:'Immacolata Di Maggio',m5:'Libero Riposo'},REPARTO='Eventi',HOTEL='Hotel Primo Maggio';
const quasi=x=>x.split(' ').map(p=>p==='Hotel'?p:p.slice(0,-1)+'x').join(' ');
const PEZZI=[...Object.values(NOMI),REPARTO,HOTEL].flatMap(n=>[n,...n.split(' ')]).filter(p=>p.length>3&&p!=='Hotel').sort((a,b)=>b.length-a.length),torna=x=>PEZZI.reduce((r,n)=>r.split(quasi(n)).join(n),x);
const flat=e=>(e?e.textContent:'').replace(/\s+/g,' ').trim(),t0='2026-12-18T09:00:00Z',P=(id,o)=>({id,created_at:t0,...o});
const scritte=root=>{const L=[],tw=root.ownerDocument.createTreeWalker(root,4);let n;while((n=tw.nextNode()))if(!/^(SCRIPT|STYLE)$/.test(n.parentElement.nodeName))L.push(n.nodeValue.replace(/\s+/g,' ').trim());
 root.querySelectorAll('[title],[aria-label],[placeholder],[data-tip]').forEach(e=>{for(const a of['title','aria-label','placeholder','data-tip'])L.push(a+'='+(e.getAttribute(a)||''))});return L};
// Value: protects=chi usa l'inglese riconosce i colleghi e il suo reparto; fails_when=un nome passa dal traduttore intero o a pezzi ("Rosa Di May", "Events" al posto del
//   reparto, "Sunday" al posto di Domenica), o per proteggere un nome resta in italiano una parola dell'app (Natale la festa, Sabato il giorno); why_new=trovati da un
//   controllore separato; seam=finto server dell'app; no_claim=i nomi scritti dentro un testo libero, che non si tocca comunque
for(const[role,chi,PAGINE,l='en']of[['emp','m1',['dashboard','mese','reparto','storico','richieste','oggi','annunci']],['fom','boss',['richieste','ferie','oggi','mese','perso','calendario','turni']],['manager','boss',['dashboard','staff','perso','turni','calendario','oggi','richieste','report','regole','ferie','storico','annunci','direzione','paghe','presenze','corsi'],'de']]){
 console.log({emp:'Dipendente',fom:'Capo reparto',manager:'Direzione, in tedesco'}[role]);const {w,errs,T}=await boot({role,published:true}),d=w.document;await wait(200);T.members.find(m=>m.id===chi).lang=l;
 T.leaves.push({id:'lv1',business_id:'b1',member_id:'m4',kind:'malattia',date_from:'2026-12-19',date_to:'2026-12-20',days:2,status:'approved'});
 T.requests.push(P('q1',{member_id:'m3',date_from:'2026-12-29',date_to:'2026-12-29',kind:'scambio'}),P('q2',{member_id:chi,date_from:'2026-12-22',date_to:'2026-12-22',kind:'libero'}));
 T.request_days.push({id:'y1',request_id:'q1',member_id:'m3',day:'2026-12-29',shift_code:'P',status:'awaiting_manager',covered_by:'m4'},{id:'y2',request_id:'q2',member_id:chi,day:'2026-12-22',shift_code:'M',status:'approved',covered_by:'m2'});
 T.offers.push(P('o1',{request_id:'q3',request_day_id:'y3',from_member:'m3',to_member:chi,day:'2026-12-27',shift_code:'M',type:'swap',day2:'2026-12-28',shift2_code:'P',status:'pending'}));T.events.push({id:'e1',name:'Eventi',date_from:'2026-12-24',date_to:'2026-12-24',impact:'info',adjustments:[]});
 w.eval("{const _c=api;api=async(a,p={})=>window.__D&&window.__D[a]?JSON.parse(JSON.stringify(window.__D[a])):_c(a,p)}ui.month='2026-12'");
 const apri=async tab=>{w.eval("closeModal();ui.tab='"+tab+"';render()");await wait(140);return d.querySelector('#app main h2')};
 const giro=async f=>{for(const[k,v]of Object.entries(NOMI))T.members.find(m=>m.id===k).name=f(v);T.departments[0].name=f(REPARTO);T.businesses[0].name=f(HOTEL);const n=k=>f(NOMI[k]);
  w.__D={ann_list:{mine:[{id:'a1',title:'Riunione',body:'Alle 15',need_ack:true,read:false,author:n('m2'),created_at:t0}],sent:[]},team_personal:{notes:[],prefs:[{id:'f1',member_id:'m4',text:'Permesso',created_at:t0}],rules:[{id:'r1',member_id:'m3',kind:'if_other',other_member:'m4',shift_codes:['M'],shift_code:'P',weight:2,source:'manager',label:null}]},
   team_patterns:{items:[{id:'p2',member_id:'m3',name:n('m3'),department_id:'d1',label:null,date_from:'2027-01-11',date_to:null,grid:{1:['M'],3:[]},status:'pending'}]},
   calendar_history:{teams:[{department_id:'d1',name:f(REPARTO),published:true,published_at:'2026-11-24T10:00:00Z',published_by:n('boss'),groups:[{batch:'b1',at:'2026-12-01T10:00:00Z',source:'manuale',actor:n('boss'),note:null,items:['m1','m3','m4'].map(id=>({member_id:id,member:n(id),day:'2026-12-01',from:'M',to:'R'}))}]}]}};
  w.eval('ui.perso={};ui.ann=null;for(const k in STO)delete STO[k];loadAll().then(()=>render())');await wait(250);const R=[];
  for(const tab of PAGINE){await apri(tab);const S=scritte(d.querySelector('#app'));for(const a of['stoback','patnew','pollnew']){const b=d.querySelector('#app main [data-act="'+a+'"]');if(b){b.click();await wait(60);S.push(...scritte(d.querySelector('#modal')));await apri(tab)}}for(const x of S)R.push(tab+': '+torna(x).replace(/\d\d:\d\d/g,'ora'))}return R};
 const A=await giro(quasi),B=await giro(x=>x),via=[...A],piu=[];for(const x of B){const i=via.indexOf(x);if(i>=0)via.splice(i,1);else piu.push(x)}
 ok('nomi uguali a parole dell\'app: in '+PAGINE.length+' pagine cambiano solo i nomi ('+A.length+' scritte)',A.length>500&&!via.length&&!piu.length,['atteso',via.slice(0,8),'trovato',piu.slice(0,8)]);
 const tutto=B.join('\n');ok('… e i nomi ci sono davvero',(role==='emp'?['Domenica','Natale Mattina · 18 Dec','Immacolata Di Maggio','Eventi','Hotel Primo Maggio']:role==='fom'?['Domenica · Tue 29 Dec','Immacolata Di Maggio','Libero Riposo','Eventi','Hotel Primo Maggio']:['Domenica','Natale Mattina','Immacolata Di Maggio','Eventi','Hotel Primo Maggio']).every(n=>tutto.includes(n)),Object.values(NOMI).filter(n=>!tutto.includes(n)));
 T.members.find(m=>m.id===chi).name='G. Rossi';T.departments[0].name='cucina';w.eval('loadAll().then(()=>render())');await wait(200);
 ok('saluto con un nome abbreviato',flat(await apri('dashboard'))===(l==='de'?'Hallo G.':'Hi G.'),flat(d.querySelector('#app main h2')));if(role==='emp')ok('titolo con il reparto scritto minuscolo',flat(await apri('reparto'))==='cucina shifts',flat(d.querySelector('#app main h2')));
 ok('nessun errore',!errs.length,errs.join(' | '))}
console.log(bad?'NOMI: '+bad+' PROBLEMI':'NOMI: TUTTO OK');process.exit(bad?1:0);
