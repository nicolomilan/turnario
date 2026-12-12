// Personale in base al lavoro: arrivi e partenze (ore di punta calcolate o scritte), camere da pulire, import dal gestionale, installazione
import {boot} from './h.mjs';
import {flowPeaks,flowWindows} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const W=flowWindows({checkout:'11:00',checkin:'15:00',bkFrom:'07:00',bkTo:'10:30'});
 ok('ore di punta calcolate: partenze dopo la colazione fino al check-out',W.out.from==='08:30'&&W.out.to==='11:00'&&W.in.from==='15:00'&&W.in.to==='19:00',JSON.stringify(W));
 const P=flowPeaks({on:true},{rooms:79,arrivals:43,departures:44});ok('4 novembre (79 camere, 43 arrivi, 44 partenze): 2 persone nelle due punte',P.length===2&&P.every(p=>p.min_people===2),JSON.stringify(P));
 const H=flowPeaks({on:true,kind:'hk'},{rooms:79,arrivals:43,departures:44});ok('pulizie: 44 partenze + 36 fermate a metà = 62 camere → 5 persone',H[0].min_people===5,JSON.stringify(H));
 ok('fasce scritte a mano vincono',flowWindows({outFrom:'09:00',outTo:'12:00'}).out.from==='09:00')}
{const {w,errs,click,calls}=await boot({role:'manager'});const D=w.document;
 w.eval("ui.tab='regole';render()");await wait(200);const px='fl'+'d1'.slice(0,8);
 ok('Regole: scheda "Personale in base al lavoro"',/Personale in base al lavoro/.test(D.getElementById('app').textContent)&&!!D.getElementById(px+'-co'));
 ok('ore di punta "le calcoliamo noi" con spiegazione',/le calcoliamo noi/.test(D.getElementById('app').textContent)&&/Colazione 07:00–10:30/.test(D.getElementById('app').textContent));
 const co=D.getElementById(px+'-co');co.value='10:00';co.dispatchEvent(new w.Event('input',{bubbles:true}));
 ok('cambiando il check-out si ricalcola la punta',D.getElementById(px+'-ot').value==='10:00',D.getElementById(px+'-ot').value);
 D.getElementById(px+'-on').checked=true;D.getElementById(px+'-pt').checked=true;
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='save_flow'){window.__fl=p;return{ok:true,flow:{...p.flow}}}return _a0(a,p)}`);await click('flowsave','d1');const f=w.eval('window.__fl&&window.__fl.flow');
 ok('salva: attivo, check-out 10, turni corti per i part time, punte automatiche',f&&f.on&&f.checkout==='10:00'&&f.partShifts&&!f.outFrom,JSON.stringify(f));
 const man=D.getElementById(px+'-man');man.checked=true;man.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(30);
 ok('"le scrivo io": restano le ore e si possono cambiare',!/le calcoliamo noi/.test(D.querySelector('.flw').textContent)&&!!D.getElementById(px+'-of').value);
 // copertura con arrivi e partenze
 w.eval("dept('d1').flow={on:true};D.occx=new Map([[dateOf(3),{day:dateOf(3),rooms:150,arrivals:20,departures:80}]])");const m=w.eval("baseSlots('d1',3).filter(x=>x.code==='M').reduce((a,x)=>a+x.need,0)");
 ok('80 partenze: la mattina sale a 3 persone',m===3,m);
 ok('import: giorno con camere, arrivi e partenze',JSON.stringify(w.eval("parseOcc('4;79;43;44')[0]"))===JSON.stringify({day:w.eval('ui.month')+'-04',rooms:79,arrivals:43,departures:44}),JSON.stringify(w.eval("parseOcc('4;79;43;44')")));
 ok('data del gestionale con il giorno della settimana (Protel)',w.eval("operaDate('mer, 04.11.26')")==='2026-11-04');
 ok('nessun errore',!errs.length,errs.join(' | '))}
{const {w,errs}=await boot({role:'manager'});
 w.eval("wzOpen({name:'Hotel Prova'})");await wait(50);const ids=w.eval("wzSteps().map(s=>s.id).join(',')");
 ok('installazione a pagamento: domanda per il ricevimento',/flow_fo/.test(ids),ids);
 w.eval("ui.wz.i=wzSteps().findIndex(s=>s.id==='flow_fo');wzRender()");await wait(30);ok('nella domanda: check-out, check-in, colazione e ore di punta',!!w.document.getElementById('wzf-co')&&!!w.document.getElementById('wzf-of'));
 w.eval("wzSave()");ok('configurazione del reparto con le regole',w.eval("JSON.stringify(wzConfig().departments.find(d=>d.key==='fo').flow)").includes('"on":true'));
 ok('il Gratis non la chiede',(()=>{w.eval("ui.wz.quick=true");const x=w.eval("wzSteps().map(s=>s.id).join(',')");w.eval("ui.wz.quick=false");return!/flow_/.test(x)})());
 ok('nessun errore (installazione)',!errs.length,errs.join(' | '))}
console.log(bad?`LAVORO DEL GIORNO: ${bad} PROBLEMI`:'LAVORO DEL GIORNO: TUTTO OK');process.exit(bad?1:0);
