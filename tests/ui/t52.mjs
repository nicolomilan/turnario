// Griglia: gomma col tasto destro tenuto premuto + Indietro / Avanti + "Calcola altre versioni"
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,click,text,errs,calls}=await boot({published:false});
w.eval("ui.month='2026-12'");await click('tab','turni');await wait(200);
const D=w.document;ok('barra Indietro/Avanti sopra la griglia',!!D.querySelector('.gtools [data-act=gundo]')&&!!D.querySelector('.gtools [data-act=gredo]'));
ok('Indietro spento all\'inizio',D.querySelector('[data-act=gundo]').disabled);
const cells=[...D.querySelectorAll('td.c.edit[data-v]')].filter(td=>{const[id,d]=td.dataset.v.split('|');return w.eval(`seqOf('${id}')[${d}]`)!=='R'}).slice(0,3);
ok('trovo 3 turni da cancellare',cells.length===3);
const before=cells.map(td=>{const[id,d]=td.dataset.v.split('|');return w.eval(`seqOf('${id}')[${d}]`)});
const ev=(t,el,o)=>el.dispatchEvent(new w.MouseEvent(t,{bubbles:true,cancelable:true,...o}));
const n0=calls.filter(c=>c.action==='set_cell').length;
const cm=new w.MouseEvent('contextmenu',{bubbles:true,cancelable:true});cells[0].dispatchEvent(cm);ok('niente menu del tasto destro sulla griglia',cm.defaultPrevented);
ev('mousedown',cells[0],{button:2,buttons:2});ev('mouseover',D.querySelector(`td[data-v="${cells[1].dataset.v}"]`)||cells[1],{buttons:2});ev('mouseover',D.querySelector(`td[data-v="${cells[2].dataset.v}"]`)||cells[2],{buttons:2});ev('mouseup',D,{button:2});
await wait(300);
const code=i=>{const[id,d]=cells[i].dataset.v.split('|');return w.eval(`seqOf('${id}')[${d}]`)};
ok('i 3 turni sono cancellati',[0,1,2].every(i=>code(i)==='R'),[0,1,2].map(code).join(','));
const sc=calls.filter(c=>c.action==='set_cell').slice(n0);ok('3 salvataggi a riposo',sc.length===3&&sc.every(c=>c.code==='R'),JSON.stringify(sc));
ok('Indietro acceso',!D.querySelector('[data-act=gundo]').disabled);
await click('gundo');await wait(300);
ok('Indietro rimette i turni',[0,1,2].every(i=>code(i)===before[i]),[0,1,2].map(code).join(',')+' vs '+before);
ok('Avanti acceso',!D.querySelector('[data-act=gredo]').disabled);
await click('gredo');await wait(300);ok('Avanti li cancella di nuovo',[0,1,2].every(i=>code(i)==='R'));
// Ctrl+Z
D.dispatchEvent(new w.KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true}));await wait(300);ok('Ctrl+Z annulla',[0,1,2].every(i=>code(i)===before[i]));
// la scheda della cella entra nella cronologia
const v=cells[0].dataset.v;await click('cell',v);await wait(50);const other=[...D.querySelectorAll('#modal [data-act=cellset]')].map(b=>b.dataset.v).find(x=>x.split('|')[2]!==before[0]);
await click('cellset',other);await wait(200);await click('gundo');await wait(300);ok('Indietro annulla anche un cambio dalla scheda',code(0)===before[0]);
// versioni quante vuoi
await click('regengo').catch(()=>{});w.eval("computePlan({})");await wait(400);
ok('nella scelta versioni c\'è "Calcola altre versioni"',!!D.querySelector('#modal [data-act=vmore]'));
const g0=calls.filter(c=>c.action==='generate').length;await click('vmore');await wait(400);ok('ricalcola',calls.filter(c=>c.action==='generate').length===g0+1);
ok('nessun errore',!errs.length,errs.join(' | '));
console.log(bad?`GOMMA: ${bad} PROBLEMI`:'GOMMA: TUTTO OK');process.exit(bad?1:0);
