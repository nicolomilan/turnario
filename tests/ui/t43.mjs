// Pagina sviluppatore: Direttore compatto, "Nascondi", ricerca delle funzioni dell'hotel
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x);if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,errs,click}=await boot({role:'manager'});
w.eval(`const T0=new Date(Date.now()-6e4).toISOString();const _a=api;api=async(a,p)=>a==='dev_reports'?{push:1,items:[{id:1,kind:'alarm',notify:true,title:'Errore ripetuto',body:'x'.repeat(900),created_at:T0},{id:2,kind:'daily',title:'Report del mattino',body:'Tutto ok',created_at:new Date().toISOString()},{id:3,kind:'daily',title:'Ieri',body:'ok',created_at:new Date(Date.now()-864e5).toISOString()},{id:4,kind:'daily',title:'Altro ieri',body:'ok',created_at:new Date(Date.now()-2*864e5).toISOString()}]}:_a(a,p);
 window.initMap=()=>{};localStorage.clear();['emp','lead','dir'].forEach(k=>localStorage.setItem('turnario:tour:'+k,'1'));ui.dev=true;ui.view='dev';ui.hotels=[{id:'b1',name:'Hotel Demo',count:8}];render()`);await wait(300);
const card=()=>w.document.getElementById('dir-card').textContent;
ok('allarme in evidenza con Claude e Nascondi',/1 allarme da sistemare/.test(card())&&!!w.document.querySelector('[data-act=dirhideal]'));
ok('massimo 3 report in vista',w.document.querySelectorAll('#dir-card summary.dl').length===3&&/Mostra altri 1/.test(card()));
ok('impostazioni notifiche raccolte',!!w.document.querySelector('#dir-card details.set'));
await click('dirhide','2');ok('report nascosto',!/Report del mattino/.test(card())&&/Rimetti i nascosti \(1\)/.test(card()));
await click('dirhideal');await wait(200);ok('allarmi nascosti',!/allarme da sistemare/.test(card()));
await click('dirunhide');ok('rimessi',/Report del mattino/.test(card())&&/allarme da sistemare/.test(card()));
await click('dirsmall');ok('Riduci: solo l\'essenziale',w.document.querySelectorAll('#dir-card summary.dl').length===0&&/allarme/.test(card()));await click('dirsmall');
const q=w.document.getElementById('df-q');q.value='flessib';q.dispatchEvent(new w.Event('input'));ok('ricerca trova Regole flessibili',/Regole flessibili/.test(w.document.getElementById('df-r').textContent));
w.eval("sel=async()=>[{id:'boss',role:'manager'}];A.impset=async(id)=>{window.__imp=id;ui.view='app'}");await click('devgo','flex');await wait(100);
ok('apre l\'hotel come direzione su quella pagina',w.eval("window.__imp==='boss'&&ui.tab==='flex'"));
ok('nessun errore',errs.length===0,errs);
console.log(bad?`SVILUPPATORE: ${bad} PROBLEMI`:'SVILUPPATORE: TUTTO OK');process.exit(bad?1:0)
