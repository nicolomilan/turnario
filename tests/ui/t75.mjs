// v151: portale lavoro (Cerca personale, Valuta un'assunzione, Pagina per chi cerca lavoro) solo con i piani Completo e Senza limiti.
// Gratis e Turni: le voci restano nel menu con il lucchetto e la pagina spiega la funzione e porta ai piani. Hotel senza piano: come prima.
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,errs,calls}=await boot({role:'manager',published:true});const doc=w.document;await wait(300);
const main=()=>((doc.querySelector('#app main')||{}).textContent||'').replace(/\s+/g,' ');
const menu=()=>w.eval("navItems().filter(x=>x.mod==='Ricerca personale').map(x=>x.label).join('|')");
for(const plan of ['free','turni']){
  w.eval(`D.business.plan='${plan}';render()`);await wait(50);
  const m=menu().split('|');
  ok(`${plan}: le 3 voci restano nel menu, con il lucchetto`,m.length===3&&m.every(l=>/🔒$/.test(l)),m.join(' | '));
  for(const tab of ['lavoro','assumi','lavpub']){
    const n0=calls.length;
    w.eval(`ui.tab='${tab}';render()`);await wait(80);
    const t=main(),a=doc.querySelector('#app main .joblock a.primary');
    ok(`${plan} › ${tab}: spiega cosa fa e con quali piani c'è`,/Disponibile con i piani Completo e Senza limiti/.test(t)&&t.length>140,t.slice(0,160));
    ok(`${plan} › ${tab}: "Vedi i piani" porta ai prezzi`,!!a&&/sito\.html#prezzi$/.test(a.getAttribute('href'))&&a.textContent.trim()==='Vedi i piani',a&&a.outerHTML);
    ok(`${plan} › ${tab}: nessuna chiamata al portale`,!calls.slice(n0).some(c=>/^job_/.test(c.action)),calls.slice(n0).map(c=>c.action).join(','));
  }
}
// "Cerca questo profilo con un annuncio" (da Valuta un'assunzione) porta al lucchetto, non al modulo dell'annuncio
w.eval("D.business.plan='free';ui.hs={dept:D.departments[0].id,month:'2027-01'};A.hsjob('pt4');render()");await wait(150);
ok('free: "Cerca questo profilo con un annuncio" porta al lucchetto',/Disponibile con i piani Completo e Senza limiti/.test(main())&&!!doc.querySelector('#app main .joblock'),main().slice(0,140));
ok('free: e sopra il lucchetto non si apre il modulo dell\'annuncio',!doc.querySelector('#modal #j-t'),(doc.getElementById('modal')||{}).textContent);
for(const plan of ['completo','illimitato',null]){
  const n0=calls.length,name=plan||'senza piano';
  w.eval(`D.business.plan=${plan?`'${plan}'`:'null'};ui.jobs=null;ui.tab='lavoro';render()`);await wait(250);
  ok(`${name}: voci senza lucchetto`,!/🔒/.test(menu()),menu());
  ok(`${name}: Cerca personale si apre e carica gli annunci`,!/Disponibile con i piani/.test(main())&&calls.slice(n0).some(c=>c.action==='job_mine'),main().slice(0,140));
}
ok('nessun errore',!errs.length,errs.join(' | '));
console.log(bad?`PORTALE: ${bad} PROBLEMI`:'PORTALE: TUTTO OK');process.exit(bad?1:0);
