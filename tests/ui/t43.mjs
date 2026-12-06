// Pagina sviluppatore: Direttore compatto, "Nascondi", ricerca delle funzioni dell'hotel
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x);if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,errs,click}=await boot({role:'manager'});
w.eval(`const T0=new Date(Date.now()-6e4).toISOString();const _a=api;api=async(a,p)=>a==='dev_reports'?{push:1,items:[{id:1,kind:'alarm',notify:true,title:'Errore ripetuto',body:'x'.repeat(900),created_at:T0},{id:2,kind:'daily',title:'Report del mattino',body:'Tutto ok',created_at:new Date().toISOString()},{id:3,kind:'daily',title:'Ieri',body:'ok',created_at:new Date(Date.now()-864e5).toISOString()},{id:4,kind:'daily',title:'Altro ieri',body:'ok',created_at:new Date(Date.now()-2*864e5).toISOString()}]}:_a(a,p);
 window.initMap=()=>{};localStorage.clear();['emp','lead','dir'].forEach(k=>localStorage.setItem('turnario:tour:'+k,'1'));ui.dev=true;ui.view='dev';ui.hotels=[{id:'b1',name:'Hotel Demo',count:8}];render()`);await wait(300);
const card=()=>w.document.getElementById('dir-card').textContent;
w.eval(`api0=api;api=async(a,p)=>a==='dev_reports'?{push:1,items:[{id:1,kind:'alarm',notify:true,title:'Errore ripetuto',body:'x'.repeat(900),created_at:new Date().toISOString()},{id:5,kind:'alarm',notify:true,title:'Il collaudo fallisce da 3 giri',body:'y',created_at:new Date().toISOString()},{id:2,kind:'daily',title:'Report del mattino',body:'Tutto ok',created_at:new Date().toISOString()},{id:3,kind:'daily',title:'Ieri',body:'ok',created_at:new Date(Date.now()-864e5).toISOString()},{id:4,kind:'daily',title:'Altro ieri',body:'ok',created_at:new Date(Date.now()-2*864e5).toISOString()},{id:6,kind:'decision',title:'Scegli il piano',body:'?',options:['A','B'],created_at:new Date().toISOString()}]}:api0(a,p);document.getElementById('dir-card').remove();document.getElementById('dir-dq').remove();window.dirCard2()`);await wait(300);
const det=w.document.getElementById('dir-det');
ok('tendina chiusa all\'inizio',det&&!det.open&&/Mostra ▼/.test(card()));
ok('nel titolo quante cose da fare',/\d+ da fare/.test(card()),card().slice(0,80));
ok('la decisione resta sempre in vista',/Scegli il piano/.test(w.document.getElementById('dir-dq').textContent));
det.open=true;det.dispatchEvent(new w.Event('toggle'));ok('si apre e si ricorda',w.eval("localStorage.getItem('dir:open')")==='true'&&/Nascondi ▲/.test(card()));
ok('i collaudi non si mostrano al titolare',!/collaudo fallisce/.test(card()));
ok('voci divise in Da fare e Fatto',/Da fare \(/.test(card())&&w.document.querySelectorAll('#dir-card summary.dl').length>=2);
det.open=false;det.dispatchEvent(new w.Event('toggle'));ok('si richiude (reversibile)',w.eval("localStorage.getItem('dir:open')")==='false');
ok('tasto Prova delle notifiche visibile anche a tendina chiusa',(()=>{const b=w.document.querySelector('#dir-pn [data-act=dirtest]');return !!b&&!b.closest('details')})());
{const x=w.eval("bugText('[js] TypeError: null\\n'+'navItems@https://nicolomilan.github.io/turnario/:1247:75\\n'.repeat(12))");ok('errore lungo: prime righe in vista, il resto nei dettagli e a capo',/Dettagli tecnici/.test(x)&&/overflow-wrap:anywhere/.test(x)&&(x.match(/navItems/g)||[]).length===12,x.slice(0,200));
 ok('testo breve senza tendina',!/Dettagli/.test(w.eval("bugText('Il tasto non va')")))}
const q=w.document.getElementById('df-q');q.value='flessib';q.dispatchEvent(new w.Event('input'));ok('ricerca trova Regole flessibili',/Regole flessibili/.test(w.document.getElementById('df-r').textContent));
w.eval("sel=async()=>[{id:'boss',role:'manager'}];A.impset=async(id)=>{window.__imp=id;ui.view='app'}");await click('devgo','flex');await wait(100);
ok('apre l\'hotel come direzione su quella pagina',w.eval("window.__imp==='boss'&&ui.tab==='flex'"));
ok('nessun errore',errs.length===0,errs);
console.log(bad?`SVILUPPATORE: ${bad} PROBLEMI`:'SVILUPPATORE: TUTTO OK');process.exit(bad?1:0)
