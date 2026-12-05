// Registro provvedimenti: direzione registra, contesta, chiude; dipendente legge, conferma, risponde
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x);if(!c)bad++};
{const {w,errs,calls,click}=await boot({role:'manager'});
 const inc=[{id:'i1',member_id:'m1',occurred_at:'2026-12-02T09:30:00Z',category:'errore',title:'Prenotazione sulla data sbagliata',description:'Inserita il 12 invece del 21: camera venduta due volte.',cost_eur:180,status:'draft',files:[{id:'f1',name:'screenshot.png',mime:'image/png',sha256:'a'.repeat(64),shared:true}]},
  {id:'i2',member_id:'m2',occurred_at:'2026-11-20T07:15:00Z',category:'ritardo',title:'Ritardo di 40 minuti',description:'',cost_eur:0,status:'contested',contested_at:'2026-11-21T10:00:00Z',deadline_at:'2026-11-26T10:00:00Z',letter:'Oggetto: contestazione…',ack_at:null,files:[]}];
 w.eval(`window.__a=api;api=async(a,p)=>{window.__c=(window.__c||[]).concat([{a,p}]);if(a==='inc_list')return{items:${JSON.stringify(inc)},events:p&&p.id?[{kind:'creato',at:'2026-12-02T10:00:00Z',actor_name:'Giorgio',detail:'ok'}]:[]};if(a==='inc_save')return{ok:true,id:'i3'};if(a==='inc_contest')return{ok:true,message:'Contestazione inviata'};if(a==='inc_mine')return{items:[]};return window.__a(a,p)}`);
 ok('voce nel menu, gruppo Direzione',w.eval("navItems().some(x=>x.id==='provv'&&x.mod==='Direzione')"));
 w.eval("ui.tab='provv';render()");await new Promise(r=>setTimeout(r,200));let t=w.document.querySelector('main').textContent;
 ok('elenco con riepilogo dei costi',/180,00/.test(t)&&/Episodi/.test(t),t.slice(0,200));ok('contestato senza ricevuta evidenziato',/non ancora letto/.test(t));
 await click('incopen','i1');await new Promise(r=>setTimeout(r,200));t=w.document.querySelector('main').textContent;ok('dettaglio con prove e storico',/screenshot\.png/.test(t)&&/creato/.test(t),t.slice(0,300));
 await click('inccontest','i1');const l=w.document.getElementById('i-l').value;ok('lettera con art. 7, data, 5 giorni e costo',/art\. 7/.test(l)&&/5 giorni/.test(l)&&/180/.test(l),l.slice(0,200));
 w.document.getElementById('i-l').value=l.replace('[indicare l\'articolo del CCNL o del regolamento aziendale]','art. 10 regolamento');await click('incsend','i1');ok('invio della contestazione',w.eval("window.__c.some(x=>x.a==='inc_contest'&&x.p.id==='i1')"));
 await new Promise(r=>setTimeout(r,200));await click('incback');await click('incnew');ok('modulo con zona incolla',!!w.document.getElementById('inc-pz'));w.document.getElementById('i-t').value='Cassa non quadrata';w.document.getElementById('i-k').value='35.5';await click('incsave','');
 ok('salvataggio episodio con costo',w.eval("window.__c.some(x=>x.a==='inc_save'&&x.p.cost_eur==='35.5'&&x.p.title==='Cassa non quadrata')"));
 ok('nessun errore',errs.length===0,errs)}
{const {w,errs,click}=await boot({role:'emp'});
 w.eval(`window.__a=api;api=async(a,p)=>{window.__c=(window.__c||[]).concat([{a,p}]);if(a==='inc_mine')return{items:[{id:'i2',title:'Ritardo di 40 minuti',letter:'Oggetto: contestazione…',status:'contested',contested_at:'2026-11-21T10:00:00Z',deadline_at:'2026-11-26T10:00:00Z',files:[]}]};if(a==='inc_ack'||a==='inc_reply'||a==='inc_open')return{ok:true};return window.__a(a,p)}`);
 w.eval("ui.incMine=null;ui.tab='dashboard';render()");await new Promise(r=>setTimeout(r,300));w.eval("render()");
 ok('avviso in Home',/comunicazione della direzione/.test(w.document.querySelector('main').textContent));ok('voce Comunicazioni nel menu',w.eval("navItems().some(x=>x.id==='comdir')"));
 w.eval("ui.tab='comdir';render()");await new Promise(r=>setTimeout(r,100));ok('apertura registrata',w.eval("window.__c.some(x=>x.a==='inc_open')"));
 await click('incack','i2');ok('ricevuta di lettura',w.eval("window.__c.some(x=>x.a==='inc_ack'&&x.p.ua)"));
 w.eval("ui.incMine=[{id:'i2',title:'x',letter:'y',status:'contested',contested_at:'2026-11-21T10:00:00Z',deadline_at:'2026-11-26T10:00:00Z',ack_at:'2026-11-21T11:00:00Z',files:[]}];render()");
 w.document.getElementById('r-i2').value='Ero bloccato nel traffico per un incidente.';w.document.getElementById('h-i2').checked=true;await click('increply','i2');
 ok('giustificazioni e richiesta di essere ascoltato',w.eval("window.__c.some(x=>x.a==='inc_reply'&&x.p.wants_hearing&&/traffico/.test(x.p.text))"));
 ok('nessun errore (dipendente)',errs.length===0,errs)}
console.log(bad?`PROVVEDIMENTI: ${bad} PROBLEMI`:'PROVVEDIMENTI: TUTTO OK');process.exit(bad?1:0)
