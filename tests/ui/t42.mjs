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
 // griglia: segno sulla casella e avviso se il turno non va bene
 const gm=w.eval('ui.month'),dd=w.eval("seqOf('m2').findIndex(c=>c==='M')"),day=`${gm}-${String(dd+1).padStart(2,'0')}`;
 w.eval(`EMP.ok=true;EMP.av=[{member_id:'m2',day:'${day}',kind:'part',busy_from:'08:00',busy_to:'12:00',status:'ok'}];ui.tab='turni';render()`);await wait(150);
 const td=w.document.querySelector(`td.c[data-v="m2|${dd}"]`);ok('casella segnata e in rosso se il turno non va bene',!!td&&!!td.querySelector('i.avm.part')&&td.classList.contains('avx'),td&&td.outerHTML.slice(0,200));
 ok('avviso con il motivo',w.eval(`avConflicts('m2','${day}')`).some(x=>/impegnato dalle 08:00/.test(x)));
 // turni scoperti: suggerimento di chi potrebbe coprire con un orario ridotto
 w.eval(`ui.dept='d1';const dd0=[...Array(28).keys()].find(d=>d>=14&&dateOf(d)>=todayStr()&&seqOf('m4')[d]==='R'&&D.assignments.some(a=>a.day===dateOf(d)&&a.code==='P'));window.__ds=dateOf(dd0);const ds=window.__ds;D.assignments=D.assignments.filter(a=>!(a.day===ds&&a.code==='P'));D.assignments=D.assignments.filter(a=>!(a.day===ds&&a.member_id==='m4'));EMP.ok=true;EMP.av=[{member_id:'m4',day:ds,kind:'no',status:'ok'}];render()`);await wait(150);
 const g=w.eval('JSON.stringify(gapAsks("d1"))');ok('propone chi può coprire il turno scoperto',/"id":"m4"/.test(g)&&/"to":"15:00"/.test(g),g);
 ok('scheda nella pagina turni',/a chi chiedere/.test(w.document.querySelector('main').textContent));
 await click('ptask2',w.document.querySelector('[data-act=ptask2]').dataset.v);ok('la proposta è già compilata',w.document.getElementById('pt-t').value==='15:00'&&/Pomeriggio/.test(w.document.getElementById('pt-fit').textContent),w.document.getElementById('pt-fit').textContent);w.eval('closeModal()');
 // tasto "Manda alla mia chat": messaggio con l'allarme, in due passi
 w.eval("window.__dirItems=[{id:7,kind:'alarm',title:'Collaudo rosso',body:'pulsante coperto',created_at:new Date().toISOString()}];localStorage.setItem('cl:chat','https://claude.ai/code/x');A.clchat('7')");await wait(100);
 ok('messaggio per Claude con l\'allarme e tasti Copia / Apri',/Collaudo rosso/.test(w.document.getElementById('cl-q').value)&&!!w.document.querySelector('#modal [data-act=clcopy]')&&!!w.document.querySelector('#modal a[href="https://claude.ai/code/x"]'));w.eval('closeModal()');
 ok('nessun errore (responsabile)',errs.length===0,errs)}
console.log(bad?`RICHIESTE A ORARIO: ${bad} PROBLEMI`:'RICHIESTE A ORARIO: TUTTO OK');process.exit(bad?1:0)
