import {boot} from './h.mjs';
for(const role of ['manager','emp']){const {w,text,errs}=await boot({role});
 console.log(role,'mese:',w.eval('ui.month'));w.eval("ui.tab=D.me.department_id?'mese':'turni';render()");
 console.log(' ',text().replace(/\s+/g,' ').match(/(Novembre 2026[^.]*\.)/i)?.[1]?.slice(0,120), '| picker:',[...w.document.querySelectorAll('#f-month option')].map(o=>o.textContent).join(', '));
 w.eval("ui.tab='dashboard';render()");console.log('  errori',errs)}

// il controllo periodico del messaggio di stato terrebbe acceso il processo: si chiude qui
process.exit(0);
