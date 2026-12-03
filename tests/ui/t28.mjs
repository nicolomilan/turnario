import {boot} from './h.mjs';
const o=(k,v)=>console.log(k,v);
let {w,errs,click,calls,text}=await boot({role:'manager'});
o('nav',w.eval("navItems().filter(x=>x.show).map(x=>x.id).join(',')"));
w.eval("ui.tab='annunci';render()");await new Promise(r=>setTimeout(r,250));let t=text();o('ann',t.includes('Nuovo menu')&&t.includes('5/7')&&t.includes('Mancano: Persona 1'));
await click('annnew');w.document.getElementById('an-t').value='Prova';await click('annsend');o('annsend',JSON.stringify(calls.filter(c=>c.action==='ann_create').at(-1)));
w.eval("ui.tab='paghe';render()");await new Promise(r=>setTimeout(r,250));t=text();o('paghe',t.includes('Formato del consulente')&&t.includes('FE')&&t.includes('PE2'));
w.document.getElementById('py-cell').value='hours';await click('paysave');o('paysave',JSON.stringify(calls.filter(c=>c.action==='payroll_settings').at(-1)).slice(0,160));
w.eval("ui.tab='turni';render()");await new Promise(r=>setTimeout(r,200));
await click('occ');o('opera btn',!!w.document.getElementById('oc-file'));
o('parse',JSON.stringify(w.eval(`operaParse([['Hotel Demo'],['Business Date','Arrivals','Occ Rooms','Occ %'],['01-DEC-26',20,'120',75],['02/12/2026',10,135,84.4],['Total','','255','']],160)`)));
o('parsePct',JSON.stringify(w.eval(`operaParse([['Date','Occupancy %'],['2026-12-01','50%']],160).rows`)));
o('errs',errs);
({w,errs,click,calls,text}=await boot({role:'emp'}));
w.eval("ui.tab='mese';render()");await new Promise(r=>setTimeout(r,300));t=text();o('emp banner',t.includes('Riunione martedì'));
await click('annok','a1');o('annok',JSON.stringify(calls.at(-1)));
await click('profile').catch(e=>o('noprof',e.message));await new Promise(r=>setTimeout(r,100));o('pushbox',!!w.document.getElementById('push-box'));
o('bizparam',JSON.stringify(calls.at(-1)));o('errs',errs);process.exit(0)
