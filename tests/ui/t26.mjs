import {boot} from './h.mjs';
const o=(k,v)=>console.log(k,v);
const {w,errs,click,calls,text}=await boot({role:'manager'});
o('nav',w.eval("navItems().filter(x=>x.show).map(x=>x.id).join(',')"));
w.eval("ui.tab='settimana';render()");await new Promise(r=>setTimeout(r,250));let t=text();o('week',t.includes('Settimana di tutti i team')&&t.includes('Gruppo in arrivo')&&t.includes('120 cam.'));
await click('wkgo','7');await new Promise(r=>setTimeout(r,200));o('wkcall',JSON.stringify(calls.filter(c=>c.action==='week_view').at(-1)));
const th=w.document.querySelector('[data-act=wkday]');await click('wkday',th.dataset.v);w.document.getElementById('dc-t').value='Rinforzo';await click('dcsave',th.dataset.v);o('dc',JSON.stringify(calls.filter(c=>c.action==='day_comment').at(-1)));
w.eval("ui.tab='costi';render()");await new Promise(r=>setTimeout(r,250));t=text();o('kpi',t.includes('€ 26.400')&&t.includes('0,05'));
w.eval("ui.tab='turni';render()");await new Promise(r=>setTimeout(r,300));t=text();o('alerts',t.includes('8 giorni di fila'));
await click('tplopen');await new Promise(r=>setTimeout(r,150));o('tplmodal',w.document.getElementById('modal').textContent.includes('Bassa stagione'));
await click('tpluse','t1');await new Promise(r=>setTimeout(r,300));o('tplgen',JSON.stringify(calls.filter(c=>c.action==='generate').at(-1)));
w.eval("ui.preview=null;closeModal();render()");
await click('delopen');o('delmodal',!!w.document.getElementById('dl-m'));w.document.getElementById('dl-t').value='2026-12-20';await click('delsave');o('del',JSON.stringify(calls.at(-1)));
o('errs',errs);process.exit(0)
