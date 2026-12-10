// Direttore: stato di ogni voce (da fare, in corso, fatto), letto/da leggere, menu ⋯
import {boot} from './h.mjs';
import {reportState,matchBug,verNum,bugAutoFix} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x??'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const now=Date.parse('2026-12-06T12:00:00Z'),ago=h=>new Date(now-h*3600e3).toISOString();
// regole automatiche
const A=(r,o)=>reportState({kind:'alarm',title:'Errore nuovo nell\'app',created_at:ago(100),...r},{now,version:'v61',...o});
ok('errore risolto a mano → fatto',A({},{bug:{status:'fixed',dev_note:'Corretto in v58'}}).state==='done');
ok('errore che non si ripete dopo una versione nuova → fatto',(x=>x.state==='done'&&/v52/.test(x.note))(A({},{bug:{status:'new',app_version:'v52',last_at:ago(90),created_at:ago(100)}})));
ok('errore che si ripete ancora → da fare',A({},{bug:{status:'new',app_version:'v61',last_at:ago(1),count:4}}).state==='todo');
ok('errore preso in carico → in corso',A({},{bug:{status:'seen',app_version:'v61',last_at:ago(1)}}).state==='doing');
ok('collaudo tornato verde → fatto',A({title:'Il collaudo ha trovato problemi'},{collaudoGreenAt:ago(2)}).state==='done');
ok('collaudo ancora rosso → in corso',A({title:'Il collaudo ha trovato problemi',created_at:ago(1)},{collaudoGreenAt:ago(5)}).state==='doing');
ok('decisione senza risposta → da fare; con risposta → fatto',reportState({kind:'decision',created_at:ago(1)},{now}).state==='todo'&&reportState({kind:'decision',answered_at:ago(0),answer:'Sì',created_at:ago(1)},{now}).state==='done');
ok('report del giorno → da leggere',reportState({kind:'daily',title:'3 correzioni pubblicate',created_at:ago(1)},{now}).state==='info');
ok('deciso a mano vale più dell\'automatico',(x=>x.state==='todo'&&!x.auto)(A({status:'todo',status_note:'Riaperto'},{bug:{status:'fixed'}})));
ok('avviso vecchio collegato all\'errore dal testo',matchBug({body:"Pagina dev: TypeError: null is not an object (evaluating 'D.me')"},[{id:'b1',text:"[js] TypeError: null is not an object (evaluating 'D.me')\nnavItems@...",created_at:ago(50)}])?.id==='b1');
ok('versioni confrontate per numero',verNum('v100')>verNum('v99'));
// interfaccia
{const {w,errs,click}=await boot({role:'manager'});
 const items=[{id:1,kind:'alarm',author:'sistema',title:'Errore nuovo nell\'app',body:'x',created_at:ago(30),state:'todo',state_note:'Si è ripetuto 3 volte',state_auto:true,read_at:null},
  {id:2,kind:'daily',author:'vicedirettore',title:'Report del mattino',body:'ok',created_at:ago(3),state:'info',read_at:null},
  {id:3,kind:'alarm',author:'sistema',title:'Errore vecchio',body:'y',created_at:ago(90),state:'done',state_note:'Non si è più ripetuto',state_auto:true,read_at:ago(1)}];
 w.eval(`window.__c=[];const _a=api;api=async(a,p)=>{window.__c.push({a,p});if(a==='dev_reports')return{push:1,items:${JSON.stringify(items)}};if(a==='dev_mark')return{ok:true};if(a==='dev_bugs')return{items:[]};return _a(a,p)};
  window.initMap=()=>{};localStorage.clear();localStorage.setItem('dir:open','true');['emp','lead','dir'].forEach(k=>localStorage.setItem('turnario:tour:'+k,'1'));ui.dev=true;ui.view='dev';ui.hotels=[{id:'b1',name:'Hotel Demo',count:8}];render()`);await wait(300);
 const C=()=>w.document.getElementById('dir-card').textContent;
 ok('titolo: quante cose da fare',/1 da fare/.test(C()),C().slice(0,60));
 ok('sezioni Da fare, Da leggere, Fatto',/Da fare \(1\)/.test(C())&&/Da leggere \(1\)/.test(C())&&/Fatto e letto \(1\)/.test(C()));
 ok('stato e motivo visibili',/Da fare · Si è ripetuto 3 volte/.test(C())&&/Non si è più ripetuto/.test(C()));
 ok('chi l\'ha scritto',/Vicedirettore/.test(C())&&/Automatico/.test(C()));
 ok('segno "da leggere"',w.document.querySelectorAll('#dir-card .udot').length===2);
 await click('dirmenu','1');let M=w.document.getElementById('modal').textContent;
 ok('menu ⋯: letto e fatto',/Segna come letto/.test(M)&&/Segna come fatto/.test(M));
 await click('dirset','1|done');await wait(100);ok('segna come fatto',w.eval("window.__c.some(x=>x.a==='dev_mark'&&x.p.id==='1'&&x.p.status==='done')"));
 await click('dirmenu','3');M=w.document.getElementById('modal').textContent;ok('menu di una voce fatta: riapri e da leggere',/Riapri/.test(M)&&/da leggere/.test(M));
 await click('dirset','3|unread');await wait(100);ok('segna da leggere',w.eval("window.__c.some(x=>x.a==='dev_mark'&&x.p.id==='3'&&x.p.read===false)"));
 await wait(200);const d=w.document.querySelector('#dir-card details[data-rid="2"]');d.open=true;d.dispatchEvent(new w.Event('toggle'));await wait(50);
 ok('aprire una voce la segna come letta',w.eval("window.__c.some(x=>x.a==='dev_mark'&&x.p.id===2&&x.p.read===true)"));
 await click('dirallread');await wait(50);ok('segna tutto come letto',w.eval("window.__c.some(x=>x.a==='dev_mark'&&x.p.all_read)"));
 ok('nessuna lettura automatica di tutto all\'apertura',!w.eval("window.__c.some(x=>x.a==='dev_reports'&&x.p.read)"));
 ok('nessun errore',errs.length===0,errs)}
// segnalazioni
{const F=(b,o)=>bugAutoFix({kind:'auto',status:'seen',created_at:ago(100),...b},{now,version:'v62',...o});
 ok('robot: collaudo tornato verde → risolta',F({page:'collaudo',last_at:ago(30)},{collaudoGreenAt:ago(2)})?.status==='fixed');
 ok('robot: collaudo ancora rosso → resta aperta',F({page:'collaudo',last_at:ago(1)},{collaudoGreenAt:ago(5)})===null);
 ok('robot: errore non ripetuto dopo una versione nuova → risolta',/v39/.test(F({page:'dev',app_version:'v39',last_at:ago(80)})?.note||''));
 ok('robot: errore ancora attivo → resta aperta',F({page:'turni',app_version:'v62',last_at:ago(2)})===null);
 ok('robot: corretta dagli agenti e ferma da un giorno → risolta',F({page:'x',app_version:'v62',last_at:ago(30),dev_note:'Corretto nella v60'})?.note==='Corretto nella v60');
 ok('persone: mai chiusa da sola',bugAutoFix({kind:'user',status:'new',created_at:ago(500),app_version:'v1'},{now,version:'v62'})===null);
 const {w,errs,click}=await boot({role:'manager'});
 const B=[{id:'u1',kind:'user',status:'new',page:'turni',text:'Il tasto pubblica non va',created_at:ago(2)},{id:'r1',kind:'auto',status:'new',page:'turni',count:3,text:'[js] TypeError',created_at:ago(3)},{id:'r2',kind:'auto',status:'fixed',page:'collaudo',text:'[collaudo] 1 prove fallite',dev_note:'Collaudo di nuovo verde',created_at:ago(40)}];
 w.eval(`window.__c=[];const _a=api;api=async(a,p)=>{window.__c.push({a,p});if(a==='dev_bugs')return p&&p.id?{ok:true}:{items:${JSON.stringify(B)}};if(a==='dev_reports')return{push:1,items:[]};return _a(a,p)};
  window.initMap=()=>{};ui.dev=true;ui.view='dev';ui.hotels=[{id:'b1',name:'Hotel Demo',count:8}];render()`);await wait(300);
 const T=w.document.getElementById('bug-card').textContent;
 ok('due tendine separate (persone e robot)',w.document.querySelectorAll('#bug-card details.bugtend').length===2&&w.document.querySelector('#bug-card details[data-k=ppl]').open&&/Errori automatici/.test(w.document.querySelector('#bug-card details[data-k=bot] summary').textContent));
 ok('segnalazioni divise: persone e robot',/Dalle persone · 1 da guardare/.test(T)&&/Dai robot · 1 da guardare/.test(T),T.slice(0,200));
 ok('risolte chiuse in fondo con il motivo',/Risolte \(1\)/.test(T)&&/Collaudo di nuovo verde/.test(T));
 ok('una risolta non ha "Presa in carico" ma "Riapri"',!!w.document.querySelector('[data-act=bugst][data-v="r2|new"]')&&!w.document.querySelector('[data-act=bugst][data-v="r2|seen"]'));
 await click('bugst','u1|seen');ok('presa in carico',w.eval("window.__c.some(x=>x.a==='dev_bugs'&&x.p.id==='u1'&&x.p.status==='seen')"));
 ok('nessun errore (segnalazioni)',errs.length===0,errs)}
console.log(bad?`T47 FALLITO (${bad})`:'T47 OK');process.exit(bad?1:0);
