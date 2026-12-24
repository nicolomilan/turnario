// v153: al massimo un turno in più al mese, solo per coprire un buco (regola decisa da Nicolò il 19/12/2026).
// Il motore conta prima le celle fisse di tutto il mese, gli scambi di comodità non danno ore oltre il contratto,
// e ogni versione dice chi ha il turno in più ("Turno in più: Giulia +8 h").
import {boot} from './h.mjs';
import {generateDept,netMinutes,targetDays} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x??'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const SEEDS=[...Array(12).keys()].map(i=>(i+1)*31);
const base={maxConsec:5,maxConsecEx:6,minRest:11,restPerWeek:2,restAfterNight:2,restBlock:3,freeWeekends:1,noSingleDays:true};

console.log('Monte ore: un turno in più al massimo, seme per seme');
{const shifts=[{code:'A',start_time:'06:30',end_time:'14:30',break_min:30,need:2},{code:'C',start_time:'07:30',end_time:'11:30',need:1},{code:'P',start_time:'14:00',end_time:'21:30',break_min:30,need:2},{code:'AP',start_time:'17:30',end_time:'21:30',need:1}];
 const rules={...base,maxWeekHours:40},ids='abcdefghijk'.split(''),n=31,dow=d=>(d+1)%7,H=Object.fromEntries(shifts.map(s=>[s.code,netMinutes(s)/60]));
 const T=Object.fromEntries(ids.map(e=>[e,177]));T.k=88;
 let worst=-99,overOk=true,unc=0,msg='';
 for(const seed of SEEDS){const r=generateDept({shifts,memberIds:ids,n,rules,seed,dow,hoursT:T});
  for(const e of ids){const h=r.seq[e].reduce((a,c)=>a+(H[c]||0),0),x=Math.round((h-T[e])*2)/2;worst=Math.max(worst,h-T[e]);
   const o=r.over[e];if(x>1?!(o&&o.hours===x):!!o){overOk=false;msg=`seme ${seed}, ${e}: ${h} ore, over ${JSON.stringify(o)}`}}
  unc+=r.uncovered}
 ok('nessuno oltre il monte di più di 9 ore (un turno), in nessuno dei 12 semi',worst<=9,worst);
 ok('"over" dice chi ha ore in più e quante (oltre la tolleranza di 1 ora)',overOk,msg);
 ok('nessun turno scoperto',unc===0,unc)}

// Value: protects=al massimo un turno in più anche con turni corti; fails_when=il margine torna a contare solo le ore (9: ci stanno due
//   turni da 4); why_new=sopra i turni sono da 7,5 ore; seam=none; no_claim=chi resta senza copertura lo dice "uncovered"
console.log('Turni corti');
{const shifts=[{code:'C',start_time:'07:00',end_time:'11:00',need:3}],ids=['a','b','c'],n=31,dow=d=>(d+1)%7;let max=0,min=99,unc=0;
 // 16 ore a settimana con turni da 4 ore: 71 ore = 17 turni (fino a 72 con la tolleranza), 18 è il contratto, 19 con il turno in più
 for(const seed of SEEDS){const r=generateDept({shifts,memberIds:ids,n,rules:base,seed,dow,hoursT:{a:71,b:71,c:71}});unc+=r.uncovered;
  for(const e of ids){const k=r.seq[e].filter(c=>c!=='R').length;max=Math.max(max,k);min=Math.min(min,k)}}
 ok('part time da 71 ore, turni da 4, sempre buchi da coprire: mai più di 19 turni (76 ore)',max===19,[min,max]);
 ok('i buchi ci sono davvero (altrimenti la prova non dice niente)',unc>0,unc)}

console.log('Celle fisse a fine mese');
{const shifts=[{code:'A',start_time:'06:30',end_time:'14:30',break_min:30,need:2},{code:'P',start_time:'14:00',end_time:'21:30',break_min:30,need:2}];
 const ids=['a','b','c','d','e','f','k'],n=31,dow=d=>(d+1)%7,H=Object.fromEntries(shifts.map(s=>[s.code,netMinutes(s)/60]));
 const T=Object.fromEntries(ids.map(e=>[e,177]));T.k=88;const fixed={k:{}};[24,25,26,27,28].forEach(d=>fixed.k[d]={code:'A'});
 let worst=0,kept=true;
 for(const seed of SEEDS){const r=generateDept({shifts,memberIds:ids,n,rules:base,seed,dow,hoursT:T,fixed});
  worst=Math.max(worst,r.seq.k.reduce((a,c)=>a+(H[c]||0),0));if(![24,25,26,27,28].every(d=>r.seq.k[d]==='A'))kept=false}
 ok('part time da 88 ore con 37,5 ore fissate a fine mese: mai oltre 97 (prima fino a 148,5)',worst<=97,worst);
 ok('le celle fisse restano dove sono',kept)}

console.log('Contratti a giorni (senza monte ore)');
{const shifts=[{code:'M',start_time:'07:00',end_time:'15:00',need:2},{code:'P',start_time:'15:00',end_time:'23:00',need:1},{code:'N',start_time:'23:00',end_time:'07:00',need:1}];
 const ids=['m1','m2','m3','m4','m5','m6','m7'],n=31,dow=d=>(d+2)%7,T0=targetDays(n,base);
 let worst=-99,overOk=true,msg='';
 for(const seed of SEEDS){const r=generateDept({shifts,memberIds:ids,n,rules:base,seed,dow});
  for(const e of ids){const x=r.seq[e].filter(c=>c!=='R').length-T0;worst=Math.max(worst,x);const o=r.over[e];
   if(x>=1?!(o&&o.days===x):!!o){overOk=false;msg=`seme ${seed}, ${e}: ${x} giorni in più, over ${JSON.stringify(o)}`}}}
 ok('al massimo un giorno oltre i giorni del contratto',worst<=1,worst);
 ok('"over" in giorni per chi non ha il monte ore',overOk,msg)}

console.log('App · versioni dei turni');
{const {w,errs,calls}=await boot({role:'fom'});const doc=w.document;await wait(300);
 const base=w.fetch;let over={m1:{hours:8},m2:{days:1},m3:{hours:1.5}};
 w.fetch=async(url,opt)=>{if(!opt||!opt.body)return base(url,opt);const a=JSON.parse(opt.body),r=await base(url,opt);if(a.action!=='generate'||a.precheck||a.simulate)return r;
  const j=await r.json();j.variants.forEach((v,i)=>{if(i===0)v.over=over;else if(over)v.over={}});return{ok:true,status:200,json:async()=>j}};
 w.eval("ui.dept='d1';ui.tab='turni';render()");await wait(150);w.eval("computePlan({})");await wait(400);
 const lines=()=>[...doc.querySelectorAll('#modal .overl')].map(p=>p.textContent.replace(/\s+/g,' ').trim());
 ok('una riga nella versione che ha turni in più, dal più grande (1 giorno ≈ 8 ore)',lines().length===1&&lines()[0]==='Turno in più: Persona +8 h · Persona +1 giorno · Persona +1,5 h',lines());
 ok('le versioni senza turni in più non hanno la riga',doc.querySelectorAll('#modal .vcard').length===3&&doc.querySelectorAll('#modal .vcard .overl').length===1);
 w.eval("closeModal();D.me.lang='en'");await w.eval("caricaLingua('en')");over={m2:{days:2}};w.eval("computePlan({})");await wait(400);
 ok('in inglese per il capo reparto che ha scelto l\'inglese',lines()[0]==='Extra shift: Persona +2 days',lines());
 w.eval("closeModal();D.me.lang='it'");over=null;w.eval("computePlan({})");await wait(400);
 ok('server di prima (nessun campo "over"): nessuna riga',!doc.querySelector('#modal .overl')&&doc.querySelectorAll('#modal .vcard').length===3);
 ok('nessun errore',!errs.length,errs.join(' | '))}
console.log(bad?`TURNO IN PIÙ: ${bad} PROBLEMI`:'TURNO IN PIÙ: TUTTO OK');process.exit(bad?1:0);
