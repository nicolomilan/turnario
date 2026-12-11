// Il dipendente vede quanto i turni pubblicati hanno rispettato le sue preferenze
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,errs}=await boot({role:'emp'});const D=w.document;
w.eval(`const _a0=api;api=async(a,p)=>{if(a==='my_pref_report')return{ok:true,month:p.month,mix:{met:82,rows:[{code:'M',name:'Mattina',color:'#D97706',want:60,got:55},{code:'P',name:'Pomeriggio',color:'#2563EB',want:40,got:45}]},prefDays:{asked:3,ok:2},noDays:{asked:2,ok:2},rest:{single_off:'no',singles:1,off_block:3,longest:3}};return _a0(a,p)};ui.pr=null;ui.tab='mese';render()`);await wait(300);w.eval('render()');await wait(50);
const t=D.getElementById('app').textContent;
ok('scheda con la percentuale',/Le tue preferenze a/.test(t)&&/82%/.test(t),t.slice(-500));
ok('barre per turno: avuto e voluto',/55% · volevi 60%/.test(t)&&D.querySelectorAll('.prr').length===2);
ok('giorni rispettati',/"non posso" liberi: 2 su 2/.test(t)&&/"preferirei libero" liberi: 2 su 3/.test(t));
ok('riposi',/Giorni liberi da soli: 1/.test(t)&&/3 giorni di fila/.test(t));
ok('dice che non sono garanzie',/non sono garantite/.test(t));
ok('nessun errore',!errs.length,errs.join(' | '));
console.log(bad?`PREFERENZE RISPETTATE: ${bad} PROBLEMI`:'PREFERENZE RISPETTATE: TUTTO OK');process.exit(bad?1:0);
