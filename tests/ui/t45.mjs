// Abitudini sulle richieste: calcolo del server con dati di prova (nessuna rete)
import {habitsRows,leaveDays} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x??'');if(!c)bad++};
const members=[{id:'a',name:'Persona A',department_id:'d1'},{id:'b',name:'Persona B',department_id:'d1'},{id:'c',name:'Senza team',department_id:null}];
const pubs=[{department_id:'d1',month:'2026-11-01',published_at:'2026-10-20T10:00:00+00:00'}];
const reqs=[
 // A: 3 richieste dopo la pubblicazione, 1 prima, 1 di un mese non pubblicato, 2 malattie (non contano)
 {member_id:'a',kind:null,date_from:'2026-11-05',created_at:'2026-10-21T08:00:00+00:00'},
 {member_id:'a',kind:'scambio',date_from:'2026-11-09',created_at:'2026-10-25T08:00:00.5+00:00'},
 {member_id:'a',kind:null,date_from:'2026-11-12',created_at:'2026-10-30T08:00:00+00:00'},
 {member_id:'a',kind:null,date_from:'2026-11-20',created_at:'2026-10-10T08:00:00+00:00'},
 {member_id:'a',kind:null,date_from:'2026-12-03',created_at:'2026-11-25T08:00:00+00:00'},
 {member_id:'a',kind:'malattia',date_from:'2026-11-14',created_at:'2026-11-14T06:00:00+00:00'},
 {member_id:'a',kind:'malattia',date_from:'2026-11-15',created_at:'2026-11-15T06:00:00+00:00'}];
const rds=[{member_id:'a',status:'approved'},{member_id:'a',status:'approved'},{member_id:'a',status:'rejected'},{member_id:'a',status:'failed'},{member_id:'b',status:'approved'}];
const offs=[...Array(4)].map(()=>({to_member:'a',status:'declined'})).concat([{to_member:'a',status:'pending'},{to_member:'a',status:'invalid'},
 {to_member:'b',status:'accepted'},{to_member:'b',status:'accepted'},{to_member:'b',status:'declined'},{to_member:'b',status:'expired'}]);
const lvs=[
 {member_id:'a',kind:'ferie',status:'approved',days:5,date_from:'2026-08-01',date_to:'2026-08-05'},
 {member_id:'a',kind:'ferie',status:'rejected',days:3,date_from:'2026-09-01',date_to:'2026-09-03'},
 {member_id:'a',kind:'permesso',status:'approved',hours:3,days:0,date_from:'2026-09-10',date_to:'2026-09-10'},
 {member_id:'a',kind:'permesso',status:'approved',hours:null,days:1,date_from:'2026-09-11',date_to:'2026-09-11'},
 // malattia segnalata al momento: days = 0, contano le date
 {member_id:'a',kind:'malattia',status:'approved',days:0,date_from:'2026-11-14',date_to:'2026-11-16'},
 {member_id:'a',kind:'malattia',status:'approved',days:0,date_from:'2026-11-20',date_to:'2026-11-20'},
 {member_id:'b',kind:'malattia',status:'approved',days:0,date_from:'2026-10-01',date_to:'2026-10-10'}];
const av=[{member_id:'a',kind:'no',late:true},{member_id:'a',kind:'part',ask_answer:'yes'},{member_id:'a',kind:'part',ask_answer:'no'},{member_id:'b',kind:'pref'}];
const rows=habitsRows({members,reqs,rds,offs,lvs,av,pubs});
const A=rows.find(r=>r.id==='a'),B=rows.find(r=>r.id==='b');
ok('solo chi ha un team',rows.length===2&&!rows.some(r=>r.id==='c'));
ok('le malattie non sono richieste',A.requests===5,A.requests);
ok('richieste dopo la pubblicazione (anche con i decimali nei secondi)',A.afterPub===3,A.afterPub);
ok('giorni concessi e non concessi',A.granted===2&&A.refusedForMe===2);
ok('richieste dei colleghi: in attesa e non valide escluse',A.asked===4&&A.declined===4&&A.accepted===0&&A.helpRate===0);
ok('B: aiuto ai colleghi e senza risposta',B.asked===4&&B.accepted===2&&B.noAnswer===1&&B.helpRate===50,B);
ok('ferie: richieste e giorni approvati',A.ferie===2&&A.ferieDays===5);
ok('permessi in ore',A.permessoHours===11,A.permessoHours);
ok('malattia: episodi e giorni dalle date',A.sickEpisodes===2&&A.sickDays===4&&B.sickDays===10,[A.sickDays,B.sickDays]);
ok('non posso, a orario, tardive, accorciare',A.no===1&&A.part===2&&A.late===1&&A.shortenYes===1&&A.shortenNo===1);
ok('segnali di A',A.flags.includes('cambia spesso dopo la pubblicazione')&&A.flags.includes('non accetta mai le richieste dei colleghi')&&A.flags.includes('chiede ma non ricambia'),A.flags);
ok('la malattia non diventa mai un segnale',!rows.some(r=>r.flags.some(f=>/malatt|assen/i.test(f)))&&B.flags.length===0,B.flags);
ok('solo i propri numeri',habitsRows({members,reqs,rds,offs,lvs,av,pubs,only:'b'}).map(r=>r.id).join()==='b');
ok('giorni di un\'assenza',leaveDays({days:0,date_from:'2026-01-30',date_to:'2026-02-02'})===4&&leaveDays({days:2.5})===2.5);
console.log(bad?`T45 FALLITO (${bad})`:'T45 OK');process.exit(bad?1:0);
