// Notifiche: "Non disturbare" nel Profilo, "Chi riceve le richieste di ferie" (scheda in Home + Regole), logica delle ore di silenzio
import {boot} from './h.mjs';
import fs from 'fs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
// 1) logica del server (ore di silenzio, urgenze) estratta da main.ts
{const src=fs.readFileSync(new URL('../../supabase/functions/api/main.ts',import.meta.url),'utf8');
 const a=src.indexOf('const romeDate'),b=src.indexOf('// true = non mandare');
 const js=src.slice(a,b).replace(/: PushOpts/g,'').replace(/\(pr: any, now = new Date\(\)\)/,'(pr, now = new Date())').replace(/\(t: unknown, d: number\)/,'(t, d)').replace(/\(text: string\)/,'(text)').replace(/ as number\[\]/g,'');
 const MESI=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'],GG=['dom','lun','mar','mer','gio','ven','sab'];
 const fmt=d=>{const dt=new Date(d+'T12:00:00Z');return `${GG[dt.getUTCDay()]} ${dt.getUTCDate()} ${MESI[dt.getUTCMonth()].slice(0,3)}`};
 const addDays=(d,k)=>{const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+k);return t.toISOString().slice(0,10)};
 const romeHour=(d=new Date())=>{const p=new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(d);return Number(p.find(x=>x.type==='hour')?.value||0)+Number(p.find(x=>x.type==='minute')?.value||0)/60};
 const S=new Function('fmt','addDays','romeHour',js+';return{inQuiet,urgentText,romeDate}')(fmt,addDays,romeHour);
 const at=s=>new Date(s); // dicembre: Roma = UTC+1
 const P={quiet_on:true,quiet_from:'22:00:00',quiet_to:'07:00:00',quiet_days:[]};
 ok('alle 23 di Roma è silenzio',S.inQuiet(P,at('2026-12-08T22:00:00Z')));
 ok('alle 6:30 di Roma è silenzio',S.inQuiet(P,at('2026-12-09T05:30:00Z')));
 ok('alle 7:00 di Roma non più',!S.inQuiet(P,at('2026-12-09T06:00:00Z')));
 ok('alle 15 nessun silenzio',!S.inQuiet(P,at('2026-12-09T14:00:00Z')));
 ok('interruttore spento = mai silenzio',!S.inQuiet({...P,quiet_on:false},at('2026-12-08T22:00:00Z')));
 ok('giorno libero silenzioso (domenica) tutto il giorno',S.inQuiet({quiet_on:false,quiet_days:[0]},at('2026-12-13T11:00:00Z'))&&!S.inQuiet({quiet_on:false,quiet_days:[0]},at('2026-12-14T11:00:00Z')));
 ok('fascia di giorno (13-15)',S.inQuiet({quiet_on:true,quiet_from:'13:00',quiet_to:'15:00'},at('2026-12-09T13:00:00Z'))&&!S.inQuiet({quiet_on:true,quiet_from:'13:00',quiet_to:'15:00'},at('2026-12-09T15:00:00Z')));
 const t=S.romeDate();ok('urgente: cambio turno di oggi o domani',S.urgentText(`Turno cambiato: ${fmt(t)} ora sei di Mattina.`)&&S.urgentText(`Puoi coprire ${fmt(addDays(t,1))} (Notte)?`));
 ok('non urgente: fra una settimana',!S.urgentText(`Turno cambiato: ${fmt(addDays(t,7))} ora sei di Mattina.`));}
// 2) app: direzione
const {w,click,text,errs,calls}=await boot({role:'manager'});
w.eval(`window.__c=[];const _a=api;api=async(a,p)=>{__c.push([a,p]);
  if(a==='leave_notify_get')return{confirmed:false,teams:[{id:'d1',name:'Front Office',def:['m1'],chosen:null},{id:'d9',name:'Direzione',def:['boss'],chosen:null}],people:[{id:'boss',name:'Giorgio Bellini',role:'manager',department_id:null},{id:'m1',name:'Persona 1',job:'Front Office Manager',role:'employee',department_id:'d1'},{id:'m2',name:'Persona 2',job:'Receptionist',role:'employee',department_id:'d1'}]};
  if(a==='leave_notify_save')return{ok:true,message:'Salvato'};
  if(a==='notify_prefs_get')return{prefs:{quiet_on:false,quiet_from:'22:00',quiet_to:'07:00',quiet_days:[],urgent_ok:true},now:false};
  if(a==='notify_prefs_save')return{ok:true,message:'Non disturbare attivo dalle 22:00 alle 07:00.'};
  return _a(a,p)};ui.lnData=undefined;ui.tab='dashboard';render()`);await wait(300);
const C=a=>w.__c.filter(x=>x[0]===a);
ok('scheda in Home "Decidi chi riceve le ferie"',/Decidi chi riceve le ferie/.test(text())&&/Front Office → Persona 1/.test(text()),text().slice(0,300));
await click('lnconfirm');await wait(150);
ok('Conferma il predefinito: salva con conferma',C('leave_notify_save').length===1&&C('leave_notify_save')[0][1].confirm===true);
ok('dopo la conferma la scheda sparisce',!/Decidi chi riceve le ferie/.test(text()));
w.eval("ui.tab='regole';render()");await wait(150);
ok('in Regole il riquadro è sempre raggiungibile',!!w.document.getElementById('ln-rule')&&/Scelta confermata/.test(w.document.getElementById('ln-rule').textContent));
await click('lnopen');await wait(150);
const M=()=>w.document.getElementById('modal');
ok('schermata con le caselle per team, precompilate',M().querySelector('[data-lnt="d1"][data-lnm="m1"]').checked&&!M().querySelector('[data-lnt="d1"][data-lnm="m2"]').checked);
ok('spiega che ricevere non vuol dire approvare',/NON dà il potere di approvare/.test(M().innerHTML));
M().querySelector('[data-lnt="d1"][data-lnm="m2"]').checked=true;
await click('lnsave');await wait(150);
const sv=C('leave_notify_save').at(-1)[1];
ok('salva le persone scelte del team modificato e lascia predefinito l\'altro',JSON.stringify(sv.teams.d1)==='["m1","m2"]'&&sv.teams.d9===null,JSON.stringify(sv));
// 3) Profilo › Non disturbare (il riquadro notifiche esiste anche senza push nel test)
w.eval('A.profile()');await wait(200);
ok('nel Profilo c\'è Non disturbare',!!w.document.getElementById('dnd-on')&&/Lascia passare le urgenze/.test(M().textContent),M()&&M().textContent.slice(0,200));
ok('urgenze attive di default',w.document.getElementById('dnd-urg').checked);
w.document.getElementById('dnd-on').checked=true;w.document.querySelector('[data-dndday="0"]').checked=true;
await click('dndsave');await wait(150);
const ps=C('notify_prefs_save').at(-1);
ok('salva ore e giorni silenziosi',ps&&ps[1].quiet_on===true&&ps[1].quiet_from==='22:00'&&ps[1].quiet_to==='07:00'&&JSON.stringify(ps[1].quiet_days)==='[0]'&&ps[1].urgent_ok===true,JSON.stringify(ps));
ok('nessun errore',!errs.length,errs.join(' | '));
// 4) dipendente: niente scheda ferie, ma Non disturbare sì
{const E=await boot({role:'emp'});E.w.eval(`const _a=api;api=async(a,p)=>a==='notify_prefs_get'?{prefs:{quiet_on:true,quiet_from:'23:00',quiet_to:'06:30',quiet_days:[6],urgent_ok:false},now:true}:_a(a,p);ui.tab='dashboard';render()`);await wait(200);
 ok('il dipendente non vede la scheda ferie',!/Decidi chi riceve le ferie/.test(E.text()));
 E.w.eval('A.profile()');await wait(200);
 ok('il dipendente vede le sue preferenze salvate',E.w.document.getElementById('dnd-from')?.value==='23:00'&&E.w.document.querySelector('[data-dndday="6"]').checked&&!E.w.document.getElementById('dnd-urg').checked&&/Adesso sei in silenzio/.test(E.w.document.getElementById('dnd-box').textContent));
 ok('nessun errore (dipendente)',!E.errs.length,E.errs.join(' | '));}
console.log(bad?`NOTIFICHE: ${bad} PROBLEMI`:'NOTIFICHE: TUTTO OK');process.exit(bad?1:0);
