// v160: i permessi di poche ore quando si calcolano i turni. Server e motore veri, database finto (server.mjs).
// Value: con un altro turno che non tocca il permesso si dà quello; se non c'è il turno si accorcia; "giorno libero" vuol dire riposo;
// prima di calcolare chi prepara i turni vede i permessi e può scegliere; applicando la versione gli orari finiscono davvero nei turni.
import {avvia} from './server.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};
const {T,chiama}=await avvia('2027-01-07T10:00:00Z');
const B='hotel',G='2027-02-10',M='2027-02',ORARI=['custom_start','custom_end','custom_start2','custom_end2','custom_break'];
const persona=(id,role,department_id,o={})=>({id,user_id:id,business_id:B,department_id,name:id[0].toUpperCase()+id.slice(1)+' Prova',email:'',role,active:true,skills:[],created_at:'2026-01-10T09:00:00+00:00',...o});
const S=(code,name,a,z,need,o={})=>({id:'s'+code,business_id:B,department_id:'rep',code,name,start_time:a,end_time:z,start2:null,end2:null,break_min:30,need,position:0,is_course:false,...o});
const TRE=[S('M','Mattina','07:00','15:30',2),S('P','Pomeriggio','15:00','23:30',2),S('N','Notte','23:00','07:30',1)],UNO=[S('U','Unico','09:00','17:30',1)];
function hotel(turni,quante){for(const k in T)delete T[k];
  T.businesses=[{id:B,name:'Hotel finto',plan:'illimitato',rules:{minRest:11,maxConsec:5,maxConsecEx:6,restPerWeek:2,restAfterNight:2,sendTo:2},created_at:'2027-01-06T00:00:00Z'}];
  T.departments=[{id:'rep',business_id:B,name:'Reception',scheduler_id:'capo',deputy_id:null}];
  T.members=[persona('direttore','manager',null),persona('capo','employee','rep')];for(let i=1;i<quante;i++)T.members.push(persona('p'+i,'employee','rep'));
  T.shift_types=structuredClone(turni);T.assignments=[];T.leaves=[];conta=0}
let conta=0;const perm=(o={})=>({id:'x'+ ++conta,business_id:B,member_id:'p1',kind:'permesso',status:'approved',date_from:G,date_to:G,days:0,time_from:'11:00',time_to:'13:00',hours:2,mode:'short',back:true,cut:null,note:null,...o});
const calcola=async(p={})=>{const r=await chiama('capo','generate',{month:M,department_id:'rep',...p});if(r.stato!==200||!r.variants)throw new Error(JSON.stringify(r).slice(0,300));return r};
const turnoDi=(v,id='p1',g=G)=>(v.rows.find(r=>r[0]===id&&r[1]===+g.slice(8)-1)||[])[2]||'R';

console.log('Prima un altro turno');
hotel(TRE,11);T.leaves=[perm()];let r=await calcola(),c=r.variants.map(v=>turnoDi(v));
ok('visita dalle 11 alle 13: quel giorno niente mattina in nessuna versione',c.length>1&&c.every(x=>x!=='M'),c);
ok('… e i turni restano coperti come senza il permesso',r.variants.every(v=>v.metrics.uncovered===0),r.variants.map(v=>v.metrics.uncovered));
ok('ogni versione dice com\'è andata: nessun turno accorciato',r.variants.every(v=>v.permits.length===1&&v.permits[0].id==='p1'&&v.permits[0].code===turnoDi(v)&&!v.permits[0].cut.length),r.variants.map(v=>v.permits));
hotel(TRE,11);T.leaves=[perm({status:'pending',mode:null})];r=await calcola();ok('un permesso ancora da approvare non cambia il calcolo',r.variants.every(v=>!v.permits.length),r.variants.map(v=>v.permits));

console.log('Se non c\'è un altro turno, si accorcia');
const viaGliAltri=()=>['capo','p2'].forEach(x=>T.leaves.push(perm({member_id:x,kind:'ferie',time_from:null,time_to:null,hours:null,mode:null,back:null})));// quel giorno resta solo p1
hotel(UNO,3);T.leaves=[perm({time_from:'15:30',time_to:'17:30'})];viaGliAltri();r=await calcola();c=r.variants.map(v=>turnoDi(v));
ok('serve proprio quella persona: lavora, meno le ore del permesso',c.every(x=>x==='U')&&r.variants.every(v=>v.permits[0].cut[0].hours==='09:00–15:30'&&v.permits[0].cut[0].day===G),[c,r.variants.map(v=>v.permits)]);
{const v=r.variants.find(x=>turnoDi(x)==='U');const a=await chiama('capo','apply_plan',{draft_id:r.draft_id,key:v.key}),x=T.assignments.find(y=>y.member_id==='p1'&&y.day===G);
  ok('applicata: nella casella c\'è l\'orario corto e il permesso vale due ore',a.stato===200&&x.custom_start==='09:00'&&x.custom_end==='15:30'&&T.leaves[0].hours===2,[a,x,T.leaves[0]]);
  ok('… le altre caselle hanno l\'orario del turno',T.assignments.filter(y=>y.custom_start).length===1,T.assignments.filter(y=>y.custom_start));
  T.assignments.find(y=>y.member_id==='p2').custom_start='10:00';T.assignments.find(y=>y.member_id==='p2').custom_end='17:30';const mio=T.assignments.find(y=>y.member_id==='p2').day;
  r=await calcola();const w=r.variants[0];await chiama('capo','apply_plan',{draft_id:r.draft_id,key:w.key});const dopo=T.assignments.find(y=>y.member_id==='p2'&&y.day===mio),p1=T.assignments.find(y=>y.member_id==='p1'&&y.day===G);
  ok('ricalcolando: un orario scritto a mano resta se il turno è lo stesso',!dopo||dopo.custom_start==='10:00',dopo);
  ok('… e l\'orario corto non si accorcia due volte',(!p1&&T.leaves[0].hours===0)||(p1.custom_start==='09:00'&&p1.custom_end==='15:30'&&T.leaves[0].hours===2),[p1,T.leaves[0]])}
hotel(UNO,3);T.leaves=[perm({time_from:'09:00',time_to:'16:30'})];viaGliAltri();r=await calcola();ok('se resterebbe meno di due ore di lavoro il turno non si dà',r.variants.every(v=>turnoDi(v)==='R'),r.variants.map(v=>turnoDi(v)));

console.log('Giorno libero');
hotel(TRE,11);T.leaves=[perm({mode:'off',hours:0})];r=await calcola();ok('riposo in ogni versione',r.variants.every(v=>turnoDi(v)==='R'),r.variants.map(v=>turnoDi(v)));
hotel(TRE,11);T.leaves=[perm({mode:'off',hours:0})];T.assignments=[{business_id:B,member_id:'p1',day:G,code:'M',skill:null}];T.cell_locks=[{business_id:B,member_id:'p1',day:G}];r=await calcola();ok('una casella bloccata a mano vince: resta il turno',r.variants.every(v=>turnoDi(v)==='M'),r.variants.map(v=>turnoDi(v)));
hotel(TRE,11);T.leaves=[perm({time_from:'01:00',time_to:'04:00',mode:'off',hours:0})];r=await calcola();const prima='2027-02-09';ok('permesso di notte con giorno libero: niente notte la sera prima',r.variants.every(v=>turnoDi(v,'p1',prima)!=='N'),r.variants.map(v=>turnoDi(v,'p1',prima)));

console.log('Prima di calcolare');
hotel(TRE,11);T.leaves=[perm(),perm({member_id:'p2',status:'pending',mode:null,time_from:'21:00',time_to:'23:00',note:'compleanno'}),perm({member_id:'p3',date_from:'2027-03-02',date_to:'2027-03-02'})];
r=await chiama('capo','generate',{month:M,department_id:'rep',precheck:true});let d=r.precheck[0];
ok('l\'elenco ha i permessi del mese, approvati e da decidere',d&&d.permits.length===2&&d.permits.map(x=>x.status).join()==='approved,pending'&&d.permits[1].note==='compleanno',r);
ok('… con i turni che toccano e come diventerebbero',d&&d.permits[0].shifts.length===1&&d.permits[0].shifts[0].code==='M'&&d.permits[0].shifts[0].hours==='07:00–11:00, 13:00–15:30',d&&d.permits);
r=await chiama('capo','permit_mode',{id:'x1',mode:'off'});ok('da lì si passa a "giorno libero"',r.stato===200&&T.leaves[0].mode==='off',r);
r=await calcola();ok('… e il calcolo lo segue',r.variants.every(v=>turnoDi(v)==='R'),r.variants.map(v=>turnoDi(v)));
r=await chiama('p4','permit_mode',{id:'x1',mode:'short'});ok('un collega non può (403)',r.stato===403&&T.leaves[0].mode==='off',r);
r=await chiama('capo','permit_mode',{id:'x2',mode:'off'});ok('uno ancora da approvare si decide con la richiesta (404)',r.stato===404,r);
console.log(bad?`\nT96: ${bad} FALLITI`:'\nT96 OK');process.exit(bad?1:0);
