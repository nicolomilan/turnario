// Disponibilità più precisa: turni possibili per un giorno, settimana tipo con periodo, approvazione del responsabile
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const {w,errs,click,calls}=await boot({role:'emp',published:false});const D=w.document;
 w.eval("ui.tab='mese';EMP.ok=false;render()");await wait(300);const m=w.eval('EMP.next');
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='my_patterns')return{items:[{id:'p1',label:'Esami',date_from:'${m}-01',date_to:'${m}-20',grid:{'2':['P'],'4':[]},status:'pending'}]};return _a0(a,p)};ui.pat=null;loadEmp=async()=>{};EMP.ok=true;EMP.av=[{member_id:D.me.id,day:'${m}-05',kind:'part',codes:['P'],status:'ok'}];render()`);await wait(150);
 const main=()=>D.querySelector('main').textContent;
 ok('giorno con turni scelti segnato nel calendario',/P/.test(D.querySelector(`[data-v="${m}-05"]`).textContent)&&D.querySelector(`[data-v="${m}-05"]`).classList.contains('part'));
 ok('settimana tipo visibile con stato',/Settimana tipo/.test(main())&&/Esami/.test(main())&&/Mar: solo Pomeriggio/.test(main())&&/Gio: libero/.test(main())&&/In attesa del responsabile/.test(main()),main().slice(-500));
 await click('avtap',`${m}-05`);ok('toccando il giorno si aprono i turni',!!D.querySelector('[data-avc="M"]')&&!D.querySelector('[data-avc="M"]').checked&&D.querySelector('[data-avc="P"]').checked);
 D.querySelector('[data-avc="M"]').checked=true;D.querySelector('[data-avc="P"]').checked=false;await click('avcsave',`${m}-05`);
 const c=calls.filter(x=>x.action==='set_availability').at(-1)||{};ok('salva i turni possibili',c.kind==='part'&&c.codes.join()==='M'&&c.day===`${m}-05`,JSON.stringify(c));
 await click('avpart');ok('dalla richiesta a orario si passa ai turni',!!D.querySelector('#modal [data-act=avcodes]'));await click('avcodes','');ok('apre la scelta dei turni',!!D.querySelector('[data-avc]'));w.eval('closeModal()');
 await click('patnew');ok('settimana tipo: tabella 7 giorni per turno',D.querySelectorAll('[data-pag]').length===7*w.eval('shiftsOf(D.me.department_id).length')&&!!D.getElementById('pa-f'));
 const x=D.querySelector('[data-pag="6|M"]');x.checked=false;x.dispatchEvent(new w.Event('change',{bubbles:true}));D.querySelectorAll('[data-pag^="6|"]').forEach(y=>{y.checked=false;y.dispatchEvent(new w.Event('change',{bubbles:true}))});
 ok('sabato senza turni: "libero"',D.querySelector('[data-pao="6"]').textContent==='libero');
 D.querySelectorAll('[data-pag^="1|"]').forEach(y=>{if(y.dataset.pag!=='1|M')y.checked=false});D.getElementById('pa-l').value='Scuola';
 w.eval(`api=async(a,p)=>{if(a==='save_pattern'){window.__pa=p;return{ok:true,message:'Inviata'}}return{items:[]}}`);await click('pasave');const pa=w.eval('window.__pa');
 ok('invia griglia (lunedì solo M, sabato libero)',pa&&pa.label==='Scuola'&&pa.grid['1'].join()==='M'&&pa.grid['6'].length===0&&!pa.grid['3'],JSON.stringify(pa));
 ok('nessun errore (dipendente)',!errs.length,errs.join(' | '))}
{const {w,errs,click}=await boot({role:'fom'});const D=w.document;
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='team_patterns')return{items:[{id:'p9',member_id:'m2',name:'Persona 2',department_id:'d1',label:'Università',grid:{'1':['P']},status:'pending',note:'lezione al mattino'}]};if(a==='decide_pattern'){window.__dp=p;return{ok:true}}return _a0(a,p)};ui.tpat=null`);
 w.eval("ui.tab='perso';render()");await wait(300);w.eval('render()');await wait(50);const t=D.getElementById('app').textContent;
 ok('responsabile: settimane tipo da decidere',/Settimane tipo/.test(t)&&/Persona 2/.test(t)&&/Lun: solo Pomeriggio/.test(t)&&/lezione al mattino/.test(t),t.slice(0,400));
 await click('padec','p9|1');ok('approva',w.eval('window.__dp&&window.__dp.approve')===true);
 ok('nessun errore (responsabile)',!errs.length,errs.join(' | '))}
console.log(bad?`DISPONIBILITÀ PRECISA: ${bad} PROBLEMI`:'DISPONIBILITÀ PRECISA: TUTTO OK');process.exit(bad?1:0);
