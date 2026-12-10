// Richiesta a un collega preciso: avviso "è in ferie, vuoi continuare?" e invio forzato; proposta forzata spiegata a chi la riceve
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,click,errs,calls}=await boot({role:'emp',published:true});
w.eval("ui.month='2026-12'");
w.eval(`const _a0=api;api=async(a,p)=>{if(a==='preview_direct')return{ok:true,type:'cover',warns:[first(p.to_member)+' è in ferie quel giorno']};if(a==='create_request')return{ok:true,sent:1,forced:!!p.force};return _a0(a,p)}`);
w.eval("ui.tab='richiedi';render()");await wait(150);
const D=w.document;
// scegli un giorno in cui lavoro (dal=al)
const day=w.eval("(()=>{const s=seqOf(D.me.id);return s.findIndex((x,d)=>x!=='R'&&dateOf(d)>=todayStr())})()");
ok('ho un giorno di lavoro futuro',day>=0,String(day));
w.eval(`ui.draft={month:ui.month,from:${day},to:${day},note:'',k:3,preview:null};render()`);await wait(100);
ok('c\'è "Oppure chiedi a un collega preciso"',/chiedi a un collega preciso/i.test(D.body.textContent)&&!!D.getElementById('f-dir'));
const to=D.getElementById('f-dir').value;
await click('direct');await wait(200);
const M=D.getElementById('modal');
ok('compare "Guarda che … è in ferie … Vuoi continuare?"',M&&/Guarda che .* in ferie quel giorno\. Vuoi continuare\?/.test(M.textContent),M&&M.textContent.slice(0,200));
await click('mok');await wait(200);
const cr=w.eval("1")&&calls;
ok('nessun errore',!errs.length,errs.join(' | '));
// proposta forzata vista da chi la riceve
const html=w.eval(`offerCard({id:'x',from_member:'${to}',to_member:D.me.id,request_id:null,request_day_id:'rd',day:dateOf(${day}),shift_code:'M',type:'cover',forced:true,warn:'Persona è in ferie quel giorno',created_at:new Date().toISOString(),status:'pending'})`);
ok('chi riceve vede che rientra solo per quel giorno',/rientri solo per questo giorno/.test(html)&&!/Rispetta le regole/.test(html));
console.log(bad?`DIRETTA: ${bad} PROBLEMI`:'DIRETTA: TUTTO OK');process.exit(bad?1:0);
