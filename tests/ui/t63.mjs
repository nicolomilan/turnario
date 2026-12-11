// Spezzati: regole (massimo a settimana, pausa minima), "niente spezzati" per persona, motore che le rispetta
import {boot} from './h.mjs';
import {generateDept} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const {w,errs,click,calls}=await boot({role:'manager'});const D=w.document;
 w.eval("D.shifts.push({id:'s9',business_id:'b1',department_id:'d1',code:'S',name:'Spezzato',start_time:'10:00',end_time:'14:00',start2:'18:00',end2:'22:00',need:1,color:'#888',position:9});ui.tab='regole';render()");await wait(200);
 const t=D.getElementById('app').textContent;ok('scheda "Turni spezzati"',/Turni spezzati/.test(t)&&!!D.getElementById('sp-mw')&&!!D.getElementById('sp-mp'));
 const s=D.getElementById('sp-mw');s.value='2';s.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(100);
 ok('salva massimo 2 a settimana',(calls.filter(x=>x.action==='save_settings').at(-1)||{}).rules.splitMaxWeek===2);
 const p=D.getElementById('sp-mp');p.value='180';p.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(100);
 ok('salva pausa minima 3 ore',(calls.filter(x=>x.action==='save_settings').at(-1)||{}).rules.splitMinPause===180);
 ok('etichetta della regola',w.eval("ruleLabel({kind:'no_split'},'d1')")==='Niente spezzati');
 ok('nessun errore',!errs.length,errs.join(' | '))}
{const shifts=[{code:'PR',start_time:'11:00',end_time:'15:00',need:2},{code:'CE',start_time:'18:00',end_time:'23:30',need:2},{code:'S',start_time:'10:00',end_time:'14:00',start2:'18:00',end2:'22:00',need:2}];
 const rules={maxConsec:5,maxConsecEx:6,minRest:11,restPerWeek:2,restAfterNight:2,restBlock:3,freeWeekends:1,noSingleDays:true,splitMaxWeek:2};
 const ids=['a','b','c','d','e','f','g','h','i','j'],n=28,dow=d=>(d+1)%7;let mx=0,sa=0,sb=0,hb=0,ha=0;
 for(let x=1;x<=6;x++){const r=generateDept({shifts,memberIds:ids,n,rules,seed:x*17,dow,memberRules:{a:[{kind:'no_split'}]},history:{b:{splits:20},c:{splits:0}}});
  ids.forEach(e=>{for(let k=0;k<4;k++)mx=Math.max(mx,r.seq[e].slice(k*7,k*7+7).filter(c=>c==='S').length)});sa+=r.seq.a.filter(c=>c==='S').length;hb+=r.seq.b.filter(c=>c==='S').length;ha+=r.seq.c.filter(c=>c==='S').length}
 ok('massimo 2 spezzati a settimana',mx<=2,mx);ok('"niente spezzati" rispettato',sa===0,sa);ok('chi ne ha fatti tanti nei mesi passati ne fa meno',hb<ha,hb+' vs '+ha)}
console.log(bad?`SPEZZATI: ${bad} PROBLEMI`:'SPEZZATI: TUTTO OK');process.exit(bad?1:0);
