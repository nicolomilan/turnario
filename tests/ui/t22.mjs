import {boot} from './h.mjs';
const {w,click,text,errs,calls}=await boot({role:'manager'});
const T=()=>w.document.getElementById('wz')?.textContent.replace(/\s+/g,' ')||'';
w.eval("wzOpen({name:'Hotel Prova',address:'Rimini',lat:44,lng:12.5})");
const next=async()=>{await click('wznext');};
const q=()=>T().match(/domanda (\d+) di (\d+)/).slice(1).join('/')+' · '+w.document.querySelector('#wz h2').textContent;
console.log(q());await next();
console.log(q());w.document.getElementById('wz-rooms').value='80';await next();
console.log(q());await click('wzpick','season');await next();
console.log(q());await click('wzpick','sala');await next();
console.log(q());await next();                       // turni direzione (consigliato)
console.log(q());await next();                       // persone direzione
console.log(q());w.document.getElementById('wz-o').value='7-15, 15-23, 23-7';await next(); // FO altro
console.log(q(), '| riga FO:', T().match(/Mattina 07:00–15:00/)?'ok':'no');await next();
console.log(q());await next(); // ricevimento: persone in base ad arrivi e partenze
console.log(q());await next(); // ruoli sala (consigliato)
console.log(q());await click('wzsp','11:00|15:00|19:00|23:00');console.log('spezzato', /11:00–15:00 \/ 19:00–23:00/.test(T()));await next();
console.log(q());await next();
console.log(q());w.document.getElementById('wz-o').value='Giorgio Bellini, Direzione, Direttore, g@h.it\nFederica Neri, Direzione, Vice direttore\nMario Rossi, Ricevimento, Front Office manager, m@h.it\nGiulia Bianchi, Ricevimento, receptionist, part time 24\nLuca Verdi, Ristorante, maître';await next();
console.log(q(), 'indovinato:', w.document.getElementById('wz-s-fo').selectedOptions[0].textContent, '/', w.document.getElementById('wz-dir').selectedOptions[0].textContent, '/', w.document.getElementById('wz-vice').selectedOptions[0].textContent);await next();
for(let k=0;k<20;k++){const t=q();if(/Ecco cosa installo/.test(t))break;if(/aperta tutto/.test(t)){/* stagionale preselezionato */}
 if(/timbrature/.test(t)){await click('wzpick','Zucchetti');}
 await next();}
console.log(q());console.log('riepilogo:',T().slice(T().indexOf('Ecco'),T().indexOf('Ecco')+700));
await click('wzinstall');await new Promise(r=>setTimeout(r,300));
const C=calls.find(c=>c.action==='dev_setup_apply').config;
console.log(JSON.stringify({name:C.name,rooms:C.totalRooms,depts:C.departments.map(d=>[d.name,d.scheduler,d.shifts.map(s=>s.code+':'+s.start_time+'-'+s.end_time+(s.start2?'/'+s.start2+'-'+s.end2:'')+' '+s.need+'/'+s.needWeekend)]),people:C.people.map(p=>[p.name,p.dept,p.job,p.part,p.weekly_hours]),dir:C.direction,seasons:C.seasons,att:C.attendance,acc:C.createAccounts,rep:C.directorReport.fields.length},null,0));
console.log('errori',errs);

// il controllo periodico del messaggio di stato terrebbe acceso il processo: si chiude qui
process.exit(0);
