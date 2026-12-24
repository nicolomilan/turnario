// v154: le notifiche nella lingua di chi le riceve. Il server vero con un database finto (server.mjs): gli stessi fatti accadono
// due volte, con tutti in italiano e con tutti in inglese. Si guarda quello che parte davvero: notifica nell'app, avviso sul telefono, email.
import {avvia} from './server.mjs';import {italiano} from './italiano.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};
const {T,chiama,EMAIL,PUSH}=await avvia('2026-12-22T10:00:00Z');
const B='hotel',SALA='sala';
const persona=(id,role,department_id,lang)=>({id,user_id:id,business_id:B,department_id,name:id[0].toUpperCase()+id.slice(1)+' Prova',email:id+'@hotel.test',role,active:true,skills:[],lang,created_at:'2026-01-10T09:00:00+00:00'});
const turno=(code,name,a,z,sort)=>({id:'t'+code,business_id:B,department_id:SALA,code,name,start_time:a,end_time:z,color:'#fff',sort,position:sort});
function hotel(lang){for(const k in T)delete T[k];
  T.businesses=[{id:B,name:'Hotel finto',plan:'illimitato',rules:{minRest:11},created_at:'2026-12-20T00:00:00Z'}];
  T.departments=[{id:SALA,business_id:B,name:'Sala',scheduler_id:'capo',deputy_id:null}];
  T.members=[persona('direttore','manager',null,lang),persona('capo','employee',SALA,lang),persona('sara','employee',SALA,lang),persona('luca','employee',SALA,lang)];
  T.push_subs=T.members.map(m=>({member_id:m.id,endpoint:m.id+'@telefono',keys:{}}));T.app_secrets=[{name:'vapid_public',value:'p'},{name:'vapid_private',value:'q'}];
  T.shift_types=[turno('M','Mattina','07:00:00','15:00:00',1),turno('P','Pomeriggio','15:00:00','23:00:00',2)];
  T.assignments=['2027-01-12','2027-01-19','2027-01-26'].map(day=>({business_id:B,member_id:'sara',day,code:'M',skill:null}));
  T.incidents=[{id:'e1',business_id:B,member_id:'sara',status:'open',title:'TITOLO'}]}
const LINK={it:'\n\nApri Turnario: https://hotel.test/turnario/',en:'\n\nOpen Turnario: https://hotel.test/turnario/'};
// fa un'azione e dice che cosa è partito: app = le notifiche in ordine di persona, telefono e posta allo stesso modo
const fa=async(chi,azione,p)=>{const n=(T.notifications||[]).length;EMAIL.length=PUSH.length=0;const r=await chiama(chi,azione,p);if(r.stato!==200)return{errore:r,app:[],telefono:[],posta:[]};const ord=L=>L.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
  return{_r:r,app:ord((T.notifications||[]).slice(n).map(x=>[x.member_id,x.text])),telefono:ord(PUSH.map(x=>[x.a.split('@')[0],x.testo])),posta:ord(EMAIL.map(x=>[x.a.split('@')[0],x.oggetto,x.testo]))}};
const testoDi=(r,chi)=>(r.app.find(x=>x[0]===chi)||[])[1],id=t=>T[t].at(-1).id;
// [che cosa succede, chi lo fa, azione, dati, chi riceve, notifica in italiano, notifica in inglese, oggetto dell'email in italiano, in inglese]
const FATTI=[
 ['ferie chieste','sara','request_leave',()=>({kind:'ferie',from:'2027-01-11',to:'2027-01-13'}),['capo'],'Sara Prova chiede ferie dal lun 11 gen al mer 13 gen (3 gg).','Sara Prova is asking for holiday from Mon 11 Jan to Wed 13 Jan (3 days).','Turnario: richiesta di ferie da Sara','Turnario: holiday request from Sara'],
 ['ferie rifiutate','capo','decide_leave',()=>({id:id('leaves'),approve:false}),['sara'],'Non approvate: ferie dal lun 11 gen al mer 13 gen.','Not approved: holiday from Mon 11 Jan to Wed 13 Jan.','Turnario: ferie non approvate','Turnario: holiday not approved'],
 ['turni pubblicati','capo','publish_month',()=>({month:'2027-01',department_id:SALA,force:true}),['luca','sara'],'Sono pubblicati i turni di gennaio 2027.','The January 2027 shifts are published.','Turnario: turni di gennaio 2027 pubblicati','Turnario: January 2027 shifts published'],
 ['turno cambiato a mano','capo','set_cell',()=>({member_id:'sara',day:'2027-01-12',code:'P'}),['sara'],'Turno cambiato: mar 12 gen ora sei di Pomeriggio (15:00–23:00).',"Shift changed: on Tue 12 Jan you now work Afternoon (15:00–23:00)."],
 ['turno in bacheca','sara','board_post',()=>({day:'2027-01-19'}),['capo','luca'],'In bacheca: Sara Prova lascia il turno del mar 19 gen (M). Se ti va, prendilo da Il mio mese.',"On the shift board: Sara Prova is giving up the shift on Tue 19 Jan (M). If you'd like it, take it from My month."],
 ['turno preso','luca','board_take',()=>({id:id('board_posts')}),['sara'],'Luca Prova ha preso il tuo turno del mar 19 gen: sei libero/a.',"Luca Prova took your shift on Tue 19 Jan: you're off.",'Turnario: turno del mar 19 gen preso','Turnario: your shift on Tue 19 Jan is taken'],
 ['cambio chiesto a un collega','sara','create_request',()=>({from:'2027-01-26',to:'2027-01-26',to_member:'luca',force:true}),['luca'],'Sara Prova ti chiede un cambio: lavoreresti mar 26 gen (Mattina). In cambio saresti libero/a mar 19 gen. Il primo collega che accetta ottiene il cambio.',"Sara Prova is asking you for a swap: you'd work Tue 26 Jan (Morning). In return you'd be off on Tue 19 Jan. The first colleague to accept gets it.",'Turnario: Sara ti chiede un cambio per mar 26 gen','Turnario: Sara is asking you for a swap on Tue 26 Jan'],
 ['cambio accettato','luca','accept_offer',()=>({offer_id:id('offers')}),['sara'],'Luca ha accettato: mar 26 gen sei libero/a. I turni sono aggiornati.',"Luca accepted: you're off on Tue 26 Jan. The shifts are updated.",'Turnario: mar 26 gen sei libero/a',"Turnario: you're off on Tue 26 Jan"],
 ['meeting','capo','meet_save',()=>({title:'Briefing di sala',day:'2026-12-28',time_from:'15:00',place:'Terrazza',guests:['sara','luca']}),['luca','sara'],'🗓️ Meeting: Briefing di sala, lunedì 28 dicembre alle 15:00 · Terrazza. Apri Turnario per dire se ci sei.',"🗓️ Meeting: Briefing di sala, Monday 28 December at 15:00 · Terrazza. Open Turnario to say if you'll be there."],
 ['meeting: non ci sono','sara','meet_answer',()=>({id:id('meetings'),answer:'no'}),['capo'],'🗓️ Sara Prova non c\'è al meeting "Briefing di sala".','🗓️ Sara Prova can\'t make it to the meeting "Briefing di sala".'],
 ['festivo: chi si propone','capo','poll_create',()=>({department_id:SALA,day:'2026-12-25',need:1,title:'Chi si propone per lavorare a Natale (25 dicembre)?'}),['luca','sara'],'✋ Chi si propone per lavorare a Natale (25 dicembre)? Serve 1 persona: se vuoi lavorare tocca "Mi propongo" in Il mio mese.','✋ Who volunteers to work on Fri 25 Dec? 1 person needed: if you want to work, tap "I volunteer" in My month.','Turnario: Chi si propone per lavorare a Natale (25 dicembre)?','Turnario: Who volunteers to work on Fri 25 Dec?'],
 ['annuncio: il titolo resta come scritto','capo','ann_create',()=>({department_id:SALA,title:'Turni di Natale'}),['luca','sara'],'📢 Turni di Natale — apri Turnario e conferma la lettura.','📢 Turni di Natale — open Turnario and confirm you have read it.'],
 ['la direzione chiede la tua versione','direttore','inc_ask',()=>({id:'e1',text:'Che cosa è successo al check-in?'}),['sara'],'La direzione vorrebbe sentire la tua versione su un episodio. Non è una contestazione: apri Comunicazioni della direzione.','Management would like to hear your side of something that happened. It is not a disciplinary notice: open Messages from management.','Comunicazione della direzione','Message from management']];
for(const lingua of['it','en']){
  // Value: protects=ognuno legge notifiche, avvisi ed email nella lingua scelta, una volta sola, e chi usa l'italiano legge le frasi di prima; fails_when=una
  //   notifica nuova si manda solo in italiano, parte due volte o alla persona sbagliata, l'email resta in un'altra lingua, o si cambia una frase italiana
  //   senza volerlo; why_new=fino alla v153 il server scriveva solo in italiano; seam=database, posta e telefono finti; no_claim=la consegna vera
  console.log(lingua==='it'?'Tutti in italiano: le frasi di prima':'Tutti in inglese');hotel(lingua);
  for(const[nome,chi,azione,dati,a,it,en,ogg,oggEn]of FATTI){let r;try{r=await fa(chi,azione,dati())}catch(e){r={errore:String(e&&e.stack||e)}}
    const testo=lingua==='it'?it:en,oggetto=lingua==='it'?ogg:oggEn,attese=a.map(k=>[k,testo]);
    ok(nome+(oggetto?', con l\'email':''),JSON.stringify([r.app,r.telefono,r.posta])===JSON.stringify([attese,attese,oggetto?a.map(k=>[k,oggetto,testo+LINK[lingua]]):[]]),r)}}
// Value: protects=chi sceglie una delle altre otto lingue riceve gli stessi avvisi, alle stesse persone, tradotti per intero, con i nomi e i titoli scritti
//   dalle persone lasciati com'è; fails_when=una frase nuova del server non è nel dizionario, un nome o un titolo passa dal traduttore, si vedono i segni
//   invisibili delle date, o un avviso si perde; why_new=lingue nuove della v155; seam=database, posta e telefono finti; no_claim=la qualità della traduzione
console.log('Nelle altre otto lingue');
const APRE={de:'Turnario öffnen',fr:'Ouvrir Turnario',es:'Abrir Turnario',pt:'Abrir o Turnario',nl:'Turnario openen',pl:'Otwórz Turnario',el:'Άνοιξε το Turnario',hr:'Otvori Turnario'},SCRITTI=['Briefing di sala','Turni di Natale','Terrazza'];
for(const l of Object.keys(APRE)){hotel(l);const resta=italiano(l,['Sara Prova','Luca Prova','Capo Prova','Direttore Prova','Sala','Turnario','hotel test']),no=[],giorni={de:'12. Jan',fr:'12 jan',es:'12 ene',pt:'12 jan',nl:'12 jan',pl:'12 sty',el:'12 Ιαν',hr:'12. sij'}[l];
  for(const[nome,chi,azione,dati,a,it,,ogg]of FATTI){let r;try{r=await fa(chi,azione,dati())}catch(e){r={errore:String(e&&e.stack||e),app:[],telefono:[],posta:[]}}
    const chiL=L=>JSON.stringify(L.map(x=>x[0])),attesi=JSON.stringify(a);if(r.errore||chiL(r.app)!==attesi||chiL(r.telefono)!==attesi||chiL(r.posta)!==(ogg?attesi:'[]')){no.push([nome,'persone o canali diversi',r]);continue}
    for(const t of[...r.app.map(x=>x[1]),...r.telefono.map(x=>x[1]),...r.posta.flatMap(x=>[x[1],x[2]])]){const nudo=SCRITTI.reduce((s,x)=>s.split(x).join(' '),t),w=resta(nudo.replace(/https?:\S+/g,' '));
      if(w.length||/\u2060|undefined|\{\d/.test(t))no.push([nome,t,w]);if(t===it||(ogg&&t===ogg))no.push([nome,'uguale all\'italiano',t]);for(const x of SCRITTI)if((it+(ogg||'')).includes(x)&&!t.includes(x)&&r.app.some(y=>y[1]===t))no.push([nome,'titolo cambiato',t])}
    for(const n of['Sara Prova','Luca Prova'])if(it.startsWith(n)&&!r.app.every(x=>x[1].includes(n)))no.push([nome,'nome cambiato',r.app[0][1]]);
    if(r.posta.some(x=>!x[2].endsWith('\n\n'+APRE[l]+': https://hotel.test/turnario/')))no.push([nome,'collegamento',r.posta[0][2]]);
    if(nome==='turno cambiato a mano'&&!r.app[0][1].toLowerCase().includes(giorni.toLowerCase()))no.push([nome,'data',r.app[0][1]])}
  ok(l+': '+FATTI.length+' fatti, stessi destinatari, niente italiano',!no.length,no.slice(0,5))}
// Value: protects=chi usa l'inglese e perde la password riceve un'email che capisce; fails_when=il testo torna solo in italiano; why_new=era rimasta in italiano;
//   seam=posta finta; no_claim=la consegna vera dell'email
console.log('Nuova password');
for(const[lingua,ogg,testo]of[['it','Nuova password Turnario','La tua nuova password temporanea è: '],['en','Your new Turnario password','Your new temporary password is: ']]){hotel(lingua);
  const r=await fa('direttore','reset_password',{member_id:'sara'});ok('email '+(lingua==='it'?'in italiano':'in inglese'),JSON.stringify(r.posta)===JSON.stringify([['sara',ogg,testo+(r._r||{}).password+LINK[lingua]]])&&!r.app.length,r.errore||r.posta.map(x=>x[1]))}
// Value: protects=chi viene aggiunto riceve il benvenuto nella lingua di chi lo aggiunge, parte con quella lingua e legge la stessa password mostrata a chi lo
//   ha aggiunto; fails_when=l'email torna solo in italiano, la password cambia passando dal traduttore, o in un hotel tedesco chi arriva trova tutto in italiano;
//   why_new=fino alla v154 l'email era sempre in italiano; seam=posta e accessi finti; no_claim=la consegna vera dell'email
console.log('Persona nuova');
{const TESTI={it:['Il tuo account Turnario',p=>`Ciao Marta,\nDirettore Prova ti ha aggiunto su Turnario.\n\nEmail: marta@hotel.test\nPassword temporanea: ${p}\n\nAl primo accesso cambiala dal tuo profilo.`+LINK.it],
  en:['Your Turnario account',p=>`Hi Marta,\nDirettore Prova has added you to Turnario.\n\nEmail: marta@hotel.test\nTemporary password: ${p}\n\nPlease change it from your profile the first time you sign in.`+LINK.en]},no=[];
 for(const l of['it','en',...Object.keys(APRE)]){hotel(l);const r=await fa('direttore','add_member',{name:'Marta Prova',email:'marta@hotel.test',department_id:SALA,role:'employee'}),p=(r._r||{}).password,m=r.posta[0]||[],nuova=T.members.at(-1);
  if(r.errore||r.posta.length!==1||!p){no.push([l,r]);continue}if((nuova.lang||'it')!==l)no.push([l,'lingua della persona nuova',nuova.lang]);
  if(TESTI[l]){if(m[1]!==TESTI[l][0]||m[2]!==TESTI[l][1](p))no.push([l,m])}
  else{const w=italiano(l,['Marta','Marta Prova','Direttore Prova','Turnario','hotel test'])((m[1]+' '+m[2]).split(p).join(' ').replace(/https?:\S+|\S+@\S+/g,' '));if(w.length||!m[2].includes(': '+p+'\n')||!m[2].includes('marta@hotel.test')||!m[2].endsWith('\n\n'+APRE[l]+': https://hotel.test/turnario/'))no.push([l,w,m])}}
 ok('l\'email di benvenuto, la password e la lingua di partenza in tutte e dieci le lingue',!no.length,no.slice(0,3))}
// Value: protects=di notte gli avvisi non urgenti aspettano, quelli urgenti arrivano, uguale nelle due lingue; fails_when=l'urgenza si calcola dal testo inglese
//   o le opzioni di chi manda si perdono; why_new=la notifica ha due testi e l'urgenza si legge da quello italiano; seam=telefono finto; no_claim=gli orari di ognuno
console.log('Non disturbare');
for(const lingua of['it','en']){hotel(lingua);T.notify_prefs=T.members.map(m=>({member_id:m.id,quiet_on:true,quiet_from:'08:00',quiet_to:'20:00',quiet_days:[],urgent_ok:true,held:0}));
  await fa('capo','publish_month',{month:'2026-12',department_id:SALA,force:true});T.assignments.push({business_id:B,member_id:'sara',day:'2026-12-23',code:'M',skill:null},{business_id:B,member_id:'sara',day:'2026-12-30',code:'M',skill:null});
  const domani=await fa('capo','set_cell',{member_id:'sara',day:'2026-12-23',code:'P'}),lontano=await fa('capo','set_cell',{member_id:'sara',day:'2026-12-30',code:'P'});
  ok(lingua+': il turno di domani suona, quello fra una settimana aspetta nell\'app',domani.app.length===1&&domani.telefono.length===1&&lontano.app.length===1&&!lontano.telefono.length,[domani,lontano]);
  const ferie=await fa('luca','request_leave',{kind:'ferie',from:'2026-12-23',to:'2026-12-23'});ok(lingua+': una richiesta di ferie aspetta anche se è per domani',ferie.app.length===1&&ferie.app[0][0]==='capo'&&!ferie.telefono.length,ferie)}
// Value: protects=i turni proposti dall'app arrivano in inglese anche nelle notifiche, con la stessa parola della pagina; fails_when=un nome si aggiunge alla pagina e
//   non al server; why_new=nelle notifiche inglesi si leggeva "you now work Giornata"; seam=database finto; no_claim=i turni inventati dall'hotel, che restano com'è
console.log('Nomi dei turni');
{hotel('en');const N={Mattina:'Morning',Pomeriggio:'Afternoon',Notte:'Night',Sera:'Evening',Spezzato:'Split',Giornata:'Day',Giorno:'Day',Centrale:'Midday',Pranzo:'Lunch',Cena:'Dinner',Colazione:'Breakfast',Colazioni:'Breakfast',Apertura:'Opening',Early:'Early'},no=[];let k=0;await fa('capo','publish_month',{month:'2027-01',department_id:SALA,force:true});
 for(const[nome,en]of Object.entries(N)){const code='MP'[++k%2];T.shift_types.find(s=>s.code===code).name=nome;const r=await fa('capo','set_cell',{member_id:'sara',day:'2027-01-12',code});if(!String(testoDi(r,'sara')).startsWith(`Shift changed: on Tue 12 Jan you now work ${en} (`))no.push([nome,r])}
 ok('ogni turno proposto dall\'app ha il nome inglese, quelli dell\'hotel restano com\'è',!no.length,no.slice(0,4))}
// Value: protects=dalla v155 anche la direzione ha le pagine e gli avvisi nella lingua scelta nel profilo; fails_when=si torna a scrivere in italiano a chi è
//   direttore, o chi non ha scelto una lingua smette di leggere in italiano; why_new=fino alla v154 la direzione leggeva solo in italiano; seam=database finto
console.log('Direzione');
{hotel('en');const r=await fa('capo','request_leave',{kind:'ferie',from:'2027-02-01',to:'2027-02-01'}),t='Capo Prova is asking for holiday from Mon 1 Feb to Mon 1 Feb (1 day).';
 ok('il direttore con la lingua inglese riceve la richiesta in inglese, come le sue pagine',JSON.stringify([r.app,r.posta])===JSON.stringify([[['direttore',t]],[['direttore','Turnario: holiday request from Capo',t+LINK.en]]]),r);
 T.members.find(m=>m.id==='luca').lang=null;const m=await fa('capo','meet_save',{title:'Briefing',day:'2026-12-29',guests:['sara','luca']});
 ok('nello stesso reparto ognuno nella sua lingua; senza una scelta, in italiano',/^🗓️ Meeting: Briefing, Tuesday 29 December\. Open/.test(testoDi(m,'sara'))&&/^🗓️ Meeting: Briefing, martedì 29 dicembre\. Apri/.test(testoDi(m,'luca')),m)}
console.log(bad?`NOTIFICHE: ${bad} PROBLEMI`:'NOTIFICHE: TUTTO OK');process.exit(bad?1:0);
