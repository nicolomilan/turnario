// Piano Gratis: pubblicità della casa, discreta e nascondibile; nessuna pubblicità senza piano o con piano a pagamento
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,errs}=await boot({published:true});
const ad=()=>w.document.querySelector('#app main .adcard');
w.eval("render()");await wait(100);ok('senza piano: nessuna pubblicità',!ad());
w.eval("D.business.plan='turni';render()");await wait(100);ok('piano Turni: nessuna pubblicità',!ad());
w.eval("D.business.plan='free';render()");await wait(100);ok('piano Gratis: una pubblicità in fondo',!!ad()&&w.document.querySelectorAll('.adcard').length===1&&/Pubblicità/.test(ad().textContent));
ok('link sicuro verso i piani',/sito\.html#prezzi/.test(ad().querySelector('a').href)&&ad().querySelector('a').rel.includes('noopener'));
ad().querySelector('.adx').click();await wait(50);w.eval("render()");await wait(100);ok('nascosta per oggi dopo la ×',!ad());
ok('nessun errore',!errs.length,errs.join(' | '));
console.log(bad?`PIANI: ${bad} PROBLEMI`:'PIANI: TUTTO OK');process.exit(bad?1:0);
