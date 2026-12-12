// Privacy: accordo spuntato paragrafo per paragrafo dal referente; timbrature abbinate sul telefono (al server solo l'id); referente nell'installazione
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const {w,errs,calls}=await boot({role:'manager'});const D=w.document;
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='terms_get')return{version:'v',mustAccept:!window.__ta,accepted:null,referente:null,items:[{id:'a',title:'Chi fa cosa',text:'Uno'},{id:'b',title:'Quali dati',text:'Due'},{id:'c',title:'Timbrature',text:'Tre'}]};if(a==='terms_accept'){window.__ta=p;return{ok:true}}return _a0(a,p)};termsReset();render()`);await wait(300);
 const T=D.getElementById('terms');ok('finestra dell\'accordo al primo accesso',!!T&&/Accordo sul trattamento dei dati/.test(T.textContent)&&T.querySelectorAll('[data-term]').length===3);
 ok('nessun "accetta tutto"',!/accetta tutto/i.test([...T.querySelectorAll('button')].map(b=>b.textContent).join(' ')));
 ok('conferma bloccata finché manca una spunta',D.querySelector('[data-act=termsok]').disabled);
 for(const id of ['a','b']){const c=D.querySelector(`[data-term="${id}"]`);c.checked=true;c.dispatchEvent(new w.Event('change',{bubbles:true}))}
 ok('ancora bloccata con 2 su 3',D.querySelector('[data-act=termsok]').disabled&&/2 di 3/.test(D.getElementById('terms').textContent));
 const c3=D.querySelector('[data-term="c"]');c3.checked=true;c3.dispatchEvent(new w.Event('change',{bubbles:true}));
 ok('sbloccata con tutte le spunte',!D.querySelector('[data-act=termsok]').disabled);
 D.querySelector('[data-act=termsok]').click();await wait(200);const ta=w.eval('window.__ta');
 ok('manda l\'ora di ogni spunta',ta&&Object.keys(ta.items).length===3&&Object.values(ta.items).every(x=>/T/.test(x)),JSON.stringify(ta));
 ok('finestra chiusa',!D.getElementById('terms'));
 // timbrature: abbinamento sul telefono
 try{Object.defineProperty(w,'crypto',{value:globalThis.crypto,configurable:true});w.TextEncoder=TextEncoder}catch(_){}
 const r=w.eval(`(async()=>JSON.stringify(await attPayload([{key:'Persona 2',k:['persona 2'],day:'2026-12-01',times:['07:00'],dirs:null},{key:'Sconosciuto X',k:['sconosciuto x'],day:'2026-12-01',times:['08:00'],dirs:null}])))()`);
 const P=JSON.parse(await r);ok('persona riconosciuta: arriva solo l\'id',P[0].m==='m2'&&!('k' in P[0])&&!('h' in P[0]),JSON.stringify(P[0]));
 ok('persona non riconosciuta: solo impronta, nessun nome',!P[1].m&&/^h:/.test(P[1].h)&&!('k' in P[1]),JSON.stringify(P[1]));
 ok('nessun errore',!errs.length,errs.join(' | '))}
{const {w,errs,click}=await boot({role:'manager'});const D=w.document;
 w.eval("wzOpen({name:'Hotel Prova'})");await wait(50);
 w.eval("wzA('people').choice='demo'");const ids=w.eval("wzSteps().map(s=>s.id).join(',')");ok('installazione: domanda sul referente privacy',/privacy/.test(ids),ids);
 const st=w.eval("JSON.stringify(wzSteps().find(s=>s.id==='privacy'))");ok('spiega che spunterà uno per uno',/uno per uno/.test(st)&&/accetta tutto/.test(st));
 ok('configurazione con il referente',!!w.eval("wzConfig().privacy"));
 ok('nessun errore (installazione)',!errs.length,errs.join(' | '))}
{const {w,errs}=await boot({role:'emp'});const D=w.document;
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='terms_get')return{version:'v',mustAccept:false,blocked:true,referente:{id:'boss',name:'Giorgio Bellini'},items:[]};return _a0(a,p)};termsReset();render()`);await wait(300);
 const T=D.getElementById('terms');ok('dopo 3 giorni senza accordo: app in pausa per tutti',!!T&&/Turnario è in pausa/.test(T.textContent)&&/Giorgio Bellini/.test(T.textContent)&&!T.querySelector('[data-act=termsme]'));
 ok('nessun errore (blocco)',!errs.length,errs.join(' | '))}
{const {w,errs}=await boot({role:'manager'});const D=w.document;
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='terms_get')return{version:'v',mustAccept:false,blocked:true,referente:{id:'m9',name:'Ada'},items:[]};return _a0(a,p)};termsReset();render()`);await wait(300);
 ok('direzione: "Me ne occupo io"',!!D.querySelector('#terms [data-act=termsme]'));
 ok('nessun errore (blocco direzione)',!errs.length,errs.join(' | '))}
console.log(bad?`PRIVACY: ${bad} PROBLEMI`:'PRIVACY: TUTTO OK');process.exit(bad?1:0);
