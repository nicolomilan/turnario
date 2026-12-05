// Richieste a orario ("non posso solo qualche ora") e domanda del responsabile di accorciare una richiesta
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x);if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const {w,errs,click,calls}=await boot({role:'emp',published:false});
 w.eval("ui.tab='mese';EMP.ok=false;render()");await wait(300);const m=w.eval('EMP.next');
 w.eval(`loadEmp=async()=>{};EMP.ok=true;EMP.av=[{member_id:D.me.id,day:'${m}-05',kind:'part',busy_from:'08:00',busy_to:'12:00',rest:false},{member_id:D.me.id,day:'${m}-09',kind:'no',ask:{from:'00:00',to:'15:00',by:'Giorgio Bellini',msg:'C\\'è un evento'}}];render()`);
 const main=()=>w.document.querySelector('main').textContent;
 ok('tasto "Non posso solo qualche ora"',!!w.document.querySelector('[data-act=avpart]'));
 ok('giorno a orario segnato nel calendario',/8-12/.test(w.document.querySelector(`[data-v="${m}-05"]`).textContent)&&w.document.querySelector(`[data-v="${m}-05"]`).classList.contains('part'));
 ok('domanda del responsabile visibile',/ti chiede/.test(main())&&/C'è un evento/.test(main())&&/Pomeriggio/.test(main()));
 await click('avpart');ok('finestra con giorno e orari',!!w.document.getElementById('pt-d')&&!!w.document.getElementById('pt-f'));
 await click('ptpre','00:00|14:00');ok('anteprima dei turni possibili',/puoi fare: Pomeriggio/.test(w.document.getElementById('pt-fit').textContent),w.document.getElementById('pt-fit').textContent);
 w.document.getElementById('pt-r').checked=true;w.document.getElementById('pt-r').onchange();ok('con riposo: niente pomeriggio il giorno prima',/giorno prima niente/.test(w.document.getElementById('pt-fit').textContent),w.document.getElementById('pt-fit').textContent);
 w.document.getElementById('pt-d').value=`${m}-12`;await click('ptsave');const c=calls.filter(x=>x.action==='set_availability').at(-1)||{};
 ok('salvata come richiesta a orario',c.kind==='part'&&c.from==='00:00'&&c.to==='14:00'&&c.rest===true&&c.day===`${m}-12`,JSON.stringify(c));
 await click('avtap',`${m}-05`);ok('toccando un giorno a orario lo si modifica',w.document.getElementById('pt-f').value==='08:00'&&!!w.document.querySelector('[data-act=ptdel]'));w.eval('closeModal()');
 await click('ptreply',`${m}-09|1`);ok('risposta "va bene"',calls.some(x=>x.action==='availability_reply'&&x.accept===true&&x.day===`${m}-09`));
 ok('nessun errore (dipendente)',errs.length===0,errs)}
{const {w,errs,click,calls}=await boot({role:'manager'});
 w.eval("ui.tab='turni';EMP.ok=false;render()");await wait(300);const m=w.eval('EMP.next');
 w.eval(`loadEmp=async()=>{};EMP.ok=true;EMP.av=['10','11','12','13'].map(d=>({member_id:'m2',day:'${m}-'+d,kind:'no',status:'ok'}));render()`);await wait(100);
 const t=w.document.querySelector('main').textContent;ok('richieste lunghe da accorciare',/Richieste da accorciare/.test(t)&&/4 di fila/.test(t),t.slice(-600));
 await click('ptask',`m2|${m}-12`);ok('proposta con giorno della richiesta',w.document.getElementById('pt-d').options.length===4&&/accorciare/.test(w.document.getElementById('modal').textContent));
 await click('ptsave');const c=calls.filter(x=>x.action==='availability_ask').at(-1)||{};ok('domanda inviata alla persona',c.member_id==='m2'&&c.from==='00:00'&&c.to==='23:00',JSON.stringify(c));
 ok('nessun errore (responsabile)',errs.length===0,errs)}
console.log(bad?`RICHIESTE A ORARIO: ${bad} PROBLEMI`:'RICHIESTE A ORARIO: TUTTO OK');process.exit(bad?1:0)
