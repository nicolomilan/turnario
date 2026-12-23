// Valuta un'assunzione, annunci di lavoro, valutazione del posto di lavoro
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x);if(!c)bad++};
{const {w,errs,click}=await boot({role:'manager'});
 w.eval(`window.__a=api;api=async(a,p)=>{window.__c=(window.__c||[]).concat([{a,p}]);
  if(a==='generate'&&p.simulate){const c=p.simulate.contract;const d=c?c.days_per_week:0;const rows=[];for(let i=0;i<d*4;i++)rows.push(['00000000-0000-0000-0000-000000000001',i,'M',null]);
    return{ok:true,variants:[{key:'bal',metrics:{uncovered:Math.max(0,8-d*2),exceptions:3,isolated:2,comfortMisses:c?0:2},rows}],shifts:[{code:'M',start_time:'07:00',end_time:'15:00'}],hourlyCost:0}}
  if(a==='job_mine')return{posts:[{id:'j1',title:'Colazioni weekend',kind:'studente',status:'open',questions:[{q:'Che cosa studi?',type:'text'}],apps:[{id:'a1',name:'Candidato Uno',contact:'333 000',age_band:'18-20',answers:[{q:'Che cosa studi?',a:'Turismo'}],status:'new',created_at:'2026-12-05T10:00:00Z'}]}],rating:{count:4,overall:4.2,by:{rispetto:4.5}},kinds:{junior:'Junior / primo lavoro',studente:'Studenti: qualche ora extra'}};
  if(a==='job_save'||a==='job_app_status')return{ok:true,id:'j2'};return window.__a(a,p)}`);
 ok('sezione a parte "Ricerca personale"',w.eval("['assumi','lavoro','lavpub'].every(k=>navItems().some(x=>x.id===k&&x.mod==='Ricerca personale'))"));
 ok('raccolta con almeno 40 domande ammesse',w.eval("QCOUNT>=40&&Object.values(QBANK).flat().every(q=>!BAD.test(q))"),w.eval('QCOUNT'));
 ok('domande vietate riconosciute',w.eval("['Sei incinta?','Hai figli?','Quanti anni hai?','Che religione pratichi?','Sei iscritto a un sindacato?'].every(q=>BAD.test(q))"));
 w.eval("ui.tab='assumi';render()");w.document.getElementById('hs-c').value='10';await click('hsrun');await new Promise(r=>setTimeout(r,300));
 let t=w.document.querySelector('main').textContent;ok('calcola tutte le opzioni di contratto',w.eval("window.__c.filter(x=>x.a==='generate').length")===6);
 ok('tabella con scoperti e costo',/Tempo pieno/.test(t)&&/Costo\/mese/.test(t)&&/€/.test(t),t.slice(0,300));ok('consiglio del contratto migliore',/copre meglio spendendo meno/.test(t));
 ok('calendario della persona nuova',w.document.querySelectorAll('.hmini div.w').length>0);
 // Value: protects=se il server non prova nessun contratto si legge il perché, invece di una pagina vuota; fails_when=la situazione di oggi arriva
 //   e i contratti no; why_new=con zero contratti la pagina si rompeva; seam=finto server; no_claim=quando il server rifiuta davvero
 {const senza=async quali=>{w.eval(`window.__g=api;api=async(a,p)=>{const c=a==='generate'&&p.simulate&&p.simulate.contract;if(c&&(${quali}))throw new Error('Con questo piano non si può provare.');return window.__g(a,p)};render()`);await click('hsrun');await new Promise(r=>setTimeout(r,300));const s=w.document.querySelector('main').textContent;w.eval('api=window.__g');return s};
  const uno=await senza('c.days_per_week===2');ok('un contratto rifiutato: restano gli altri, e si legge che quello non è stato calcolato e perché',/Tempo pieno/.test(uno)&&/Solo fine settimana/.test(uno)&&/A chiamata \(circa 2 giorni\)Non calcolato: Con questo piano non si può provare\./.test(uno)&&w.document.querySelectorAll('table.hs tr[data-act=hssel]').length===4,uno.slice(-900));
  ok('… e il consiglio dice che vale solo fra quelli calcolati',/copre meglio spendendo meno, tra quelli calcolati, è/.test(uno)&&!/tra quelli calcolati/.test(t)&&!/Non calcolato/.test(t),uno.slice(0,500));
  const zero=await senza('true');ok('nessun contratto provato: si legge il motivo',/Il calcolo non è riuscito\. ?Con questo piano non si può provare\./.test(zero)&&!w.document.querySelector('table.hs'),zero.slice(-400));
  await click('hsrun');await new Promise(r=>setTimeout(r,300))}
 w.eval("A.hsjob('call')");for(let i=0;i<60&&w.document.querySelectorAll('#jq-list [data-act=jqdel]').length<3;i++)await new Promise(r=>setTimeout(r,50)); // il modulo si apre e si riempie in due tempi: fino a 3 secondi, poi le verifiche dicono che cosa manca
 ok('dall\'assunzione all\'annuncio precompilato',/chiamata/.test((w.document.getElementById('j-t')||{}).value||''),(w.document.getElementById('j-t')||{}).value);
 ok('domande precompilate nella lista',w.eval("ui.jq.length>2")&&w.document.querySelectorAll('#jq-list [data-act=jqdel]').length>2);
 w.document.getElementById('jq-new').value='Hai intenzione di avere figli?';await click('jqaddown');ok('domanda vietata bloccata',/non si può fare/.test(w.document.getElementById('jq-err').textContent));
 w.document.getElementById('jq-new').value='Che turno preferisci?';await click('jqaddown');ok('domanda propria aggiunta',w.eval("ui.jq.includes('Che turno preferisci?')"));
 await click('jobsave');ok('ricerca attivata con questionario',w.eval("window.__c.some(x=>x.a==='job_save'&&x.p.questions.length>2)"));
 w.eval("ui.tab='lavoro';ui.jobs=null;render()");await new Promise(r=>setTimeout(r,200));t=w.document.querySelector('main').textContent;
 ok('ricerche con valutazione dei lavoratori',/4.2/.test(t)&&/Colazioni weekend/.test(t));await click('jobopen','j1');ok('candidatura con le risposte',/Turismo/.test(w.document.querySelector('main').textContent));
 await click('jobacc','a1');await click('jobaccok','a1');ok('scelta: la persona vede l\'hotel',w.eval("window.__c.some(x=>x.a==='job_app_status'&&x.p.status==='accepted'&&x.p.message)"));
 await click('jobst','a1|seen');ok('stato della candidatura',w.eval("window.__c.some(x=>x.a==='job_app_status'&&x.p.status==='seen')"));
 ok('nessun errore',errs.length===0,errs)}
{const {w,errs,click}=await boot({role:'emp'});
 w.eval(`window.__a=api;api=async(a,p)=>{window.__c=(window.__c||[]).concat([{a,p}]);if(a==='my_rating')return{rating:null};if(a==='rate_workplace')return{ok:true,message:'Grazie'};if(a==='inc_mine')return{items:[]};return window.__a(a,p)}`);
 ok('voce "Com\'è lavorare qui?" per i dipendenti',w.eval("navItems().some(x=>x.id==='valuta')"));
 w.eval("ui.myRate=undefined;ui.tab='valuta';render()");await new Promise(r=>setTimeout(r,200));w.eval("render()");
 ok('pagina per valutare il posto di lavoro',/Com'è lavorare qui/.test(w.document.querySelector('main').textContent));
 await click('rateopen');['rispetto','formazione','orari','paga','ambiente'].forEach(k=>w.eval(`A.rateset('${k}|4')`));await click('ratesave');
 ok('valutazione inviata con 5 voci',w.eval("window.__c.some(x=>x.a==='rate_workplace'&&Object.keys(x.p.scores).length===5)"));ok('nessun errore (dipendente)',errs.length===0,errs)}
console.log(bad?`ASSUNZIONI E LAVORO: ${bad} PROBLEMI`:'ASSUNZIONI E LAVORO: TUTTO OK');process.exit(bad?1:0)
