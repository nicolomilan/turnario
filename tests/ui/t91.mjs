// v157: calcoli che il server regge sempre (al massimo due insieme, uno riprovato se il server è al limite) e le piccole correzioni trovate preparando il video per gli installatori.
import {boot} from './h.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const CO="{id:'co',business_id:'b1',department_id:'d1',code:'CO',name:'Corso',is_course:true,start_time:'09:00',end_time:'13:00',need:0,position:9}";
{ // Value: protects=la direzione ha una risposta anche se il server è al limite; fails_when=si mandano sei calcoli insieme, o un 546 ferma la pagina con "Errore 546"; why_new=v157; seam=pagina vera con un finto server lento; no_claim=quanto ci mette quello vero
  const {w,errs,click}=await boot({role:'manager'});w.__sim=[];
  const vera=w.fetch;let insieme=0,massimo=0,no=0;const volte=[];w.fetch=async(u,o)=>{const b=o&&o.body?JSON.parse(o.body):{};if(b.action!=='generate')return vera(u,o);
    insieme++;massimo=Math.max(massimo,insieme);volte.push(JSON.stringify(b.simulate));await wait(20);insieme--;
    if(no-->0)return{ok:false,status:546,json:async()=>({code:'WORKER_RESOURCE_LIMIT',message:'Function failed due to not having enough compute resources'})};
    const g=b.simulate.contract?b.simulate.contract.days_per_week:0,rows=[];for(let i=0;i<g*4;i++)rows.push(['n',i,'M',null]);
    return{ok:true,status:200,json:async()=>({ok:true,hourlyCost:0,shifts:[{code:'M',start_time:'07:00',end_time:'15:00'}],variants:[{key:'bal',metrics:{uncovered:Math.max(0,9-g*2),exceptions:0,isolated:0,comfortMisses:0},rows}]})}};
  const calcola=async()=>{w.eval("ui.tab='assumi';render()");await click('hsrun');for(let i=0;i<100&&w.eval('ui.hs.busy');i++)await wait(50);return w.document.querySelector('main').textContent};
  w.eval("ui.month='2027-02';ui.hs={dept:'d1',month:'2027-07'}");let t=await calcola();
  ok('sei opzioni calcolate, al massimo due insieme',volte.length===6&&new Set(volte).size===6&&massimo===2,{volte:volte.length,massimo});
  ok('luglio ha 31 giorni anche se in Turni è aperto febbraio',[...w.document.querySelectorAll('.hmini div')].filter(x=>/^\d/.test(x.textContent)).length===31,w.document.querySelectorAll('.hmini div').length);
  ok('paga oraria lasciata vuota: resta vuota e i costi non compaiono',w.document.getElementById('hs-c').value===''&&/Inserisci la paga oraria/.test(t),w.document.getElementById('hs-c').value);
  volte.length=0;no=1;t=await calcola();ok('server al limite una volta: la pagina riprova da sola e il risultato arriva',volte.length===7&&/Tempo pieno/.test(t)&&!/546|Non calcolato/.test(t),{volte:volte.length,t:t.slice(-300)});
  no=99;t=await calcola();ok('server sempre al limite: una frase chiara, non un numero',/Il calcolo non è riuscito\. ?Il server non risponde: riprova tra poco\./.test(t)&&!/546/.test(t),t.slice(-300));
  // Value: protects=una modifica non parte due volte; fails_when=si riprova anche ciò che scrive; why_new=come sopra; seam=apiCall; no_claim=altri errori
  let scritte=0;w.fetch=async(u,o)=>{if(JSON.parse(o.body).action==='save_season'){scritte++;return{ok:false,status:546,json:async()=>({})}}return vera(u,o)};
  const m=await w.eval("api('save_season',{name:'x'}).then(()=>'ok',e=>e.message)");ok('una modifica non si ripete mai da sola',scritte===1&&/riprova tra poco/.test(m),[scritte,m]);w.fetch=vera;
  // Value: protects=la direzione legge regole e costi veri; fails_when="almeno 0 riposi di fila" o "costo non impostato" sotto un costo calcolato; why_new=viste preparando il video; seam=V.report + drCard; no_claim=numeri
  const regole=(b,f)=>{w.eval(`Object.assign(D.business.rules,{restBlock:${b},freeWeekends:${f}});ui.month='2026-12'`);return w.eval("V.report()").replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')};
  ok('regole di comodità: si leggono solo quelle attive',/almeno 3 riposi di fila, almeno 2 weekend liberi, niente giorni isolati/.test(regole(3,2))&&/almeno 1 weekend libero, niente/.test(regole(0,1))&&!/riposi di fila,/.test(regole(0,1))&&/comodità: niente giorni isolati/.test(regole(0,0)),regole(0,1).slice(0,300));
  const costo=(h,tot)=>w.eval(`drCard('Costo del personale stimato',{cost:{hourly:${h},total:${tot},teams:[]}})`);
  ok('costo stimato: si dice da dove viene',/non è contato/.test(costo(0,900))&&!/non impostato/.test(costo(0,900))&&/non impostato/.test(costo(0,0))&&/stessa base/.test(costo(20,900)),costo(0,900));
  ok('nessun errore in pagina',!errs.length,errs)}
{ // Value: protects=chi lavora sceglie solo turni veri; fails_when=tra i turni da preferire c'è il corso; why_new=vista preparando il video; seam=pagina Preferenze; no_claim=peso delle preferenze
  const {w,errs}=await boot({role:'emp'});w.eval(`D.shifts.push(${CO});const _a=api;api=async(a,p)=>a==='my_prefs'?{prefs:[],rules:[],profile:{mix:{M:60,P:40}},active:true}:_a(a,p);ui.tab='prefs';render()`);await wait(300);w.eval('render()');
  const righe=[...w.document.querySelectorAll('[data-pfmix]')].map(x=>x.dataset.pfmix.split('|')[1]);ok('preferenze: ci sono i turni, non il corso',righe.length===3&&!righe.includes('CO')&&!w.document.querySelector('[data-act=pfonly][data-v$="|CO"]'),righe);
  ok('nessun errore in pagina',!errs.length,errs)}
console.log(bad?`CALCOLI E CORREZIONI: ${bad} PROBLEMI`:'CALCOLI E CORREZIONI: TUTTO OK');process.exit(bad?1:0);
