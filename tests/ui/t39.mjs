// Regole flessibili: pagina, salvataggio, installazione guidata, effetto sul generatore (chiusura-apertura)
import {boot} from './h.mjs';
import {bestSchedule,hardRules,flexOf} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x);if(!c)bad++};
const {w,errs,calls,click}=await boot({role:'manager'});
ok('Regole del planning nel menu',w.eval("navItems().some(x=>x.id==='flex'&&!x.hidden&&x.label==='Regole del planning')"));
w.eval("ui.tab='flex';render()");const t=w.document.querySelector('main').textContent;ok('pagina con riposo tra turni, weekend, personale e ritmo',/Riposo tra due turni/.test(t)&&/Weekend libero/.test(t)&&/All'osso/.test(t)&&/Ritmo sonno-veglia/.test(t));
const r=w.document.querySelector('[data-flex="minRest"]');r.value='50';r.dispatchEvent(new w.Event('input',{bubbles:true}));
ok('il cursore mostra la percentuale',/50%/.test(w.document.getElementById('flv-minRest').textContent));
ok('compare il riposo minimo',w.document.getElementById('flp-minRest').style.display==='');
await click('flsave');const c=calls.filter(x=>x.action==='save_flex').pop();ok('salva percentuale e minimo',c&&c.flex.minRest===50&&c.minRestFloor===8,c);
await click('flpreset','soft');ok('scala pronta "Flessibili quando serve"',/70%/.test(w.document.getElementById('flv-maxConsec').textContent));
ok('regole rigide di sempre se non c\'è flessibilità',hardRules({minRest:11,maxConsec:5,maxConsecEx:6}).minRest===11);
ok('chiusura-apertura: limite di emergenza 8 ore',hardRules({minRest:11,maxConsec:5,maxConsecEx:6,flex:{minRest:50}}).minRest===8);
ok('percentuali limitate tra 0 e 100',flexOf({flex:{weekend:150,block:-3}}).weekend===100&&flexOf({flex:{block:-3}}).block===0);
const sh=[{code:'M',name:'Mattina',start_time:'07:00',end_time:'15:00',need:2},{code:'P',name:'Pomeriggio',start_time:'15:00',end_time:'23:00',need:2},{code:'N',name:'Notte',start_time:'23:00',end_time:'07:00',need:1}];
const ids=['a','b','c','d','e','f','g'],dow=d=>new Date(2026,11,d+1).getDay(),base={maxConsec:5,maxConsecEx:6,minRest:11,restPerWeek:2,restAfterNight:2,restBlock:3,freeWeekends:1,noSingleDays:true};
const run=fl=>{let u=0,cl=0;for(let s=1;s<=5;s++){const r=bestSchedule({shifts:sh,memberIds:ids,n:31,rules:{...base,...(fl?{flex:fl}:{})},dow,seedBase:s*104729},15);u+=r.uncovered;for(const e in r.seq){const q=r.seq[e];for(let d=1;d<q.length;d++)if(q[d-1]==='P'&&q[d]==='M')cl++}}return[u/5,cl/5]};
const [u0,c0]=run(null),[u1,c1]=run({minRest:50});
ok(`senza flessibilità nessuna chiusura-apertura (${c0})`,c0===0);ok(`con la chiusura-apertura al 50%: compare (${c1}) e i turni scoperti non aumentano (${u1} contro ${u0})`,c1>0&&u1<=u0);
ok('nessun errore',errs.length===0,errs);console.log(bad?`FLESSIBILI: ${bad} PROBLEMI`:'FLESSIBILI: TUTTO OK');process.exit(bad?1:0)
