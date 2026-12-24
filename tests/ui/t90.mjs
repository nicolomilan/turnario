// v155: scambi di turno. Il giorno "in cambio" deve ancora venire: mai un giorno passato, mai un turno di oggi già cominciato. Server vero (main.ts) con un database in memoria.
import {avvia} from './server.mjs';import {boot} from './h.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};
const {T,chiama}=await avvia('2026-12-22T10:30:00Z'); // a Roma le 11:30 del 22 dicembre
const p=(id,name,x={})=>({id,name,business_id:'b',user_id:'u-'+id,active:true,role:'employee',department_id:'d',email:id+'@esempio.it',lang:'it',skills:[],...x});
T.businesses=[{id:'b',name:'Hotel',created_at:'2026-12-22T08:00:00Z',rules:{minRest:11,maxConsec:5,maxConsecEx:6,restAfterNight:2,restBlock:0,freeWeekends:0,sendTo:3}}];T.departments=[{id:'d',business_id:'b',name:'Ricevimento',scheduler_id:'capo'}];
T.members=[p('dir','Direzione',{role:'manager',department_id:null}),p('capo','Capo'),p('a','Anna'),p('b1','Bruno'),p('c','Carla'),p('e','Dario'),p('f','Fabio')];
const s=(code,start_time,end_time)=>({id:code,business_id:'b',department_id:'d',code,name:code,start_time,end_time,start2:null,end2:null,break_min:0,need:1,position:0});
T.shift_types=[s('M','07:00','15:00'),s('P','15:00','23:00')];
const g=d=>'2026-12-'+String(d).padStart(2,'0'),t=(m,d,code)=>({member_id:m,day:g(d),code,business_id:'b'}),PRIMA=JSON.stringify(T);
// uno solo può essere lo scambio di ognuno: Bruno un giorno passato, Carla un turno di oggi già cominciato, Dario un turno di stasera, Fabio un giorno che deve venire
T.assignments=[t('a',23,'M'),t('b1',14,'M'),t('c',22,'M'),t('e',22,'P'),t('f',28,'M')];
{ // Value: protects=nessuno scambia con un giorno già lavorato; fails_when=si guarda solo il giorno chiesto e non quello in cambio; why_new=scambi mai provati col server; seam=swap_options + propose_swap; no_claim=orari personali diversi dal turno
  const L=(await chiama('u-a','swap_options',{day:g(23)})).options||[],giorni=L.map(x=>x.name+' '+x.day2.slice(8)).sort();
  ok('scambi diretti: solo stasera e i giorni che devono venire',JSON.stringify(giorni)==='["Dario 22","Fabio 28"]',giorni);
  const passato=await chiama('u-a','propose_swap',{day:g(23),day2:g(14),to_member:'b1'}),iniziato=await chiama('u-a','propose_swap',{day:g(23),day2:g(22),to_member:'c'});
  ok('proposta con un giorno passato in cambio: rifiutata',passato.stato===409,passato);ok('proposta con un turno di oggi già cominciato: rifiutata',iniziato.stato===409,iniziato);
  const buona=await chiama('u-a','propose_swap',{day:g(23),day2:g(28),to_member:'f'});ok('proposta con un giorno che deve venire: inviata',buona.stato===200&&(T.offers||[]).length===1,buona);
  // Value: protects=una proposta accettata tardi non cambia turni già fatti; fails_when=accept_offer non ricontrolla il giorno in cambio; why_new=come sopra; seam=accept_offer; no_claim=decisione del responsabile
  const o=T.offers[0];o.day2=g(21);o.shift2_code='M';T.assignments.push(t('f',21,'M'));const prima=JSON.stringify(T.assignments);const r=await chiama('u-f','accept_offer',{offer_id:o.id});
  ok('accettata quando il giorno in cambio è passato: niente cambia',r.ok!==true&&JSON.stringify(T.assignments)===prima,r)}
{ // Value: protects=malattia e richieste automatiche propongono solo giorni futuri in cambio; fails_when=la ricerca automatica guarda tutto il mese; why_new=visto preparando il video (16 giugno, in cambio il 15); seam=create_request, report_absence; no_claim=qualità della scelta
  const nuovo=JSON.parse(PRIMA);for(const k in T)delete T[k];Object.assign(T,nuovo);T.assignments=[];
  // tutti di mattina, cinque giorni di lavoro e due di riposo in giorni diversi: hanno già i giorni del contratto, quindi si propone solo uno scambio.
  // Mercoledì 23 il riposo in cambio più vicino sarebbe domenica 20 (passato) come sabato 26 (futuro): deve uscire il 26
  const RIPOSI={a:[6,0],b1:[1,2],c:[3,4],e:[5,6],f:[0,1]};
  for(const m in RIPOSI)for(let d=1;d<=31;d++)if(!RIPOSI[m].includes(new Date(g(d)+'T12:00:00Z').getUTCDay()))T.assignments.push(t(m,d,'M'));
  let n=0;for(const d of [g(23),g(24),g(28)]){const r=await chiama('u-a','create_request',{from:d,to:d});if(r.stato!==200)console.log('   ',d,JSON.stringify(r).slice(0,160))}
  const sw=(T.offers||[]).filter(o=>o.type==='swap');n=sw.length;ok('richieste automatiche: ci sono scambi proposti',n>0,(T.offers||[]).map(o=>o.type));
  ok('richieste automatiche: in cambio sempre un giorno che deve venire',sw.every(o=>o.day2>g(22)||(o.day2===g(22)&&o.shift2_code==='P')),sw.map(o=>o.day.slice(8)+'↔'+o.day2.slice(8)+o.shift2_code));
  const q0=(T.offers||[]).length,r=await chiama('u-b1','report_absence',{from:g(23),to:g(23)});const nuovi=(T.offers||[]).slice(q0);
  ok('malattia: le proposte ai colleghi non danno in cambio giorni passati',r.stato===200&&nuovi.length>0&&nuovi.every(o=>o.type!=='swap'||o.day2>g(22)||(o.day2===g(22)&&o.shift2_code==='P')),nuovi.map(o=>o.type+' '+o.day+' '+o.day2))}
{ // Value: protects=dalla bacheca non si prende un turno passato; fails_when=si controlla solo lo stato; why_new=come sopra; seam=board_take; no_claim=pagina
  T.board_posts=[{id:'v',business_id:'b',department_id:'d',member_id:'c',day:g(20),code:'M',status:'open',created_at:'2026-12-18T10:00:00Z'}];const prima=JSON.stringify(T.assignments),r=await chiama('u-a','board_take',{id:'v'});
  ok('bacheca: un turno passato non si può prendere',r.stato===409&&JSON.stringify(T.assignments)===prima&&T.board_posts[0].status==='open',r)}
{ // Value: protects=chi apre l'app non trova da accettare o da prendere un giorno passato; fails_when=la pagina mostra tutto finché il database non scade le proposte; why_new=mancava; seam=pendingOffersForMe + boardCard; no_claim=server
  const {w,errs}=await boot({role:'emp',published:true});await new Promise(r=>setTimeout(r,250));
  const n=w.eval("(()=>{const o=(id,day)=>({id,to_member:D.me.id,from_member:'x',status:'pending',day,created_at:'2026-12-18T10:00:00Z'});D.offers=[o('ieri','2026-12-18'),o('oggi','2026-12-19'),o('domani','2026-12-20')];return pendingOffersForMe().map(x=>x.id).join()})()");
  ok('pagina: tra le proposte da accettare non ci sono giorni passati',n==='oggi,domani',n);
  const h=w.eval("(()=>{const p=(id,day)=>({id,department_id:D.me.department_id,member_id:'x',day,code:'M',status:'open'});EMP.board=[p('ieri','2026-12-18'),p('domani','2026-12-20')];return boardCard()})()");
  ok('pagina: in bacheca non ci sono turni passati',/20 dic/.test(h)&&!/18 dic/.test(h),h.slice(0,600));ok('pagina: nessun errore',errs.length===0,errs);w.eval('closeModal()')}
console.log(bad?`SCAMBI: ${bad} PROBLEMI`:'SCAMBI: TUTTO OK');process.exit(bad?1:0);
