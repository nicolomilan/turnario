// v155: il motivo di un'assenza (ferie, permesso, malattia) lo vedono la persona, chi fa i turni del suo team e la direzione. I colleghi leggono solo "Assente".
import fs from 'node:fs';import {avvia} from './server.mjs';import {boot} from './h.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const MOTIVO=/malatt|sick|\bferie\b|permesso|visita dal medico/i;

console.log('Pagina');
// Value: protects=la salute di una persona non si legge in casa d'altri; fails_when=una pagina mostra a un collega il motivo o la nota, sia quando il database li
//   nasconde (arriva solo l'elenco dei giorni) sia quando li manda ancora; why_new=prima li vedevano tutti; seam=finto server; no_claim=la regola del database vero
const GIORNI={date_from:'2026-12-19',date_to:'2026-12-21'},MALATO={id:'lv1',business_id:'b1',member_id:'m4',kind:'malattia',note:'visita dal medico',days:0,status:'approved',created_at:'2026-12-19T07:00:00Z',...GIORNI};
for(const[nome,role,tutto,vede]of[['dipendente, il database nasconde il motivo','emp',false,false],['dipendente, il database manda ancora tutto','emp',true,false],['capo reparto','fom',true,true],['direzione','manager',true,true]]){
 globalThis.ABS=[{id:'lv1',member_id:'m4',...GIORNI}];const {w,errs,T}=await boot({role,published:true}),d=w.document;await wait(200);
 T.leaves.length=0;if(tutto)T.leaves.push(structuredClone(MALATO));T.assignments.splice(0,T.assignments.length,...T.assignments.filter(a=>!(a.member_id==='m4'&&a.day>='2026-12-19'&&a.day<='2026-12-21')));
 w.eval("ui.month='2026-12';loadAll().then(()=>render())");await wait(250);const l=JSON.parse(w.eval("JSON.stringify(leaveOn('m4','2026-12-20')||null)"));
 ok(nome+': '+(vede?'motivo e nota ci sono':'l\'assenza c\'è, motivo e nota no'),l&&(vede?l.kind==='malattia'&&!!l.note:l.kind==='assente'&&!l.note),l);
 w.eval("closeModal();ui.tab='oggi';render()");await wait(150);const p=[...d.querySelectorAll('#app main p')].map(e=>e.textContent).find(x=>/^Assenti:/.test(x))||'';
 ok(nome+': In turno oggi dice "'+p+'"',/Persona 4/.test(p)&&/malattia/.test(p)===vede,p);
 w.eval("ui.tab='"+(role==='emp'?'reparto':'turni')+"';render()");await wait(150);const lv=[...d.querySelectorAll('#app em.lv')].map(e=>e.textContent);
 ok(nome+': nelle caselle la sigla è '+(vede?'Ma':'As'),lv.length>=3&&lv.every(x=>x===(vede?'Ma':'As')),lv);
 if(role==='emp'){w.eval("ui.tab='richiedi';ui.draft={from:19,to:19,note:'',k:2};render()");await wait(120);const o=[...d.querySelectorAll('#f-dir option')].map(e=>e.textContent).find(x=>/Persona 4/.test(x));
  if(o!==undefined)ok(nome+': chiedendo un cambio legge "'+o+'"',/assente/.test(o)&&!MOTIVO.test(o),o);
  ok(nome+': il motivo non è nella pagina',!/malatt|medico/i.test(JSON.stringify(JSON.parse(w.eval('JSON.stringify(D.leaves)')))));}
 // il commento a una modifica finisce nello Storico calendario, che legge tutto il team: né i motivi pronti né l'esempio parlano di salute
 if(vede){w.eval("closeModal();clearTimeout(CNQ);askChangeNote('m4','2026-12-20')");await wait(480);const M=d.getElementById('modal'),pronti=[...M.querySelectorAll('[data-act="cnpick"]')].map(e=>e.textContent),es=(d.getElementById('cn-t')||{}).placeholder||'';
  ok(nome+': commentando un cambio i motivi pronti non dicono malattia o visita, e c\'è l\'avviso',pronti.length>=4&&!/malatt|medic|visita|salute|ferie/i.test(pronti.join('|')+es)&&/Non scrivere motivi personali o di salute/.test(M.textContent),{pronti,es})}
 ok(nome+': nessun errore',!errs.length,errs)}

console.log('Chi è malato non copre il suo turno');
// Value: protects=il capo e la direzione vedono subito che manca una persona; fails_when=la copertura, In turno, la scheda dei prossimi 7 giorni o "Con te" contano ancora chi è malato
//   (o smettono di contare chi rientra per un giorno dalle ferie); why_new=il turno resta scritto sul suo nome finché un collega non lo prende; seam=finto server; no_claim=cosa legge chi non conosce il motivo
for(const role of['fom','manager']){globalThis.ABS=[];const {w,errs,T}=await boot({role,published:true}),d=w.document;await wait(200);const G='2026-12-20';
 T.assignments.splice(0,T.assignments.length,...T.assignments.filter(a=>!(a.day===G&&['m1','m4'].includes(a.member_id))));for(const id of['m1','m4'])T.assignments.push({business_id:'b1',member_id:id,day:G,code:'M',skill:null});
 const vedi=async kind=>{T.leaves.length=0;if(kind)T.leaves.push({...structuredClone(MALATO),kind});w.eval("closeModal();ui.month='2026-12';ui.oggiD=19;ui.tab='oggi';loadAll().then(()=>render())");await wait(260);
  const inTurno=[...d.querySelectorAll('#app .who2 .person')].map(e=>e.textContent).some(x=>/Persona 4/.test(x)),k=w.eval("covRows('d1',employees('d1'),[19]).filter(r=>/^M · /.test(r.label)).reduce((a,r)=>a+r.cells[0].k,0)");return{inTurno,k}};
 const sano=await vedi(''),malata=await vedi('malattia'),rientra=await vedi('ferie');
 ok(role+': con la malattia la copertura del turno scende di uno ('+sano.k+' → '+malata.k+')',sano.k>=1&&malata.k===sano.k-1,[sano,malata]);
 ok(role+': In turno non mostra più la persona malata',sano.inTurno&&!malata.inTurno,[sano,malata]);
 ok(role+': chi rientra per un giorno dalle ferie conta come sempre',rientra.inTurno&&rientra.k===sano.k,[sano,rientra]);
 ok(role+': nessun errore',!errs.length,errs)}

console.log('Server');
// Value: protects=stessa regola nelle risposte e in quello che resta scritto; fails_when=un rifiuto, un avviso, la settimana dei team o la richiesta di sostituzione
//   (che l'hotel intero può leggere) dicono "malattia" a un collega; why_new=il motivo passava anche da qui; seam=database finto; no_claim=RLS
const {T,chiama,PUSH}=await avvia('2026-12-22T10:00:00Z'),B='hotel';
const persona=(id,role,department_id)=>({id,user_id:id,business_id:B,department_id,name:id[0].toUpperCase()+id.slice(1)+' Prova',email:'',role,active:true,skills:[],created_at:'2026-01-10T09:00:00+00:00'});
const hotel=(rules={})=>{for(const k in T)delete T[k];T.businesses=[{id:B,name:'Hotel finto',plan:'illimitato',rules,created_at:'2026-12-20T00:00:00Z'}];T.departments=[{id:'sala',business_id:B,name:'Sala',scheduler_id:'capo',deputy_id:null}];
 T.members=[persona('direttore','manager',null),persona('capo','employee','sala'),persona('sara','employee','sala'),persona('luca','employee','sala'),persona('anna','employee','sala')];
 T.shift_types=[{id:'s1',business_id:B,department_id:'sala',code:'M',name:'Mattina',start_time:'07:00',end_time:'15:00',need:1,position:0}];T.publications=[{business_id:B,department_id:'sala',month:'2026-12-01'}];
 T.assignments=['2026-12-23','2026-12-24'].map(day=>({business_id:B,member_id:'sara',day,code:'M',skill:null}))};
const assenza=(member_id,kind)=>({id:'a-'+member_id,business_id:B,member_id,kind,status:'approved',date_from:'2026-12-23',date_to:'2026-12-24',days:2,note:'visita dal medico',created_at:'2026-12-21T08:00:00Z'});
for(const[kind,rules,atteso]of[['malattia',{},409],['ferie',{leaveSwap:false},409],['ferie',{},200],['permesso',{},200]]){hotel(rules);T.leaves=[assenza('luca',kind)];
 const r=await chiama('sara','create_request',{from:'2026-12-23',to:'2026-12-23',to_member:'luca',force:true}),L=JSON.stringify([r,T.offers||[],T.requests||[]]);
 ok('cambio chiesto a chi è in '+kind+(rules.leaveSwap===false?' (non si può chiedere)':'')+': '+(atteso===409?'rifiuto':'avviso')+' senza motivo',r.stato===atteso&&/è assente quel giorno/.test(L)&&!MOTIVO.test(L),[r,T.offers])}
hotel();T.leaves=[assenza('luca','malattia'),assenza('anna','permesso')];
const cella=async(chi,di)=>{const r=await chiama(chi,'week_view',{from:'2026-12-21'});return((r.teams||[])[0]?.members.find(m=>m.id===di)?.cells||[])[2]?.code};
ok('settimana dei team: per un collega AS, per chi fa i turni la sigla vera, per sé la propria',await cella('sara','luca')==='AS'&&await cella('sara','anna')==='AS'&&await cella('anna','anna')==='PE'&&await cella('capo','anna')==='PE',[await cella('sara','luca'),await cella('anna','anna'),await cella('capo','anna')]);
hotel({managerApproval:true,sendTo:3,maxConsec:5,maxConsecEx:6,minRest:11,restPerWeek:2,restAfterNight:2});T.leaves=[];let r=await chiama('sara','report_absence',{from:'2026-12-23',to:'2026-12-23'});
ok('chi segnala la malattia: l\'assenza la registra, la richiesta ai colleghi non dice perché',r.stato===200&&T.leaves[0].kind==='malattia'&&T.requests.length===1&&!MOTIVO.test(JSON.stringify([T.requests,T.request_days,T.offers])),[r,T.requests,T.request_days]);
const o=(T.offers||[])[0],n=(T.notifications||[]).filter(x=>['luca','anna'].includes(x.member_id));
ok('ai colleghi arriva "Urgente: … è assente"',!!o&&n.length>0&&n.every(x=>/^Urgente: Sara Prova è assente/.test(x.text)&&!MOTIVO.test(x.text)),n);
if(o){const x=await chiama(o.to_member,'accept_offer',{offer_id:o.id});ok('chi accetta copre subito, senza aspettare il responsabile (come prima)',x.stato===200&&T.request_days[0].status!=='awaiting_manager',[x,T.request_days])}
const c=(T.notifications||[]).filter(x=>x.member_id==='capo').map(x=>x.text);ok('chi fa i turni legge il motivo',c.some(x=>/assente per malattia/.test(x)),c);

console.log('Database');
// Value: protects=la regola di lettura non torna aperta a tutti; fails_when=l'ultima regola scritta per le assenze lascia leggere quelle approvate a tutto l'hotel, o la
//   funzione per i colleghi restituisce motivo o nota; why_new=era la causa; seam=testo delle migrazioni; no_claim=che il database l'abbia applicata (si prova prima di pubblicare)
const DIR=new URL('../../supabase/migrations/',import.meta.url),ult=fs.readdirSync(DIR).filter(f=>/on public\.leaves for select/.test(fs.readFileSync(new URL(f,DIR),'utf8'))).sort().pop(),sql=fs.readFileSync(new URL(ult,DIR),'utf8');
const regola=sql.slice(sql.indexOf('create policy "read leaves"')).split(';')[0];
ok('la regola lascia leggere solo la persona, chi fa i suoi turni e la direzione',/my_member_ids/.test(regola)&&/schedules_member/.test(regola)&&/is_manager/.test(regola)&&!/my_business_ids|approved/.test(regola),regola);
ok('ai colleghi solo chi e quando',(sql.match(/returns table \([^)]*\)/g)||[]).length===2&&sql.match(/returns table \([^)]*\)/g).every(x=>!/kind|note/.test(x)));
console.log(bad?'T88: '+bad+' ERRORI':'T88: TUTTO OK');process.exit(bad?1:0);
