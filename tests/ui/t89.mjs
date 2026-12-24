// v155: presenze. Il confronto fra timbrature e turni non deve accusare nessuno per errore: turni spezzati, notti a cavallo di due giorni e turni di oggi
// ancora in corso quando la direzione carica il file. Server vero (main.ts) con un database in memoria.
import {avvia} from './server.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};
const {T,chiama}=await avvia('2026-12-22T10:30:00Z'); // a Roma le 11:30 del 22 dicembre
const p=(id,name,x={})=>({id,name,business_id:'b',user_id:'u-'+id,active:true,role:'employee',department_id:'d',email:id+'@esempio.it',lang:'it',...x});
T.businesses=[{id:'b',name:'Hotel',created_at:'2026-12-22T08:00:00Z',rules:{attendance:{tolIn:5,tolOut:5,grave:30,extra:30}}}];T.departments=[{id:'d',business_id:'b',name:'Sala'}];
T.members=[p('dir','Direzione',{role:'manager',department_id:null}),p('a','Anna'),p('b1','Bruno'),p('c','Carla'),p('e','Dario')];
const s=(code,start_time,end_time,x={})=>({id:code,business_id:'b',department_id:'d',code,name:code,start_time,end_time,start2:null,end2:null,break_min:0,need:1,position:0,...x});
T.shift_types=[s('M','07:00','15:30'),s('P','15:00','23:30'),s('N','23:00','07:30'),s('Z','11:00','15:00',{start2:'19:00',end2:'23:00'})];
const t=(m,d,code)=>({member_id:m,day:'2026-12-'+d,code,business_id:'b'});
T.assignments=[t('a','20','M'),t('a','21','M'),t('a','22','M'),t('b1','21','N'),t('c','20','Z'),t('c','21','Z'),t('e','21','P'),t('e','22','P'),t('c','22','Z')];
const r=(k,d,times,dirs)=>({m:k,day:'2026-12-'+d,times,dirs});
const rep=async righe=>{T.punches=[];T.attendance_imports=[];const i=await chiama('u-dir','att_import',{filename:'prova.csv',rows:righe});if(i.stato!==200)throw new Error(JSON.stringify(i));return chiama('u-dir','att_report',{from:'2026-12-01',to:'2026-12-31'})};
const di=(R,n,g)=>R.anomalies.filter(x=>x.name===n&&(!g||x.day==='2026-12-'+g)).map(x=>x.kind+' '+x.day.slice(8)+' '+x.detail);
const FILE=v=>[r('a','20',['07:20','15:31'],v),r('a','21',['06:58','15:32'],v),r('a','22',['06:57'],v&&['E']),r('b1','21',['22:55'],v&&['E']),r('b1','22',['07:34'],v&&['U']),
  r('c','20',['10:55','15:04','18:57','23:06'],v&&['E','U','E','U']),r('c','21',['10:58','15:01','19:22','23:02'],v&&['E','U','E','U']),r('c','22',['10:56'],v&&['E'])];
for(const [come,v] of [['con entrata e uscita scritte nel file',['E','U']],['con i soli orari',undefined]]){const R=await rep(FILE(v)),S=n=>R.rows.find(x=>x.name===n);
  // Value: protects=il turno spezzato si confronta parte per parte; fails_when=l'entrata della sera finisce nella prima parte e risulta mancante; why_new=nessuna prova sulle presenze; seam=att_import + att_report; no_claim=file con colonne insolite
  ok(come+': turno spezzato giusto, nessuna segnalazione',!di(R,'Carla','20').length,di(R,'Carla','20'));
  ok(come+': spezzato, solo il ritardo vero della sera (19:22)',JSON.stringify(di(R,'Carla','21'))===JSON.stringify(['late 21 Entrata 19:22 (+22′)']),di(R,'Carla','21'));
  // Value: protects=chi deve ancora finire (o cominciare) il turno di oggi non risulta senza timbratura; fails_when=si giudica un turno in corso; why_new=falso allarme visto preparando il video; seam=att_report; no_claim=file esportati in ritardo
  ok(come+': turni di oggi in corso o da cominciare, nessuna segnalazione',!R.anomalies.some(x=>x.day==='2026-12-22'),R.anomalies.filter(x=>x.day==='2026-12-22'));
  ok(come+': la notte a cavallo di due giorni è giusta',!di(R,'Bruno').length&&S('Bruno').onTime===1,di(R,'Bruno'));
  ok(come+': il ritardo e la timbratura mancante di ieri restano',di(R,'Anna').join()==='late 20 Entrata 07:20 (+20′)'&&/^missing 21 Nessuna timbratura$/.test(di(R,'Dario').join()),[di(R,'Anna'),di(R,'Dario')]);
  ok(come+': i conti tornano (turni confrontati)',S('Anna').checked===2&&S('Carla').checked===2&&S('Dario').checked===1&&S('Bruno').checked===1,R.rows.map(x=>x.name+' '+x.checked))}
{ // Value: protects=il giorno dopo, con il file nuovo, il turno finito senza timbrature si vede; fails_when=la correzione nasconde anche le mancanze vere; why_new=controparte della prova sopra; seam=att_report; no_claim=altro
  const R0=await rep([...FILE(['E','U']),r('a','22',['06:57','15:35'],['E','U'])]);for(const x of T.punches)x.updated_at='2026-12-22T23:30:00.000Z';const R=await chiama('u-dir','att_report',{from:'2026-12-01',to:'2026-12-31'});
  ok('file caricato a fine giornata: la mancanza vera di oggi c\'è',/missing 22/.test(di(R,'Dario','22').join()),di(R,'Dario'))}
console.log(bad?`PRESENZE: ${bad} PROBLEMI`:'PRESENZE: TUTTO OK');process.exit(bad?1:0);
