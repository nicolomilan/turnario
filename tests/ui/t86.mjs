// v155: i riposi (decisioni del titolare, 23/12/2026): di solito almeno due giorni di fila; uno da solo va bene se dopo si lavora poco, il caso da
// evitare è 5 giorni di lavoro, un riposo e altri 5. I giorni del contratto non si perdono per questo.
// Si controllano le proprietà del mese, mai la sequenza esatta: i numeri a caso possono cambiare con la versione di Node.
import {boot} from './h.mjs';import {avvia} from './server.mjs';
import {planVariants,planMetrics,generateDept,shortRests,violations,ruleViolations,nightRestOk,exCap,targetDays,netMinutes} from '../../supabase/functions/api/logic.js';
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
// Value: protects=riposi comodi senza toccare legge, copertura, contratto, celle fisse e regole di ognuno; fails_when=la rifinitura lascia le settimane 5-1-5 o, per toglierle,
//   scopre un turno, toglie giorni del contratto, sposta le ferie o fa lavorare troppo; why_new=richiesta del titolare; seam=motore vero, con i numeri che usa il server (2 piani, 8000
//   mosse); no_claim=quanti ne restano in un mese preciso
console.log('Il mese con i riposi sistemati, contro lo stesso mese senza');
const daSoli=(q,pre)=>{const a=[...pre,...q];let k=0;for(let i=Math.max(1,pre.length);i<a.length-1;i++)if(a[i]==='R'&&a[i-1]!=='R'&&a[i+1]!=='R')k++;return k};
let soli=0,soliPrima=0,scop=0,scopPrima=0,piani=0,uno=0,unoPrima=0,manca=0,mancaPrima=0;
for(const [nome,f] of PROVE){let viol=0,fisse=0,oltre=0,sotto=0,conta=0,s=0,s0=0;
 for(const m of[1,3,6]){const o=f(m);
  const conto=V=>V.reduce((a,v)=>a+o.memberIds.reduce((b,e)=>b+shortRests(v.result.seq[e],(o.pre||{})[e]||[],d=>!!((o.fixed||{})[e]||{})[d]).length,0),0);
  const ognuno=(V,g)=>V.reduce((a,v)=>a+o.memberIds.reduce((b,e)=>b+g(v.result.seq[e],e),0),0),persi=(q,e)=>Math.max(0,targetDays(o.n,o.rules)-((o.targetAdj||{})[e]||0)-q.filter(x=>x!=='R').length);
  const senza=planVariants(o,2,0),con=planVariants(o,2,8000);s0+=conto(senza);s+=conto(con);unoPrima+=ognuno(senza,(q,e)=>daSoli(q,(o.pre||{})[e]||[]));uno+=ognuno(con,(q,e)=>daSoli(q,(o.pre||{})[e]||[]));mancaPrima+=ognuno(senza,persi);manca+=ognuno(con,persi);scopPrima+=senza.reduce((a,v)=>a+v.result.uncovered,0);scop+=con.reduce((a,v)=>a+v.result.uncovered,0);piani+=con.length;
  for(const v of con){const R=v.result;conta+=Math.abs(planMetrics(R,o.memberIds,o.shifts,o.dow).shortRests-conto([v]));
   for(const e of o.memberIds){const q=R.seq[e],w=q.filter(c=>c!=='R').length,T=targetDays(o.n,o.rules)-((o.targetAdj||{})[e]||0);
    viol+=violations([...((o.pre||{})[e]||[]),...q],o.shifts,{...o.rules,maxConsec:exCap(o.rules)})+ruleViolations(q,(o.memberRules||{})[e]||[],o.dow);
    for(const[d,c]of Object.entries((o.fixed||{})[e]||{}))if(q[d]!==c.code)fisse++;
    if(w>T&&!(R.over||{})[e])oltre++;if(w<T-2)sotto++}}}
 soli+=s;soliPrima+=s0;
 ok(`${nome}: riposi scomodi da ${s0} a ${s}`,s<=s0*.15,[s0,s]);ok(`${nome}: nessuna legge o regola personale rotta, celle fisse ferme`,!viol&&!fisse,{viol,fisse});
 ok(`${nome}: nessuno oltre i giorni del contratto`,!oltre,oltre);ok(`${nome}: il numero mostrato è quello vero`,!conta,conta);if(!/regole/.test(nome))ok(`${nome}: a nessuno mancano più di due giorni`,!sotto,sotto)}
ok(`in tutto meno di un riposo scomodo ogni due mesi (${soli} in ${piani})`,soli<=piani/2,soli);
ok(`i riposi da soli diminuiscono (${unoPrima} senza, ${uno} con)`,uno<unoPrima*.85,[unoPrima,uno]);
ok(`giorni del contratto che mancano: ${mancaPrima} senza, ${manca} con`,manca<=mancaPrima,[mancaPrima,manca]);
ok(`copertura: turni scoperti ${scopPrima} senza, ${scop} con`,scop<=scopPrima,[scopPrima,scop]);
console.log('Quando non si fa');
{const o=mese(3,{memberIds:persone(6),rules:{...REGOLE,restPerWeek:1,maxConsec:6}}),a=JSON.stringify(planVariants(o,3,0).map(v=>v.result.seq)),b=JSON.stringify(planVariants(o,3,9000).map(v=>v.result.seq));ok('un solo riposo a settimana: il mese resta quello di prima',a===b);
 const X=(t,pre='',fisso)=>shortRests([...t],[...pre],fisso).join();ok('5 giorni, un riposo e altri 5 contano; con 3 giorni dopo no',X('MMMMMRMMMMMRR')==='5'&&X('MMMMMRMMMRR')===''&&X('MMMMMRMMMMRR')==='5'&&X('MMMRRMMMMM')==='');
 ok('un giorno fissato (ferie, richiesta) non conta; a cavallo del mese conta anche il mese prima',X('MRMMMMM','',d=>d===1)===''&&X('RMMMM','MM')==='0'&&X('MMMMRR','MMR')==='-1'&&X('MR','')==='');
 const s={shifts:[{code:'M',start_time:'08:00',end_time:'16:00',need:1}],memberIds:['a'],n:31,dow:dow(1),rules:REGOLE,seed:7};ok('una persona sola: nessun errore',generateDept({...s,refine:9000}).seq.a.length===31)}
{const ids=persone(11),n=gg(1),turni=[{code:'A',start_time:'06:30',end_time:'14:30',break_min:30,need:2},{code:'C',start_time:'07:30',end_time:'11:30',need:1},{code:'P',start_time:'14:00',end_time:'21:30',break_min:30,need:2},{code:'AP',start_time:'17:30',end_time:'21:30',need:1}];
 const ore=Object.fromEntries(ids.map(e=>[e,Math.round(40*n/7)]));ore.p10=Math.round(20*n/7);const H=Object.fromEntries(turni.map(s=>[s.code,netMinutes(s)/60]));let troppe=0;
 for(const v of planVariants({shifts:turni,memberIds:ids,n,dow:dow(1),rules:{...REGOLE,maxWeekHours:40},hoursT:ore,seedBase:5},4,12000))for(const e of ids)if(v.result.seq[e].reduce((a,c)=>a+(H[c]||0),0)>ore[e]+1.01&&!(v.result.over||{})[e])troppe++;
 ok('monte ore: nessuno supera le ore del contratto, part time compreso',!troppe,troppe)}
// Value: protects=il calcolo dei turni arriva sempre in fondo; fails_when=con i riposi scelti una persona non ha un mese possibile (a chiamata con un massimo a
//   settimana, notti a fine mese prima, una persona in più) e una sua casella resta senza turno; why_new=errore della v155 (v156); seam=motore e server veri; no_claim=quanto è comodo il mese
console.log('Quando i riposi scelti non vanno bene per qualcuno');
{const codici=new Set([...T4.map(s=>s.code),'R']),notti=['M','M','R','R','N','N','N'];let fermi=0,strani=0,troppi=0,k=0;
 for(const [,o] of[['a chiamata',{memberIds:persone(10),memberRules:{p8:[{kind:'max_per_week',value:2}],p9:[{kind:'max_per_week',value:3}]},caps:{p8:9,p9:13},targetAdj:{p8:21,p9:17}}],
  ['a chiamata con un minimo',{memberIds:persone(10),memberRules:{p8:[{kind:'max_per_week',value:2}],p9:[{kind:'max_per_week',value:3}]},caps:{p8:9,p9:13},targetAdj:{p8:13,p9:9}}],['notti a fine mese',{memberIds:persone(10),pre:{p0:notti,p1:notti,p2:['R','R','N','N','N','N','R']}}]])
  for(const m of[2,5,8,11]){k++;try{for(const v of planVariants(mese(m,o),2,3000))for(const e of o.memberIds){const q=v.result.seq[e];if(q.length!==gg(m)||q.some(c=>!codici.has(c)))strani++;
    if(ruleViolations(q,(o.memberRules||{})[e]||[],dow(m)))troppi++}}catch(x){fermi++}}
 ok(`a chiamata e notti a fine mese: ${k} mesi calcolati, nessuno interrotto`,!fermi,fermi);ok('ogni casella è un turno o un riposo',!strani,strani);ok('chi ha un massimo di giorni a settimana non lo supera',!troppi,troppi)}
// Value: protects=i riposi si sistemano anche quando la prima strada costa un sesto giorno di fila: se ne cerca un'altra; fails_when=la sistemazione scartata riporta il mese di prima con
//   tutti i suoi riposi da soli (da 21 a 25 in una versione); why_new=visto con numeri di partenza diversi, su Linux (v157); seam=motore vero; no_claim=quanti riposi da soli restano in un mese preciso
console.log('Quando la prima sistemazione non si può tenere');
{let peggio=0,k=0;for(let m=1;m<=12;m++)for(const v of planVariants(mese(m,{memberIds:persone(12),shifts:[['M','07:00','15:00',4],['P','15:00','23:00',3],['N','23:00','07:00',1]].map(([code,start_time,end_time,need])=>({code,start_time,end_time,need,break_min:30}))}),2,8000)){k++;peggio=Math.max(peggio,v.result.parts.short)}
 ok(`12 persone con il personale contato: ${k} versioni, mai più di un riposo scomodo a testa (al massimo ${peggio} in 12)`,k===36&&peggio<=12,peggio)}
// Value: protects=dopo le notti i riposi della regola, sempre; fails_when=l'ultimo passo del calcolo toglie una notte in mezzo a una serie per dividere meglio i giorni ("notte, riposo, notte");
//   why_new=difetto vecchio, visto provando reparti grandi (v157); seam=motore vero; no_claim=ritmo sonno-veglia, che si piega solo se un turno resterebbe scoperto
console.log('Riposi dopo le notti');
{let rotti=0,mesi=0;const N=new Set(['N']);for(const rpw of[1,2])for(const k of[9,18])for(let m=1;m<=12;m++){const o=mese(m,{memberIds:persone(k),shifts:T4.map((s,i)=>({...s,optional:false,need:(k===9?[2,1,1,1]:[4,2,3,2])[i]})),rules:{...REGOLE,restPerWeek:rpw,maxConsec:rpw===1?6:5}});
  for(const v of planVariants(o,2,0)){mesi++;if(o.memberIds.some(e=>v.result.seq[e].some((c,d,q)=>c!=='R'&&!nightRestOk(q,d,c,N,2))))rotti++}}
 ok(`${mesi} mesi: mai un riposo da solo tra due notti`,!rotti,rotti)}
// Value: protects=anche un reparto molto grande sta nel tempo che il server concede a una richiesta (oltre risponde 546 e il calcolo si perde); fails_when=il motore non guarda il tempo
//   o, quando è finito, lascia un mese a metà; why_new=la regola dei riposi ha reso il calcolo più pesante (v157); seam=motore e server veri; no_claim=quanti secondi su un altro computer
console.log('Quando il tempo è poco');const grande=mese(10,{memberIds:persone(40),shifts:T4.map(s=>({...s,need:s.code==='N'?3:5}))});
const costa=async f=>{const a=process.cpuUsage(),r=await f(),b=process.cpuUsage(a);return[r,Math.round((b.user+b.system)/1000)]};
{const g=grande,[,intero]=await costa(()=>planVariants(g,2,8000)),[corto,poco]=await costa(()=>planVariants(g,2,8000,1));
 const buono=(V,o)=>V.length===3&&V.every(v=>o.memberIds.every(e=>{const q=v.result.seq[e];return q.length===o.n&&q.every(c=>c==='R'||o.shifts.some(s=>s.code===c))&&!violations(q,o.shifts,{...o.rules,maxConsec:exCap(o.rules)})&&q.filter(c=>c!=='R').length<=targetDays(o.n,o.rules)}));
 ok('40 persone e il tempo già finito: tre mesi interi e in regola, con molto meno calcolo',buono(corto,g)&&poco<intero*.6,{intero,poco});
 const p=mese(4),seq=V=>JSON.stringify(V.map(v=>v.result.seq));ok('se il tempo basta, il mese è identico a quello calcolato senza limite',seq(planVariants(p,2,3000,1e9))===seq(planVariants(p,2,3000)));
}
console.log('Dal server alla pagina');
{const {T,chiama}=await avvia('2026-12-22T10:00:00Z');const P=(id,role,department_id)=>({id,user_id:id,business_id:'h',department_id,name:id,email:'',role,active:true,skills:[],created_at:'2026-01-10T09:00:00+00:00'});
 T.businesses=[{id:'h',name:'Hotel finto',plan:'illimitato',rules:REGOLE,created_at:'2026-12-20T00:00:00Z'}];T.departments=[{id:'r',business_id:'h',name:'Reception',scheduler_id:null,deputy_id:null}];
 T.members=[P('direttore','manager',null),...persone(7).map(x=>P(x,'employee','r'))];T.shift_types=T4.filter(s=>s.code!=='C').map(s=>({...s,business_id:'h',department_id:'r',color:'#fff'}));
 const VUOTO=JSON.stringify(T);T.cell_locks=[{business_id:'h',member_id:'p0',day:'2027-01-10'}];T.assignments=[{business_id:'h',member_id:'p0',day:'2027-01-10',code:'M',skill:null}];
 const caso=Math.random,vero=performance.now;Math.random=()=>0.5;performance.now=()=>0; // il server parte da un numero a caso e ha un tempo massimo: qui numero fisso e orologio fermo, così l'esito non cambia da una volta all'altra
 const r=await chiama('direttore','generate',{month:'2027-01',department_id:'r'});Math.random=caso;performance.now=vero;
 ok('tre versioni, ognuna con il numero dei riposi scomodi e chi li ha',r.stato===200&&r.variants.length===3&&r.variants.every(v=>v.metrics.shortRests<=2&&Object.values(v.shortRests).flat().length===v.metrics.shortRests),r.variants?r.variants.map(v=>[v.metrics.shortRests,v.shortRests]):r);
 ok('la casella bloccata resta com\'era in tutte',r.stato===200&&r.variants.every(v=>v.rows.some(x=>x[0]==='p0'&&x[1]===9&&x[2]==='M')));
 ok('niente salvato nei turni finché non si applica',T.assignments.length===1);
 T.contracts=[{business_id:'h',member_id:'p6',kind:'call',hours_week:0,days_per_week:2,min_week:0,max_week:2,only_if_needed:false}];
 const g=await chiama('direttore','generate',{month:'2027-02',department_id:'r'});ok('con una persona a chiamata le versioni arrivano',g.stato===200&&g.variants.length===3,g.error);
 const contratti=[{days_per_week:5},{days_per_week:3,part_days:[5,6,0]},{days_per_week:2}],R=[];for(const contract of contratti)R.push(await chiama('direttore','generate',{month:'2027-02',department_id:'r',simulate:{exclude:[],extra:1,contract}}));
 ok('"Valuta un\'assunzione": tempo pieno, solo fine settimana e a chiamata si calcolano',R.every(x=>x.stato===200&&x.variants[0].rows.length>0&&x.variants[0].rows.every(y=>['M','P','N'].includes(y[2]))),R.map(x=>[x.stato,x.error]));
 // 40 persone e un orologio mille volte più veloce: il tempo concesso dal server finisce subito
 for(const k in T)delete T[k];Object.assign(T,JSON.parse(VUOTO));T.members=[P('direttore','manager',null),...grande.memberIds.map(x=>P(x,'employee','r'))];T.shift_types=grande.shifts.map(s=>({...s,business_id:'h',department_id:'r',color:'#fff'}));
 // lo stesso mese con l'orologio fermo ha tutto il tempo: se il limite c'è, con quello veloce restano più riposi da sistemare (si guarda il risultato, non i secondi: quelli cambiano da un computer all'altro)
 const ottobre=async ora=>{Math.random=()=>0.5;performance.now=ora;const g=await chiama('direttore','generate',{month:'2027-10',department_id:'r'});Math.random=caso;performance.now=vero;return g},pieno=await ottobre(()=>0),z=await ottobre(()=>vero.call(performance)*1000),scomodi=g=>g.variants?g.variants.reduce((a,v)=>a+v.metrics.shortRests,0):g.error;
 ok('il server dà al calcolo un tempo massimo: finito quello, le tre versioni arrivano lo stesso',z.stato===200&&z.variants.length===3&&pieno.stato===200&&scomodi(z)>scomodi(pieno)*2,{'con tutto il tempo':scomodi(pieno),'con poco tempo':scomodi(z),stato:z.stato})}
for(const [rpw,vede] of[[2,true],[1,false]]){const {w,text,errs}=await boot({published:false});w.eval(`ui.month='2026-12';ui.dept='d1';D.business.rules.restPerWeek=${rpw}`);
 w.eval("(()=>{const f=api;api=async(a,p)=>{const r=await f(a,p);if(a==='generate'&&r.variants)r.variants.forEach((v,i)=>{v.metrics.shortRests=i+1;v.shortRests={[ui.dept==='d1'?D.members.find(m=>m.department_id==='d1').id:'x']:[-1,8].slice(0,i+1)}});return r}})();computePlan({})");await wait(500);
 const D=w.document,celle=[...D.querySelectorAll('#modal .mets>div')].filter(x=>/riposi scomodi/.test(x.textContent));ok(`${rpw} riposi a settimana: il numero ${vede?'si vede in ogni versione':'non c\'è'}`,celle.length===(vede?3:0),celle.length);
 if(vede){celle[0].click();await wait(50);const x=D.querySelector('#modal .vexp');ok('un tocco spiega che cosa vuol dire e dice chi e quando, anche nel mese prima',!!x&&/almeno quattro giorni di lavoro di fila/.test(x.textContent)&&/30 nov, .*9 dic/.test(x.textContent),x&&x.textContent)}
 ok('nessun errore',!errs.length,errs.slice(0,2))}
console.log(bad?`\nRIPOSI: ${bad} PROBLEMI`:'\nRIPOSI: TUTTO OK');process.exit(bad?1:0);
