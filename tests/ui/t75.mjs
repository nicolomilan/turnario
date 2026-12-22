// Regole in schede: tutto resta raggiungibile, un reparto per volta, niente modifiche perse
import {boot} from './h.mjs';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x);if(!c)bad++};
const seen=el=>{for(let x=el;x;x=x.parentElement)if(x.hidden)return false;return true};
{const {w,errs,calls,click}=await boot({role:'manager'});const D=w.document;
 w.eval("D.departments.push({id:'d2',business_id:'b1',name:'Housekeeping',position:1});D.shifts.push({id:'s8',business_id:'b1',department_id:'d2',code:'H',name:'Camere',start_time:'08:00',end_time:'14:00',need:3,color:'#888',position:0});ui.tab='regole';render()");await wait(300);w.eval('render()');await wait(50);
 const tabs=()=>[...D.querySelectorAll('#rg-tabs button')],card=t=>[...D.querySelectorAll('#app main .card')].find(c=>c.querySelector('h3')?.textContent.trim().startsWith(t));
 ok('cinque schede, aperta Codici turno',tabs().length===5&&tabs()[0].classList.contains('on'),tabs().map(b=>b.textContent));
 ok('si vede solo il primo reparto',seen(card('Front Office'))&&!seen(card('Housekeeping')));
 ok('campi ora nascosti fuori dalla scheda',[...D.querySelectorAll('#app main input[type=time]')].filter(seen).every(i=>card('Front Office').contains(i)));
 const n=D.querySelector('[data-sh="s1|name"]');n.value='Mattina corta';
 const homes={vincoli:['Vincoli','Cosa conta di più','Regole del planning','Ore di lavoro','Turni spezzati','Ritmo sonno-veglia'],squadra:['Squadra · Front Office','Chi riceve le richieste','Preferenze dei dipendenti'],stagioni:['Stagioni','Picchi di lavoro · Front Office','Personale in base al lavoro · Front Office'],privacy:['Dati e privacy'],codici:['Front Office','Chi prepara i turni','Nuovo team','Turni con orario deciso']};
 for(const [k,L] of Object.entries(homes)){await click('rgtab',k);const no=L.filter(t=>!card(t)||!seen(card(t)));ok('scheda '+k,!no.length&&tabs().filter(b=>b.classList.contains('on')).length===1,no)}
 const s=D.querySelector('[data-rg=codici] [data-rgteam]');s.value='d2';s.dispatchEvent(new w.Event('change',{bubbles:true}));
 ok('cambio reparto vale in tutte le schede',seen(card('Housekeeping'))&&!seen(card('Front Office'))&&[...D.querySelectorAll('[data-rgteam]')].every(x=>x.value==='d2'));
 await click('rgtab','vincoli');await click('prmove','2|-1');await click('rgtab','squadra');ok('la scala, dopo una modifica, resta nella sua scheda',!seen(card('Cosa conta di più')));
 await click('rgtab','codici');[...D.querySelectorAll('[data-rg=codici] [data-act=saverules]')].find(seen).click();await wait(100);
 const c=calls.filter(x=>x.action==='save_settings').pop();
 ok('Salva i turni: tiene la modifica di un reparto nascosto e i vincoli',c&&c.shifts.find(x=>x.id==='s1').name==='Mattina corta'&&c.rules.minRest===11,c);
 ok('nessun errore',errs.length===0,errs)}
{const {w,errs}=await boot({role:'fom'});const D=w.document;w.eval("ui.tab='regole';render()");await wait(300);
 const t=[...D.querySelectorAll('#rg-tabs button')].map(b=>b.dataset.v);ok('responsabile: solo le sue schede, senza Vincoli e Privacy',t.join()==='codici,squadra,stagioni',t);
 ok('un solo reparto: niente scelta',!D.querySelector('[data-rgteam]')&&!D.querySelector('[data-act=saverules]'));ok('nessun errore (responsabile)',errs.length===0,errs)}
console.log(bad?`REGOLE A SCHEDE: ${bad} PROBLEMI`:'REGOLE A SCHEDE: TUTTO OK');process.exit(bad?1:0);
