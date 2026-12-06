// Messaggio di stato che si aggiorna da solo (cambiato o tolto)
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x??'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,errs,T}=await boot({role:'emp'});
T.app_status=[{id:1,level:'info',message:'Messaggio vecchio',updated_at:'2026-12-06T08:00:00Z'}];
w.eval("ui.st=undefined;ui.tab='dashboard';render()");await wait(300);w.eval('render()');await wait(50);
const M=()=>w.document.getElementById('app').textContent;
ok('si vede il messaggio',/Messaggio vecchio/.test(M()));
T.app_status[0]={id:1,level:'info',message:'Messaggio nuovo',updated_at:'2026-12-06T09:00:00Z'};
await w.eval('window.__refreshStatus()');await wait(100);ok('cambiato: si aggiorna senza ricaricare',/Messaggio nuovo/.test(M())&&!/Messaggio vecchio/.test(M()));
T.app_status[0]={id:1,level:'ok',message:null,updated_at:'2026-12-06T10:00:00Z'};
await w.eval('window.__refreshStatus()');await wait(100);ok('tolto: sparisce',!/Messaggio nuovo/.test(M()));
ok('nessun errore',errs.length===0,errs);
console.log(bad?`T48 FALLITO (${bad})`:'T48 OK');process.exit(bad?1:0);
