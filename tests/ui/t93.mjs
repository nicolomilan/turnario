// v159: turni preparati a mese già iniziato. I giorni passati non si possono più coprire, quindi non sono "turni scoperti": né nei numeri, né nel voto, né nella spiegazione.
import {boot} from './h.mjs';import {avvia} from './server.mjs';import {planVariants} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const REGOLE={maxConsec:5,maxConsecEx:6,minRest:11,restPerWeek:2,restAfterNight:2,restBlock:3,freeWeekends:1,noSingleDays:true};
const TURNI=[['M','07:00','15:00',2],['P','15:00','23:00',2],['N','23:00','07:00',1]].map(([code,start_time,end_time,need],i)=>({id:'s'+i,code,name:code,start_time,end_time,need,break_min:30,position:i}));
const persone=k=>Array.from({length:k},(_,i)=>'p'+i),dow=d=>new Date(2027,5,d+1).getDay(); // giugno 2027, 30 giorni
const mese=(k,o={})=>({shifts:TURNI,memberIds:persone(k),n:30,dow,rules:REGOLE,seedBase:77,...o}),passato=(k,dal,f=()=>'R')=>Object.fromEntries(persone(k).map((e,i)=>[e,Object.fromEntries(Array.from({length:dal},(_,d)=>[d,{code:f(i,d)}]))]));
const vuoti=(seq,dal=0)=>{let m=0;for(let d=dal;d<30;d++)for(const s of TURNI)m+=Math.max(0,s.need-Object.values(seq).filter(q=>q[d]===s.code).length);return m};
// Value: protects=il numero dei turni scoperti è quello vero, così la versione scelta è davvero la migliore; fails_when=contano anche i giorni passati (15 giorni vuoti davano 75 scoperti e voto 0 su 100) o
//   un posto coperto più tardi da un rinforzo resta contato come vuoto; why_new=visto preparando i turni il 16 del mese (v159); seam=motore vero, ricontato a mano dai turni finiti; no_claim=quanti turni restano scoperti
console.log('Il numero dei turni scoperti');
{const casi=[['mese già iniziato, prima niente',mese(9,{from:15,fixed:passato(9,15)}),15],['mese già iniziato, prima qualche turno',mese(9,{from:15,fixed:passato(9,15,(i,d)=>i<2&&d>9?'M':'R')}),15],
  ['mese già iniziato e poche persone',mese(5,{from:20,fixed:passato(5,20)}),20],['mese intero con poche persone',mese(5),0],['mese intero, un riposo a settimana',mese(6,{rules:{...REGOLE,restPerWeek:1,maxConsec:6}}),0],
  ['mese intero, un rinforzo copre un posto rimasto vuoto',mese(7,{rules:{...REGOLE,restPerWeek:1,maxConsec:6},memberRules:{p0:[{kind:'only_shifts',shift_codes:['M']}]},seedBase:1}),0]];
 for(const [nome,o,dal] of casi){const V=planVariants(o,3,1500).map(v=>v.result),detti=V.map(r=>r.uncovered),veri=V.map(r=>vuoti(r.seq,dal));ok(`${nome}: il numero è quello dei posti davvero vuoti (${detti.join(', ')})`,detti.every((x,i)=>x===veri[i]),{detti,veri});
   if(dal)ok('  e i giorni passati restano com\'erano',V.every(r=>o.memberIds.every(e=>r.seq[e].slice(0,dal).every((c,d)=>c===o.fixed[e][d].code))))}
 const r=planVariants(casi[0][1],3,1500).map(v=>v.result.uncovered);ok('con le persone che servono, dal 16 in poi è tutto coperto',r.every(x=>x===0),r);
 const intero=JSON.stringify(planVariants(mese(9),2,1500).map(v=>v.result.seq));ok('per un mese intero i turni sono gli stessi, con o senza il giorno di inizio',intero===JSON.stringify(planVariants(mese(9,{from:0}),2,1500).map(v=>v.result.seq)))}
// Value: protects=chi prepara i turni a metà mese vede il voto vero; fails_when=il server non dice al motore da che giorno si parte; why_new=come sopra; seam=server vero su un hotel finto; no_claim=il voto esatto
console.log('Dal server');
{const {T,chiama}=await avvia('2027-06-16T08:00:00Z');const P=(id,role,department_id)=>({id,user_id:id,business_id:'h',department_id,name:id,email:'',role,active:true,skills:[],created_at:'2027-01-10T09:00:00+00:00'}),giorno=d=>'2027-06-'+String(d+1).padStart(2,'0');
 T.businesses=[{id:'h',name:'Hotel finto',plan:'illimitato',rules:REGOLE,created_at:'2027-06-15T00:00:00Z'}];T.departments=[{id:'r',business_id:'h',name:'Reception',scheduler_id:null,deputy_id:null}];T.members=[P('direttore','manager',null),...persone(9).map(x=>P(x,'employee','r'))];T.shift_types=TURNI.map(s=>({...s,business_id:'h',department_id:'r',color:'#fff'}));
 const g=await chiama('direttore','generate',{month:'2027-06',department_id:'r',from:'2027-06-20'});ok('dal giorno scelto (20 giugno), mese vuoto: niente scoperti',g.stato===200&&g.from==='2027-06-20'&&g.variants.every(v=>v.metrics.uncovered===0),g.variants?g.variants.map(v=>v.metrics.uncovered):g);
 T.assignments=g.variants[0].rows.map(r=>({business_id:'h',member_id:r[0],day:giorno(r[1]),code:r[2],skill:null}));
 const o=await chiama('direttore','generate',{month:'2027-06',department_id:'r'});ok('mese già iniziato: si parte da oggi e i giorni passati non contano',o.stato===200&&o.from==='2027-06-16'&&o.variants.every(v=>v.metrics.uncovered<=2),o.variants?[o.from,o.variants.map(v=>v.metrics.uncovered)]:o)}
// Value: protects=la spiegazione del numero elenca solo giorni che si possono ancora coprire; fails_when=toccando "scoperti" si legge un giorno passato; why_new=come sopra; seam=pagina vera con un finto server; no_claim=l'ordine dell'elenco
console.log('Nella pagina');
{const {w,errs}=await boot({published:false});w.eval(`ui.month='2026-12';ui.dept='d1'`);
 w.eval("(()=>{const f=api;api=async(a,p)=>{const r=await f(a,p);if(a==='generate'&&r.variants){r.from='2026-12-10';r.variants.forEach(v=>{v.rows=[];v.metrics.uncovered=5})}return r}})();computePlan({from:'2026-12-10'})");await wait(500);
 const D=w.document,c=[...D.querySelectorAll('#modal .mets>div')].find(x=>/scopert/i.test(x.textContent));ok('ogni versione dice quanti turni sono scoperti',!!c,D.querySelector('#modal')?.textContent.slice(0,200));
 c?.click();await wait(50);const voci=[...D.querySelectorAll('#modal .vexp li')].map(x=>x.textContent),giorni=voci.map(x=>+/(\d+) dic/.exec(x)?.[1]);ok('un tocco elenca i giorni, solo dal 10 in poi',giorni.length>0&&giorni.every(x=>x>=10),voci);ok('… e dice quale turno manca',voci.length>0&&voci.every(x=>/· [A-Z]{1,3}( · [^(]+)? \(\d+\/\d+\)$/.test(x)),voci);
 ok('nessun errore',!errs.length,errs.slice(0,2))}
console.log(bad?`\nMESE GIÀ INIZIATO: ${bad} PROBLEMI`:'\nMESE GIÀ INIZIATO: TUTTO OK');process.exit(bad?1:0);
