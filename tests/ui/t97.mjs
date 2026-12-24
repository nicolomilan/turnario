// v160: il calendario del telefono (supabase/functions/calendar) nella lingua di chi lo ha collegato, con il server vero e un database finto.
// Value: chi legge Turnario in tedesco o in greco non trova più titoli in italiano nel calendario; un permesso di poche ore accorcia
// l'evento del turno e non diventa una giornata di assenza; i mesi in bozza restano fuori.
import {avvia} from './server.mjs';import {italiano,LINGUE} from './italiano.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};
const {T,scarica}=await avvia('2027-01-07T10:00:00Z','calendar/index.ts');
const B='hotel',SALA='sala',t=(x='a')=>x.repeat(64),V={custom_start:null,custom_end:null,custom_start2:null,custom_end2:null};
const S=(code,name,a,z,o={})=>({id:'s'+code,business_id:B,department_id:SALA,code,name,start_time:a,end_time:z,start2:null,end2:null,break_min:30,is_course:false,...o});
const turno=(member_id,day,code,o={})=>({business_id:B,member_id,day,code,...V,...o});
function hotel(lang,reminder='1h'){for(const k in T)delete T[k];
  T.businesses=[{id:B,name:'Zeta & Figli'}];T.departments=[{id:SALA,business_id:B,name:'Reparto Uno',scheduler_id:'capo',position:0}];
  T.members=[{id:'sara',business_id:B,department_id:SALA,name:'Sara Xyz',active:true,role:'employee',lang},{id:'capo',business_id:B,department_id:SALA,name:'Capo Xyz',active:true,role:'employee',lang}];
  T.shift_types=[S('M','Mattina','07:00','15:30'),S('P','Pomeriggio','15:00','23:30'),S('N','Notte','23:00','07:30'),S('C','Centrale','10:00','18:00'),S('SP','Spezzato','10:00','14:00',{start2:'18:00',end2:'22:00'}),S('X','HACCP','09:00','13:00',{is_course:true})];
  T.publications=[{business_id:B,department_id:SALA,month:'2027-01-01'}];T.calendar_tokens=[{member_id:'sara',token:t('a'),reminder},{member_id:'capo',token:t('b'),reminder}];
  T.assignments=[turno('sara','2027-01-11','M'),turno('sara','2027-01-12','SP'),turno('sara','2027-01-13','R'),turno('sara','2027-01-14','M',{custom_start:'07:00',custom_end:'11:00',custom_start2:'13:00',custom_end2:'15:30'}),turno('sara','2027-01-15','N'),turno('sara','2027-01-16','X'),turno('sara','2027-02-03','P'),
    turno('capo','2027-01-14','M'),turno('capo','2027-01-20','C'),turno('capo','2027-02-03','M'),turno('sara','2027-01-20','C',{custom_start:'20:00',custom_end:'23:30',custom_start2:'01:00',custom_end2:'03:00'})];
  T.leaves=[{id:'f',member_id:'sara',kind:'ferie',status:'approved',date_from:'2027-01-25',date_to:'2027-01-27',time_from:null},{id:'p',member_id:'sara',kind:'permesso',status:'approved',date_from:'2027-01-14',date_to:'2027-01-14',time_from:'11:00',time_to:'13:00'}];
  T.course_people=[{member_id:'sara',course_id:'k',session_id:'q',status:'confirmed'}];T.courses=[{id:'k',title:'Wxy',mode:'outside',mandatory:true,status:'active',location_type:'other_site'}];T.course_sessions=[{id:'q',days:['2027-01-18'],start_time:'16:00',end_time:'18:00'}]}
const eventi=x=>x.replace(/\r\n /g,'').split('BEGIN:VEVENT').slice(1).map(e=>Object.fromEntries(e.split('BEGIN:VALARM')[0].trim().split('\r\n').map(r=>{const i=r.indexOf(':');return[r.slice(0,i).split(';')[0],r.slice(i+1)]}).concat([['ALLARME',(/BEGIN:VALARM[\s\S]*?DESCRIPTION:([^\r]*)/.exec(e)||[])[1]]])));
const del=(E,d)=>E.filter(e=>e.DTSTART.startsWith(d));

console.log('In italiano, come prima');
hotel(null);let r=await scarica('?t='+t('a')),E=eventi(r.testo);
ok('titoli, orari e promemoria',r.stato===200&&/X-WR-CALNAME:Turni · Zeta & Figli/.test(r.testo)&&del(E,'20270111')[0].SUMMARY==='Mattina (M)'&&del(E,'20270111')[0].DTEND==='20270111T153000'&&del(E,'20270111')[0].ALLARME==="Tra un'ora: Mattina",del(E,'20270111'));
ok('turno spezzato: due eventi',del(E,'20270112').map(e=>e.SUMMARY).join()==='Spezzato (SP) · 1ª parte,Spezzato (SP) · 2ª parte',del(E,'20270112'));
ok('riposo, corso e ferie',del(E,'20270113')[0].SUMMARY==='Riposo'&&del(E,'20270116')[0].SUMMARY==='Corso (X)'&&del(E,'20270118')[0].SUMMARY==='Corso: Wxy'&&del(E,'20270118')[0].LOCATION==='Altra sede'&&del(E,'20270125')[0].SUMMARY==='Ferie',E.map(e=>e.SUMMARY));
ok('la notte finisce il giorno dopo',del(E,'20270115')[0].DTEND==='20270116T073000',del(E,'20270115'));
let g=del(E,'20270114');ok('permesso di due ore: due pezzi di turno, nessuna giornata di permesso',g.length===2&&g[0].DTSTART+g[0].DTEND+g[1].DTSTART+g[1].DTEND==='20270114T07000020270114T11000020270114T13000020270114T153000'&&!E.some(e=>/Permesso/.test(e.SUMMARY)),g);
g=E.filter(e=>e.UID.startsWith('sara-2027-01-20'));ok('il secondo pezzo dopo mezzanotte sta nel giorno dopo',g.length===2&&g[0].DTEND==='20270120T233000'&&g[1].DTSTART==='20270121T010000'&&g[1].DTEND==='20270121T030000',g);
ok('febbraio è in bozza: non c\'è',!del(E,'202702').length,del(E,'202702'));
hotel(null,'evening');r=await scarica('?t='+t('a'));E=eventi(r.testo);ok('promemoria la sera prima, alle 20',del(E,'20270111')[0].ALLARME==='Domani: Mattina alle 07:00'&&/TRIGGER:-PT660M/.test(r.testo),del(E,'20270111'));
r=await scarica('?team=1&t='+t('b'));E=eventi(r.testo);
ok('calendario del team: chi ha l\'orario accorciato si vede',del(E,'20270114')[0].SUMMARY==='Reparto Uno · M: Capo, Sara (07:00–11:00\\, 13:00–15:30)'.replace('Capo,','Capo\\,'),del(E,'20270114'));
ok('una persona sola non è "1 persone", la bozza è segnata',del(E,'20270111')[0].DESCRIPTION==='Mattina 07:00–15:30 · 1 persona'&&/\(bozza\)$/.test(del(E,'20270203')[0].SUMMARY),[del(E,'20270111'),del(E,'20270203')]);

console.log('Nelle altre nove lingue');
const attesi={en:['Shifts · Zeta','Morning (M)','Day off','Holiday','Tomorrow: Morning at 07:00'],de:['Dienstplan · Zeta','Früh (M)','Frei','Urlaub','Morgen: Früh um 07:00'],fr:['Planning · Zeta','Matin (M)','Repos','Congés','Demain : Matin à 07:00'],es:['Turnos · Zeta','Mañana (M)','Descanso','Vacaciones','Mañana trabajas: Mañana a las 07:00'],pt:['Turnos · Zeta','Manhã (M)','Folga','Férias','Amanhã: Manhã às 07:00'],nl:['Rooster · Zeta','Ochtend (M)','Vrij','Vakantie','Morgen: Ochtend om 07:00'],pl:['Grafiki · Zeta','Rano (M)','Wolne','Urlop','Jutro: Rano o 07:00'],el:['Βάρδιες · Zeta','Πρωί (M)','Ρεπό','Κανονική άδεια','Αύριο: Πρωί στις 07:00'],hr:['Smjene · Zeta','Jutro (M)','Slobodan dan','Godišnji','Sutra: Jutro u 07:00']};
for(const l of LINGUE){hotel(l,'evening');const a=await scarica('?t='+t('a')),b=await scarica('?team=1&t='+t('b')),x=eventi(a.testo),y=eventi(b.testo),[nome,mattina,riposo,ferie,domani]=attesi[l];
  const testi=[...x,...y].flatMap(e=>[e.SUMMARY,e.DESCRIPTION,e.LOCATION,e.ALLARME]).filter(Boolean).concat(/X-WR-CALNAME:.*/.exec(a.testo)[0].slice(13),/X-WR-CALNAME:.*/.exec(b.testo)[0].slice(13)),it=italiano(l,['Zeta Figli Sara Xyz Capo Reparto Uno Wxy HACCP']),resti=[...new Set(testi.flatMap(it))];
  ok(l+': '+[nome,mattina,riposo,ferie,domani].join(' | '),a.testo.includes('X-WR-CALNAME:'+nome)&&del(x,'20270111')[0].SUMMARY===mattina&&del(x,'20270113')[0].SUMMARY===riposo&&del(x,'20270125')[0].SUMMARY===ferie&&del(x,'20270111')[0].ALLARME===domani,[del(x,'20270111'),del(x,'20270113'),del(x,'20270125')]);
  ok(l+': niente italiano rimasto, nomi e titolo del corso com\'erano',!resti.length&&testi.some(z=>z.includes('Wxy'))&&testi.some(z=>z.includes('Capo\\, Sara')),resti)}
ok('un link inventato non apre niente',(await scarica('?t='+t('c'))).stato===404);
console.log(bad?`\nT97: ${bad} FALLITI`:'\nT97 OK');process.exit(bad?1:0);
