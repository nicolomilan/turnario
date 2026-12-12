// Personale completo o all'osso: i giorni del contratto si lavorano, i rinforzi non piegano regole; eventi (fiera); turni serali non sono notti; pagina Regole del planning
import {boot} from './h.mjs';
import {planVariants,planMetrics,rhythmCost,isNight,staffingOf} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const sh=[['M','07:00','15:30'],['C','10:30','19:30'],['P','15:00','23:30'],['N','23:00','07:10']].map(([code,s,e],i)=>({id:'s'+i,code,name:code,start_time:s,end_time:e,need:1,break_min:30,position:i,optional:code==='C'}));
 const ids=['a','b','c','d','e','f','g','h'],n=31,dow=d=>new Date(2027,0,d+1).getDay(),FAIR=[13,14,15,16];
 const base={maxConsec:5,maxConsecEx:5,minRest:11,restPerWeek:2,restAfterNight:2,restBlock:3,freeWeekends:1,noSingleDays:true};
 const go=(st,fair)=>{const r=planVariants({shifts:sh,memberIds:ids,n,dow,rules:{...base,staffing:st},seedBase:0,dayAdjust:d=>fair&&FAIR.includes(d)?[{shift_code:'M',delta:1},{shift_code:'P',delta:1}]:[]},8)[0].result;
  const work=ids.map(e=>r.seq[e].filter(c=>c!=='R').length);let six=0;ids.forEach(e=>{let k=0;r.seq[e].forEach(c=>{k=c==='R'?0:k+1;if(k>5)six++})});
  return{r,work,six,jumps:ids.reduce((a,e)=>a+rhythmCost(r.seq[e],sh).jumps,0),fairOn:FAIR.map(d=>ids.filter(e=>r.seq[e][d]!=='R').length)}};
 const F=go('full'),L=go('lean'),avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
 ok(`di base il personale è completo`,staffingOf({})==='full'&&staffingOf({staffing:'lean'})==='lean');
 ok(`completo: giorni lavorati vicini al contratto (media ${avg(F.work).toFixed(1)} su 22) e più di all'osso (${avg(L.work).toFixed(1)})`,avg(F.work)>=20.5&&avg(F.work)>avg(L.work)+2,F.work.join(','));
 ok(`completo: nessuno oltre i giorni del contratto (+1)`,F.work.every(x=>x<=23),F.work.join(','));
 ok(`completo: nessun turno scoperto (${F.r.uncovered}), nessun 6° giorno di fila (${F.six}), nessun salto di orario (${F.jumps})`,F.r.uncovered===0&&F.six===0&&F.jumps===0);
 const E=go('full',true);ok(`fiera: lavorano quasi tutti (${E.fairOn.join(',')} su ${ids.length}) e restano coperti (${E.r.uncovered} scoperti)`,E.fairOn.every(x=>x>=6)&&E.r.uncovered===0);
 ok('un turno serale fino alle 00:30 non è una notte, 23:00–07:10 sì',!isNight({start_time:'18:00',end_time:'00:30'})&&isNight({start_time:'23:00',end_time:'07:10'}));}
{const {w,errs,click,calls}=await boot({role:'manager'});const D=w.document;
 w.eval("ui.tab='flex';render()");await wait(200);const t=D.getElementById('app').textContent;
 ok('Regole del planning: personale, ritmo e regole spegnibili',/Regole del planning/.test(t)&&/Completo/.test(t)&&/All'osso/.test(t)&&/Ritmo sonno-veglia/.test(t)&&!!D.querySelector('[data-act=flpreset][data-v=free]'));
 await click('staffset','lean');await wait(100);const c=calls.filter(x=>x.action==='save_flex').pop();ok('salva "all\'osso"',c&&c.staffing==='lean',c);
 await click('flpreset','free');await wait(100);ok('"Tutte spente": ogni regola a 0 (Spenta)',/Spenta/.test(D.getElementById('app').textContent)&&[...D.querySelectorAll('[data-flex]')].every(x=>x.value==='0'));
 w.eval("wzOpen({name:'Hotel Prova'})");ok('installazione: domanda sul personale',/staffing/.test(w.eval("wzSteps().map(s=>s.id).join(',')")));
 ok('configurazione: di base completo',w.eval("wzConfig().rules.staffing")==='full');w.eval("document.getElementById('wz').remove();ui.wz=null");
 ok('nessun errore',!errs.length,errs.join(' | '))}
console.log(bad?`PERSONALE: ${bad} PROBLEMI`:'PERSONALE: TUTTO OK');process.exit(bad?1:0);
