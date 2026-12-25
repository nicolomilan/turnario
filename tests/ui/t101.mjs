// v160: i casi difficili dei permessi di poche ore, sul server vero con un database finto (server.mjs).
// Value: due tocchi insieme o la rete che cade non rovinano un turno, ricalcolare altri giorni non regala ore, una notte accorciata dice la
// data giusta, e nessuno (scambi, impostazioni, orari a mano, giorno libero) lascia un turno sbagliato dentro un permesso approvato.
import {avvia} from './server.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};
// la rete: ogni risposta arriva dopo un numero a caso di giri, e può cadere
let giri=0,guasto=null;const vero=globalThis.__finto,pausa=async n=>{for(let i=0;i<n;i++)await new Promise(r=>setImmediate(r))},caso=()=>pausa(Math.floor(Math.random()*giri));
globalThis.__finto=()=>{const c=vero();return{...c,from:t=>{const x=c.from(t);x.then=function(si,no){return(async()=>{await caso();if(guasto&&guasto(t,x))return{data:null,error:{message:'rete caduta'}};const r=x.fai();await caso();return r})().then(si,no)};return x}}};
const {T,chiama}=await avvia('2027-01-07T10:00:00Z');
const B='hotel',SALA='sala',G='2027-01-14',IERI='2027-01-13',DOPO='2027-01-15',ORARI=['custom_start','custom_end','custom_start2','custom_end2','custom_break','custom_ref'];
const persona=(id,role,department_id,o={})=>({id,user_id:id,business_id:B,department_id,name:id[0].toUpperCase()+id.slice(1)+' Prova',email:'',role,active:true,skills:[],created_at:'2026-01-10T09:00:00+00:00',...o});
const S=(code,name,a,z,o={})=>({id:'s'+code,business_id:B,department_id:SALA,code,name,start_time:a,end_time:z,start2:null,end2:null,break_min:30,need:0,position:0,is_course:false,...o});
const turno=(member_id,day,code='M',o={})=>({business_id:B,member_id,day,code,skill:null,...Object.fromEntries(ORARI.map(k=>[k,null])),...o});
const mesi=(...m)=>T.publications=m.map(x=>({business_id:B,department_id:SALA,month:x+'-01',published_at:'2026-12-28T09:00:00Z'}));
function hotel(pub=['2027-01'],turni=[turno('sara',G),turno('sara',DOPO),turno('luca',G,'P')]){for(const k in T)delete T[k];
  T.businesses=[{id:B,name:'Hotel finto',plan:'illimitato',rules:{minRest:11,maxConsec:5,maxConsecEx:6,restPerWeek:2,restAfterNight:2,sendTo:2},created_at:'2027-01-06T00:00:00Z'}];
  T.departments=[{id:SALA,business_id:B,name:'Sala',scheduler_id:'capo',deputy_id:'vice'},{id:'cucina',business_id:B,name:'Cucina',scheduler_id:'cuoco',deputy_id:null}];
  T.members=[persona('direttore','manager',null),...['capo','vice','sara','luca'].map(x=>persona(x,'employee',SALA)),persona('cuoco','employee','cucina')];
  T.shift_types=[S('M','Mattina','07:00','15:30'),S('P','Pomeriggio','15:00','23:30'),S('N','Notte','23:00','07:30'),S('CO','Corso','09:00','17:00',{is_course:true,break_min:0}),{...S('Q','Cena','16:00','23:00'),department_id:'cucina'}];
  T.assignments=turni;mesi(...pub);Object.assign(T,{leaves:[],notifications:[],change_log:[]})}
const riga=(id,d=G)=>T.assignments.find(x=>x.member_id===id&&x.day===d),cella=(id,d=G)=>{const a=riga(id,d);return a?a.code+(a.custom_start?` ${a.custom_start}-${a.custom_end}${a.custom_start2?' '+a.custom_start2+'-'+a.custom_end2:''}`:''):'riposo'};
const avvisi=()=>{const l=(T.notifications||[]).map(n=>n.member_id+': '+n.text);T.notifications=[];return l};
const L=()=>T.leaves.filter(l=>l.time_from).at(-1)||{};
const chiedi=async(da,z,g=G,chi='sara')=>{const r=await chiama(chi,'request_leave',{kind:'permesso',from:g,to:g,time_from:da,time_to:z});return r.stato===200?L().id:r};
const decidi=(id,o={},chi='capo')=>chiama(chi,'decide_leave',{id,approve:true,mode:'short',back:true,...o});
const dato=async(da,z,g=G,o={})=>{const r=await decidi(await chiedi(da,z,g),o);if(r.stato!==200)throw Error('permesso non dato: '+JSON.stringify(r));return r};
const sue=(chi='sara')=>avvisi().filter(x=>x.startsWith(chi+':')).map(x=>x.slice(chi.length+2));
const applica=async p=>{const r=await chiama('capo','generate',{month:'2027-01',department_id:SALA,...p});return chiama('capo','apply_plan',{draft_id:r.draft_id,key:r.variants?.[0].key})};

console.log('Due tocchi insieme, e la rete che cade');
async function insieme(nome,prima,fa,giusta,quante=40){let rotti=0,es=null;for(let i=0;i<quante;i++){giri=0;hotel();await prima();giri=8;await Promise.all(fa());giri=0;const v=giusta();if(v!==true){rotti++;es||=v}}ok(nome,!rotti,{rotti,es})}
const vede=(c,...ore)=>()=>cella('sara')===c&&T.leaves.every((l,i)=>l.hours===ore[i])||{cella:cella('sara'),leaves:T.leaves};
await insieme('il capo cambia due giorni vicini uno dopo l\'altro',()=>dato('13:30','15:30'),()=>[chiama('capo','set_cell',{member_id:'sara',day:G,code:'P'}),pausa(5).then(()=>chiama('capo','set_cell',{member_id:'sara',day:DOPO,code:'P'}))],vede('P 15:30-23:30',.5));
await insieme('il capo approva mentre il vice cambia il giorno dopo',()=>chiedi('13:30','15:30'),()=>[decidi(L().id),pausa(10).then(()=>chiama('vice','set_cell',{member_id:'sara',day:DOPO,code:'P'}))],vede('M 07:00-13:30',2));
await insieme('Sara annulla mentre il vice cambia il giorno dopo: il turno torna intero',()=>dato('13:30','15:30'),()=>[chiama('sara','cancel_leave',{id:L().id}),pausa(5).then(()=>chiama('vice','set_cell',{member_id:'sara',day:DOPO,code:'P'}))],()=>cella('sara')==='M'&&riga('sara').custom_ref===null||riga('sara'));
await insieme('due permessi sulla stessa notte approvati insieme',async()=>{T.assignments=[turno('sara',IERI,'N'),turno('sara',DOPO,'N')];await chiedi('23:00','23:45',IERI);await chiedi('05:00','07:30')},()=>T.leaves.map((l,i)=>decidi(l.id,{},i?'vice':'capo')),()=>cella('sara',IERI)==='N 23:45-05:00'&&T.leaves.map(l=>l.hours).join()==='0.75,2.5'||{c:cella('sara',IERI),l:T.leaves});
hotel();let id=await chiedi('13:30','15:30'),una=true;guasto=(t,x)=>t==='assignments'&&x.op==='update'&&una&&!(una=false);let r=await decidi(id);guasto=null;
ok('la rete cade una volta: si riprova da soli',r.stato===200&&cella('sara')==='M 07:00-13:30'&&L().hours===2,[r,cella('sara')]);
hotel();id=await chiedi('13:30','15:30');guasto=(t,x)=>t==='assignments'&&x.op==='update';r=await decidi(id);guasto=null;const rotta=cella('sara');await chiama('sara','cancel_leave',{id});
ok('la rete non torna: lo si dice, e annullando il turno è quello di prima',r.stato>=500&&rotta==='M'&&cella('sara')==='M'&&L().status==='cancelled',[r,rotta,L()]);

console.log('Ricalcolare i turni');
for(const[nome,p,blocca]of[['solo un altro giorno',{only_days:['2027-01-20']}],['tutto il mese, con quel giorno bloccato',{},true],['solo per un\'altra persona',{member_ids:['luca']}]]){
  hotel();await dato('07:00','15:30');if(blocca)T.cell_locks=[{business_id:B,member_id:'sara',day:G}];r=await applica(p);ok(nome+': le 8 ore restano scalate',r.stato===200&&cella('sara')==='riposo'&&L().hours===8,[r,cella('sara'),L()])}
hotel();await dato('07:00','15:30');r=await applica({only_days:[G]});ok('proprio quel giorno: le ore sono quelle del turno nuovo',r.stato===200&&L().hours*60===Object.values(L().cut||{}).reduce((t,x)=>t+x.h,0)&&!Object.values(L().cut||{}).some(x=>x.v),[r,cella('sara'),L()]);
hotel(['2027-01','2027-02'],[turno('sara',G),turno('sara','2027-02-01'),turno('luca',G,'P')]);await dato('07:00','15:30','2027-02-01');r=await applica({});ok('il mese prima: il permesso del primo giorno dopo non cambia',r.stato===200&&L().hours===8,[r,L()]);
hotel(['2027-01'],[turno('luca',G,'P')]);T.courses=[{id:'c1',business_id:B,title:'Antincendio',status:'active',mode:'replace',mandatory:true,created_by:'capo'}];T.course_sessions=[{id:'e1',course_id:'c1',business_id:B,days:[G],start_time:'09:00',end_time:'17:00'}];T.course_people=[{course_id:'c1',session_id:'e1',member_id:'sara',business_id:B,status:'confirmed'}];
T.leaves=[{id:'p1',business_id:B,member_id:'sara',kind:'permesso',status:'approved',date_from:G,date_to:G,time_from:'18:00',time_to:'19:00',mode:'off',back:true,days:0,hours:0,note:null,cut:null,cut_n:0}];
await applica({only_days:[G]});ok('un corso già fissato vale più del giorno libero',cella('sara').startsWith('CO'),cella('sara'));

console.log('Notti: il giorno giusto');
hotel(['2027-01'],[turno('sara',G,'N')]);await dato('23:00','01:30');let a=sue();ok('entra dopo mezzanotte: l\'avviso porta la data del giorno dopo',a.at(-1)==='Permesso approvato: gio 14 gen dalle 23:00 alle 01:30. Il tuo orario: ven 15 gen 01:30–07:30.',a);
await chiama('capo','set_cell_hours',{member_id:'sara',day:G,start:'23:00',end:'07:30',break:45});a=sue();ok('orario scritto a mano',a[0]==='🕘 Il tuo orario del 15/01: 01:30–07:30.',a);
await chiama('capo','set_cell',{member_id:'sara',day:G,code:'M'});avvisi();await chiama('capo','set_cell',{member_id:'sara',day:G,code:'N'});a=sue();ok('turno cambiato',a[0]==='Turno cambiato: gio 14 gen ora sei di Notte (ven 15 gen 01:30–07:30).',a);
T.members.find(m=>m.id==='sara').lang='de';await chiama('capo','set_cell',{member_id:'sara',day:G,code:'M'});avvisi();await chiama('capo','set_cell',{member_id:'sara',day:G,code:'N'});a=sue();ok('anche in tedesco',/\(Fr 15\. Jan 01:30–07:30\)/.test(a[0]),a);
{const D='2027-01-04',E='2027-01-05',tim=(g,times)=>({business_id:B,member_id:'sara',day:g,times,dirs:null,updated_at:'2027-01-07T09:00:00Z'});
  for(const[nome,o,p]of[['esce e torna',{custom_start:'23:00',custom_end:'02:00',custom_start2:'04:00',custom_end2:'07:30'},[tim(D,['23:00']),tim(E,['02:00','04:00','07:30'])]],['entra dopo mezzanotte',{custom_start:'01:30',custom_end:'07:30'},[tim(D,[]),tim(E,['01:30','07:30'])]],['esce prima',{custom_start:'23:00',custom_end:'05:00'},[tim(D,['23:00']),tim(E,['05:00'])]]]){
    hotel(['2027-01'],[turno('sara',D,'N',o)]);T.punches=p;r=await chiama('direttore','att_report',{from:'2027-01-03',to:'2027-01-06'});const x=(r.anomalies||[]).filter(y=>y.member_id==='sara');ok('presenze, '+nome+': timbrature giuste, nessuna anomalia',r.stato===200&&!x.length&&r.rows.find(y=>y.id==='sara').checked===1,r.anomalies||r)}}

console.log('Chi prepara i turni cambia qualcosa');
hotel();await dato('13:30','15:30');r=await chiama('direttore','save_settings',{rules:T.businesses[0].rules,shifts:T.shift_types.filter(s=>s.code==='M').map(s=>({...s,start_time:'06:00',end_time:'14:00'}))});ok('la mattina ora è 06:00–14:00: il permesso taglia quella',r.stato===200&&cella('sara')==='M 06:00-13:30'&&L().hours===.5,[r,cella('sara'),L().hours]);
const suoi=()=>{T.members.find(m=>m.id==='sara').personal_hours={start:'08:30',end:'15:15',break_min:45,code:null};Object.assign(riga('sara'),{custom_start:'08:30',custom_end:'15:15',custom_break:45})};
hotel();suoi();await dato('08:00','15:15');avvisi();r=await chiama('capo','set_cell',{member_id:'sara',day:G,code:'M'});a=avvisi();ok('con il suo orario personale non resterebbe niente: il turno non si mette e nessuno riceve avvisi (400)',r.stato===400&&/non resterebbe niente/.test(r.error)&&cella('sara')==='riposo'&&!a.length,[r,cella('sara'),a]);
hotel();await dato('11:00','15:30');avvisi();r=await chiama('capo','set_cell_hours',{member_id:'sara',day:G,start:'12:00',end:'15:00',break:0});ok('un orario tutto dentro il permesso no (400)',r.stato===400&&cella('sara')==='M 07:00-11:00'&&!avvisi().length,[r,cella('sara')]);
await chiama('capo','set_cell_hours',{member_id:'sara',day:G,start:'99:99',end:'10:00'});ok('un\'ora che non esiste non si salva',!/99/.test(cella('sara')),cella('sara'));
hotel([]);suoi();T.cell_locks=[{business_id:B,member_id:'sara',day:G}];await chiama('capo','set_cell',{member_id:'sara',day:G,code:'P'});await chiama('capo','undo_change',{batch:T.change_log.at(-1).batch});ok('"Annulla modifica" rimette anche il suo orario personale',cella('sara')==='M 08:30-15:15',cella('sara'));
hotel();await dato('11:00','13:00');avvisi();await chiama('capo','permit_mode',{id:L().id,back:false});a=sue();ok('non rientra più: Sara lo sa subito',cella('sara')==='M 07:00-11:00'&&a.length===1&&a[0]==='🕘 Il tuo orario del 14/01: 07:00–11:00.',a);
hotel([]);await dato('11:00','13:00');avvisi();await chiama('capo','permit_mode',{id:L().id,back:false});a=avvisi();ok('in bozza non si svela niente',cella('sara')==='M 07:00-11:00'&&!a.length,a);
hotel([],[]);await decidi(await chiedi('10:00','12:00',G,'capo'),{},'direttore');r=await chiama('capo','permit_mode',{id:L().id,mode:'off'});ok('il capo non cambia da solo il proprio permesso (403)',r.stato===403&&L().mode==='short',[r,L().mode]);

console.log('Giorno libero');
hotel(['2027-01'],[IERI,G,DOPO].map(g=>turno('sara',g,'N')));id=await chiedi('05:00','07:30');avvisi();r=await decidi(id,{mode:'off'});a=sue();
ok('all\'alba: via la notte prima e il turno del giorno, il giorno dopo resta',[IERI,G,DOPO].map(g=>cella('sara',g)).join()==='riposo,riposo,N'&&r.holes===2&&r.from===IERI&&L().hours===0,[r,T.assignments]);
ok('il capo legge che cosa resta scoperto, Sara tutti e due i giorni',r.message==='Approvato. Da coprire: mer 13 gen, gio 14 gen.'&&/Turno cambiato: mer 13 gen ora sei di riposo\. Quel giorno sei di riposo\.$/.test(a[0]),[r.message,a]);
hotel([],[turno('sara',G,'P')]);await dato('08:00','10:00',G,{mode:'off'});a=sue();ok('un turno che il permesso non tocca si toglie lo stesso; in bozza l\'avviso non lo svela',cella('sara')==='riposo'&&a.at(-1)==='Permesso approvato: gio 14 gen dalle 08:00 alle 10:00.',[cella('sara'),a]);
hotel(['2027-01'],[turno('sara',G,'CO')]);await dato('15:00','17:00',G,{mode:'off'});a=sue();ok('un corso resta, e non si dice che è di riposo',cella('sara')==='CO'&&!/riposo/.test(a.at(-1)),[cella('sara'),a]);

console.log('Scambi e bacheca');
const alba=()=>T.leaves.push({id:'alba',business_id:B,member_id:'luca',kind:'permesso',status:'approved',date_from:G,date_to:G,time_from:'05:00',time_to:'07:30',mode:'short',back:true,days:0,hours:0,note:null,cut:null,cut_n:0}),notte=()=>hotel(['2027-01'],[turno('sara',IERI,'N')]);
notte();alba();await chiama('sara','create_request',{from:IERI,to:IERI,k:10});ok('la notte prima di un permesso all\'alba non si propone a chi ce l\'ha',T.offers.length>0&&!T.offers.some(o=>o.to_member==='luca'),T.offers);
notte();await chiama('sara','create_request',{from:IERI,to:IERI,k:10});alba();const of=T.offers.find(o=>o.to_member==='luca');r=await chiama('luca','accept_offer',{offer_id:of?.id});ok('permesso arrivato dopo la proposta: non può più accettare',!!of&&!r.ok&&cella('luca',IERI)==='riposo'&&cella('sara',IERI)==='N',[r,T.assignments]);
notte();await chiama('sara','board_post',{day:IERI});alba();r=await chiama('luca','board_take',{id:T.board_posts[0].id});if(T.board_posts[0].status==='pending')r=await chiama('capo','board_decide',{id:T.board_posts[0].id,approve:true});ok('nemmeno dalla bacheca',r.stato>=400&&cella('luca',IERI)==='riposo',[r,T.board_posts]);

console.log('Le ore nel giorno giusto');
const notti=['13','14','15','16','17','18','19','20','21','22'].map(g=>turno('sara','2027-01-'+g,'N')),paga=async m=>(await chiama('direttore','payroll_export',{month:m})).people.find(p=>p.id==='sara'),contratto=()=>T.contracts=[{member_id:'sara',business_id:B,kind:'full',weekly_hours:40,days_per_week:5}];
hotel(['2027-01'],notti);contratto();await dato('05:00','07:30','2027-01-18');let p=await paga('2027-01');ok('le ore tolte alla notte di domenica restano di domenica: nessuno straordinario finto',p.days[16].hours===5.5&&p.days[16].permesso===2.5&&p.days[17].permesso===0&&p.overtime===0,[p.days[16],p.days[17],p.overtime]);
hotel(['2027-01','2027-02'],[turno('sara','2027-01-31','N')]);contratto();await dato('05:00','07:30','2027-02-01');p=[await paga('2027-01'),await paga('2027-02')];r=(await chiama('sara','hours_balance',{year:2027})).people[0].months;
ok('a cavallo del mese: paghe e saldo ore le contano a gennaio',p[0].days[30].permesso===2.5&&p[1].days[0].permesso===0&&r[0].expected===Math.round((40*31/7-2.5)*10)/10&&r[1].expected===160,[p[0].days[30],p[1].days[0],r[0],r[1]]);
hotel(['2027-01'],[turno('luca',G,'P')]);r=await chiedi('10:00','12:00');ok('chi in un mese già fatto riposa sempre: non serve chiedere (400)',r.stato===400&&/non sei in turno/.test(r.error),r);
hotel();await dato('13:30','15:30');await chiama('direttore','loan_save',{member_id:'sara',day:G,department_id:'cucina',code:'Q'});ok('in prestito la sera: il permesso del pomeriggio non scala niente',L().hours===0,L());
hotel(['2027-01'],[turno('sara',G,'CO'),turno('sara','2027-01-20')]);T.courses=[{id:'c1',business_id:B,title:'Antincendio',status:'active',mode:'replace',mandatory:true,created_by:'capo'}];T.course_sessions=[{id:'e1',course_id:'c1',business_id:B,days:[G],start_time:'09:00',end_time:'17:00'}];T.course_people=[{course_id:'c1',session_id:'e1',member_id:'sara',business_id:B,status:'confirmed'}];
await dato('15:00','17:00');const prima=L().hours;await chiama('capo','course_cancel',{id:'c1'});ok('corso annullato: le due ore non si scalano più',prima===2&&cella('sara')==='riposo'&&L().hours===0,[prima,L()]);
hotel(['2027-01'],[turno('sara','2027-01-31','P'),turno('sara','2027-02-01')]);const vedi=async()=>(await chiama('sara','leave_preview',{kind:'permesso',from:'2027-01-31',to:'2027-01-31',time_from:'22:00',time_to:'08:00'})).permit;
const chiuso=await vedi();mesi('2027-01','2027-02');ok('tocca anche un mese in bozza: l\'anteprima non lo svela',chiuso===null&&(await vedi())?.shifts.length===2,chiuso);
hotel();await dato('13:30','15:30');r=await chiama('sara','report_absence',{from:G,to:G});ok('chi si ammala legge che il permesso è annullato',/ Permesso annullato\.$/.test(r.message)&&L().status==='cancelled',r);
hotel([]);await dato('13:30','15:30');avvisi();await chiama('capo','cancel_leave',{id:L().id});a=sue();ok('permesso annullato in bozza: l\'avviso non parla del turno',cella('sara')==='M'&&a[0]==='Il permesso gio 14 gen dalle 13:30 alle 15:30 è annullato.',a);
console.log(bad?`\nT101: ${bad} FALLITI`:'\nT101 OK');process.exit(bad?1:0);
