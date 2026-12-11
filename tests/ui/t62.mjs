// Ore di lavoro: monte ore e tetto settimanale nelle Regole; il motore rispetta ore del part time e tetto
import {boot} from './h.mjs';
import {generateDept,netMinutes} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const {w,errs,click,calls}=await boot({role:'manager'});const D=w.document;
 w.eval("ui.tab='regole';render()");await wait(200);const t=D.getElementById('app').textContent;
 ok('scheda "Ore di lavoro"',/Ore di lavoro/.test(t)&&/Conta le ore/.test(t)&&!!D.getElementById('hr-max'));
 await click('hrset','on|0');ok('salva "conta solo i giorni"',(calls.filter(x=>x.action==='save_settings').at(-1)||{}).rules.hoursTarget===false);
 const s=D.getElementById('hr-max');s.value='40';s.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(100);
 ok('salva il tetto di 40 ore',(calls.filter(x=>x.action==='save_settings').at(-1)||{}).rules.maxWeekHours===40);
 ok('nessun errore',!errs.length,errs.join(' | '))}
{const shifts=[{code:'A',start_time:'06:30',end_time:'14:30',break_min:30,need:2},{code:'C',start_time:'07:30',end_time:'11:30',need:1},{code:'P',start_time:'14:00',end_time:'21:30',break_min:30,need:2},{code:'AP',start_time:'17:30',end_time:'21:30',need:1}];
 const rules={maxConsec:5,maxConsecEx:6,minRest:11,restPerWeek:2,restAfterNight:2,restBlock:3,freeWeekends:1,noSingleDays:true,maxWeekHours:40};
 const ids=['a','b','c','d','e','f','g','h','i','j','k'],n=31,dow=d=>(d+1)%7,H=Object.fromEntries(shifts.map(s=>[s.code,netMinutes(s)/60]));
 const T=Object.fromEntries(ids.map(e=>[e,177]));T.k=88;let hk=0,wk=0;
 for(let s=1;s<=6;s++){const r=generateDept({shifts,memberIds:ids,n,rules,seed:s*31,dow,hoursT:T});hk+=r.seq.k.reduce((a,c)=>a+(H[c]||0),0);
  ids.forEach(e=>{for(let x=0;x<5;x++)wk=Math.max(wk,r.seq[e].slice(x*7,x*7+7).reduce((a,c)=>a+(H[c]||0),0))})}
 ok('part time 20 ore: circa 88 ore nel mese',hk/6<=97,hk/6);
 ok('nessuno oltre 40 ore in una settimana',wk<=40,wk)}
console.log(bad?`ORE: ${bad} PROBLEMI`:'ORE: TUTTO OK');process.exit(bad?1:0);
