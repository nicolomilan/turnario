// v160: hotel con UN riposo a settimana. Anche lì i turni passano dalla sistemazione finale, che prima si faceva solo con due riposi.
// Value: protects=con un riposo a settimana non restano posti scoperti evitabili e le serie vengono pari (5 e 5), non 6 e poi 2;
//   fails_when=la sistemazione finale torna a saltare questi hotel (il motore di prima, sugli stessi mesi: 32 scoperti, 14 giorni isolati, 136 serie da 6);
//   why_new=t85 e t86 provano solo hotel con due riposi; seam=motore puro; no_claim=i numeri esatti dipendono dal computer: le soglie sono larghe
import {planVariants,violations,exCap} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};
const T={M:{code:'M',name:'Mattina',start_time:'07:00',end_time:'14:00',break_min:20},P:{code:'P',name:'Pomeriggio',start_time:'14:00',end_time:'21:00',break_min:20},N:{code:'N',name:'Notte',start_time:'23:00',end_time:'06:00',break_min:0}};
const REP=[{need:{M:5},K:6},{need:{M:2,P:3},K:6},{need:{M:2,P:2,N:1},K:7},{need:{M:2,P:2},K:5},{need:{M:1,P:1},K:3},{need:{M:2,P:2},K:6}];
const REG=[{maxConsec:6,maxConsecEx:6},{maxConsec:6,maxConsecEx:7}];
const tot={scoperti:0,isolati:0,legge:0,sei:0,sette:0,serie:0};
for(let k=0;k<12;k++){const rep=REP[k%6],reg=REG[Math.floor(k/6)],n=[31,30,28,31][k%4],g0=(k*3)%7,dow=d=>(((d+g0)%7)+7)%7,shifts=Object.entries(rep.need).map(([c,need])=>({...T[c],need,department_id:'d'})),ids=Array.from({length:rep.K},(_,i)=>'p'+i);
  const rules={minRest:11,...reg,restPerWeek:1,restAfterNight:1,restBlock:0,freeWeekends:0,staffing:'full',noSingleDays:true,rhythm:'soft',rhythmW:50};
  const pre=Object.fromEntries(ids.map((e,i)=>[e,Array.from({length:7},(_,j)=>((j+i)%7===0?'R':shifts[i%shifts.length].code))])),hoursT=Object.fromEntries(ids.map(e=>[e,Math.round(40*n/7)]));
  const r=planVariants({shifts,memberIds:ids,n,rules,seedBase:k,pre,dow,hoursT,holidays:[]},2,8000,900)[0].result;
  tot.scoperti+=r.uncovered;tot.isolati+=r.isolated;
  for(const e of ids){tot.legge+=violations(r.seq[e],shifts,{...rules,maxConsec:exCap(rules)});let run=0;[...pre[e],...r.seq[e],'R'].forEach((c,i)=>{if(c!=='R')run++;else{if(run&&i>7){tot.serie++;if(run===6)tot.sei++;if(run>6)tot.sette++}run=0}})}}
console.log(' ',JSON.stringify(tot));
ok('nessuna regola di legge rotta',tot.legge===0,tot);
ok('quasi nessun posto scoperto (prima 32)',tot.scoperti<=8,tot);
ok('pochi giorni di lavoro isolati tra due riposi (prima 14)',tot.isolati<=9,tot);
ok('le serie da 6 giorni sono l\'eccezione, non la regola (prima 136 su 407)',tot.sei<=tot.serie*0.12&&tot.sette<=2,tot);
console.log(bad?`\nT100: ${bad} ERRORI`:'\nT100: TUTTO OK');process.exit(bad?1:0);
