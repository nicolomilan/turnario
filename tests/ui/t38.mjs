// Scala di priorità: pagina Regole, salvataggio, effetto sul generatore
import {boot} from './h.mjs';
import {priorityWeights,bestSchedule} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x);if(!c)bad++};
const {w,errs,calls,click}=await boot({role:'manager'});
w.eval("ui.tab='regole';render()");const t=()=>w.document.getElementById('prio-card');
ok('riquadro "Cosa conta di più" in Regole',!!t());
const first=()=>t().querySelector('.pscale li b').textContent;ok('ordine consigliato: weekend primo',first()==='Weekend libero',first());
await click('prmove','2|-1');await click('prmove','1|-1');ok('le frecce spostano "Niente 6 giorni di fila" in cima',first()==='Niente 6 giorni di fila',first());
await click('prsave');const c=calls.filter(x=>x.action==='save_priority').pop();ok('salva la scala',c&&c.priority[0]==='sixth'&&c.priority.flat().length===6,c);
await click('prtie','block');await click('prsave');const c2=calls.filter(x=>x.action==='save_priority').pop();ok('= rende due voci uguali',Array.isArray(c2.priority.find(Array.isArray)),JSON.stringify(c2.priority));
await click('prpreset','equita');ok('scala pronta "Equità prima"',first().startsWith('Notti'),first());
ok('pesi: senza scala si usa il comportamento di sempre',priorityWeights({})===null);
const pw=priorityWeights({priority:['isolated','sixth','weekend','block','nights','wefair']});ok('pesi: il primo costa più del secondo',pw.isolated>pw.sixth&&pw.sixth>pw.weekend,pw);
const pe=priorityWeights({priority:[['sixth','isolated'],'weekend','block','nights','wefair']});ok('pesi: voci uguali costano uguale',pe&&pe.sixth===pe.isolated&&pe.isolated>pe.weekend,pe);
const sh=[{code:'M',name:'Mattina',start_time:'07:00',end_time:'15:00',need:2},{code:'P',name:'Pomeriggio',start_time:'15:00',end_time:'23:00',need:2},{code:'N',name:'Notte',start_time:'23:00',end_time:'07:00',need:1}];
const ids=['a','b','c','d','e','f','g'],dow=d=>new Date(2026,11,d+1).getDay(),base={maxConsec:5,maxConsecEx:6,minRest:11,restPerWeek:2,restAfterNight:2,restBlock:3,freeWeekends:1,noSingleDays:true};
const avg=(pr,k)=>{let x=0;for(let s=1;s<=8;s++)x+=bestSchedule({shifts:sh,memberIds:ids,n:31,rules:{...base,priority:pr},dow,seedBase:s*104729},25).parts[k];return x/8};
const six1=avg(['sixth','isolated','weekend','block','nights','wefair'],'exc'),six2=avg(['weekend','block','isolated','nights','wefair','sixth'],'exc'),unc1=avg(['sixth','isolated','weekend','block','nights','wefair'],'unc'),unc0=(()=>{let x=0;for(let s=1;s<=8;s++)x+=bestSchedule({shifts:sh,memberIds:ids,n:31,rules:base,dow,seedBase:s*104729},25).parts.unc;return x/8})();
ok(`"6 giorni di fila" in cima ne produce meno che in fondo (${six1} contro ${six2})`,six1<six2);
ok(`la scala non lascia più turni scoperti (${unc1} contro ${unc0})`,unc1<=unc0+0.5);
ok('nessun errore',errs.length===0,errs);console.log(bad?`PRIORITA: ${bad} PROBLEMI`:'PRIORITA: TUTTO OK');process.exit(bad?1:0)
