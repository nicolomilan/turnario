import {boot} from './h.mjs';
const o=(k,v)=>console.log(k,v);
let {w,errs,click,calls,text}=await boot({role:'emp'});
o('fab',!!w.document.querySelector('.asfab'));await click('asopen');
w.document.getElementById('as-q').value='come chiedo le ferie';await click('asask');o('answer',w.document.getElementById('as-log').textContent.slice(0,160));
w.document.getElementById('as-q').value='zzzz qwerty';await click('asask');o('nomatch',w.document.getElementById('as-log').textContent.includes('Non ho trovato'));
w.document.getElementById('as-q').value='non posso segnare altri giorni limite';await click('asask');o('limit',w.document.getElementById('as-log').textContent.includes('massimo'));
await click('astab','b');w.document.getElementById('as-bug').value='Il pulsante non va';await click('asbug');o('bug',JSON.stringify(calls.filter(c=>c.action==='bug_report').at(-1)).slice(0,120));
await click('asclose');
// disponibilità al limite
w.eval("ui.tab='mese';EMP.ok=false;render()");await new Promise(r=>setTimeout(r,300));
const m=w.eval('EMP.next');w.eval(`EMP.av=['01','02','03','04'].map(d=>({member_id:D.me.id,day:'${m}-'+d,kind:'no'}));render()`);
await click('avtap',m+'-10');o('avtap at limit',JSON.stringify(calls.filter(c=>c.action==='set_availability').at(-1)));
w.eval("D.business.rules.availabilityOverflow='leave';const __a=api;api=async(x,b)=>x==='set_availability'&&!b.as_leave&&b.kind==='no'?{ok:false,need_leave:true,scope:'week',limit:3,message:'Per il tuo contratto puoi segnare al massimo 3 giorni'}:__a(x,b)");await click('avtap',m+'-11');o('overflow modal',w.document.getElementById('modal').textContent.includes('Invia richiesta ferie'));
await click('avleave',m+'-11');o('as_leave',JSON.stringify(calls.filter(c=>c.action==='set_availability').at(-1)));
o('errs',errs);
({w,errs,click,calls,text}=await boot({role:'manager'}));
w.eval("ui.tab='corsi';render()");await new Promise(r=>setTimeout(r,250));await click('crnew');const box=w.document.querySelector('#modal .box');box.scrollTop=400;
const cb=w.document.getElementById('cr-pri');o('priority box',!!cb);await click('crset','location_type|online');o('scroll kept',box.isConnected,w.document.querySelector('#modal .box').scrollTop);
o('errs2',errs);process.exit(0)
