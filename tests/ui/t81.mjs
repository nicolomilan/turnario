// Il server vero con un database finto (server.mjs): ferie e permessi (chi decide, che cosa resta scritto), residuo, avviso
// prima di inviare, più di 1000 righe, gestionale, portale lavoro nei piani a pagamento.
import {avvia} from './server.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};
const {T,chiama}=await avvia('2026-12-22T10:00:00Z');
const B='hotel',SALA='sala',CUC='cucina';
// utente e persona hanno lo stesso codice: chiama('capo',…) entra come il capo della sala
const persona=(id,role,department_id,o={})=>({id,user_id:id,business_id:B,department_id,name:id[0].toUpperCase()+id.slice(1)+' Prova',email:'',role,active:true,skills:[],created_at:'2026-01-10T09:00:00+00:00',...o});
function hotel(rules={},plan='illimitato'){for(const k in T)delete T[k];
  T.businesses=[{id:B,name:'Hotel finto',plan,rules,created_at:'2026-12-20T00:00:00Z'}];
  T.departments=[{id:SALA,business_id:B,name:'Sala',scheduler_id:'capo',deputy_id:null},{id:CUC,business_id:B,name:'Cucina',scheduler_id:null,deputy_id:null}];
  T.members=[persona('direttore','manager',null),persona('capo','employee',SALA),persona('sara','employee',SALA),persona('luca','employee',CUC)]}
const ferie=(id,member_id,date_from,date_to,days,o={})=>({id,business_id:B,member_id,kind:'ferie',status:'pending',date_from,date_to,days,hours:null,note:null,created_at:'2026-12-21T08:00:00Z',...o});
const stato=id=>T.leaves.find(l=>l.id===id).status;

console.log('Chi decide ferie e permessi');
// Value: protects=ogni richiesta ha qualcuno che può approvarla, e nessun altro; fails_when=la direzione resta bloccata sulle ferie
//   del capo reparto, o un collega decide; why_new=il server non aveva prove; seam=database finto; no_claim=le regole RLS del database vero
hotel({dirEditsAll:false});T.leaves=[ferie('a','sara','2027-01-11','2027-01-13',3),ferie('b','capo','2027-01-18','2027-01-19',2),ferie('c','luca','2027-01-20','2027-01-20',1)];
let r=await chiama('direttore','decide_leave',{id:'a',approve:true});
ok('i turni della sala li prepara il capo: la direzione non decide le ferie di Sara (403)',r.stato===403&&stato('a')==='pending',r);
r=await chiama('capo','decide_leave',{id:'b',approve:true});
ok('il capo non approva le proprie ferie (403)',r.stato===403&&/le approva la direzione/.test(r.error)&&stato('b')==='pending',r);
r=await chiama('direttore','decide_leave',{id:'b',approve:true});
ok('le ferie del capo le approva la direzione',r.stato===200&&stato('b')==='approved',r);
r=await chiama('luca','decide_leave',{id:'a',approve:true});
ok('un collega non decide (403)',r.stato===403&&stato('a')==='pending',r);
r=await chiama('direttore','decide_leave',{id:'c',approve:true});
ok('reparto senza capo: decide la direzione',r.stato===200&&stato('c')==='approved',r);

console.log('Che cosa resta scritto');
T.assignments=[{business_id:B,member_id:'sara',day:'2027-01-12',code:'M'},{business_id:B,member_id:'sara',day:'2027-01-14',code:'M'},{business_id:B,member_id:'luca',day:'2027-01-12',code:'M'}];
r=await chiama('capo','decide_leave',{id:'a',approve:true});
ok('approvate: il turno di quei giorni si libera, gli altri restano',r.stato===200&&r.holes===1&&stato('a')==='approved'&&T.assignments.map(x=>x.member_id+x.day.slice(8)).join()==='sara14,luca12',[r,T.assignments]);
ok('chi ha chiesto riceve la risposta',T.notifications.some(n=>n.member_id==='sara'&&/^Approvate: ferie dal lun 11 gen/.test(n.text)),T.notifications);
r=await chiama('capo','decide_leave',{id:'a',approve:false});
ok('una richiesta già decisa non si decide due volte (409)',r.stato===409&&stato('a')==='approved',r);
T.leaves.push(ferie('p','sara','2027-01-14','2027-01-14',1,{kind:'permesso',hours:4}));
r=await chiama('capo','decide_leave',{id:'p',approve:false});
ok('permesso rifiutato: il turno resta',r.stato===200&&stato('p')==='rejected'&&T.assignments.some(x=>x.member_id==='sara'&&x.day==='2027-01-14'),r);
r=await chiama('luca','cancel_leave',{id:'a'});
ok('nessuno annulla le ferie di un altro (404)',r.stato===404&&stato('a')==='approved',r);
r=await chiama('sara','cancel_leave',{id:'a'});
ok('le proprie ferie future si possono annullare',r.stato===200&&stato('a')==='cancelled',r);

console.log('Giorni contati e avviso prima di inviare');
hotel();T.contracts=[{member_id:'sara',business_id:B,kind:'full',weekly_hours:40,days_per_week:5,leave_days_year:26,rol_hours_year:104,start_date:null}];
r=await chiama('sara','request_leave',{kind:'ferie',from:'2027-01-11',to:'2027-01-17'});
ok('lunedì–domenica con 5 giorni a settimana: 6 giorni, il sabato conta (26 giorni su settimane di 6)',r.stato===200&&T.leaves[0].days===6&&T.leaves[0].status==='pending',[r,T.leaves]);
r=await chiama('luca','request_leave',{kind:'ferie',from:'2027-01-11',to:'2027-01-17'});
ok('senza contratto salvato: lo stesso conto',T.leaves[1].days===6,T.leaves[1]);
r=await chiama('sara','request_leave',{kind:'permesso',from:'2027-01-13',to:'2027-01-13',hours:2});
ok('giorni già chiesti: non si chiedono due volte (409)',r.stato===409&&T.leaves.length===2,r);
// 21 giorni già usati nel 2026: ne restano 5. Dal 30/12 al 9/1 sono 8 giorni, di cui 2 nel 2026.
T.leaves=[ferie('x','sara','2026-08-03','2026-08-27',21,{status:'approved'})];
r=await chiama('sara','leave_preview',{kind:'ferie',from:'2026-12-30',to:'2027-01-09'});
ok('a cavallo di Capodanno conta solo la parte del 2026: 5 − 2 = 3, nessun allarme',r.ok&&r.year===2026&&r.afterYearEnd===3,r);
T.leaves.push(ferie('y','sara','2026-12-30','2027-01-09',8));
r=await chiama('direttore','leaves_overview',{year:2026});
ok('chi approva vede lo stesso numero (3)',r.pending.length===1&&r.pending[0].afterYearEnd===3,r.pending);
await chiama('direttore','decide_leave',{id:'y',approve:true});r=await chiama('direttore','leaves_overview',{year:2026});
ok('e dopo l\'approvazione il saldo è proprio quello',r.people.find(p=>p.id==='sara').leftYearEnd===3,r.people.find(p=>p.id==='sara'));
r=await chiama('sara','leave_preview',{kind:'ferie',from:'2026-12-28',to:'2026-12-31'});
ok('sotto zero si dice prima di inviare: 3 − 4 = −1',r.afterYearEnd===-1,r);

console.log('Storico lungo');
// Value: protects=con anni di storico le richieste nuove e i saldi restano giusti; fails_when=si torna a leggere le ferie in una volta sola
//   (il database ne dà 1000: spariscono le più nuove); why_new=il finto server dell'app non ha limiti; seam=database finto; no_claim=tempi veri
hotel();
T.leaves=Array.from({length:1500},(_,i)=>ferie('v'+i,i%2?'sara':'luca','2026-02-0'+(1+i%7),'2026-02-0'+(1+i%7),0,{status:'cancelled',created_at:'2026-02-01T00:00:0'+i%10+'Z'}));
T.leaves.push(ferie('ultima','sara','2026-12-28','2026-12-29',2));
r=await chiama('direttore','leaves_overview',{year:2026});
ok('1500 righe vecchie: la richiesta di ieri si vede e conta',r.pending&&r.pending.some(l=>l.id==='ultima')&&r.people.find(p=>p.id==='sara').pending===2,r.pending||r);

console.log('Residuo dell\'anno prima');
hotel();T.platform_admins=[{user_id:'direttore'}];T.members.forEach(m=>(m.created_at='2025-01-10T09:00:00+00:00'));
T.leaves=[ferie('z','sara','2025-08-04','2025-08-30',23,{status:'approved'})]; // 26 − 23 = 3 giorni che passano al 2026
const riga=()=>(T.leave_balances||[]).find(x=>x.member_id==='sara'&&x.year===2026),salva=p=>chiama('direttore','set_balance',{member_id:'sara',year:2026,entitled:26,...p});
r=await chiama('direttore','leaves_overview',{year:2026});ok('calcolato: 3 giorni dal 2025',r.people.find(p=>p.id==='sara').carried===3&&r.people.find(p=>p.id==='sara').carriedAuto,r.people);
await salva({carried:'3'});ok('una pagina di prima rispedisce il valore calcolato: non si scrive',!riga(),riga());
await salva({carried:'0'});ok('… o lo zero che mostrava: non si scrive',!riga(),riga());
await salva({carried:'7'});ok('… un numero diverso invece l\'ha scritto una persona: si salva',riga()&&riga().carried===7,riga());
await salva({carried:'0'});ok('con la riga già scritta si salva sempre',riga().carried===0,riga());
T.leave_balances=[];await salva({carried:'0',hand:true});ok('zero scritto a mano: si salva',riga()&&riga().carried===0,riga());
await salva({carried:'-3.33',hand:true});ok('sotto zero e con i centesimi: si salva com\'è (−3,33)',riga().carried===-3.33,riga());
r=await chiama('sara','set_balance',{member_id:'sara',year:2026,carried:'30',hand:true});ok('un dipendente non cambia il proprio residuo (403)',r.stato===403&&riga().carried===-3.33,r);
await salva({carried:'',hand:true});r=await chiama('direttore','leaves_overview',{year:2026});
ok('campo svuotato: la riga sparisce e il residuo torna calcolato (3)',!riga()&&r.people.find(p=>p.id==='sara').carried===3&&r.people.find(p=>p.id==='sara').carriedAuto,[riga(),r.people]);
T.members.forEach(m=>(m.created_at='2025-11-20T09:00:00+00:00'));r=await chiama('direttore','leaves_overview',{year:2026});
{const luca=r.people.find(p=>p.id==='luca'),sara=r.people.find(p=>p.id==='sara');
ok('entrato in Turnario a novembre 2025: dal 2025 passano solo 2 mesi (4,33), e la pagina sa da quando',luca.carried===4.33&&luca.carriedSince==='2025-11',luca);
ok('… chi ha le ferie dell\'estate registrate ha il conto intero (3)',sara.carried===3&&sara.carriedSince===null,sara)}
// Value: protects=la busta paga registrata il primo mese conta davvero; fails_when=si torna a leggere le buste solo dall'anno d'ingresso
//   ("Salvato", ma il residuo resta 0); why_new=trovato in revisione il 22/12/2026; seam=database finto; no_claim=la lettura della foto
T.members.forEach(m=>(m.created_at='2026-01-10T09:00:00+00:00'));T.leaves=[];
await chiama('capo','save_payslip',{member_id:'sara',period:'2025-12',leave_left:'9.5',rol_left_hours:'30'});r=await chiama('direttore','leaves_overview',{year:2026});
ok('entrata a gennaio 2026, busta paga di dicembre 2025: si parte da 9,5; senza busta paga da 0',r.people.find(p=>p.id==='sara').carried===9.5&&r.people.find(p=>p.id==='luca').carried===0,r.people);

console.log('Gestionale e portale lavoro');
hotel({minRest:11});
r=await chiama('capo','save_pms',{pms:'  Prova PMS '});ok('chi prepara i turni sceglie il gestionale, le altre regole restano',r.stato===200&&T.businesses[0].rules.pms==='Prova PMS'&&T.businesses[0].rules.minRest===11,T.businesses[0].rules);
r=await chiama('sara','save_pms',{pms:'Altro'});ok('un dipendente no (403)',r.stato===403&&T.businesses[0].rules.pms==='Prova PMS',r);
const annuncio={title:'Aiuto sala',kind:'junior',questions:[]};
for(const p of['free','turni']){hotel({city:'Rimini'},p);r=await chiama('direttore','job_save',annuncio);ok(`piano ${p}: niente annunci nuovi (402)`,r.stato===402&&!(T.job_posts||[]).length,r)}
{const prova=contract=>chiama('direttore','generate',{month:'2027-01',department_id:SALA,simulate:{exclude:[],extra:contract?1:0,contract}}),A={days_per_week:5,weekly_hours:40};
 const E={};for(const p of['free','turni','completo','illimitato',null]){hotel({city:'Rimini'},p);T.shift_types=[{id:'t1',business_id:B,code:'M',name:'Mattina',start_time:'07:00',end_time:'15:00',color:'#fff',sort:1,department_id:SALA}];E[p]=[(await prova()).stato,(await prova(A)).stato]}
 ok('"Valuta un\'assunzione": con Gratis e Turni il server dice 402, con gli altri piani (e con gli hotel vecchi, senza piano) risponde; le altre simulazioni restano',JSON.stringify(E)==='{"free":[200,402],"turni":[200,402],"completo":[200,200],"illimitato":[200,200],"null":[200,200]}',E)}
hotel({city:'Rimini'},'completo');r=await chiama('direttore','job_save',annuncio);const id=r.id;
ok('piano completo: l\'annuncio si pubblica e si vede da fuori, senza il nome dell\'hotel',r.stato===200&&(T.job_posts[0].status='open')&&(r=await chiama('','jobs_list')).offers.length===1&&!/Hotel finto/.test(JSON.stringify(r)),r);
T.businesses[0].plan='free';r=await chiama('','jobs_list');ok('se il piano scende a Gratis l\'annuncio non si vede più',r.offers.length===0,r);
r=await chiama('','job_apply',{post_id:id,name:'Prova',contact:'prova@example.com',privacy:true});ok('… e non riceve candidature (404)',r.stato===404&&!(T.job_applications||[]).length,r);

console.log('Chi gestisce accessi e contratti');
// Value: protects=la direzione dà il codice, scollega un telefono perso e scrive contratti e saldi anche quando i turni li prepara solo il capo;
//   fails_when=torna il 403 dei turni su queste azioni, oppure un collega o il capo di un altro reparto ci riesce; why_new=la direzione poteva aggiungere
//   una persona senza email ma non il suo codice; seam=database finto; no_claim=l'invio delle notifiche
hotel({dirEditsAll:false});T.members.push(persona('vice','manager',null));T.access_codes=[];T.contracts=[];T.leave_balances=[];T.payslip_readings=[];
r=await chiama('direttore','code_create',{member_id:'sara'});ok('la direzione crea il codice di Sara',r.stato===200&&/\S{6,}/.test(r.code||'')&&T.access_codes.length===1,r);
r=await chiama('direttore','end_sessions',{member_id:'sara'});ok('la direzione scollega i dispositivi di Sara',r.stato===200,r);
r=await chiama('direttore','code_revoke',{member_id:'sara'});ok('la direzione disattiva il codice di Sara',r.stato===200&&T.access_codes.length===0,r);
r=await chiama('direttore','set_contract',{member_id:'sara',kind:'part',weekly_hours:24,days_per_week:3,leave_days_year:26,rol_hours_year:62});ok('la direzione scrive il contratto di Sara',r.stato===200&&T.contracts.some(c=>c.member_id==='sara'&&c.weekly_hours===24),r);
r=await chiama('direttore','set_balance',{member_id:'sara',year:2027,entitled:26,carried:3});ok('la direzione scrive i giorni rimasti',r.stato===200,r);
r=await chiama('direttore','save_payslip',{member_id:'sara',period:'2026-11',leave_left:4,rol_left_hours:10});ok('la direzione registra la busta paga',r.stato===200&&T.payslip_readings.length===1,r);
r=await chiama('capo','code_create',{member_id:'sara'});ok('il capo crea il codice per il suo reparto',r.stato===200&&T.access_codes.length===1,r);
for(const [chi,az,dati,per] of [['capo','code_create',{member_id:'luca'},'il capo della sala non tocca la cucina'],['luca','code_create',{member_id:'sara'},'un collega non crea codici'],['luca','set_contract',{member_id:'sara',kind:'full',weekly_hours:40,days_per_week:5},'un collega non cambia i contratti'],['luca','end_sessions',{member_id:'sara'},'un collega non scollega nessuno'],['direttore','code_create',{member_id:'vice'},'niente codice per chi è in direzione'],['direttore','toggle_lock',{member_id:'sara',day:'2027-01-11'},'i turni della sala restano al capo']]){r=await chiama(chi,az,dati);ok(per+' (403)',r.stato===403,r)}
console.log('Report della direzione: il turno di chi è malato');
// Value: protects=la direzione vede scoperto il turno di chi è malato finché un collega non lo prende; fails_when=quel turno resta contato come
//   coperto, oppure la malattia cambia l'organico previsto e il voto di chi ha fatto i turni; why_new=la pagina del capo reparto e il report
//   davano due risposte diverse; seam=database finto; no_claim=le altre voci del report
hotel();T.shift_types=[{id:'t1',business_id:B,code:'M',name:'Mattina',start_time:'07:00',end_time:'15:00',color:'#fff',sort:1,need:1,department_id:SALA}];
T.assignments=[...Array(31).keys()].map(d=>({id:'x'+d,business_id:B,member_id:'sara',day:`2027-01-${String(d+1).padStart(2,'0')}`,code:'M'}));T.leaves=[];
const report=async()=>{const x=await chiama('direttore','director_report',{month:'2027-01'}),R=x.data||{};return{stato:x.stato,scoperti:R.uncovered?.slots,sotto:R.staffing?.under,voto:R.quality?.find(q=>q.team==='Sala')?.score}},prima=await report();
ok('tutti i giorni coperti: nessun posto scoperto',prima.stato===200&&prima.scoperti===0&&prima.sotto===0,prima);
T.leaves=[ferie('m','sara','2027-01-05','2027-01-06',0,{kind:'malattia',status:'approved'})];r=await report();
ok('due giorni di malattia: due posti scoperti',r.scoperti===2,r);ok('… l\'organico previsto e il voto del reparto restano quelli',r.sotto===0&&r.voto===prima.voto,{prima,r});
T.assignments.find(a=>a.day==='2027-01-05').member_id='capo';r=await report();ok('un collega prende il primo: ne resta uno',r.scoperti===1,r);
T.leaves[0].kind='ferie';r=await report();ok('in ferie con un turno accettato: il posto è coperto',r.scoperti===0,r);
console.log('Un turno nuovo ha un colore suo');
// Value: protects=un turno aggiunto a mano si distingue dagli altri del suo reparto; fails_when=il colore torna a caso o ripete uno già usato mentre ce ne sono
//   di liberi; why_new=prima usciva a caso; seam=database finto; no_claim=il colore scelto quando i sette sono tutti usati
hotel();{const turno=(k,color,dep=SALA)=>({id:'tt'+k,business_id:B,department_id:dep,code:'T'+k,name:'Turno '+k,start_time:'07:00',end_time:'15:00',color,position:k,need:1});
T.shift_types=[turno(1,'#d97706'),turno(2,'#2563EB'),turno(3,'#4C1D95','altro')];const nuovo=async code=>{const x=await chiama('direttore','add_shift',{department_id:SALA,code,name:'Turno '+code,start_time:'09:00',end_time:'17:00',break_min:30}),s=T.shift_types.find(y=>y.code===code);return{stato:x.stato,colore:s&&s.color,errore:x.stato===200?undefined:x}};
const a=await nuovo('G');ok('prende il primo colore che il reparto non usa',a.stato===200&&a.colore==='#4C1D95',a);const b=await nuovo('H');ok('il successivo ne prende un altro ancora',b.stato===200&&b.colore==='#0F9F6E',b);}
console.log(bad?`SERVER: ${bad} PROBLEMI`:'SERVER: TUTTO OK');process.exit(bad?1:0);
