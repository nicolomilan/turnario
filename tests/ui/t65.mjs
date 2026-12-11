// Prestiti tra reparti: scheda nella pagina turni, persone di altri reparti con lo stato del giorno, copertura, i miei giorni altrove
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
{const {w,errs,click,calls}=await boot({role:'manager'});const D=w.document;const m=w.eval('ui.month');
 w.eval(`D.departments.push({id:'d2',business_id:'b1',name:'Ristorante',position:1});D.members.push({id:'r1',business_id:'b1',name:'Carmen Ruiz',role:'employee',department_id:'d2',active:true,skills:[]},{id:'r2',business_id:'b1',name:'Omar Haddad',role:'employee',department_id:'d2',active:true,skills:[]});
  const _a0=api;api=async(a,p)=>{if(a==='loans_list')return{items:[{member_id:'r1',day:'${m}-10',department_id:'d1',code:'M'}],teams:[{member_id:'r2',department_id:'d1'}]};if(a==='loan_save'){window.__ln=p;return{ok:true,message:'Prestito salvato.'}}return _a0(a,p)};ui.ln=null;ui.dept='d1';ui.tab='turni';render()`);await wait(300);w.eval('render()');await wait(80);
 const t=D.getElementById('app').textContent;ok('scheda "Prestiti tra reparti"',/Prestiti tra reparti/.test(t)&&/Carmen Ruiz/.test(t)&&/da Ristorante · turno M/.test(t),t.slice(-500));
 const k0=w.eval(`covRows('d1',employees('d1'),[9]).find(r=>/^M · copertura/.test(r.label)).cells[0].k`),k1=w.eval(`(()=>{const s=ui.ln;ui.ln={...s,items:[]};const v=covRows('d1',employees('d1'),[9]).find(r=>/^M · copertura/.test(r.label)).cells[0].k;ui.ln=s;return v})()`);
 ok('il prestito conta nella copertura',k0===k1+1,k0+' vs '+k1);
 await click('loannew','d1');const opts=[...D.querySelectorAll('#ln-p option')].map(o=>o.textContent);
 ok('prima chi lavora anche qui',/Omar Haddad.*lavora anche qui/.test(opts[0]),opts.join(' | '));
 ok('stato del giorno visibile',opts.every(o=>/di riposo|in turno|già in prestito/.test(o)));
 D.getElementById('ln-d').value=`${m}-12`;await click('loansave');const ln=w.eval('window.__ln');
 ok('salva il prestito',ln&&ln.department_id==='d1'&&ln.member_id==='r2'&&ln.day===`${m}-12`&&ln.code,JSON.stringify(ln));
 ok('nessun errore',!errs.length,errs.join(' | '))}
{const {w,errs}=await boot({role:'emp'});const D=w.document;const d=w.eval('todayStr()');
 w.eval(`D.departments.push({id:'d2',business_id:'b1',name:'Ristorante',position:1});const _a0=api;api=async(a,p)=>{if(a==='my_loans')return{items:[{day:'${d}',department_id:'d2',code:'PR'}]};return _a0(a,p)};ui.ml=null;ui.tab='mese';render()`);await wait(250);w.eval('render()');await wait(50);
 ok('dipendente: vede il giorno in un altro reparto',/Giorni in un altro reparto/.test(D.getElementById('app').textContent)&&/Ristorante/.test(D.getElementById('app').textContent));
 ok('nessun errore (dipendente)',!errs.length,errs.join(' | '))}
console.log(bad?`PRESTITI: ${bad} PROBLEMI`:'PRESTITI: TUTTO OK');process.exit(bad?1:0);
