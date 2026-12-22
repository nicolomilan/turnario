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
// Stampa del foglio presenze e CSV del Report direzione dai dati
const F=[...src.match(/const DR_FIELDS = \[(.*?)\];/s)[1].matchAll(/'([^']+)'/g)].map(x=>x[1]);ok(F.length===21,'voci del report: '+F.length);
const btn=w.document.querySelector('[data-act=payprint]');ok(btn&&!btn.disabled,'pulsante Stampa / PDF');btn.click();await new Promise(r=>setTimeout(r,150));
const P=w.document.getElementById('print');ok(w.__printed&&/Hotel Demo Riviera/.test(P.querySelector('.phd').textContent)&&P.querySelector('.psg'),'intestazione e firma');
ok(P.querySelectorAll('.ppay col').length===head.length&&P.querySelectorAll('.ppay th').length===head.length&&P.querySelectorAll('.ppay tbody tr').length===w.eval('ui.pay.people.length'),'tabella stampata completa');
w.__F=F;w.eval(`download=(n,c)=>{window.__csv=c};ui.dr={month:'2026-12',settings:{fields:__F},allFields:__F,data:{
 worked:[{team:'Bar; "A"',days:10,prev:8,lastYear:0}],cost:{hourly:18,total:1234.5,teams:[{team:'Bar',hours:68.5,cost:1234.5}]},perRoom:{hasOcc:true,avg:.42,peaks:[{day:'2026-12-24',staff:9,rooms:20}]},
 staffing:{under:2,over:1,days:[{day:'2026-12-02',team:'Bar',missing:1}]},uncovered:{slots:3,coveredByColleagues:[{name:'P1',count:2}]},leaveLeft:{teams:[{team:'Bar',left:12.5}],top:[{name:'P1',yearEnd:9}]},summer:{approved:1,days:7,pending:0},
 sick:{days:3,people:2,prev:1},rol:{usedMonth:4,teams:[{team:'Bar',left:30}]},fairness:{avg:{nights:5,weekends:20,holidays:1.5},above:[{name:'P1',nights:9,weekends:30}]},comfort:{noWeekend:['P1'],noBlock:[]},sixIso:{six:1,isolated:2,who:[{name:'P1',six:1,isolated:2}]},
 swaps:{total:2,helpers:[{name:'P1',count:2}],askers:[]},refused:{failed:0,rejected:1,approved:4},ack:[{team:'Bar',version:1,seen:3,total:4,missing:['P2']},{team:'Sala',version:0}],changes:[{team:'Bar',published:true,cells:5,by:{piano:5}},{team:'Sala',published:false}],
 punctual:[{team:'Bar',scheduler:'P3',publishedAt:'2026-11-20',daysBefore:11}],quality:[{team:'Bar',score:82,why:['x']}],events:[{day:'2026-12-31',team:'Bar',event:'Capodanno',need:5,have:4}],habits:{flagged:[{name:'P1',flags:['a','b']}]},leaders:{noLeaderDays:['2026-12-25'],weekends:[{name:'P3',weekends:2}]}}};A.drcsv()`);
const L=w.__csv.replace('\uFEFF','').split('\r\n');ok(L[0]==='Mese;Voce;Dettaglio;Misura;Valore;Nota','testata CSV');
ok(F.every(f=>L.some(r=>r.startsWith('2026-12;'+f+';'))),'nel CSV mancano voci: '+F.filter(f=>!L.some(r=>r.startsWith('2026-12;'+f+';'))));
ok(!/undefined|NaN|non disponibile|€/.test(w.__csv),'CSV senza buchi');ok(L.includes('2026-12;Costo del personale stimato;Totale;euro;1234,5;'),'numero vero con la virgola');ok(L.includes('2026-12;Giorni lavorati per team;"Bar; ""A""";giorni;10;'),'virgolette e punto e virgola');
w.eval("const g=document.createElement('div');g.id='drg';g.innerHTML='<div class=drc><h3>Voce</h3></div>';document.body.appendChild(g);A.drprint()");ok(/Report direzione dicembre 2026/i.test(P.querySelector('h1').textContent)&&P.querySelector('.phd')&&P.querySelectorAll('.psg').length===1,'stampa del Report direzione: '+P.textContent);
console.log('t74 OK',errs.length?errs:'');process.exit(0)
