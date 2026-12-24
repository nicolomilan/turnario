// v160: decisioni del titolare del 24/12/2026, il server vero con un database finto (server.mjs).
// Value: Turni e Completo si fermano davvero a 15 persone; il registro provvedimenti c'è solo dove il sito lo promette e chi ha ricevuto
// una contestazione può sempre risponderle; la direzione fa tutto anche nei reparti con un capo.
import {avvia} from './server.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};
const {T,chiama}=await avvia('2027-01-07T10:00:00Z');
const B='hotel',SALA='sala';
const persona=(id,role,department_id,o={})=>({id,user_id:id,business_id:B,department_id,name:id[0].toUpperCase()+id.slice(1)+' Prova',email:'',role,active:true,skills:[],created_at:'2026-01-10T09:00:00+00:00',...o});
function hotel(plan,quante=4,rules={}){for(const k in T)delete T[k];
  T.businesses=[{id:B,name:'Hotel finto',plan,rules:{minRest:11,maxConsec:5,maxConsecEx:6,restPerWeek:2,...rules},created_at:'2027-01-06T00:00:00Z'}];
  T.departments=[{id:SALA,business_id:B,name:'Sala',scheduler_id:'capo',deputy_id:null},{id:'cucina',business_id:B,name:'Cucina',scheduler_id:null,deputy_id:null}];
  T.members=[persona('direttore','manager',null),persona('capo','employee',SALA),persona('sara','employee',SALA),persona('luca','employee','cucina')];
  for(let i=5;i<=quante;i++)T.members.push(persona('p'+i,'employee',i%2?SALA:'cucina'));
  T.shift_types=[{id:'sM',business_id:B,department_id:SALA,code:'M',name:'Mattina',start_time:'07:00',end_time:'15:00',break_min:30,need:1,position:0,is_course:false}];T.platform_admins=[]}
let r;const aggiungi=(chi='direttore',o={})=>chiama(chi,'add_member',{name:'Nuova Persona',department_id:SALA,no_email:true,...o}),attive=()=>T.members.filter(m=>m.active).length;

console.log('Limite di 15 persone');
for(const[plan,nome]of[['turni','Turni'],['completo','Completo']]){
  hotel(plan,14);r=await aggiungi();ok(nome+': la quindicesima persona entra',r.stato===200&&attive()===15,r);
  r=await aggiungi();ok(nome+': la sedicesima no, e si dice che cosa fare (402)',r.stato===402&&attive()===15&&r.error.includes('Il piano '+nome+' arriva a 15 persone, direzione compresa')&&/Senza limiti/.test(r.error),r);
  T.members.at(-1).active=false;r=await aggiungi();ok(nome+': tolta una persona, se ne può aggiungere un\'altra',r.stato===200&&attive()===15,r)}
hotel('completo',21);r=await aggiungi();ok('chi è già sopra (21) resta com\'è ma non aggiunge',r.stato===402&&attive()===21,r);
r=await chiama('direttore','update_member',{member_id:'luca',department_id:SALA});ok('… e può spostare le persone tra i reparti',r.stato===200&&T.members.find(m=>m.id==='luca').department_id===SALA,r);
hotel('illimitato',40);r=await aggiungi();ok('Senza limiti: nessun tetto',r.stato===200&&attive()===41,r);
hotel(null,40);r=await aggiungi();ok('hotel senza piano: nessun tetto',r.stato===200,r);

console.log('Registro provvedimenti');
const episodio={id:'e1',business_id:B,member_id:'sara',status:'notified',title:'Ritardo',occurred_at:'2027-01-05T08:00:00Z',alert_at:'2027-01-05T10:00:00Z',notified_at:'2027-01-05T10:00:00Z',letter:'x',ask_at:'2027-01-05T10:00:00Z',ask_text:'Che cosa è successo?'};
for(const[plan,si]of[['free',false],['turni',false],['completo',true],['illimitato',true],[null,true]]){hotel(plan);T.incidents=[{...episodio}];T.incident_events=[];
  r=await chiama('direttore','inc_list',{});ok((plan||'senza piano')+(si?': si apre':': chiuso, con i piani giusti nel messaggio (402)'),si?r.stato===200&&r.items.length===1:r.stato===402&&/Completo e Senza limiti/.test(r.error),r);
  if(!si){for(const[a,p]of[['inc_save',{member_id:'sara',title:'Prova'}],['inc_ledger',{}],['inc_close',{id:'e1',outcome:'archiviato'}],['inc_ask',{id:'e1',text:'Che cosa è successo?'}]]){r=await chiama('direttore',a,p);if(r.stato!==402)ok(plan+': '+a+' è chiuso',false,r)}
    ok(plan+': quello che c\'era resta scritto',T.incidents.length===1&&T.incidents[0].status==='notified'&&!T.incident_events.length,T.incidents);
    r=await chiama('sara','inc_mine',{});ok(plan+': chi ha ricevuto una contestazione la legge ancora',r.stato===200&&JSON.stringify(r).includes('Ritardo'),r);
    r=await chiama('sara','inc_reply',{id:'e1',text:'Il treno era in ritardo, ho avvisato alle 6:40.'});ok(plan+': … e può rispondere',r.stato===200&&T.incidents[0].status==='replied',r)}}
hotel('completo');T.incidents=[{...episodio}];for(const chi of['capo','sara']){r=await chiama(chi,'inc_list',{});ok('Completo: '+chi+' non apre il registro (403)',r.stato===403,r)}

console.log('La direzione può fare tutto');
hotel('illimitato',4,{dirEditsAll:false});
for(const[nome,az,p,vedi]of[
  ['mette un turno a mano','set_cell',{member_id:'sara',day:'2027-01-14',code:'M'},()=>T.assignments.some(a=>a.member_id==='sara'&&a.day==='2027-01-14'&&a.code==='M')],
  ['blocca una casella','toggle_lock',{member_id:'sara',day:'2027-01-15'},()=>T.cell_locks.some(a=>a.day==='2027-01-15')],
  ['cambia le persone che servono','save_needs',{shift_type_id:'sM',rows:[{weekday:null,need:3}]},()=>T.shift_needs.some(x=>x.need===3)],
  ['mette un picco','save_peaks',{department_id:SALA,rows:[{time_from:'08:00',time_to:'10:00',min_people:2}]},()=>T.dept_peaks.length===1],
  ['aggiunge un turno (il centrale)','add_shift',{department_id:SALA,code:'C',name:'Centrale',start_time:'10:00',end_time:'18:00',break_min:30,need:1},()=>T.shift_types.some(x=>x.code==='C')],
  ['crea un corso','course_save',{title:'Antincendio',mode:'extra',sessions:[{days:['2027-01-20'],start_time:'09:00',end_time:'11:00'}],people:[{member_id:'sara'}]},()=>T.courses.length===1],
  ['segna una malattia','report_absence',{member_id:'sara',from:'2027-01-25',to:'2027-01-26'},()=>T.leaves.some(l=>l.kind==='malattia')]]){
  r=await chiama('direttore',az,p);ok('reparto con un capo: '+nome,r.stato===200&&vedi(),r);
  r=await chiama('luca',az,p);ok('… un collega di un altro reparto no (403)',r.stato===403,r)}
console.log(bad?`\nT98: ${bad} FALLITI`:'\nT98 OK');process.exit(bad?1:0);
