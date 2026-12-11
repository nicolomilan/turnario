// Contratti a chiamata: scheda contratto, "ci sono" nei giorni offerti, conferma dei turni chiamati, riepilogo del responsabile
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const {w,errs,click,calls}=await boot({role:'emp',published:false});const D=w.document;
 w.eval("ui.tab='mese';EMP.ok=false;render()");await wait(300);const m=w.eval('EMP.next'),d1=w.eval('todayStr()');
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='availability_limits')return{month:null,week:null,call:{offer_only:true,only_if_needed:true,min_week:1,max_week:3,notice_days:2}};if(a==='my_calls')return{call:true,items:[{member_id:'m1',department_id:'d1',day:'${d1}',code:'M',status:'pending'}]};if(a==='call_answer'){window.__ca=p;return{ok:true,message:'Confermato'}}return _a0(a,p)};ui.avLim=undefined;ui.cl=null;loadEmp=async()=>{};EMP.ok=true;EMP.av=[{member_id:D.me.id,day:'${m}-03',kind:'yes',status:'ok'}];render()`);await wait(200);w.eval('render()');await wait(50);
 const main=()=>D.querySelector('main').textContent;
 ok('spiega il contratto a chiamata',/Contratto a chiamata: da 1 a 3 turni a settimana, preavviso 2 giorni, solo se serve/.test(main()),main().slice(0,600));
 ok('giorno offerto in verde',D.querySelector(`[data-v="${m}-03"]`).classList.contains('yes'));
 await click('avtap',`${m}-07`);const c=calls.filter(x=>x.action==='set_availability').at(-1)||{};
 ok('toccando un giorno: "ci sono"',c.kind==='yes'&&c.day===`${m}-07`,JSON.stringify(c));
 ok('turni da confermare',/Turni a chiamata da confermare/.test(main())&&!!D.querySelector('[data-act=clans]'));
 await click('clans',`${d1}|0`);ok('risponde "non posso"',w.eval('window.__ca&&window.__ca.ok')===false);
 ok('nessun errore (dipendente)',!errs.length,errs.join(' | '))}
{const {w,errs,click}=await boot({role:'fom'});const D=w.document;
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='team_calls')return{items:[{member_id:'m2',name:'Persona 2',department_id:'d1',day:'2026-12-20',code:'P',status:'no'},{member_id:'m3',name:'Persona 3',department_id:'d1',day:'2026-12-21',code:'M',status:'pending'}]};return _a0(a,p)};ui.tcl=null`);
 w.eval("ui.tab='dashboard';render()");await wait(250);w.eval('render()');await wait(50);const t=D.getElementById('app').textContent;
 ok('responsabile: riquadro turni a chiamata',/Turni a chiamata/.test(t)&&/1 da coprire/.test(t)&&/Persona non può/.test(t),t.slice(0,500));
 await click('tclopen');ok('elenco con stato',/Non può/.test(D.getElementById('modal').textContent)&&/Da confermare/.test(D.getElementById('modal').textContent));w.eval('closeModal()');
 ok('nessun errore (responsabile)',!errs.length,errs.join(' | '))}
{const {w,errs,click,calls}=await boot({role:'manager'});const D=w.document;
 w.eval(`ui.lv={year:2026,people:[{id:'m2',name:'Persona 2',contract:{kind:'call',min_week:1,max_week:3,notice_days:2,only_if_needed:true,offer_only:false},carried:0,payslip:null}]};A.lvbal('m2')`);await wait(50);
 ok('scheda contratto: campi a chiamata',D.getElementById('c-call').style.display===''&&D.getElementById('c-mx').value==='3'&&D.getElementById('c-oin').checked);
 D.getElementById('c-mn').value='2';D.getElementById('c-oo').checked=true;await click('ctsave','m2');await wait(100);const c=calls.filter(x=>x.action==='set_contract').at(-1)||{};
 ok('salva minimo, massimo, preavviso e opzioni',c.kind==='call'&&c.min_week==='2'&&c.max_week==='3'&&c.notice_days==='2'&&c.only_if_needed===true&&c.offer_only===true,JSON.stringify(c));
 ok('etichetta del contratto',w.eval("ctLabel({kind:'call',min_week:1,max_week:3,only_if_needed:true})")==='A chiamata · 1–3 turni a settimana · solo se serve');
 ok('nessun errore (direzione)',!errs.length,errs.join(' | '))}
console.log(bad?`A CHIAMATA: ${bad} PROBLEMI`:'A CHIAMATA: TUTTO OK');process.exit(bad?1:0);
