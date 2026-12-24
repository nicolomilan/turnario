// v160: un permesso di poche ore dall'inizio alla fine, con la pagina vera attaccata al server vero (database finto in memoria).
// Value: protects=chi lavora chiede poche ore su un turno già mandato, il responsabile sceglie se si rientra, il turno di quel giorno cambia orario per tutti,
//   e prima di generare si può scegliere tra turno più corto e giorno libero; fails_when=pagina e server non si capiscono più su un campo (time_from, back, mode, permit) o
//   una scelta si perde per strada; why_new=t94-t96 provano il server da solo, t76 la pagina con risposte scritte a mano; seam=server.mjs + pagina in JSDOM;
//   no_claim=l'aspetto si guarda nelle foto, la notifica sul telefono non parte davvero
import {avvia} from './server.mjs';import {boot} from './h.mjs';import {italiano} from './italiano.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};
const wait=ms=>new Promise(r=>setTimeout(r,ms)),fino=async(f,ms=8000)=>{for(let t=0;t<ms;t+=50){if(f())return true;await wait(50)}return false};
const srv=await avvia('2027-01-07T10:00:00Z'),{T}=srv,B='hotel',SALA='sala',G='2027-01-14',ORA='2027-01-07T11:00:00';
const persona=(id,role,department_id,o={})=>({id,user_id:id,business_id:B,department_id,name:id[0].toUpperCase()+id.slice(1)+' Prova',email:'',role,active:true,skills:[],created_at:'2026-01-10T09:00:00+00:00',...o});
const S=(code,name,a,z,need,position)=>({id:'s'+code,business_id:B,department_id:SALA,code,name,start_time:a,end_time:z,start2:null,end2:null,break_min:30,need,position,is_course:false,color:'#D97706'});
const turno=(member_id,day,code='M')=>({business_id:B,member_id,day,code,skill:null,custom_start:null,custom_end:null,custom_start2:null,custom_end2:null,custom_break:null});
T.businesses=[{id:B,name:'Hotel finto',plan:'completo',rules:{minRest:11,maxConsec:5,maxConsecEx:6,restPerWeek:2,restAfterNight:2,sendTo:2,privacy:{referente:'direttore',accepted:{version:'2026-12-12',by:'direttore',name:'Direttore Prova',at:'2027-01-06'}}},created_at:'2027-01-06T00:00:00Z'}];
T.departments=[{id:SALA,business_id:B,name:'Sala',position:0,scheduler_id:'capo',deputy_id:null}];
T.members=[persona('direttore','manager',null),...['capo','sara','luca','pia'].map(x=>persona(x,'employee',SALA))];
T.shift_types=[S('M','Mattina','07:00','15:30',1,0),S('P','Pomeriggio','15:00','23:30',1,1),S('N','Notte','00:00','08:00',0,2)];
T.months=[{business_id:B,month:'2027-01-01'}];T.assignments=[turno('sara',G),turno('sara','2027-01-15','P'),turno('luca',G,'P'),turno('luca','2027-01-20','N')];T.contracts=[];
T.publications=[{business_id:B,department_id:SALA,month:'2027-01-01',published_at:'2026-12-28T09:00:00Z'}];
const pag=async(chi,lang)=>{if(lang)T.members.find(m=>m.id===chi).lang=lang;const P=await boot({srv,chi,now:ORA});await wait(500);const w=P.w,d=w.document,pulito=e=>((e||{}).textContent||'').replace(/[\s\u2060]+/g,' ').trim();
  return{...P,d,box:()=>pulito(d.querySelector('#modal .box')),main:()=>pulito(d.querySelector('#app main')),giorno:n=>pulito([...d.querySelectorAll('#app .day')].find(x=>x.querySelector('.dd b')&&x.querySelector('.dd b').textContent===String(n))),
    vai:async t=>{w.eval(`closeModal();ui.tab='${t}';render()`);await wait(250)},metti:async(id,v)=>{const i=d.getElementById(id);i.value=v;i.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(200)},avviso:()=>pulito(d.querySelector('#toast,.toast'))}};

console.log('Chi lavora chiede il permesso su un turno già mandato');
const sara=await pag('sara');await sara.vai('mese');
ok('"Permesso" è accanto al turno',/Mattina07:00–15:30.*Permesso/.test(sara.giorno(14)),sara.giorno(14));
await sara.click('permask','13');ok('la finestra parla di quel turno',/Gio 14 gen · Mattina 07:00–15:30/.test(sara.box()),sara.box());
await sara.metti('pq-a','09:00');ok('arrivo alle 9: si legge subito come diventa il turno',/il tuo turno diventa 09:00–15:30\. ?Ore di permesso: 2\./.test(sara.box()),sara.box());
await sara.click('permhow','out');await wait(150);await sara.metti('pq-a','11:00');await sara.metti('pq-b','13:00');
ok('esco e torno: due pezzi di turno, e si dice chi decide se rientro',/diventa 07:00–11:00, 13:00–15:30\./.test(sara.box())&&/Se poi rientri lo decide il responsabile/.test(sara.box()),sara.box());
sara.d.getElementById('pq-n').value='visita';await sara.click('permsend');await fino(()=>!sara.box());
const l=T.leaves[0];ok('la richiesta parte con le ore giuste, e il turno non cambia ancora',T.leaves.length===1&&l.kind==='permesso'&&l.time_from==='11:00'&&l.time_to==='13:00'&&l.back===true&&l.hours===2&&l.status==='pending'&&!T.assignments[0].custom_start,l);
ok('nel mese si vede che è in attesa',/Permesso 11:00–13:00 · in attesa/.test(sara.giorno(14))&&!sara.d.querySelector('#app [data-act="permask"][data-v="13"]'),sara.giorno(14));
ok('l\'avviso va solo al capo reparto, non alla direzione',(T.notifications||[]).length>0&&T.notifications.every(n=>n.member_id==='capo'),T.notifications);

console.log('Il capo reparto decide');
const capo=await pag('capo');await capo.vai('richieste');await fino(()=>capo.d.querySelector('[data-act="permok"]'));
ok('la trova in Richieste, con il turno prima e dopo',/Sara Prova.*11:00–13:00.*Mattina 07:00–15:30 → 07:00–11:00, 13:00–15:30/.test(capo.main()),capo.main().slice(0,500));
await capo.click('permok');const scelte=()=>[...capo.d.querySelectorAll('#modal input[name=pm]')].map(x=>x.value+(x.checked?'*':''));
ok('tre strade: rientra, non rientra, giorno libero; nessuna già scelta',scelte().join()==='short|1,short|0,off|',scelte());
await capo.click('permgo');ok('senza scelta non parte niente',!!capo.box()&&T.leaves[0].status==='pending',T.leaves[0]);
capo.d.querySelector('#modal input[value="short|0"]').checked=true;await capo.click('permgo');await fino(()=>T.leaves[0].status==='approved');await fino(()=>!capo.box());
ok('"non rientra": il turno finisce alle 11 e si contano solo le ore chieste',T.assignments[0].custom_start==='07:00'&&T.assignments[0].custom_end==='11:00'&&!T.assignments[0].custom_start2&&T.leaves[0].back===false&&T.leaves[0].hours===2,[T.assignments[0],T.leaves[0]]);
await capo.vai('turni');ok('sotto la griglia è scritto perché l\'orario è diverso',/Sara Prova: 07:00–11:00 \(turno Mattina 07:00–15:30\) ?Permesso 11:00–13:00/.test(capo.main()),capo.main().slice(-600));
const sara2=await pag('sara');await sara2.vai('mese');ok('Sara vede il suo nuovo orario',/Mattina07:00–11:00/.test(sara2.giorno(14))&&/Permesso/.test(sara2.giorno(14)),sara2.giorno(14));
await capo.click('permdel');await capo.click('mok');await fino(()=>T.leaves[0].status==='cancelled');
ok('annullato dal capo: il turno torna intero',!T.assignments[0].custom_start&&!T.assignments[0].custom_end&&T.assignments[0].code==='M',T.assignments[0]);

console.log('Un orario diverso su un turno già accorciato');
const vivo=()=>T.leaves.find(x=>x.date_from===G&&x.status!=='cancelled'),cella=()=>T.assignments.find(x=>x.member_id==='sara'&&x.day===G),ore=()=>{const c=cella();return[c.custom_start,c.custom_end,c.custom_start2,c.custom_end2].join()};
await srv.chiama('sara','request_leave',{kind:'permesso',from:G,to:G,time_from:'11:00',time_to:'13:00'});await srv.chiama('capo','decide_leave',{id:vivo().id,approve:true,mode:'short',back:true});
const apri=async()=>{await capo.click('cell','sara|13');await capo.click('cellhrs','sara|13')};await capo.w.eval('loadAll()');await capo.vai('turni');await apri();const campi=()=>['ch-s','ch-e'].map(i=>(capo.d.getElementById(i)||{}).value).join('–');
ok('la finestra parte dall\'orario intero, non dal primo pezzo, e ricorda il permesso',campi()==='07:00–15:30'&&/Permesso 11:00–13:00/.test(capo.box()),[campi(),capo.box()]);
await capo.click('cellhours','sara|'+G);await wait(300);ok('salvare senza cambiare niente lascia tutto com\'era',ore()==='07:00,11:00,13:00,15:30'&&vivo().hours===2,[ore(),vivo()]);
await apri();await capo.metti('ch-s','08:00');await capo.click('cellhours','sara|'+G);await wait(300);
ok('entra alle 8: cambia solo l\'inizio, il permesso resta',ore()==='08:00,11:00,13:00,15:30'&&vivo().hours===2,[ore(),vivo()]);

console.log('Un turno che comincia a mezzanotte');
const notte=await pag('luca');await notte.vai('mese');await notte.click('permask','19');await notte.metti('pq-a','02:00');
ok('"Entro più tardi" funziona anche se il turno comincia alle 00:00',/il tuo turno diventa 02:00–08:00\. ?Ore di permesso: 2\./.test(notte.box()),notte.box());

console.log('Una notte che, con il permesso, comincia dopo mezzanotte');
T.shift_types.push(S('T','Tarda','23:00','07:30',0,3));T.assignments.push(turno('pia','2027-01-27','T'),turno('pia','2027-01-28','T'));
const pia=await pag('pia');await pia.vai('mese');await pia.click('permask','26');await pia.metti('pq-a','01:30');
ok('chi chiede legge la data del giorno dopo',/il tuo turno diventa Gio 28 gen 01:30–07:30\. ?Ore di permesso: 2,5\./.test(pia.box()),pia.box());
await pia.click('permsend');await fino(()=>!pia.box());await srv.chiama('pia','request_leave',{kind:'permesso',from:'2027-01-29',to:'2027-01-29',time_from:'05:00',time_to:'07:30'});
const c3=await pag('capo');await c3.vai('richieste');await fino(()=>c3.d.querySelector('[data-act="permok"]'));
ok('chi decide anche',/Tarda 23:00–07:30 → Gio 28 gen 01:30–07:30/.test(c3.main()),c3.main().slice(0,700));
const alba=T.leaves.find(x=>x.member_id==='pia'&&x.date_from==='2027-01-29');await c3.click('permok',alba.id);
ok('permesso all\'alba: "Giorno libero" dice che toglie anche la notte prima',/Si toglie anche il turno di Gio 28 gen\./.test(c3.box()),c3.box());
await c3.click('permx');const tarda=T.leaves.find(x=>x.member_id==='pia'&&x.date_from==='2027-01-27');await srv.chiama('capo','decide_leave',{id:tarda.id,approve:true,mode:'short'});await srv.chiama('capo','decide_leave',{id:alba.id,approve:false});
await pia.w.eval('loadAll()');await pia.vai('mese');ok('nel suo mese la notte ha la data giusta',/TardaGio 28 gen 01:30–07:30|Tarda ?Gio 28 gen 01:30–07:30/.test(pia.giorno(27)),pia.giorno(27));

console.log('Prima di generare i turni del mese dopo');
T.leaves.push({id:'feb',business_id:B,member_id:'sara',kind:'permesso',date_from:'2027-02-10',date_to:'2027-02-10',time_from:'06:00',time_to:'23:45',days:0,hours:2,status:'approved',back:true,mode:null,cut:null,note:null,created_at:'2027-01-06T10:00:00Z'});
T.leaves.push({...T.leaves.at(-1),id:'mio',member_id:'capo',date_from:'2027-02-11',date_to:'2027-02-11',time_from:'10:00',time_to:'12:00',mode:'short'},{...T.leaves.at(-1),id:'mio2',member_id:'capo',date_from:'2027-02-12',date_to:'2027-02-12',time_from:'10:00',time_to:'12:00',status:'pending'});
const c2=await pag('capo');c2.w.eval("ui.month='2027-02'");await c2.w.eval('loadAll()');await c2.vai('turni');
await c2.click(c2.d.querySelector('[data-act="genfull"]')?'genfull':'generate');await fino(()=>/Prima di calcolare/.test(c2.box()));
ok('la scheda "Prima di calcolare" elenca il permesso con le due strade',/Permessi di poche ore/.test(c2.box())&&/Sara Prova · Mer 10 feb, 06:00–23:45/.test(c2.box())&&!!c2.d.querySelector('[data-act="pcset"][data-v="0|short"].on')&&!!c2.d.querySelector('[data-act="pcset"][data-v="0|off"]'),c2.box());
ok('il capo vede il proprio permesso, ma non può deciderlo da solo',/Capo Prova · Gio 11 feb, 10:00–12:00/.test(c2.box())&&/Capo Prova · Ven 12 feb, 10:00–12:00 ?In attesa ?Decide un altro responsabile/.test(c2.box())&&!c2.d.querySelector('[data-act="pcset"][data-v^="1|"],[data-act="pcset"][data-v^="2|"],[data-act="pcok"],[data-act="pcno"]'),c2.box());
await c2.click('pcset','0|off');await fino(()=>T.leaves.find(x=>x.id==='feb').mode==='off');await fino(()=>c2.d.querySelector('[data-act="pcset"][data-v="0|off"].on'));
ok('"Giorno libero" si salva subito',T.leaves.find(x=>x.id==='feb').mode==='off'&&!!c2.d.querySelector('[data-act="pcset"][data-v="0|off"].on'),T.leaves.find(x=>x.id==='feb'));
await c2.click('pcgo');await fino(()=>c2.d.querySelector('.vcard'),20000);
ok('i turni si calcolano e ogni versione dice che quel giorno è libero',c2.d.querySelectorAll('.vcard').length>=2&&[...c2.d.querySelectorAll('.vcard')].every(v=>/Sara · Mer 10 feb: ?giorno libero/.test(v.textContent.replace(/[\s\u2060]+/g,' '))),[...c2.d.querySelectorAll('.vcard')].map(v=>v.textContent.replace(/\s+/g,' ').slice(-160)));

console.log('In un\'altra lingua');
const luca=await pag('luca','de');await luca.vai('mese');await fino(()=>/Frei|Urlaub/.test(luca.main()));const resto=italiano('de',['Sala','Luca Prova','Sara Prova','Capo Prova','Pia Prova','Mattina','Pomeriggio','Hotel finto']);
await luca.click('permask','13');await luca.click('permhow','out');await wait(250);ok('tedesco: nella finestra non resta italiano',luca.box().length>80&&!resto(luca.box()).length,[resto(luca.box()),luca.box()]);
ok('nessun errore nelle pagine',![sara,capo,sara2,notte,pia,c3,c2,luca].some(p=>p.errs.length),[sara,capo,sara2,notte,pia,c3,c2,luca].map(p=>p.errs));
console.log(bad?`\nT99: ${bad} ERRORI`:'\nT99: TUTTO OK');process.exit(bad?1:0);
