import {boot} from './h.mjs';
const A=await boot({published:false});
const {w,click,text,errs,calls}=A;
w.eval("ui.month='2026-12'");await click('tab','turni');
console.log('planning:',/Bozza/.test(text()),'lucchetto in griglia:',!!w.document.querySelector('i.lk'),'festivi:',/Natale/.test(text()));
await click('regenopt');console.log('foglio rigenera:',/Da che giorno/.test(text()));
w.document.getElementById('g-all').checked=false;w.document.getElementById('g-all').onchange();w.document.querySelector('#g-people input').checked=true;
await click('regengo');await new Promise(r=>setTimeout(r,300));
console.log('versioni:',/Scegli la versione/.test(text()),/Meno cambi/.test(text()), 'gen payload', JSON.stringify(calls.find(c=>c.action==='generate')).slice(0,140));
await click('vprev','comfort');console.log('anteprima:',/Anteprima · Più comodo/.test(text()));
await click('vapply','comfort');await new Promise(r=>setTimeout(r,300));console.log('applicato:',calls.some(c=>c.action==='apply_plan'&&c.key==='comfort'));
await click('lockmode','1');await click('cell','m2|3');console.log('toggle_lock:',JSON.stringify(calls.filter(c=>c.action==='toggle_lock')));
await click('history');console.log('storico:',/Piano applicato/.test(text()));await click('mclose');
await click('publish');await new Promise(r=>setTimeout(r,200));await click('pubgo');await new Promise(r=>setTimeout(r,200));console.log('pubblica:',calls.some(c=>c.action==='publish_month'));
w.eval("ui.tab='report';render()");await new Promise(r=>setTimeout(r,300));console.log('report equità:',/equità nel tempo/.test(text()),/Festivi 12 mesi/.test(text()));
console.log('errori:',errs);

// il controllo periodico del messaggio di stato terrebbe acceso il processo: si chiude qui
process.exit(0);
