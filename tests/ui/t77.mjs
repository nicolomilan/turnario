// v153: regole delle ferie decise da Nicolò il 19/12/2026.
// 1) conto dei giorni (sabato escluso per chi lavora 5 giorni o meno) e saldo con il riporto automatico dall'anno prima
//    (una riga scritta a mano o una busta paga valgono di più; 0 prima dell'assunzione o del primo anno dell'hotel; i ROL non passano);
// 2) avviso per chi approva, cumulativo per persona nell'ordine della coda; avviso per chi chiede prima di inviare;
// 3) nell'app: le due note, il residuo "calcolato" che non si scrive da solo salvando il contratto, l'inglese.
import {boot} from './h.mjs';
import {leaveCount, balance, queueAfterYearEnd, previewAfterYearEnd} from '../../supabase/functions/api/ferie.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x??'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const eq=(a,b)=>Math.abs(a-b)<0.006;

console.log('Conto dei giorni');
// 4-10 gennaio 2027: lunedì-domenica, il 6 è l'Epifania
ok('6 giorni a settimana: lun-sab senza domenica e festivi = 5',leaveCount('2027-01-04','2027-01-10',6)===5,leaveCount('2027-01-04','2027-01-10',6));
ok('5 giorni a settimana: anche il sabato escluso = 4',leaveCount('2027-01-04','2027-01-10',5)===4,leaveCount('2027-01-04','2027-01-10',5));
ok('part time a 3 giorni: come chi ne lavora 5 = 4',leaveCount('2027-01-04','2027-01-10',3)===4);
ok('senza contratto si conta come 6 giorni (come prima)',leaveCount('2027-01-04','2027-01-10')===5);

console.log('Saldo e riporto');
const ct={kind:'full',weekly_hours:40,days_per_week:5,leave_days_year:26,rol_hours_year:104,start_date:null};
const T26={y:2026,m:12};
const L=(id,from,to,days,o={})=>({id,kind:'ferie',status:'approved',date_from:from,date_to:to,days,hours:null,created_at:from,...o});
let d={contract:ct,rows:[],leaves:[L('a','2026-08-03','2026-08-14',10)],slips:[],firstYear:2026};
let b=balance(2026,d,T26);
ok('2026, primo anno dell\'hotel: niente riporto, 26 maturate, 10 usate → 16',b.carried===0&&b.carriedAuto&&eq(b.accrued,26)&&eq(b.left,16)&&eq(b.leftYearEnd,16),b);
b=balance(2027,d,T26);
ok('2027: riporto automatico = residuo a fine 2026 (16), a fine anno 16 + 26 = 42',b.carriedAuto&&eq(b.carried,16)&&eq(b.left,16)&&eq(b.leftYearEnd,42),b);
ok('2027: i ROL non passano all\'anno dopo (0 oggi, 104 a fine anno)',eq(b.rolLeft,0)&&eq(b.rolYearEnd,104),b);
b=balance(2027,{...d,rows:[{year:2027,carried:5}]},T26);
ok('una riga scritta a mano vale di più (5 → 31 a fine anno)',!b.carriedAuto&&eq(b.carried,5)&&eq(b.leftYearEnd,31),b);
b=balance(2027,{...d,slips:[{period:'2026-10-01',leave_left:12,rol_left_hours:30}]},T26);
ok('una busta paga di ottobre 2026 vale di più: 12 + 2 mesi (4,33) = 16,33 riportati',eq(b.carried,16.33)&&eq(b.leftYearEnd,42.33),b);
b=balance(2027,{...d,leaves:[L('a','2026-03-02','2026-04-10',30)]},T26);
ok('ferie anticipate: il residuo negativo passa (−4, a fine 2027 22)',eq(b.carried,-4)&&eq(b.leftYearEnd,22),b);
// Value: protects=una richiesta a cavallo di Capodanno si scala una volta sola, anche con il riporto automatico;
//   fails_when=ogni anno torna a contare tutti i giorni della richiesta (2026 e 2027 ne scalano 6 ciascuno: a fine 2027 40 invece di 46);
//   why_new=le prove sopra hanno solo ferie dentro un anno; seam=none; no_claim=solo funzione pura (il server le passa le stesse richieste)
{const X=L('x','2026-12-28','2027-01-05',leaveCount('2026-12-28','2027-01-05',5)),dx={contract:ct,rows:[],leaves:[X],slips:[],firstYear:2026};
 const a=balance(2026,dx,T26),c=balance(2027,dx,T26);
 ok('ferie dal 28/12/2026 al 5/1/2027 (6 giorni): 4 nel 2026 e 2 nel 2027',X.days===6&&eq(a.used,4)&&eq(c.used,2),[X.days,a.used,c.used]);
 ok('… e con il riporto si scalano una volta sola: a fine 2027 restano 26 + 26 − 6 = 46',eq(a.leftYearEnd,22)&&eq(c.carried,22)&&eq(c.leftYearEnd,46),c);
 const c2=balance(2027,{...dx,leaves:[{...X,days:3}]},T26);
 ok('giorni scritti a mano diversi dal conto (3): si dividono nella stessa proporzione, 2 + 1 (a fine 2027 49)',eq(c2.carried,24)&&eq(c2.used,1)&&eq(c2.leftYearEnd,49),c2);}
b=balance(2026,{contract:{...ct,start_date:'2026-07-15'},rows:[],leaves:[],slips:[],firstYear:2025},T26);
ok('assunto a luglio 2026 in un hotel del 2025: niente riporto dal 2025, maturano 6 mesi (13)',b.carried===0&&eq(b.accrued,13)&&eq(b.leftYearEnd,13),b);
b=balance(2025,{contract:{...ct,start_date:'2026-07-15'},rows:[],leaves:[],slips:[],firstYear:2025},T26);
ok('anno prima dell\'assunzione: niente maturato',eq(b.accrued,0)&&eq(b.leftYearEnd,0),b);
b=balance(2026,{contract:{...ct,start_date:'2026-06-01'},rows:[],leaves:[],slips:[],firstYear:2026},{y:2026,m:3});
ok('assunzione a giugno, oggi è marzo: a fine anno solo i 7 mesi da giugno (15,17)',eq(b.accrued,0)&&eq(b.leftYearEnd,15.17),b);
b=balance(2027,{...d,leaves:[...d.leaves,L('p','2027-02-01','2027-02-03',3,{status:'pending'}),L('r','2027-03-01','2027-03-01',1,{kind:'permesso',status:'pending',hours:4})]},T26);
ok('richieste in attesa contate a parte (3 giorni, 4 ore)',eq(b.pending,3)&&eq(b.rolPending,4)&&eq(b.leftYearEnd,42),b);

console.log('Avvisi');
const q=[{id:1,member_id:'x',kind:'ferie',days:3},{id:2,member_id:'y',kind:'ferie',days:2},{id:3,member_id:'x',kind:'ferie',days:4},{id:4,member_id:'x',kind:'permesso',days:1,hours:8},{id:5,member_id:'x',kind:'malattia',days:2}];
const bals={x:{leftYearEnd:5,rolYearEnd:4,hpd:8},y:{leftYearEnd:1,rolYearEnd:0,hpd:8}};
queueAfterYearEnd(q,id=>bals[id]);
ok('stessa persona, nell\'ordine della coda: 5−3 = 2, poi 2−4 = −2 ("Approva tutte")',q[0].afterYearEnd===2&&q[2].afterYearEnd===-2&&q[0].unit==='giorni',q);
ok('un\'altra persona ha il suo saldo: 1−2 = −1',q[1].afterYearEnd===-1);
ok('permesso in ore: 4−8 = −4 ore',q[3].afterYearEnd===-4&&q[3].unit==='ore',q[3]);
ok('malattia: nessun avviso',q[4].afterYearEnd===undefined);
// Value: protects=permesso senza ore conta giorni×ore al giorno; persona senza saldo non riceve avviso né blocca la coda;
//   fails_when=si perde il ramo days*hpd o il controllo !b; why_new=la coda sopra ha sempre hours e saldo; seam=none; no_claim=solo funzione pura
{const q2=[{member_id:'z',kind:'permesso',days:1},{member_id:'senza',kind:'ferie',days:2},{member_id:'z',kind:'ferie',days:1}];
 queueAfterYearEnd(q2,id=>id==='z'?{leftYearEnd:3,rolYearEnd:10,hpd:6.5}:null);
 ok('permesso a giornata: 10−6,5 = 3,5 ore',q2[0].afterYearEnd===3.5&&q2[0].unit==='ore',q2[0]);
 ok('persona senza saldo: nessun avviso, il resto della coda continua',q2[1].afterYearEnd===undefined&&q2[2].afterYearEnd===2,q2);}
ok('prima di inviare si contano anche le richieste già in attesa: 10−3−8 = −1',previewAfterYearEnd({leftYearEnd:10,pending:3},'ferie',8)===-1);
ok('permesso: 20−4−18 = −2 ore',previewAfterYearEnd({rolYearEnd:20,rolPending:4},'permesso',18)===-2);

// ---------- nell'app ----------
const stub=(w,calls)=>{const base=w.fetch,S={},M={};
  w.fetch=async(url,opt)=>{const a=JSON.parse(opt.body);
    if(S[a.action]){calls.push(a);const res=typeof S[a.action]==='function'?await S[a.action](a):S[a.action];return{ok:true,status:200,json:async()=>res}}
    const r=await base(url,opt);if(!M[a.action])return r;const j=await r.json();M[a.action](j,a);return{ok:true,status:200,json:async()=>j}};
  return{S,M}};
const fire=(w,id,v)=>{const el=w.document.getElementById(id);el.value=v;el.dispatchEvent(new w.Event('change',{bubbles:true}))};

console.log('App · chi chiede le ferie');
{const {w,errs,calls}=await boot({role:'emp'});const doc=w.document;await wait(300);const {S}=stub(w,calls);
  w.eval("ui.tab='ferie';ui.lv=null;render()");await wait(200);
  const note=()=>doc.getElementById('lv-prev'),shown=()=>!!note()&&note().style.display!=='none'&&note().textContent.trim();
  ok('modulo con il posto per la nota (nascosta)',!!note()&&!shown());
  ok('testo del conto dei giorni: anche il sabato per chi lavora 5 giorni',/il sabato per chi lavora 5 giorni a settimana o meno/.test(doc.querySelector('#app main').textContent));
  S.leave_preview={ok:true,year:2027,days:3,unit:'giorni',amount:3,afterYearEnd:-2.5};
  fire(w,'lv-from','2027-01-04');await wait(450);
  const c1=calls.filter(c=>c.action==='leave_preview').pop();
  ok('cambiando la data chiede al server il conto (Al vuoto = stesso giorno)',!!c1&&c1.kind==='ferie'&&c1.from==='2027-01-04'&&c1.to==='2027-01-04'&&c1.hours==='',c1);
  ok('sotto zero: "A fine 2027 resteresti a −2,5 giorni: decide il responsabile."',shown()==='A fine 2027 resteresti a −2,5 giorni: decide il responsabile.',note()&&note().textContent);
  S.leave_preview={ok:true,year:2027,days:3,unit:'giorni',amount:3,afterYearEnd:3};
  fire(w,'lv-to','2027-01-06');await wait(450);
  ok('saldo sopra zero: nessuna nota',!shown(),note().textContent);
  S.leave_preview={ok:true,year:2027,days:1,unit:'ore',amount:8,afterYearEnd:-4};
  fire(w,'lv-kind','permesso');fire(w,'lv-hours','8');await wait(450);
  const c2=calls.filter(c=>c.action==='leave_preview').pop();
  ok('permesso: manda le ore e mostra l\'avviso in ore',c2.kind==='permesso'&&c2.hours==='8'&&shown()==='A fine 2027 resteresti a −4 ore: decide il responsabile.',[c2,note().textContent]);
  delete S.leave_preview;fire(w,'lv-hours','6');await wait(450);
  ok('server di prima (azione sconosciuta): nessuna nota e nessun errore',!shown()&&!errs.length,errs.join(' | '));
  // risposte arrivate fuori ordine: vale l'ultima scelta
  S.leave_preview=async a=>{await wait(a.hours==='2'?300:0);return{ok:true,year:2027,unit:'ore',afterYearEnd:a.hours==='2'?-9:5}};
  fire(w,'lv-hours','2');await wait(300);fire(w,'lv-hours','3');await wait(700);
  ok('una risposta lenta di una scelta vecchia non sovrascrive quella nuova',!shown(),note().textContent);
  S.leave_preview={ok:true,year:2027,days:3,unit:'giorni',amount:3,afterYearEnd:-2.5};
  w.eval("D.me.lang='en'");fire(w,'lv-kind','ferie');await wait(450);
  ok('in inglese per chi ha scelto l\'inglese',shown()==='At the end of 2027 you would be at −2,5 days: your manager decides.',note().textContent);
  ok('nessun errore (dipendente)',!errs.length,errs.join(' | '));
}

console.log('App · chi approva (capo reparto, non direzione)');
{const {w,errs,calls}=await boot({role:'fom'});const doc=w.document;await wait(300);const {M}=stub(w,calls);
  M.leaves_overview=j=>{j.pending=[{...j.pending[0],afterYearEnd:-1.5,unit:'giorni'},{...j.pending[0],id:'l4',member_id:'m4',name:'Persona 4',afterYearEnd:2,unit:'giorni',priority:2},{...j.pending[0],id:'l5',member_id:'m5',name:'Persona 5',kind:'permesso',hours:8,afterYearEnd:-6,unit:'ore',priority:3}]};
  w.eval("ui.tab='ferie';ui.lv=null;render()");await wait(250);
  const main=()=>doc.querySelector('#app main').textContent.replace(/\s+/g,' ');
  ok('Ferie e permessi › Da approvare: "A fine anno resterebbe a −1,5 giorni"',/A fine anno resterebbe a −1,5 giorni/.test(main()),main().slice(0,400));
  ok('permesso: "A fine anno resterebbe a −6 ore"',/A fine anno resterebbe a −6 ore/.test(main()));
  ok('chi resta sopra zero non ha l\'avviso (2 avvisi su 3)',(main().match(/A fine anno resterebbe/g)||[]).length===2);
  ok('Approva resta un tocco solo, anche con l\'avviso',doc.querySelectorAll('#app main [data-act="lvok"]').length>=3);
  w.eval("ui.lvp=null;lvpLoad()");await wait(300);w.eval("ui.tab='richieste';render()");await wait(150);
  ok('anche in Richieste, nell\'elenco ferie da approvare',/A fine anno resterebbe a −1,5 giorni/.test(main()),main().slice(0,300));
  w.eval("D.me.lang='en';render()");await wait(100);
  ok('in inglese per il capo reparto che ha scelto l\'inglese',/At year end the balance would be −1,5 days/.test(main()),main().slice(0,300));
  ok('nessun errore (capo reparto)',!errs.length,errs.join(' | '));
}

console.log('App · contratto e residuo dell\'anno prima');
{const {w,errs,calls}=await boot({role:'manager'});const doc=w.document;await wait(300);const {M}=stub(w,calls);
  let auto=true;M.leaves_overview=j=>{j.people=j.people.map(p=>p.id==='m2'?{...p,carried:4.33,carriedAuto:auto,payslip:null}:p)};
  w.eval("ui.tab='ferie';ui.lv=null;render()");await wait(250);
  w.eval("A.lvbal('m2')");await wait(80);
  const md=()=>doc.getElementById('modal').textContent.replace(/\s+/g,' ');
  ok('il residuo calcolato si vede con la scritta "calcolato"',/Ferie residue dall'anno prima \(giorni\) · calcolato/.test(md())&&doc.getElementById('b-car').value==='4.33',md().slice(0,200));
  let n0=calls.length;w.eval("A.ctsave('m2')");await wait(250);
  let cs=calls.slice(n0).map(c=>c.action);
  ok('salvando il contratto senza toccare il residuo: niente set_balance (il riporto resta automatico)',cs.includes('set_contract')&&!cs.includes('set_balance'),cs.join(','));
  w.eval("ui.tab='ferie';ui.lv=null;render()");await wait(250);w.eval("A.lvbal('m2')");await wait(80);
  doc.getElementById('b-car').value='6';n0=calls.length;w.eval("A.ctsave('m2')");await wait(250);
  let sb=calls.slice(n0).find(c=>c.action==='set_balance');
  ok('residuo cambiato a mano: si salva (6)',!!sb&&sb.carried==='6'&&sb.member_id==='m2',sb);
  auto=false;w.eval("ui.tab='ferie';ui.lv=null;render()");await wait(250);w.eval("A.lvbal('m2')");await wait(80);
  ok('valore già scritto a mano: niente scritta "calcolato"',!/calcolato/.test(md()));
  n0=calls.length;w.eval("A.ctsave('m2')");await wait(250);
  ok('valore già scritto a mano: si salva come prima',calls.slice(n0).some(c=>c.action==='set_balance'));
  ok('nessun errore (direzione)',!errs.length,errs.join(' | '));
}
console.log(bad?`FERIE: ${bad} PROBLEMI`:'FERIE: TUTTO OK');process.exit(bad?1:0);
