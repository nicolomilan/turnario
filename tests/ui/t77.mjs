// v153: regole delle ferie decise da Nicolò il 19/12/2026.
// 1) conto dei giorni e saldo con il riporto automatico dall'anno prima (una riga scritta a mano o una busta paga valgono di più;
//    0 prima dell'assunzione; da quando la persona è in Turnario, perché le ferie di prima l'app non le conosce; i ROL non passano);
// 2) avviso per chi approva, cumulativo per persona nell'ordine della coda; avviso per chi chiede prima di inviare;
// 3) nell'app: le due note, il residuo "calcolato" che non si scrive da solo salvando il contratto, l'inglese.
import {boot} from './h.mjs';
import {leaveCount, balance, queueAfterYearEnd, previewAfterYearEnd} from '../../supabase/functions/api/ferie.js';
// "oggi" fisso, come in t76: con la data vera, dal 1° gennaio 2027 la pagina delle ferie chiederebbe un altro anno al finto server
const NOW='2026-12-19T10:00:00';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x??'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const eq=(a,b)=>Math.abs(a-b)<0.006;

console.log('Conto dei giorni');
// 4-10 gennaio 2027: lunedì-domenica, il 6 è l'Epifania
ok('ferie: lun-sab senza domenica e festivi = 5, uguale per tutti',leaveCount('2027-01-04','2027-01-10')===5,leaveCount('2027-01-04','2027-01-10'));
ok('conti in ore del server (foglio presenze) per chi lavora 5 giorni: senza il sabato = 4',leaveCount('2027-01-04','2027-01-10',5)===4,leaveCount('2027-01-04','2027-01-10',5));

console.log('Saldo e riporto');
const ct={kind:'full',weekly_hours:40,days_per_week:5,leave_days_year:26,rol_hours_year:104,start_date:null};
const T26={y:2026,m:12};
const L=(id,from,to,days,o={})=>({id,kind:'ferie',status:'approved',date_from:from,date_to:to,days,hours:null,created_at:from,...o});
let d={contract:ct,rows:[],leaves:[L('a','2026-08-03','2026-08-14',10)],slips:[],since:'2026-01'};
let b=balance(2026,d,T26);
ok('2026, primo anno in Turnario: niente riporto, 26 maturate, 10 usate → 16',b.carried===0&&b.carriedAuto&&eq(b.accrued,26)&&eq(b.left,16)&&eq(b.leftYearEnd,16),b);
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
//   fails_when=ogni anno torna a contare tutti i giorni della richiesta (2026 e 2027 ne scalano 7 ciascuno: a fine 2027 38 invece di 45);
//   why_new=le prove sopra hanno solo ferie dentro un anno; seam=none; no_claim=solo funzione pura (il server le passa le stesse richieste)
{const X=L('x','2026-12-28','2027-01-05',leaveCount('2026-12-28','2027-01-05')),dx={contract:ct,rows:[],leaves:[X],slips:[],since:'2026-01'};
 const a=balance(2026,dx,T26),c=balance(2027,dx,T26);
 ok('ferie dal 28/12/2026 al 5/1/2027 (7 giorni): 4 nel 2026 e 3 nel 2027',X.days===7&&eq(a.used,4)&&eq(c.used,3),[X.days,a.used,c.used]);
 ok('… e con il riporto si scalano una volta sola: a fine 2027 restano 26 + 26 − 7 = 45',eq(a.leftYearEnd,22)&&eq(c.carried,22)&&eq(c.leftYearEnd,45),c);
 const c2=balance(2027,{...dx,leaves:[{...X,days:3}]},T26);
 ok('giorni scritti a mano diversi dal conto (3): si dividono nella stessa proporzione, 1,71 + 1,29 (a fine 2027 49)',eq(c2.carried,24.29)&&eq(c2.used,1.29)&&eq(c2.leftYearEnd,49),c2);}
// Value: protects=al primo Capodanno in Turnario nessuno riceve ferie che forse ha già fatto; fails_when=il riporto torna a contare i mesi
//   prima dell'ingresso (26 giorni a tutti) o va sotto zero per lo stesso motivo; why_new=le prove sopra partono da gennaio; seam=none;
//   no_claim=la data di ingresso la passa il server (vedi t81)
{const e=(o={})=>({contract:ct,rows:[],leaves:[],slips:[],since:'2026-11',...o});let c=balance(2027,e(),T26);
 ok('entrata a novembre 2026: al 2027 passano solo i 2 mesi da allora (4,33), e si sa da quando',eq(c.carried,4.33)&&c.carriedAuto&&c.carriedSince==='2026-11',c);
 ok('… il saldo del 2026 resta quello di sempre (26)',eq(balance(2026,e(),T26).leftYearEnd,26));
 c=balance(2027,e({leaves:[L('n','2026-12-21','2026-12-22',2)]}),T26);ok('… meno le ferie fatte da allora: 4,33 − 2 = 2,33',eq(c.carried,2.33),c);
 c=balance(2027,e({leaves:[L('n','2026-08-03','2026-08-14',10)]}),T26);ok('… quelle di agosto registrate dopo non si tolgono dai mesi da allora: 4,33',eq(c.carried,4.33)&&c.carriedSince==='2026-11',c);
 c=balance(2027,e({leaves:[L('n','2026-07-06','2026-07-31',23)]}),T26);ok('… se quelle registrate superano i mesi di prima, vale il conto intero: 26 − 23 = 3',eq(c.carried,3)&&c.carriedSince===null,c);
 c=balance(2027,e({leaves:[L('n','2026-12-07','2026-12-23',13)]}),T26);ok('… mai sotto zero: quelle maturate prima non si conoscono',c.carried===0,c);
 c=balance(2027,e({slips:[{period:'2026-11-01',leave_left:12,rol_left_hours:null}]}),T26);ok('… con la busta paga di novembre si conosce tutto: 12 + 1 mese = 14,17',eq(c.carried,14.17)&&c.carriedSince===null,c);
 {const v=e({slips:[{period:'2025-12-01',leave_left:9.5,rol_left_hours:null}]});ok('… con la sola busta paga di dicembre 2025 non cambia niente: 26 nel 2026 e 4,33 al 2027',eq(balance(2026,v,T26).leftYearEnd,26)&&eq(balance(2027,v,T26).carried,4.33),[balance(2026,v,T26),balance(2027,v,T26)])}
 // v154: busta paga di più di tre mesi prima dell'ingresso, nello stesso anno: le ferie fatte nel frattempo non si conoscono
 {const g=(m,o={})=>e({since:'2026-12',slips:[{period:m+'-01',leave_left:4,rol_left_hours:null}],...o}),a=balance(2026,g('2026-06'),T26),b7=balance(2027,g('2026-06'),T26);
  ok('entrata a dicembre con la busta paga di giugno (4 giorni): nel 2026 il saldo parte da lì (17), al 2027 passa solo dicembre (2,17)',eq(a.leftYearEnd,17)&&eq(b7.carried,2.17)&&b7.carriedSince==='2026-12',[a,b7]);
  c=balance(2027,g('2026-09'),T26);ok('… con quella di settembre, tre mesi prima, passa tutto: 4 + 3 mesi = 10,5',eq(c.carried,10.5)&&c.carriedSince===null,c);
  c=balance(2027,g('2026-06',{leaves:[L('n','2026-12-21','2026-12-22',2)]}),T26);ok('… le ferie di dicembre si tolgono anche qui: 2,17 − 2 = 0,17',eq(c.carried,0.17),c);
  c=balance(2027,g('2026-06',{contract:{...ct,start_date:'2026-12-01'}}),T26);ok('… e se anche il contratto comincia a dicembre passa lo stesso solo dicembre: 2,17 e non 17',eq(c.carried,2.17)&&c.carriedSince===null,c)}
 c=balance(2028,e(),T26);ok('dal secondo anno passa il residuo intero: 4,33 + 26 = 30,33',eq(c.carried,30.33)&&c.carriedSince===null,c);
 c=balance(2027,e({contract:{...ct,start_date:'2026-12-01'}}),T26);ok('assunta dopo l\'ingresso (dicembre): si conosce tutto, 1 mese = 2,17',eq(c.carried,2.17)&&c.carriedSince===null,c);
 {const G27={y:2027,m:1},nuova=o=>balance(2027,e({since:'2027-01',...o}),G27),bp=(m,ll,rl=null)=>({period:m+'-01',leave_left:ll,rol_left_hours:rl});
  c=nuova({slips:[bp('2026-12',9.5,30)]});ok('chi entra a gennaio e legge la busta paga di dicembre parte da quel residuo (9,5); i permessi no',eq(c.carried,9.5)&&c.carriedAuto&&c.carriedSince===null&&eq(c.left,11.67)&&eq(c.rolLeft,8.67),c);
  c=nuova({slips:[bp('2026-11',5)],leaves:[L('n','2026-12-28','2026-12-29',2)]});ok('… con quella di novembre: 5 + 1 mese − 2 giorni di dicembre = 5,17',eq(c.carried,5.17),c);
  c=nuova({slips:[bp('2026-10',5)]});ok('… con quella di ottobre, tre mesi prima: 5 + 2 mesi = 9,33',eq(c.carried,9.33),c);
  c=nuova({slips:[bp('2026-09',5)]});ok('… con una più vecchia no: non si sa quante ferie ha fatto dopo, si parte da 0',c.carried===0&&c.carriedAuto,c);
  c=nuova({slips:[bp('2026-12',null,30)]});ok('… con i soli permessi non si sa niente delle ferie: 0',c.carried===0,c);
  c=nuova({slips:[bp('2026-12',9.5)],rows:[{year:2027,carried:4}]});ok('… un numero scritto a mano vale di più (4)',c.carried===4&&!c.carriedAuto,c)}
 c=balance(2027,e({since:'2027-05'}),T26);ok('persona arrivata a maggio 2027: niente dal 2026',c.carried===0&&c.carriedSince===null,c);
 c=balance(2028,e({since:'2027-05'}),T26);ok('… e nel 2028 gli 8 mesi del 2027 (17,33)',eq(c.carried,17.33)&&c.carriedSince==='2027-05',c);}
// Value: protects=il residuo della busta paga vale solo per la voce che riporta, e le ferie a cavallo di fine mese si scalano;
//   fails_when=un residuo non letto torna a valere 0 o le ferie iniziate prima della fine del mese spariscono dal saldo;
//   why_new=le prove sopra hanno buste paga complete e ferie dentro il mese; seam=none; no_claim=la lettura della foto
{const o={period:'2026-10-01',leave_left:null,rol_left_hours:30};let c=balance(2026,{...d,slips:[o]},T26);
 ok('busta paga con i soli permessi: le ferie restano calcolate (16), i permessi ripartono da 30 ore',eq(c.left,16)&&eq(c.rolLeft,47.33),c);
 c=balance(2026,{...d,slips:[{period:'2026-09-01',leave_left:10,rol_left_hours:null},o]},T26);
 ok('… se un mese prima c\'erano le ferie (10), si riparte da lì: 10 + 3 mesi = 16,5',eq(c.left,16.5)&&eq(c.rolLeft,47.33)&&c.payslip===o,c);
 c=balance(2026,{...d,leaves:[L('s','2026-06-29','2026-07-17',17)],slips:[{period:'2026-06-01',leave_left:20,rol_left_hours:null}]},T26);
 ok('busta paga di giugno (20) e ferie dal 29/6 al 17/7: si scalano i 15 giorni di luglio, 20 + 13 − 15 = 18',eq(c.left,18),c);}
b=balance(2026,{contract:{...ct,start_date:'2026-07-15'},rows:[],leaves:[],slips:[],since:'2025-01'},T26);
ok('assunto a luglio 2026 in un hotel del 2025: niente riporto dal 2025, maturano 6 mesi (13)',b.carried===0&&eq(b.accrued,13)&&eq(b.leftYearEnd,13),b);
b=balance(2025,{contract:{...ct,start_date:'2026-07-15'},rows:[],leaves:[],slips:[],since:'2025-01'},T26);
ok('anno prima dell\'assunzione: niente maturato',eq(b.accrued,0)&&eq(b.leftYearEnd,0),b);
b=balance(2026,{contract:{...ct,start_date:'2026-06-01'},rows:[],leaves:[],slips:[],since:'2026-01'},{y:2026,m:3});
ok('assunzione a giugno, oggi è marzo: a fine anno solo i 7 mesi da giugno (15,17)',eq(b.accrued,0)&&eq(b.leftYearEnd,15.17),b);
b=balance(2027,{...d,leaves:[...d.leaves,L('p','2027-02-01','2027-02-03',3,{status:'pending'}),L('r','2027-03-01','2027-03-01',1,{kind:'permesso',status:'pending',hours:4})]},T26);
ok('richieste in attesa contate a parte (3 giorni, 4 ore)',eq(b.pending,3)&&eq(b.rolPending,4)&&eq(b.leftYearEnd,42),b);

console.log('Avvisi');
const G={date_from:'2026-10-05',date_to:'2026-10-08'}; // dentro l'anno: conta tutta
const q=[{id:1,member_id:'x',kind:'ferie',days:3,...G},{id:2,member_id:'y',kind:'ferie',days:2,...G},{id:3,member_id:'x',kind:'ferie',days:4,...G},{id:4,member_id:'x',kind:'permesso',days:1,hours:8,...G},{id:5,member_id:'x',kind:'malattia',days:2,...G}];
const bals={x:{year:2026,leftYearEnd:5,rolYearEnd:4,hpd:8},y:{year:2026,leftYearEnd:1,rolYearEnd:0,hpd:8}};
queueAfterYearEnd(q,id=>bals[id]);
ok('stessa persona, nell\'ordine della coda: 5−3 = 2, poi 2−4 = −2 ("Approva tutte")',q[0].afterYearEnd===2&&q[2].afterYearEnd===-2&&q[0].unit==='giorni',q);
ok('un\'altra persona ha il suo saldo: 1−2 = −1',q[1].afterYearEnd===-1);
ok('permesso in ore: 4−8 = −4 ore',q[3].afterYearEnd===-4&&q[3].unit==='ore',q[3]);
ok('malattia: nessun avviso',q[4].afterYearEnd===undefined);
// Value: protects=permesso senza ore conta giorni×ore al giorno; persona senza saldo non riceve avviso né blocca la coda;
//   fails_when=si perde il ramo days*hpd o il controllo !b; why_new=la coda sopra ha sempre hours e saldo; seam=none; no_claim=solo funzione pura
{const q2=[{member_id:'z',kind:'permesso',days:1,...G},{member_id:'senza',kind:'ferie',days:2,...G},{member_id:'z',kind:'ferie',days:1,...G}];
 queueAfterYearEnd(q2,id=>id==='z'?{year:2026,leftYearEnd:3,rolYearEnd:10,hpd:6.5}:null);
 ok('permesso a giornata: 10−6,5 = 3,5 ore',q2[0].afterYearEnd===3.5&&q2[0].unit==='ore',q2[0]);
 ok('persona senza saldo: nessun avviso, il resto della coda continua',q2[1].afterYearEnd===undefined&&q2[2].afterYearEnd===2,q2);}
ok('prima di inviare si contano anche le richieste già in attesa: 10−3−8 = −1',previewAfterYearEnd({year:2026,leftYearEnd:10,pending:3,hpd:8},{kind:'ferie',days:8,...G})===-1);
ok('permesso: 20−4−18 = −2 ore',previewAfterYearEnd({year:2026,rolYearEnd:20,rolPending:4,hpd:8},{kind:'permesso',days:3,hours:18,...G})===-2);
{const X={kind:'ferie',date_from:'2026-12-30',date_to:'2027-01-09',days:8},Q=[{...X,member_id:'x'}];
 queueAfterYearEnd(Q,()=>bals.x);
 ok('richiesta a cavallo di Capodanno (8 giorni, 2 nel 2026): 5 − 2 = 3, lo stesso numero per chi chiede e per chi approva',previewAfterYearEnd({...bals.x,pending:0},X)===3&&Q[0].afterYearEnd===3,Q);}

// ---------- nell'app ----------
const stub=(w,calls)=>{const base=w.fetch,S={},M={};
  w.fetch=async(url,opt)=>{if(!opt||!opt.body)return base(url,opt);const a=JSON.parse(opt.body);
    if(S[a.action]){calls.push(a);const res=typeof S[a.action]==='function'?await S[a.action](a):S[a.action];return{ok:true,status:200,json:async()=>res}}
    const r=await base(url,opt);if(!M[a.action])return r;const j=await r.json();M[a.action](j,a);return{ok:true,status:200,json:async()=>j}};
  return{S,M}};
const fire=(w,id,v)=>{const el=w.document.getElementById(id);el.value=v;el.dispatchEvent(new w.Event('change',{bubbles:true}))};

console.log('App · chi chiede le ferie');
{const {w,errs,calls}=await boot({role:'emp',now:NOW});const doc=w.document;await wait(300);const {S}=stub(w,calls);
  w.eval("ui.tab='ferie';ui.lv=null;render()");await wait(200);
  const note=()=>doc.getElementById('lv-prev'),shown=()=>!!note()&&note().style.display!=='none'&&note().textContent.trim();
  ok('modulo con il posto per la nota (nascosta)',!!note()&&!shown());
  ok('testo del conto dei giorni: esclusi domeniche e festivi',/Si contano i giorni esclusi domeniche e festivi\. Le ferie estive/.test(doc.querySelector('#app main').textContent));
  S.leave_preview={ok:true,year:2027,days:3,unit:'giorni',amount:3,afterYearEnd:-2.5};
  fire(w,'lv-from','2027-01-04');await wait(450);
  const c1=calls.filter(c=>c.action==='leave_preview').pop();
  ok('cambiando la data chiede al server il conto (Al vuoto = stesso giorno)',!!c1&&c1.kind==='ferie'&&c1.from==='2027-01-04'&&c1.to==='2027-01-04'&&c1.time_from===undefined,c1);
  ok('sotto zero: "A fine 2027 resteresti a −2,5 giorni: decide il responsabile."',shown()==='A fine 2027 resteresti a −2,5 giorni: decide il responsabile.',note()&&note().textContent);
  S.leave_preview={ok:true,year:2027,days:3,unit:'giorni',amount:3,afterYearEnd:3};
  fire(w,'lv-to','2027-01-06');await wait(450);
  ok('saldo sopra zero: nessuna nota',!shown(),note().textContent);
  S.leave_preview={ok:true,year:2027,days:1,unit:'ore',amount:8,afterYearEnd:-4};
  fire(w,'lv-kind','permesso');w.eval("A.lvhow('day')");await wait(450);
  const c2=calls.filter(c=>c.action==='leave_preview').pop();
  ok('permesso di tutto il giorno: niente orari, e l\'avviso è in ore',c2.kind==='permesso'&&c2.time_from===undefined&&c2.to==='2027-01-06'&&shown()==='A fine 2027 resteresti a −4 ore: decide il responsabile.',[c2,note().textContent]);
  // solo alcune ore: un giorno, dalle… alle…
  w.eval("A.lvhow('ore')");await wait(300);const n0=calls.length;fire(w,'lv-h1','09:00');await wait(350);ok('con un orario solo non si chiede ancora niente',!calls.slice(n0).some(c=>c.action==='leave_preview')&&!shown());
  fire(w,'lv-h2','11:00');await wait(450);const c3=calls.filter(c=>c.action==='leave_preview').pop();
  ok('poche ore: un giorno solo, con gli orari; e si dice che i turni non ci sono ancora',c3.time_from==='09:00'&&c3.time_to==='11:00'&&c3.to===c3.from&&/non sono ancora pubblicati/.test(shown())&&/resteresti a −4 ore/.test(shown()),[c3,shown()]);
  w.eval("A.lvhow('day')");await wait(200);
  delete S.leave_preview;fire(w,'lv-to','2027-01-05');await wait(450);
  ok('server di prima (azione sconosciuta): nessuna nota e nessun errore',!shown()&&!errs.length,errs.join(' | '));
  // risposte arrivate fuori ordine: vale l'ultima scelta
  S.leave_preview=async a=>{await wait(a.to==='2027-01-06'?300:0);return{ok:true,year:2027,unit:'ore',afterYearEnd:a.to==='2027-01-06'?-9:5}};
  fire(w,'lv-to','2027-01-06');await wait(300);fire(w,'lv-to','2027-01-07');await wait(700);
  ok('una risposta lenta di una scelta vecchia non sovrascrive quella nuova',!shown(),note().textContent);
  S.leave_preview={ok:true,year:2027,days:3,unit:'giorni',amount:3,afterYearEnd:-2.5};
  w.eval("D.me.lang='en'");await w.eval("caricaLingua('en')");fire(w,'lv-kind','ferie');await wait(450);
  ok('in inglese per chi ha scelto l\'inglese',shown()==='At the end of 2027 you would be at −2\.5 days: your manager decides.',note().textContent);
  ok('nessun errore (dipendente)',!errs.length,errs.join(' | '));
}

console.log('App · chi approva (capo reparto, non direzione)');
{const {w,errs,calls}=await boot({role:'fom',now:NOW});const doc=w.document;await wait(300);const {M}=stub(w,calls);
  M.leaves_overview=j=>{j.pending=[{...j.pending[0],afterYearEnd:-1.5,unit:'giorni'},{...j.pending[0],id:'l4',member_id:'m4',name:'Persona 4',afterYearEnd:2,unit:'giorni',priority:2},{...j.pending[0],id:'l5',member_id:'m5',name:'Persona 5',kind:'permesso',hours:8,afterYearEnd:-6,unit:'ore',priority:3}]};
  w.eval("ui.tab='ferie';ui.lv=null;render()");await wait(250);
  const main=()=>doc.querySelector('#app main').textContent.replace(/\s+/g,' ');
  ok('Ferie e permessi › Da approvare: "A fine anno resterebbe a −1,5 giorni"',/A fine anno resterebbe a −1,5 giorni/.test(main()),main().slice(0,400));
  ok('permesso: "A fine anno resterebbe a −6 ore"',/A fine anno resterebbe a −6 ore/.test(main()));
  ok('chi resta sopra zero non ha l\'avviso (2 avvisi su 3)',(main().match(/A fine anno resterebbe/g)||[]).length===2);
  ok('Approva resta un tocco solo, anche con l\'avviso',doc.querySelectorAll('#app main [data-act="lvok"]').length>=3);
  w.eval("ui.lvp=null;lvpLoad()");await wait(300);w.eval("ui.tab='richieste';render()");await wait(150);
  ok('anche in Richieste, nell\'elenco ferie da approvare',/A fine anno resterebbe a −1,5 giorni/.test(main()),main().slice(0,300));
  w.eval("D.me.lang='en'");await w.eval("caricaLingua('en')");w.eval("render()");await wait(100);
  ok('in inglese per il capo reparto che ha scelto l\'inglese',/At year end the balance would be −1\.5 days/.test(main()),main().slice(0,300));
  ok('nessun errore (capo reparto)',!errs.length,errs.join(' | '));
}

console.log('App · contratto e residuo dell\'anno prima');
{const {w,errs,calls}=await boot({role:'manager',now:NOW});const doc=w.document;await wait(300);const {M}=stub(w,calls);
  let auto=true,since=null;M.leaves_overview=j=>{j.people=j.people.map(p=>p.id==='m2'?{...p,carried:4.33,carriedAuto:auto,carriedSince:since,payslip:null}:p)};
  w.eval("ui.tab='ferie';ui.lv=null;render()");await wait(250);
  w.eval("A.lvbal('m2')");await wait(80);
  const md=()=>doc.getElementById('modal').textContent.replace(/\s+/g,' ');
  ok('il residuo calcolato si vede con la scritta "calcolato"',/Ferie residue dall'anno prima \(giorni\) · calcolato/.test(md())&&doc.getElementById('b-car').value==='4.33'&&!/quando questa persona è entrata/.test(md()),md().slice(0,200));
  since='2026-11';w.eval("ui.lv=null;render()");await wait(250);w.eval("A.lvbal('m2')");await wait(80);
  ok('primo anno in Turnario: la finestra dice da quando conta e che cosa fare',/Conto da novembre 2026, quando questa persona è entrata in Turnario.*scrivi qui il totale\. Una busta paga conta solo se è dei tre mesi prima dell'ingresso o più recente\./.test(md()),md().slice(0,900));since=null;
  let n0=calls.length;w.eval("A.ctsave('m2')");await wait(250);
  let cs=calls.slice(n0).map(c=>c.action);
  ok('salvando il contratto senza toccare il residuo: niente set_balance (il riporto resta automatico)',cs.includes('set_contract')&&!cs.includes('set_balance'),cs.join(','));
  w.eval("ui.tab='ferie';ui.lv=null;render()");await wait(250);w.eval("A.lvbal('m2')");await wait(80);
  doc.getElementById('b-car').value='6';n0=calls.length;w.eval("A.ctsave('m2')");await wait(250);
  let sb=calls.slice(n0).find(c=>c.action==='set_balance');
  ok('residuo cambiato a mano: si salva (6)',!!sb&&sb.carried==='6'&&sb.member_id==='m2'&&sb.hand===true,sb);
  auto=false;w.eval("ui.tab='ferie';ui.lv=null;render()");await wait(250);w.eval("A.lvbal('m2')");await wait(80);
  ok('valore già scritto a mano: niente scritta "calcolato", e come tornare al calcolo',!/calcolato/.test(md())&&/Scritto a mano: svuota il campo/.test(md()),md().slice(0,900));
  n0=calls.length;w.eval("A.ctsave('m2')");await wait(250);
  ok('valore già scritto a mano: si salva come prima',calls.slice(n0).some(c=>c.action==='set_balance'));
  w.eval("ui.tab='ferie';ui.lv=null;render()");await wait(250);w.eval("A.lvbal('m2')");await wait(80);
  doc.getElementById('b-car').value='';n0=calls.length;w.eval("A.ctsave('m2')");await wait(250);sb=calls.slice(n0).find(c=>c.action==='set_balance');
  ok('campo svuotato: il server riceve il vuoto (torna al calcolo)',!!sb&&sb.carried===''&&sb.hand===true,sb);
  ok('nessun errore (direzione)',!errs.length,errs.join(' | '));
}
console.log(bad?`FERIE: ${bad} PROBLEMI`:'FERIE: TUTTO OK');process.exit(bad?1:0);
