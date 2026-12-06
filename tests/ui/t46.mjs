// Informativa ai dipendenti e scheda delle abitudini nel Report direzione
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x??'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const HBF='Abitudini sulle richieste (6 mesi)';
{const {w,errs,click}=await boot({role:'manager'});
 const dr={month:'2026-11',generated:true,generatedAt:new Date().toISOString(),settings:{fields:['Voce di prova'],hourlyCost:20,notify:true,viewers:['m2']},allFields:['Voce di prova',HBF],data:{}};
 w.eval(`window.__a=api;api=async(a,p)=>{window.__c=(window.__c||[]).concat([{a,p}]);if(a==='director_report')return ${JSON.stringify(dr)};if(a==='director_settings')return{ok:true};if(a==='people_habits')return{months:6,rows:[],privacy:'Solo numeri.'};return window.__a(a,p)}`);
 w.eval("ui.dr=null;ui.drMonth='2026-11';ui.tab='direzione';render()");await wait(300);w.eval('render()');await wait(50);
 const M=()=>w.document.querySelector('main');
 ok('tasto "Aggiungi al report"',!!M().querySelector('[data-act=hbadd]'));
 ok('tasto "Informativa ai dipendenti"',!!M().querySelector('[data-act=informativa]'));
 await click('hbadd');await wait(200);
 ok('aggiunta senza perdere le altre impostazioni',w.eval(`window.__c.some(x=>x.a==='director_settings'&&x.p.fields.join('|')==='Voce di prova|${HBF}'&&x.p.hourlyCost===20&&x.p.viewers[0]==='m2')`));
 await click('informativa');await wait(50);const t=w.document.getElementById('infot').value;
 ok('informativa con titolare e art. 13',/art\. 13/.test(t)&&/Hotel Demo Riviera/.test(t));
 ok('spiega i dati, chi li vede e 12 mesi',/Quali dati/.test(t)&&/Chi li vede/.test(t)&&/12 mesi/.test(t)&&/mai il motivo/.test(t));
 ok('come vedere i propri dati',/I miei numeri/.test(t));
 ok('non è consulenza legale + DPIA art. 35',/non è una consulenza legale/i.test(t)&&/DPIA, art\. 35/.test(t));
 await click('infoprint');await wait(100);ok('stampa',w.__printed===true&&/INFORMATIVA/.test(w.document.getElementById('print').textContent));
 w.eval('closeModal()');w.eval('A.habits()');await wait(150);
 ok('informativa raggiungibile dalle abitudini',!!w.document.querySelector('#modal [data-act=informativa]'));
 ok('nessun errore',errs.length===0,errs)}
{const {w,errs}=await boot({role:'manager'});
 const dr={month:'2026-11',generated:true,generatedAt:new Date().toISOString(),settings:{fields:['Voce di prova',HBF]},allFields:['Voce di prova',HBF],data:{habits:{flagged:[]}}};
 w.eval(`window.__a=api;api=async(a,p)=>{if(a==='director_report')return ${JSON.stringify(dr)};return window.__a(a,p)}`);
 w.eval("ui.dr=null;ui.drMonth='2026-11';ui.tab='direzione';render()");await wait(300);w.eval('render()');await wait(50);
 ok('se è già nel report il tasto non c\'è',!w.document.querySelector('main [data-act=hbadd]'));ok('nessun errore (2)',errs.length===0,errs)}
{const {w,errs,click}=await boot({role:'emp'});
 w.eval(`window.__a=api;api=async(a,p)=>{if(a==='my_habits')return{months:6,me:{requests:2,afterPub:1,asked:3,accepted:2,helpRate:67,ferie:1,ferieDays:5,permessoHours:3,sickEpisodes:1,sickDays:3,no:2,part:1,late:1}};return window.__a(a,p)}`);
 await click('profile');const d=w.document.getElementById('myhb');d.open=true;d.dispatchEvent(new w.Event('toggle'));await wait(150);const t=d.textContent;
 ok('"I miei numeri": stessi numeri della direzione',/5 gg approvati/.test(t)&&/3 ore/.test(t)&&/malattia \(solo il numero\)/.test(t)&&/1 in ritardo/.test(t),t.slice(0,300));
 ok('nessun errore (dipendente)',errs.length===0,errs)}
console.log(bad?`T46 FALLITO (${bad})`:'T46 OK');process.exit(bad?1:0);
