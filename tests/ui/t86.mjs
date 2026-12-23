// v155: i riposi escono a coppie (decisione del titolare, 23/12/2026): almeno due giorni di fila ogni volta che legge e copertura lo permettono.
// Si controllano le proprietà del mese, mai la sequenza esatta: i numeri a caso possono cambiare con la versione di Node.
import {boot} from './h.mjs';import {avvia} from './server.mjs';
import {planVariants,planMetrics,generateDept,singleRests,violations,ruleViolations,exCap,targetDays,netMinutes} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const REGOLE={maxConsec:5,maxConsecEx:6,minRest:11,restPerWeek:2,restAfterNight:2,restBlock:3,freeWeekends:1,noSingleDays:true};
const T4=[['M','07:00','15:30'],['C','10:30','19:30'],['P','15:00','23:30'],['N','23:00','07:10']].map(([code,start_time,end_time],i)=>({id:'s'+i,code,name:code,start_time,end_time,need:1,break_min:30,position:i,optional:code==='C'}));
const persone=k=>Array.from({length:k},(_,i)=>'p'+i),dow=m=>d=>new Date(2027,m-1,d+1).getDay(),gg=m=>new Date(2027,m,0).getDate();
const mese=(m,o={})=>({shifts:T4,memberIds:persone(8),n:gg(m),dow:dow(m),rules:REGOLE,seedBase:m*991,...o});
const PRIMA={p0:['M','M','M','R','R','P','P'],p1:['N','N','N','N','R','R','M'],p2:['P','P','P','P','P','R','R'],p3:['R','R','M','M','M','M','R'],p4:['M','M','M','M','R','R','P'],p5:['R','N','N','N','N','R','R'],p6:['M','P','P','R','R','M','M'],p7:['P','R','R','M','M','M','M']};
const FISSE={p0:Object.fromEntries([4,5,6,7,8,9,10].map(d=>[d,{code:'R'}])),p1:Object.fromEntries([15,16,17].map(d=>[d,{code:'M'}])),p2:{12:{code:'R'}}};
const PERSONALI={p3:[{kind:'only_shifts',shift_codes:['M','P']}],p4:[{kind:'max_per_month',shift_code:'N',value:3}],p5:[{kind:'unavailable_weekday',weekday:0}],p6:[{kind:'max_weekends_per_month',value:2}]};
const PROVE=[['reception, 8 persone',m=>mese(m)],['celle fisse, ferie e mese prima',m=>mese(m,{fixed:FISSE,pre:PRIMA,targetAdj:{p0:5}})],['regole personali',m=>mese(m,{memberIds:persone(9),memberRules:PERSONALI})],
 ['pulizie, 12 persone',m=>mese(m,{memberIds:persone(12),shifts:[{code:'M',start_time:'08:00',end_time:'16:00',need:5,break_min:30},{code:'P',start_time:'14:00',end_time:'22:00',need:2,break_min:30}]})]];
// Value: protects=riposi doppi senza toccare legge, copertura, celle fisse e regole di ognuno; fails_when=la rifinitura smette di unire i riposi o, per unirli, scopre un turno,
//   sposta le ferie o fa lavorare troppo; why_new=richiesta del titolare; seam=motore vero; no_claim=quanti riposi soli restano in un mese preciso
console.log('Il mese con i riposi a coppie, contro lo stesso mese senza');
let soli=0,soliPrima=0,scop=0,scopPrima=0,piani=0;
for(const [nome,f] of PROVE){let viol=0,fisse=0,oltre=0,sotto=0,conta=0,s=0,s0=0;
 for(const m of[1,3,6]){const o=f(m);
  const conto=V=>V.reduce((a,v)=>a+o.memberIds.reduce((b,e)=>b+singleRests(v.result.seq[e],(o.pre||{})[e]||[],d=>!!((o.fixed||{})[e]||{})[d]),0),0);
  const senza=planVariants(o,5,0),con=planVariants(o,5,12000);s0+=conto(senza);s+=conto(con);scopPrima+=senza.reduce((a,v)=>a+v.result.uncovered,0);scop+=con.reduce((a,v)=>a+v.result.uncovered,0);piani+=con.length;
  for(const v of con){const R=v.result;conta+=Math.abs(planMetrics(R,o.memberIds,o.shifts,o.dow).singles-o.memberIds.reduce((b,e)=>b+singleRests(R.seq[e],(o.pre||{})[e]||[],d=>!!((o.fixed||{})[e]||{})[d]),0));
   for(const e of o.memberIds){const q=R.seq[e],w=q.filter(c=>c!=='R').length,T=targetDays(o.n,o.rules)-((o.targetAdj||{})[e]||0);
    viol+=violations([...((o.pre||{})[e]||[]),...q],o.shifts,{...o.rules,maxConsec:exCap(o.rules)})+ruleViolations(q,(o.memberRules||{})[e]||[],o.dow);
    for(const[d,c]of Object.entries((o.fixed||{})[e]||{}))if(q[d]!==c.code)fisse++;
    if(w>T&&!(R.over||{})[e])oltre++;if(w<T-2)sotto++}}}
 soli+=s;soliPrima+=s0;
 ok(`${nome}: riposi da soli da ${s0} a ${s}`,s<=s0*.4,[s0,s]);ok(`${nome}: nessuna legge o regola personale rotta, celle fisse ferme`,!viol&&!fisse,{viol,fisse});
 ok(`${nome}: nessuno oltre i giorni del contratto`,!oltre,oltre);ok(`${nome}: il numero mostrato è quello vero`,!conta,conta);if(!/regole/.test(nome))ok(`${nome}: a nessuno mancano più di due giorni`,!sotto,sotto)}
ok(`in tutto meno di due riposi da soli per mese (${soli} in ${piani})`,soli<=piani*2,soli);
ok(`copertura: turni scoperti ${scopPrima} senza, ${scop} con`,scop<=scopPrima,[scopPrima,scop]);
console.log('Quando non si fa');
{const o=mese(3,{memberIds:persone(6),rules:{...REGOLE,restPerWeek:1,maxConsec:6}}),a=JSON.stringify(planVariants(o,3,0).map(v=>v.result.seq)),b=JSON.stringify(planVariants(o,3,9000).map(v=>v.result.seq));ok('un solo riposo a settimana: il mese resta quello di prima',a===b);
 ok('un giorno fissato (ferie, richiesta) non conta come riposo da solo',singleRests(['M','R','M','M','R','M'],[],d=>d===1)===1&&singleRests(['R','M'],['M'])===1&&singleRests(['M','R'],[])===0);
 const s={shifts:[{code:'M',start_time:'08:00',end_time:'16:00',need:1}],memberIds:['a'],n:31,dow:dow(1),rules:REGOLE,seed:7};ok('una persona sola: nessun errore',generateDept({...s,refine:9000}).seq.a.length===31)}
{const ids=persone(11),n=gg(1),turni=[{code:'A',start_time:'06:30',end_time:'14:30',break_min:30,need:2},{code:'C',start_time:'07:30',end_time:'11:30',need:1},{code:'P',start_time:'14:00',end_time:'21:30',break_min:30,need:2},{code:'AP',start_time:'17:30',end_time:'21:30',need:1}];
 const ore=Object.fromEntries(ids.map(e=>[e,Math.round(40*n/7)]));ore.p10=Math.round(20*n/7);const H=Object.fromEntries(turni.map(s=>[s.code,netMinutes(s)/60]));let troppe=0;
 for(const v of planVariants({shifts:turni,memberIds:ids,n,dow:dow(1),rules:{...REGOLE,maxWeekHours:40},hoursT:ore,seedBase:5},4,12000))for(const e of ids)if(v.result.seq[e].reduce((a,c)=>a+(H[c]||0),0)>ore[e]+1.01&&!(v.result.over||{})[e])troppe++;
 ok('monte ore: nessuno supera le ore del contratto, part time compreso',!troppe,troppe)}
console.log('Dal server alla pagina');
{const {T,chiama}=await avvia('2026-12-22T10:00:00Z');const P=(id,role,department_id)=>({id,user_id:id,business_id:'h',department_id,name:id,email:'',role,active:true,skills:[],created_at:'2026-01-10T09:00:00+00:00'});
 T.businesses=[{id:'h',name:'Hotel finto',plan:'illimitato',rules:REGOLE,created_at:'2026-12-20T00:00:00Z'}];T.departments=[{id:'r',business_id:'h',name:'Reception',scheduler_id:null,deputy_id:null}];
 T.members=[P('direttore','manager',null),...persone(7).map(x=>P(x,'employee','r'))];T.shift_types=T4.filter(s=>s.code!=='C').map(s=>({...s,business_id:'h',department_id:'r',color:'#fff'}));
 T.cell_locks=[{business_id:'h',member_id:'p0',day:'2027-01-10'}];T.assignments=[{business_id:'h',member_id:'p0',day:'2027-01-10',code:'M',skill:null}];
 const r=await chiama('direttore','generate',{month:'2027-01',department_id:'r'});
 ok('tre versioni, ognuna con il numero dei riposi da soli',r.stato===200&&r.variants.length===3&&r.variants.every(v=>v.metrics.singles>=0&&v.metrics.singles<=4),r.variants?r.variants.map(v=>v.metrics.singles):r);
 ok('la casella bloccata resta com\'era in tutte',r.stato===200&&r.variants.every(v=>v.rows.some(x=>x[0]==='p0'&&x[1]===9&&x[2]==='M')));
 ok('niente salvato nei turni finché non si applica',T.assignments.length===1)}
for(const [rpw,vede] of[[2,true],[1,false]]){const {w,text,errs}=await boot({published:false});w.eval(`ui.month='2026-12';ui.dept='d1';D.business.rules.restPerWeek=${rpw}`);
 w.eval("(()=>{const f=api;api=async(a,p)=>{const r=await f(a,p);if(a==='generate'&&r.variants)r.variants.forEach((v,i)=>{v.metrics.singles=i+1});return r}})();computePlan({})");await wait(500);
 const D=w.document,celle=[...D.querySelectorAll('#modal .mets>div')].filter(x=>/riposi da soli/.test(x.textContent));ok(`${rpw} riposi a settimana: il numero ${vede?'si vede in ogni versione':'non c\'è'}`,celle.length===(vede?3:0),celle.length);
 if(vede){celle[0].click();await wait(50);const x=D.querySelector('#modal .vexp');ok('un tocco spiega che cosa vuol dire',!!x&&/almeno due giorni di fila/.test(x.textContent),x&&x.textContent)}
 ok('nessun errore',!errs.length,errs.slice(0,2))}
console.log(bad?`\nRIPOSI A COPPIE: ${bad} PROBLEMI`:'\nRIPOSI A COPPIE: TUTTO OK');process.exit(bad?1:0);
