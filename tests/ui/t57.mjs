// Meeting: menu e home, scelta di chi lo vede reparto per reparto con una tendina, risposte e turno degli invitati
import {boot} from './h.mjs';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':x||'');if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const day=new Date(Date.now()+3*864e5).toISOString().slice(0,10);
const L=(own)=>({canNew:own,people:own?[{id:'boss',name:'Giorgio Bellini',role:'manager',department_id:null},{id:'dz',name:'Ada Rossi',role:'manager',department_id:null},{id:'m1',name:'Persona 1',role:'employee',department_id:'d1'},{id:'m2',name:'Persona 2',role:'employee',department_id:'d1'},{id:'m3',name:'Persona 3',role:'employee',department_id:'d1'}]:[],
  meetings:[{id:'mt1',title:'Riunione di direzione',day,time_from:'15:00',time_to:'16:00',place:'Sala Riviera',notes:'Budget estate',mine:own,author:'Giorgio Bellini',answer:own?'yes':null,guest:true,count:3,yes:1,
   guests:own?[{id:'dz',name:'Ada Rossi',department_id:null,answer:'yes',shift:null},{id:'m1',name:'Persona 1',department_id:'d1',answer:null,shift:'M'},{id:'m2',name:'Persona 2',department_id:'d1',answer:'no',shift:'ASSENTE'}]:undefined}]});
{const {w,click,errs}=await boot({role:'manager'});const D=w.document;
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='meet_list')return ${JSON.stringify(L(true))};if(a==='meet_save'){window.__sv=p;return{ok:true,message:'Meeting creato'}}return _a0(a,p)};ui.mt=null`);
 w.eval("ui.tab='dashboard';render()");await wait(250);w.eval('render()');await wait(50);
 ok('home: riquadro "Prossimi meeting"',/Prossimi meeting/.test(D.getElementById('app').textContent)&&/Riunione di direzione/.test(D.getElementById('app').textContent));
 ok('menu: voce Meeting',w.eval("navItems().some(x=>x.id==='meeting')"));
 w.eval("ui.tab='meeting';render()");await wait(100);const t=D.getElementById('app').textContent;
 ok('elenco con luogo, orario e note',/Sala Riviera/.test(t)&&/15:00–16:00/.test(t)&&/Budget estate/.test(t));
 ok('invitati con turno del giorno (assente senza motivo, in turno)',/assente/.test(t)&&!/in ferie/.test(t)&&/in turno M/.test(t)&&/1 non hanno risposto/.test(t));
 await click('mtnew');await wait(80);const M=D.getElementById('modal');
 ok('finestra: una tendina per reparto',M.querySelectorAll('select[data-mgs]').length===2&&/Nascosto a tutto il reparto/.test(M.textContent));
 ok('di base: la direzione lo vede, il reparto è nascosto',M.querySelector('[data-mgs="dir"]').value==='all'&&M.querySelector('[data-mgs="d1"]').value==='none');
 const s=M.querySelector('[data-mgs="d1"]');s.value='all';s.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(20);
 ok('tutto il reparto: conta 4 persone',/Lo vedono 4 persone/.test(D.getElementById('mg-n').textContent),D.getElementById('mg-n').textContent);
 s.value='none';s.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(20);
 ok('nascondi il reparto con la sola tendina',/Lo vede 1 persona/.test(D.getElementById('mg-n').textContent));
 s.value='some';s.dispatchEvent(new w.Event('change',{bubbles:true}));await wait(20);const cb=M.querySelector('[data-mgp="m2"]');
 ok('solo alcune: compaiono le persone',!M.querySelector('[data-mgg="d1"] .mg-p').hidden);
 cb.checked=true;cb.dispatchEvent(new w.Event('change',{bubbles:true}));
 D.getElementById('mt-t').value='Budget';await click('mtsave','');await wait(100);const sv=w.eval('window.__sv');
 ok('salva gli invitati scelti',sv&&sv.title==='Budget'&&sv.guests.sort().join()==='dz,m2',JSON.stringify(sv));
 ok('nessun errore (direzione)',!errs.length,errs.join(' | '));}
{const {w,click,errs}=await boot({role:'emp'});const D=w.document;
 w.eval(`const _a0=api;api=async(a,p)=>{if(a==='meet_list')return ${JSON.stringify(L(false))};if(a==='meet_answer'){window.__an=p;return{ok:true}}return _a0(a,p)};ui.mt=null`);
 w.eval("ui.tab='meeting';render()");await wait(200);const t=D.getElementById('app').textContent;
 ok('invitato: vede il meeting, niente elenco invitati né nuovo',/Riunione di direzione/.test(t)&&!/Nuovo meeting/.test(t)&&!/in ferie|assente/.test(t));
 await click('mtans','mt1|no');await wait(60);
 ok('risponde "Non ci sono"',w.eval('window.__an&&window.__an.answer')==='no');
 ok('nessun errore (dipendente)',!errs.length,errs.join(' | '));}
console.log(bad?`MEETING: ${bad} PROBLEMI`:'MEETING: TUTTO OK');process.exit(bad?1:0);
