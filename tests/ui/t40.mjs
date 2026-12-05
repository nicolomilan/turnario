// Registro provvedimenti: registrazione libera, movimenti come un estratto conto, notifica formale, avviso con conferma di ricezione
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x);if(!c)bad++};
{const {w,errs,click}=await boot({role:'manager'});
 const inc=[{id:'i1',member_id:'m1',occurred_at:'2026-12-02T09:30:00Z',category:'errore',title:'Prenotazione sulla data sbagliata',description:'Inserita il 12 invece del 21.',cost_eur:150,status:'draft',files:[{id:'f1',name:'screenshot.png',mime:'image/png',kind:'prova',sha256:'a'.repeat(64),shared:true}]},
  {id:'i2',member_id:'m2',occurred_at:'2026-11-20T07:15:00Z',category:'ritardo',title:'Ritardo di 40 minuti',description:'',cost_eur:0,status:'notified',letter:'Oggetto: contestazione disciplinare… fatti precisi e norma violata, testo lungo a sufficienza.',notice_method:'raccomandata',notified_at:'2026-11-22T10:00:00Z',deadline_at:'2026-11-27T10:00:00Z',alert_at:'2026-11-22T11:00:00Z',ack_at:null,files:[]}];
 const led=[{id:5,incident_id:'i1',member_id:'m1',kind:'modifica',detail:'costo: "180" → "150"',delta_eur:-30,at:'2026-12-03T09:00:00Z',actor_name:'Giorgio'},{id:4,incident_id:'i1',member_id:'m1',kind:'registrato',detail:'',delta_eur:180,at:'2026-12-02T10:00:00Z'},{id:3,incident_id:'i2',member_id:'m2',kind:'notifica formale',detail:'raccomandata',delta_eur:0,at:'2026-11-22T10:00:00Z'},{id:1,incident_id:'i2',member_id:'m2',kind:'registrato',detail:'',delta_eur:0,at:'2026-11-20T08:00:00Z'}];
 w.eval(`window.__a=api;api=async(a,p)=>{window.__c=(window.__c||[]).concat([{a,p}]);if(a==='inc_list')return{items:${JSON.stringify(inc)},events:p&&p.id?${JSON.stringify(led)}.filter(e=>e.incident_id===p.id).reverse():[]};if(a==='inc_ledger')return{items:${JSON.stringify(led)}};if(a==='inc_save')return{ok:true,id:'i3'};if(a.startsWith('inc_'))return{ok:true,message:'ok'};if(a==='inc_mine')return{items:[]};return window.__a(a,p)}`);
 ok('voce nel menu, gruppo Direzione',w.eval("navItems().some(x=>x.id==='provv'&&x.mod==='Direzione')"));
 w.eval("ui.tab='provv';render()");await new Promise(r=>setTimeout(r,250));w.eval("render()");let t=w.document.querySelector('main').textContent;
 ok('movimenti con variazione e totale dopo ogni movimento',/−30,00/.test(t)&&/150,00/.test(t)&&/180,00/.test(t),t.slice(0,400));
 ok('movimenti raggruppati per giorno',w.document.querySelectorAll('.ldg .day').length>=2);
 ok('nessun pulsante "Elimina"',!w.document.querySelector('[data-act=incdel]'));
 await click('incopen','i1');await new Promise(r=>setTimeout(r,200));t=w.document.querySelector('main').textContent;ok('dettaglio: registrato senza obbligo di contestare',/Non serve contestare ogni episodio/.test(t));
 await click('incletterform','i1');const l=w.document.getElementById('i-l').value;ok('lettera con art. 7 e 5 giorni',/art\. 7/.test(l)&&/5 giorni/.test(l));
 w.document.getElementById('i-l').value=l.replace(/\[indicare[^\]]*\]/,'art. 10 regolamento');await click('incletsave','i1');ok('lettera salvata',w.eval("window.__c.some(x=>x.a==='inc_letter')"));
 w.eval("ui.inc[0].letter='testo';ui.incSel='i1';render()");await click('incnotice','i1');ok('notifica formale: metodi validi',/Raccomandata A\/R/.test(w.document.getElementById('modal').textContent)&&/PEC/.test(w.document.getElementById('modal').textContent));
 w.document.querySelector('input[name="i-me"][value="pec"]').checked=true;w.document.getElementById('i-nr').value='ID 123';await click('incnoticesave','i1');ok('notifica registrata con metodo e riferimento',w.eval("window.__c.some(x=>x.a==='inc_notice'&&x.p.method==='pec'&&x.p.ref==='ID 123')"));
 await click('incvoid','i1');w.document.getElementById('i-v').value='Registrato sulla persona sbagliata';await click('incvoidok','i1');ok('annulla con motivo invece di cancellare',w.eval("window.__c.some(x=>x.a==='inc_void'&&/sbagliata/.test(x.p.reason))"));
 ok('nessun errore',errs.length===0,errs)}
{const {w,errs,click}=await boot({role:'emp'});
 w.eval(`window.__a=api;api=async(a,p)=>{window.__c=(window.__c||[]).concat([{a,p}]);if(a==='inc_mine')return{items:[{id:'i2',title:'Ritardo di 40 minuti',letter:'Oggetto…',status:'notified',notice_method:'raccomandata',method_label:'raccomandata con avviso di ricevimento',notified_at:'2026-11-22T10:00:00Z',deadline_at:'2026-11-27T10:00:00Z',alert_at:'2026-11-22T11:00:00Z',files:[]}]};if(a.startsWith('inc_'))return{ok:true};return window.__a(a,p)}`);
 w.eval("ui.incMine=null;ui.tab='dashboard';render()");await new Promise(r=>setTimeout(r,300));w.eval("render()");
 ok('avviso in Home',/confermare/.test(w.document.querySelector('main').textContent));
 w.eval("ui.tab='comdir';render()");await new Promise(r=>setTimeout(r,100));const t=w.document.querySelector('main').textContent;
 ok('avviso spiega il metodo formale',/raccomandata con avviso di ricevimento/.test(t)&&/Questo è un avviso/.test(t),t.slice(0,300));
 await click('incack','i2|1');ok('conferma di ricezione',w.eval("window.__c.some(x=>x.a==='inc_ack'&&x.p.received===true)"));
 w.eval("ui.incMine=[{id:'i2',title:'x',letter:'y',status:'notified',notified_at:'2026-11-22T10:00:00Z',deadline_at:'2026-11-27T10:00:00Z',alert_at:'2026-11-22T11:00:00Z',files:[]}];render()");
 await click('incack','i2|0');ok('può dire di non averla ricevuta',w.eval("window.__c.some(x=>x.a==='inc_ack'&&x.p.received===false)"));
 ok('nessun errore (dipendente)',errs.length===0,errs)}
console.log(bad?`PROVVEDIMENTI: ${bad} PROBLEMI`:'PROVVEDIMENTI: TUTTO OK');process.exit(bad?1:0)
