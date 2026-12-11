// Picchi per fascia oraria e fabbisogno festivi/prefestivi: editor nelle Regole, copertura in griglia, motore
import {boot} from './h.mjs';
import {generateDept,slotsFor,peakAdjust} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const {w,errs,click,calls}=await boot({role:'manager'});const D=w.document;
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='peaks_list')return{items:[{department_id:'d1',time_from:'08:00',time_to:'10:00',min_people:4,weekday:null}]};return _a0(a,p)};ui.pk=null;ui.tab='regole';render()`);await wait(250);w.eval('render()');await wait(50);
 const t=D.getElementById('app').textContent;ok('scheda "Picchi di lavoro"',/Picchi di lavoro/.test(t)&&D.querySelectorAll('.pkrow').length===1);
 ok('fabbisogno: festivi e prefestivi tra i giorni',/festivi.*prefestivi/.test(w.eval('needRow({})')));
 const base=w.eval("baseSlots('d1',2).filter(x=>x.code==='M').reduce((a,x)=>a+x.need,0)");
 ok('copertura: la mattina sale a 4 per il picco 8-10',base===4,base);
 await click('pkadd','d1');ok('aggiungi riga',D.querySelectorAll('.pkrow').length===2);
 await click('pksave','d1');const c=calls.find(x=>x.action==='save_peaks');ok('salva i picchi',c&&c.rows.length===2&&c.rows[0].min_people===4,JSON.stringify(c));
 ok('nessun errore',!errs.length,errs.join(' | '))}
{const sh=[{code:'A',start_time:'06:30',end_time:'14:30',need:2},{code:'C',start_time:'07:30',end_time:'11:30',need:1},{code:'P',start_time:'14:00',end_time:'21:30',need:2}];
 const pk=[{time_from:'08:00',time_to:'10:00',min_people:5,weekday:0}];
 const sun=peakAdjust(sh,slotsFor(sh,[],0),pk,0),mon=peakAdjust(sh,slotsFor(sh,[],1),pk,1);
 ok('domenica: picco coperto aggiungendo 2 al turno più corto (Colazioni)',sun.find(x=>x.code==='C').need===3&&sun.find(x=>x.code==='A').need===2,JSON.stringify(sun));
 ok('lunedì: niente picco',mon.find(x=>x.code==='C').need===1);
 const needs=[{shift_code:'P',skill:null,weekday:null,need:2},{shift_code:'P',skill:null,weekday:7,need:4},{shift_code:'P',skill:null,weekday:8,need:3}];
 ok('festivo e prefestivo vincono sul giorno',slotsFor(sh,needs,2,7)[2].need===4&&slotsFor(sh,needs,2,8)[2].need===3&&slotsFor(sh,needs,2)[2].need===2);
 const ids=['a','b','c','d','e','f','g','h','i','j'],n=28,dow=d=>(d+1)%7;const r=generateDept({shifts:sh,memberIds:ids,n,rules:{maxConsec:5,maxConsecEx:6,minRest:11,restPerWeek:2,restAfterNight:2,restBlock:3,freeWeekends:1,noSingleDays:true},seed:5,dow,peaks:pk});
 const sunC=[...Array(n).keys()].filter(d=>dow(d)===0).map(d=>ids.filter(e=>r.seq[e][d]==='C').length);ok('motore: la domenica 3 persone a colazione',sunC.every(x=>x===3),sunC)}
console.log(bad?`PICCHI: ${bad} PROBLEMI`:'PICCHI: TUTTO OK');process.exit(bad?1:0);
