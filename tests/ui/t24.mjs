import {boot} from './h.mjs';
const out=(k,v)=>console.log(k,v);
// dipendente
let B=await boot({role:'emp'});let {w,errs,click,calls,T,text}=B;
T.board_posts=[{id:'p1',business_id:'b1',department_id:'d1',member_id:'m2',day:'2026-12-28',code:'M',status:'open',note:'matrimonio'}];
T.holiday_polls=[{id:'h1',business_id:'b1',department_id:'d1',day:'2026-12-25',title:'Chi lavora a Natale?',need:2,closes_at:new Date(Date.now()+864e5).toISOString(),status:'open'}];
w.eval("location.hash='#mese'");w.eval("ui.tab='mese';EMP.ok=false;render()");await new Promise(r=>setTimeout(r,300));
let t=text();out('bacheca',t.includes('Bacheca scambi')&&t.includes('matrimonio'));out('disp',t.includes('Disponibilità per'));out('poll',t.includes('Chi lavora a Natale?'));out('saldo',t.includes('Saldo ore 2026'));
const d=w.document.querySelector('[data-act=avtap]');if(d){await click('avtap',d.dataset.v);out('avcall',JSON.stringify(calls.at(-1)))}
await click('pvote','h1|work');out('vote',JSON.stringify(calls.at(-1)));
const tk=w.document.querySelector('[data-act=bptake]');out('take btn',!!tk);
await click('profile').catch(e=>out('noprof',e.message));
await click('calendar');await new Promise(r=>setTimeout(r,200));out('rem',w.document.querySelector('[data-act=setrem].on')?.dataset.v);out('widget',w.document.getElementById('modal').textContent.includes('widget'));
await click('setrem','none');out('remcall',JSON.stringify(calls.at(-1)));
w.eval("D.me.lang='en';closeModal();render()");await new Promise(r=>setTimeout(r,100));t=text();out('en',t.includes('Shift board')+' '+t.includes('My schedule')+' '+t.includes('Holiday polls'));
out('errs',errs);
// responsabile
B=await boot({role:'manager'});({w,errs,click,calls,T,text}=B);
T.board_posts=[{id:'p2',business_id:'b1',department_id:'d1',member_id:'m2',day:'2026-12-28',code:'M',status:'pending',taken_by:'m3'}];
w.eval("ui.tab='turni';EMP.ok=false;render()");await new Promise(r=>setTimeout(r,300));t=text();
out('mgr card',t.includes('Dai dipendenti')&&t.includes('prende il'));
await click('pollnew');out('pollmodal',!!w.document.getElementById('pn-day'));
await click('hbteam');await new Promise(r=>setTimeout(r,100));out('hbteam',w.document.getElementById('modal').textContent.includes('Saldo ore'));
out('errs',errs);process.exit(0)
