// v160: permessi di poche ore, il server vero con un database finto (server.mjs).
// Value: la richiesta arriva solo a chi prepara i turni, il turno si accorcia davvero e torna com'era, un giorno in bozza non si svela,
// e nessun conto (presenze, paghe, saldo, colleghi assenti) scambia due ore di permesso per un giorno intero.
import {avvia} from './server.mjs';
import fs from 'node:fs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};
const {T,chiama}=await avvia('2027-01-07T10:00:00Z');
const B='hotel',SALA='sala',G='2027-01-14',ORARI=['custom_start','custom_end','custom_start2','custom_end2','custom_break'];
const persona=(id,role,department_id,o={})=>({id,user_id:id,business_id:B,department_id,name:id[0].toUpperCase()+id.slice(1)+' Prova',email:'',role,active:true,skills:[],created_at:'2026-01-10T09:00:00+00:00',...o});
const S=(code,name,a,z,o={})=>({id:'s'+code,business_id:B,department_id:SALA,code,name,start_time:a,end_time:z,start2:null,end2:null,break_min:30,need:0,position:0,is_course:false,...o});
const turno=(member_id,day,code='M',o={})=>({business_id:B,member_id,day,code,skill:null,...Object.fromEntries(ORARI.map(k=>[k,null])),...o});
function hotel(rules={},pub=true){for(const k in T)delete T[k];
  T.businesses=[{id:B,name:'Hotel finto',plan:'illimitato',rules:{minRest:11,maxConsec:5,maxConsecEx:6,restPerWeek:2,restAfterNight:2,sendTo:2,...rules},created_at:'2027-01-06T00:00:00Z'}];
  T.departments=[{id:SALA,business_id:B,name:'Sala',scheduler_id:'capo',deputy_id:'vice'},{id:'cucina',business_id:B,name:'Cucina',scheduler_id:null,deputy_id:null}];
  T.members=[persona('direttore','manager',null),persona('capo','employee',SALA),persona('vice','employee',SALA),persona('sara','employee',SALA),persona('luca','employee',SALA),persona('gino','employee','cucina')];
  T.shift_types=[S('M','Mattina','07:00','15:30'),S('P','Pomeriggio','15:00','23:30'),S('N','Notte','23:00','07:30'),{...S('K','Cucina','08:00','16:00'),id:'sK',department_id:'cucina'}];
  T.assignments=[turno('sara',G),turno('sara','2027-01-15'),turno('luca',G,'P')];
  T.publications=pub?[{business_id:B,department_id:SALA,month:'2027-01-01',published_at:'2026-12-28T09:00:00Z'}]:[]}
const cella=(id,d=G)=>{const a=T.assignments.find(x=>x.member_id===id&&x.day===d);return a?a.code+(a.custom_start?` ${a.custom_start}-${a.custom_end}${a.custom_start2?' '+a.custom_start2+'-'+a.custom_end2:''}`:''):'riposo'};
const avvisi=()=>{const l=(T.notifications||[]).map(n=>n.member_id+': '+n.text);T.notifications=[];return l};
const chiedi=(chi,da,a,o={})=>chiama(chi,'request_leave',{kind:'permesso',from:G,to:G,time_from:da,time_to:a,...o});
const L=()=>(T.leaves||[]).at(-1)||{};

console.log('Chi chiede');
hotel();let r=await chiedi('sara','13:30','15:30',{note:'visita'});
ok('la richiesta è di due ore, non di un giorno',r.stato===200&&L().hours===2&&L().days===0&&L().time_from==='13:30'&&L().status==='pending',[r,L()]);
let a=avvisi();ok('avvisa solo il capo reparto e il vice: niente direzione, niente colleghi',a.map(x=>x.split(':')[0]).sort().join()==='capo,vice'&&/chiede un permesso gio 14 gen dalle 13:30 alle 15:30/.test(a[0]),a);
ok('il motivo non è nell\'avviso',!a.some(x=>/visita/.test(x)),a);
ok('il turno non cambia finché nessuno approva',cella('sara')==='M',cella('sara'));
r=await chiedi('sara','08:00','09:00');ok('un secondo permesso lo stesso giorno no (409)',r.stato===409&&/hai già un permesso/.test(r.error),r);
r=await chiama('sara','request_leave',{kind:'ferie',from:'2027-01-13',to:'2027-01-15'});ok('ferie sopra un permesso: si spiega che cosa annullare (409)',r.stato===409&&/permesso di poche ore gio 14 gen/.test(r.error),r);
for(const[nome,da,z,testo,o]of[['ore uguali','10:00','10:00',/da che ora a che ora/],['ora scritta male','25:00','10:00',/da che ora a che ora/],['dieci minuti','10:00','10:10',/15 minuti/],['tredici ore','07:00','20:00',/12 ore/],['due giorni','10:00','12:00',/un giorno solo/,{to:'2027-01-15'}],['ore già passate','08:00','10:00',/già passate/,{from:'2027-01-07',to:'2027-01-07'}]]){
  hotel();r=await chiedi('sara',da,z,o||{});ok(nome+': non si può (400)',r.stato===400&&testo.test(r.error)&&!(T.leaves||[]).length,r)}
hotel();r=await chiama('sara','request_leave',{kind:'permesso',from:G,to:G,hours:3});ok('una pagina vecchia chiede "3 ore" senza orario: non diventa un giorno intero (400)',r.stato===400&&/da che ora a che ora/.test(r.error)&&!(T.leaves||[]).length,[r,T.leaves]);
hotel();r=await chiedi('sara','12:00','14:00',{from:'2027-01-07',to:'2027-01-07'});ok('oggi, in ore non ancora passate, dove non si lavora: non serve (400)',r.stato===400&&/non sei in turno/.test(r.error),r);
r=await chiedi('sara','18:00','20:00');ok('fuori dal turno pubblicato: non serve (400)',r.stato===400&&/non sei in turno/.test(r.error),r);
r=await chiedi('capo','10:00','12:00',{from:'2027-02-03',to:'2027-02-03'});a=avvisi();ok('se chiede il capo, lo sa chi lo sostituisce (non lui)',r.stato===200&&a.length===1&&a[0].startsWith('vice'),a);
r=await chiedi('gino','10:00','12:00',{from:'2027-02-03',to:'2027-02-03'});a=avvisi();ok('reparto senza capo: la richiesta va alla direzione',a.length===1&&a[0].startsWith('direttore'),a);

console.log('Prima di inviare');
hotel();r=await chiama('sara','leave_preview',{kind:'permesso',from:G,to:G,time_from:'11:00',time_to:'13:00'});
ok('mese pubblicato: si vede il turno prima e dopo, con e senza rientro',r.ok&&r.hours===2&&r.permit.shifts[0].before==='07:00–15:30'&&r.permit.shifts[0].after==='07:00–11:00, 13:00–15:30'&&r.permit.noBack.shifts[0].after==='07:00–11:00',r);
hotel({},false);r=await chiama('sara','leave_preview',{kind:'permesso',from:G,to:G,time_from:'11:00',time_to:'13:00'});
ok('mese in bozza: il turno non si svela',r.ok&&r.permit===null&&r.hours===2&&!/07:00|Mattina/.test(JSON.stringify(r)),r);
r=await chiedi('sara','18:00','20:00');ok('mese in bozza: si può chiedere lo stesso, e non si dice che quelle ore sono libere',r.stato===200&&!/turno/.test(r.message),r);

console.log('Il capo decide');
const nuovo=async(da,z,o={},chi='sara')=>{hotel();await chiedi(chi,da,z,o);avvisi();return L().id};
let id=await nuovo('13:30','15:30');
r=await chiama('capo','leaves_overview',{year:2027});ok('vede come cambia il turno',r.pending[0].permit.shifts[0].after==='07:00–13:30'&&r.pending[0].permit.noBack===null&&r.pending[0].overlap===0,r.pending);
r=await chiama('capo','decide_leave',{id,approve:true});ok('approvare senza scegliere non si può: "Approva tutte" non lo prende per sbaglio (400)',r.stato===400&&L().status==='pending',r);
r=await chiama('luca','decide_leave',{id,approve:true,mode:'short'});ok('un collega non decide (403)',r.stato===403,r);
r=await chiama('capo','decide_leave',{id,approve:true,mode:'short'});a=avvisi();
ok('turno più corto: 07:00–13:30, due ore scalate',r.stato===200&&r.holes===0&&cella('sara')==='M 07:00-13:30'&&L().hours===2&&L().status==='approved',[r,cella('sara'),L()]);
ok('Sara riceve il nuovo orario, il vice sa che è fatto',a.some(x=>/^sara: Permesso approvato: gio 14 gen dalle 13:30 alle 15:30\. Il tuo orario: gio 14 gen 07:00–13:30\.$/.test(x))&&a.some(x=>x.startsWith('vice'))&&a.length===2,a);
ok('lo storico visibile al reparto non parla di permessi',!(T.change_log||[]).some(x=>/permess/i.test(x.source+(x.note||''))),T.change_log);
r=await chiama('vice','decide_leave',{id,approve:false});ok('già deciso (409)',r.stato===409&&L().status==='approved',r);
r=await chiama('sara','cancel_leave',{id});ok('Sara annulla: il turno torna intero',r.stato===200&&cella('sara')==='M'&&L().status==='cancelled'&&T.assignments.find(x=>x.member_id==='sara'&&x.day===G).custom_ref===null,[r,cella('sara'),L()]);
id=await nuovo('11:00','13:00');r=await chiama('capo','decide_leave',{id,approve:true,mode:'short'});ok('a metà turno il capo deve dire se rientra (400)',r.stato===400&&/rientra/.test(r.error),r);
r=await chiama('capo','decide_leave',{id,approve:true,mode:'short',back:true});ok('rientra: due pezzi',cella('sara')==='M 07:00-11:00 13:00-15:30'&&L().hours===2,[r,cella('sara')]);
id=await nuovo('11:00','13:00');await chiama('capo','decide_leave',{id,approve:true,mode:'short',back:false});ok('non rientra: finisce alle 11, si scalano solo le due ore chieste',cella('sara')==='M 07:00-11:00'&&L().hours===2,[cella('sara'),L()]);
id=await nuovo('11:00','13:00');r=await chiama('capo','decide_leave',{id,approve:true,mode:'off'});a=avvisi();ok('giorno libero: riposo, nessuna ora scalata, turno da coprire',cella('sara')==='riposo'&&L().hours===0&&r.holes===1&&a.some(x=>/^sara:.*Quel giorno sei di riposo/.test(x)),[r,L(),a]);
r=await chiama('capo','cancel_leave',{id});a=avvisi();ok('il capo annulla: Sara lo sa, il turno non torna da solo',r.stato===200&&cella('sara')==='riposo'&&a.length===1&&a[0].startsWith('sara'),[r,a]);
id=await nuovo('07:00','15:30');r=await chiama('capo','decide_leave',{id,approve:true,mode:'short'});ok('tutto il turno: riposo e 8 ore scalate (la pausa no)',cella('sara')==='riposo'&&L().hours===8&&r.holes===1,[r,L()]);
id=await nuovo('13:30','15:30');r=await chiama('capo','decide_leave',{id,approve:false});a=avvisi();ok('rifiutato: il turno resta, Sara lo sa',cella('sara')==='M'&&L().status==='rejected'&&/Permesso non approvato/.test(a[0]),a);
id=await nuovo('13:30','15:30');r=await chiama('direttore','decide_leave',{id,approve:true,mode:'short'});ok('la direzione può decidere anche lei',r.stato===200,r);
id=await nuovo('13:30','15:30');r=await chiama('luca','cancel_leave',{id});ok('un collega non annulla (403)',r.stato===403&&L().status==='pending',r);

console.log('Quando i turni cambiano dopo');
const approvato=async(da,z,o={})=>{const i=await nuovo(da,z);await chiama('capo','decide_leave',{id:i,approve:true,mode:'short',back:true,...o});avvisi();return i};
await approvato('13:30','15:30');await chiama('capo','set_cell',{member_id:'sara',day:G,code:'P'});a=avvisi();
ok('il capo mette il pomeriggio: comincia alle 15:30, si scala mezz\'ora',cella('sara')==='P 15:30-23:30'&&L().hours===0.5,[cella('sara'),L()]);
ok('l\'avviso a Sara dice l\'orario vero',/Pomeriggio \(15:30–23:30\)/.test(a[0]),a);
await chiama('capo','set_cell',{member_id:'sara',day:G,code:'N'});ok('di notte il permesso non tocca niente: zero ore',cella('sara')==='N'&&L().hours===0,[cella('sara'),L()]);
await approvato('07:00','15:00');r=await chiama('capo','set_cell',{member_id:'sara',day:G,code:'M'});ok('un turno di cui non resterebbe niente non si mette (400)',r.stato===400&&/non resterebbe niente/.test(r.error)&&cella('sara')==='riposo',[r,cella('sara')]);
await approvato('13:30','15:30');await chiama('capo','set_cell_hours',{member_id:'sara',day:G,start:'08:00',end:'16:00',break:30});a=avvisi();
ok('orario scritto a mano: il permesso lo taglia lo stesso, e l\'avviso è giusto',cella('sara')==='M 08:00-13:30 15:30-16:00'&&/08:00–13:30, 15:30–16:00/.test(a[0]),[cella('sara'),a]);
await chiama('sara','cancel_leave',{id:L().id});ok('annullato: resta l\'orario scritto dal capo',cella('sara')==='M 08:00-16:00',cella('sara'));
await approvato('13:30','15:30');T.members.find(m=>m.id==='sara').personal_hours={start:'08:30',end:'15:15',break_min:45,code:null};await chiama('capo','set_cell',{member_id:'sara',day:G,code:'P'});
ok('chi ha un orario personale lo tiene anche se il turno cambia a mano, meno il permesso',cella('sara')==='P 08:30-13:30',cella('sara'));
await approvato('13:30','15:30');r=await chiama('capo','report_absence',{member_id:'sara',from:G,to:G});ok('Sara si ammala: il permesso si annulla da solo',r.stato===200&&T.leaves.find(l=>l.time_from).status==='cancelled'&&T.leaves.some(l=>l.kind==='malattia'),[r,T.leaves]);
await approvato('13:30','15:30');T.assignments=T.assignments.filter(x=>!(x.member_id==='sara'&&x.day===G));r=await chiama('direttore','loan_save',{member_id:'sara',day:G,department_id:'cucina',code:'K'});ok('in prestito in quelle ore no, e senza dire perché (409)',r.stato===409&&/non c'è dalle 13:30 alle 15:30/.test(r.error)&&!/permesso/.test(r.error),r);

console.log('Due ore non sono un giorno');
await approvato('13:30','15:30');T.contracts=[{member_id:'sara',business_id:B,kind:'full',weekly_hours:40,days_per_week:5,leave_days_year:26,rol_hours_year:104,start_date:null}];
r=await chiama('direttore','payroll_export',{month:'2027-01'});let g=r.people?.find(p=>p.id==='sara').days[13];ok('paghe: 6 ore lavorate e 2 di permesso, 07:00–13:30',g&&g.kind==='lavoro'&&g.hours===6&&g.permesso===2&&g.start==='07:00'&&g.end==='13:30',g||r);
r=await chiama('capo','week_view',{from:G});g=r.teams?.[0].members.find(m=>m.id==='sara').cells[0];ok('settimana: lavora, con il suo orario',g&&g.code==='M'&&g.t==='07:00-13:30',g||r);
r=await chiama('sara','leaves_overview',{year:2027});ok('saldo permessi: due ore in meno',r.people.find(p=>p.id==='sara').rolYearEnd===102,r.people?.find(p=>p.id==='sara'));
{T.board_posts=[];const x=await chiama('luca','board_post',{day:G});ok('in bacheca Luca può lasciare il suo turno',x.stato===200,x)}

console.log('Ogni lettura delle assenze sa dei permessi a ore');
// chi aggiunge una lettura di "leaves" deve dire che cosa fa con i permessi di poche ore: se no un permesso torna a valere un giorno
{const src=fs.readFileSync(new URL('../../supabase/functions/api/main.ts',import.meta.url),'utf8').split('\n'),cal=fs.readFileSync(new URL('../../supabase/functions/calendar/index.ts',import.meta.url),'utf8').split('\n');
  const sa=/time_from|kind', '(malattia|ferie)'|select\('id'\)|select\('\*'\)|leaves'\)\.(insert|update)|id,member_id,kind,days,hours/;
  const no=[...src.map((x,i)=>['main.ts:'+(i+1),x]),...cal.map((x,i)=>['calendar:'+(i+1),x])].filter(([,x])=>x.includes("from('leaves')")&&!sa.test(x));
  ok('nessuna lettura se ne dimentica',!no.length,no.map(([k,x])=>k+' '+x.trim().slice(0,120)))}
console.log(bad?`\nT95: ${bad} FALLITI`:'\nT95 OK');process.exit(bad?1:0);
