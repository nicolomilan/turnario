// Richiesta di chiarimenti (informale) e abitudini sulle richieste
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x);if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const {w,errs,click}=await boot({role:'manager'});
 const inc=[{id:'i1',member_id:'m1',occurred_at:'2026-12-02T09:30:00Z',category:'errore',title:'Prenotazione sulla data sbagliata',description:'x',cost_eur:150,status:'draft',files:[]},
  {id:'i3',member_id:'m2',occurred_at:'2026-12-01T09:30:00Z',category:'procedura',title:'Check-in senza documento',description:'y',cost_eur:0,status:'draft',files:[],ask_at:'2026-12-03T10:00:00Z',ask_text:'Com\'è andata?',ask_seen_at:'2026-12-03T11:00:00Z',ask_reply:'Nessuno mi aveva detto della nuova regola',ask_reasons:['Nessuno mi aveva avvisato del cambiamento'],ask_reply_at:'2026-12-03T12:00:00Z'}];
 const hab={months:6,rows:[{id:'m1',name:'Persona 1',requests:6,afterPub:4,asked:5,accepted:0,helpRate:0,ferie:2,ferieDays:6,sickEpisodes:1,sickDays:2,no:3,part:1,flags:['cambia spesso dopo la pubblicazione','non accetta mai le richieste dei colleghi']},{id:'m2',name:'Persona 2',requests:1,afterPub:0,asked:3,accepted:3,helpRate:100,ferie:1,ferieDays:5,sickEpisodes:0,sickDays:0,no:1,part:0,flags:[]}],privacy:'Solo numeri.'};
 w.eval(`window.__a=api;api=async(a,p)=>{window.__c=(window.__c||[]).concat([{a,p}]);if(a==='inc_list')return{items:${JSON.stringify(inc)},events:[]};if(a==='people_habits')return ${JSON.stringify(hab)};if(a==='inc_ask')return{ok:true,message:'ok'};return window.__a(a,p)}`);
 w.eval("ui.tab='provv';ui.inc=null;render()");await wait(250);w.eval("ui.incSel='i1';render()");await wait(100);
 let t=w.document.querySelector('main').textContent;
 ok('scheda "La sua versione" con il promemoria legale',/La sua versione/.test(t)&&/non è una contestazione disciplinare/.test(t)&&/art\. 7/.test(t));
 await click('incask','i1');ok('messaggio già scritto',/Vorremmo capire/.test(w.document.getElementById('ask-t').value));
 await click('incasksend','i1');ok('richiesta inviata',w.eval("window.__c.some(x=>x.a==='inc_ask'&&x.p.id==='i1'&&x.p.text.length>20)"));
 w.eval("ui.inc=null;ui.incSel='i3';render()");await wait(250);w.eval("render()");t=w.document.querySelector('main').textContent;
 ok('risposta e motivi visibili',/Nessuno mi aveva detto/.test(t)&&/avvisato del cambiamento/.test(t));
 ok('evidenzia un possibile problema dell\'azienda',/possibile problema dell'azienda/.test(t));
 w.eval('A.habits()');await wait(150);const M=w.document.getElementById('modal').textContent;
 ok('tabella abitudini con segnali',/Persona 1/.test(M)&&/cambia spesso dopo la pubblicazione/.test(M)&&/Dopo pubbl/.test(M));
 ok('nota privacy',/mai il motivo|Solo numeri/.test(M));
 w.eval("closeModal();ui.tab='direzione';render()");await wait(200);ok('raggiungibile dal Report direzione',!!w.document.querySelector('main [data-act=habits]'));
 ok('nessun errore (direzione)',errs.length===0,errs)}
{const {w,errs,click}=await boot({role:'emp'});
 w.eval(`window.__a=api;api=async(a,p)=>{window.__c=(window.__c||[]).concat([{a,p}]);if(a==='inc_mine')return{items:[{id:'i3',title:'Check-in senza documento',occurred_at:'2026-12-01T09:30:00Z',status:'ask',ask_at:'2026-12-03T10:00:00Z',ask_text:'Com\\'è andata?'}]};if(a==='my_habits')return{months:6,me:{requests:2,afterPub:1,asked:3,accepted:2,helpRate:67,ferie:1,no:2,part:1}};if(a==='inc_ask_reply')return{ok:true,message:'ok'};return window.__a(a,p)}`);
 w.eval("ui.incMine=null;ui.tab='dashboard';render()");await wait(300);
 ok('voce "Comunicazioni della direzione"',w.eval("navItems().some(x=>x.id==='comdir')"));
 w.eval("ui.tab='comdir';render()");await wait(100);let t=w.document.querySelector('main').textContent;
 ok('spiega che non è una contestazione',/Non è una contestazione/.test(t)&&/facoltativo/.test(t));
 ok('nessun dettaglio formale',!/raccomandata|5 giorni per le/.test(t));
 await click('askr','i3|1');await click('askr','i3|2');w.document.getElementById('ar-i3').value='Non sapevo della regola nuova';await click('askreply','i3');
 ok('risposta con motivi',w.eval("window.__c.some(x=>x.a==='inc_ask_reply'&&x.p.reasons.length===2&&/regola nuova/.test(x.p.text))"));
 ok('segnata come letta',w.eval("window.__c.some(x=>x.a==='inc_ask_seen')"));
 await click('profile');const d=w.document.getElementById('myhb');ok('"I miei numeri" nel profilo',!!d);
 if(d){d.open=true;d.dispatchEvent(new w.Event('toggle'));await wait(100);ok('numeri propri visibili',/67%/.test(d.textContent),d.textContent)}
 ok('nessun errore (dipendente)',errs.length===0,errs)}
console.log(bad?`CHIARIMENTI E ABITUDINI: ${bad} PROBLEMI`:'CHIARIMENTI E ABITUDINI: TUTTO OK');process.exit(bad?1:0)
