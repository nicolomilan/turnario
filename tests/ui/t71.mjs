// Ritmo sonno-veglia: motore (niente salti all'indietro né giorno → notte, chi fa notti riceve pomeriggi), impostazione, installazione, preferenze, punteggio
import {boot} from './h.mjs';
import {planVariants,planMetrics,rhythmJump,rhythmCost} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const sh=[['M','07:00','15:30'],['C','10:30','19:30'],['P','15:00','23:30'],['N','23:00','07:10']].map(([code,s,e],i)=>({id:'s'+i,code,name:code,start_time:s,end_time:e,need:1,break_min:30,position:i}));
 ok('salto all\'indietro: pomeriggio → mattina',rhythmJump(sh,'P','M')&&rhythmJump(sh,'C','M'));ok('giorno → notte vietato, pomeriggio → notte sì',rhythmJump(sh,'M','N')&&!rhythmJump(sh,'P','N')&&!rhythmJump(sh,'M','P'));
 ok('punteggio: un salto costa più di un cambio in avanti',rhythmCost(['P','M'],sh).cost>rhythmCost(['M','P'],sh).cost);
 const ids=['a','b','c','d','e','f','g'],dow=d=>new Date(2027,0,d+1).getDay(),rules={maxConsec:5,maxConsecEx:6,minRest:11,restPerWeek:2,restAfterNight:2,restBlock:3,freeWeekends:1,noSingleDays:true};
 const run=(x)=>{let j=0,u=0;for(let s=0;s<3;s++){const r=planVariants({shifts:sh,memberIds:ids,n:31,rules:{...rules,...x},dow,seedBase:s*991},10)[0].result,m=planMetrics(r,ids,sh,dow);j+=m.rhythmJumps;u+=m.uncovered}return[j/3,u/3]};
 const [j1,u1]=run({}),[j0]=run({rhythm:'off'});ok(`regola: nessun salto (${j1}) contro ${j0} senza regola, nessun turno scoperto (${u1})`,j1===0&&j0>0&&u1===0)}
{const {w,errs,click,calls}=await boot({role:'manager'});const D=w.document;
 w.eval("ui.tab='regole';render()");await wait(200);ok('Regole: scheda "Ritmo sonno-veglia"',/Ritmo sonno-veglia/.test(D.getElementById('app').textContent)&&!!D.querySelector('[data-act=rhyset][data-v="80"]')&&/Quanto tenerne conto/.test(D.getElementById('app').textContent));
 await click('rhyset','20');ok('salva "poco" (preferenza al 20%)',(c=>c.rhythm==='soft'&&c.rhythmW===20)((calls.filter(x=>x.action==='save_settings').at(-1)||{}).rules||{}));
 w.eval("wzOpen({name:'Hotel Prova'})");ok('installazione: domanda sui cambi di orario',/rhythm/.test(w.eval("wzSteps().map(s=>s.id).join(',')")));
 ok('configurazione: di base è una regola',w.eval("wzConfig().rules.rhythm")==='strict');
 w.eval("ui.wz.quick=true");ok('anche nel questionario rapido',/rhythm/.test(w.eval("wzSteps().map(s=>s.id).join(',')")));w.eval("document.getElementById('wz').remove();ui.wz=null");
 ok('versioni: voce "salti di orario"',(()=>{w.eval(`ui.preview={dept:'d1',month:ui.month,draft:'x',variants:[{key:'bal',label:'Equilibrato',hint:'',metrics:{uncovered:0,isolated:0,comfortMisses:0,nightsSpread:0,weekendSpread:0,holidaySpread:0,changes:0,exceptions:0,rhythmJumps:2},rows:[],prefs:[]}],key:'bal',from:0};versionsSheet()`);return/salti di orario/.test(D.getElementById('modal').textContent)})());
 ok('nessun errore',!errs.length,errs.join(' | '))}
{const {w,errs,click}=await boot({role:'emp'});const D=w.document;
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='my_prefs')return{prefs:[],rules:[],profile:{mix:{},rhythm:null},active:true};if(a==='save_my_profile'){window.__sv=p;return{ok:true}}return _a0(a,p)}`);
 w.eval("ui.tab='prefs';render()");await wait(250);ok('preferenze: "Quanto ti pesano i cambi di orario"',/Quanto ti pesano i cambi di orario/.test(D.getElementById('app').textContent));
 await click('pfset','me|rhythm|high');await click('pfsaveme');await wait(100);ok('salva "molto"',w.eval('window.__sv&&window.__sv.rhythm')==='high',w.eval('JSON.stringify(window.__sv)'));
 ok('nessun errore (dipendente)',!errs.length,errs.join(' | '))}
console.log(bad?`RITMO: ${bad} PROBLEMI`:'RITMO: TUTTO OK');process.exit(bad?1:0);
