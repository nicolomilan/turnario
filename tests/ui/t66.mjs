// Controllo prima del calcolo: avvisa dei giorni impossibili, si può calcolare lo stesso
import {boot} from './h.mjs';
import {precheck} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const shifts=[{code:'M',start_time:'07:00',end_time:'15:00',need:2},{code:'N',start_time:'23:00',end_time:'07:00',need:1}];
 const r=precheck({shifts,memberIds:['a','b','c'],n:7,fixed:{a:{3:{code:'R'}},b:{3:{code:'R'}}},memberRules:{c:[{kind:'only_shifts',shift_codes:['M']}]},rules:{restPerWeek:2},peaks:[{time_from:'16:00',time_to:'18:00',min_people:1}]});
 ok('trova il giorno impossibile',r.days.length===1&&r.days[0].d===3&&r.days[0].avail===1,JSON.stringify(r.days));
 ok('turno che nessuno può fare (notte)',r.days[0].codes.some(c=>c.code==='N'&&c.can===0));
 ok('picco che nessun turno copre',r.peaksOff.length===1);ok('monte giorni contro fabbisogno',r.need===21&&r.monte<r.need)}
{globalThis.PRECHECK={ok:true,precheck:[{department_id:'d1',name:'Front Office',need:93,monte:80,peaksOff:[],days:[{d:4,day:'2026-12-05',need:3,avail:2,codes:[{code:'M',need:2,can:1}]}]}]};
 const {w,errs,click,calls}=await boot({role:'manager',published:false});const D=w.document;
 w.eval("ui.dept='d1';ui.tab='turni';render()");await wait(150);w.eval("computePlan({})");await wait(300);const M=D.getElementById('modal').textContent;
 ok('finestra "Prima di calcolare"',/Prima di calcolare/.test(M)&&/servono 3 persone, ne sono disponibili 2/.test(M)&&/mancano circa 13 turni/.test(M),M.slice(0,300));
 const n0=calls.filter(x=>x.action==='generate'&&!x.precheck).length;await click('pcgo');await wait(300);
 ok('"Calcola lo stesso" genera le versioni',calls.filter(x=>x.action==='generate'&&!x.precheck).length===n0+1);
 ok('nessun errore',!errs.length,errs.join(' | '))}
console.log(bad?`CONTROLLO: ${bad} PROBLEMI`:'CONTROLLO: TUTTO OK');process.exit(bad?1:0);
