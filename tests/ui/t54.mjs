// Piano Gratis: 3 versioni dei turni al mese per team (un calcolo), poi invito al piano Turni
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const {w,errs}=await boot({published:false});
const card=()=>w.document.querySelector('#app main').textContent;
w.eval("D.business.plan='free';ui.view='turni';render()");await wait(100);
const html=w.document.querySelector('#app main').innerHTML;
const hasGen=/data-act="genfull"/.test(html);
if(hasGen)ok('piano Gratis: avviso delle 3 versioni al mese prima di calcolare',/3 versioni dei turni al mese/.test(card()));
w.eval("D.business.plan='turni';render()");await wait(100);
if(hasGen)ok('piano Turni: nessun avviso',!/3 versioni dei turni al mese/.test(card()));
// scheda delle versioni
const fake="ui.preview={dept:ui.dept,key:'eq',from:0,variants:[{key:'eq',label:'Equilibrata',hint:'',metrics:{uncovered:0,isolated:0,comfortMisses:0,nightsSpread:0,weekendSpread:0,holidaySpread:0,exceptions:0}}]};A.vchoose()";
w.eval("D.business.plan='free';"+fake);await wait(80);
let m=(w.document.querySelector('#modal')||{}).innerHTML||'';
ok('piano Gratis: niente "Calcola altre versioni", c\'è il link al piano Turni',!/data-act="vmore"/.test(m)&&/Altre versioni con il piano Turni/.test(m));
w.eval("closeModal();D.business.plan='turni';"+fake);await wait(80);m=(w.document.querySelector('#modal')||{}).innerHTML||'';
ok('piano Turni: "Calcola altre versioni" disponibile',/data-act="vmore"/.test(m));
w.eval("closeModal();ui.preview=null");
ok('nessun errore',!errs.length,errs.join(' | '));
console.log(bad?`VERSIONI GRATIS: ${bad} PROBLEMI`:'VERSIONI GRATIS: TUTTO OK');process.exit(bad?1:0);
