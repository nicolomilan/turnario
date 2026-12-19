// Export paghe: colonna dello straordinario (ore oltre il contratto, calcolate dal server)
import {boot} from './h.mjs';
import fs from 'fs';
const ok=(c,m)=>{if(!c){console.log('✗ '+m);process.exit(1)}};
const {w,errs}=await boot({role:'manager'});
w.eval("ui.tab='paghe';render()");await new Promise(r=>setTimeout(r,300));w.eval('render()');
const t=w.document.querySelector('#app main table.wk');ok(t,'tabella presenze');
const head=[...t.querySelectorAll('th')].map(x=>x.textContent),row=[...t.querySelectorAll('tr')[1].querySelectorAll('td')].map(x=>x.textContent);
const i=head.indexOf('Straord. h');ok(i>0,'colonna Straord. h');ok(row[i]==='3.5','valore dello straordinario: '+row[i]);
const src=fs.readFileSync(new URL('../../supabase/functions/api/main.ts',import.meta.url),'utf8');ok(/overtime: Math\.round\(ot/.test(src),'server: campo overtime');
console.log('t74 OK',errs.length?errs:'');process.exit(0)
