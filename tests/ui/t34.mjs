// Orari particolari: lettura, ore nette, generatore e riposi
import {boot} from './h.mjs';
import {netMinutes, planVariants} from '../../supabase/functions/api/logic.js';
const o=(k,v)=>console.log(k,v);let bad=0;const eq=(what,got,exp)=>{const ok=JSON.stringify(got)===JSON.stringify(exp);if(!ok){bad++;console.log('  ✗',what,'→',JSON.stringify(got),'atteso',JSON.stringify(exp))}else console.log('  ✓',what)};
const S=(st,en,br=0,s2,e2)=>({start_time:st,end_time:en,break_min:br,start2:s2||null,end2:e2||null});
console.log('Ore nette (server)');
const cases=[['Tirocinante 08:30–15:15 pausa 45′',S('08:30','15:15',45),360],['Mattina 06:45–15:15 pausa 30′',S('06:45','15:15',30),480],['Mattina 06:00–14:30 pausa 30′',S('06:00','14:30',30),480],
 ['Notte 22:45–07:15 pausa 30′',S('22:45','07:15',30),480],['Notte 23:00–07:00 senza pausa',S('23:00','07:00'),480],['Sera 16:00–00:00',S('16:00','00:00'),480],
 ['Spezzato 10:00–14:00 e 18:30–22:30',S('10:00','14:00',0,'18:30','22:30'),480],['Spezzato con pausa 15′',S('10:00','14:00',15,'18:00','22:00'),465],['Part time 05:30–11:30',S('05:30','11:30'),360],
 ['Giornata 09:00–18:00 pausa 1 h',S('09:00','18:00',60),480],['Lungo 07:00–19:00 pausa 1 h',S('07:00','19:00',60),660],['Quarti 07:15–13:45 pausa 15′',S('07:15','13:45',15),375]];
for(const[n,s,exp] of cases)eq(n,netMinutes(s),exp);
eq('Cella personalizzata 08:30–15:15 pausa 45′ su turno con pausa 30′',netMinutes(S('07:00','15:30',30),{custom_start:'08:30',custom_end:'15:15',custom_break:45}),360);
eq('Cella personalizzata senza pausa indicata: usa quella del turno',netMinutes(S('07:00','15:30',30),{custom_start:'08:00',custom_end:'16:30'}),480);
const {w}=await boot({role:'manager'});
console.log('Ore nette (app)');for(const[n,s,exp] of cases)eq(n,w.eval(`netMin(${JSON.stringify(s)})`),exp);
console.log('Orari scritti a mano');
const parse=t=>w.eval(`wzTimes(${JSON.stringify(t)}).map(x=>[x.start_time,x.end_time,x.start2,x.end2,x.break_min])`);
eq('"8:30-15:15 pausa 45"',parse('8:30-15:15 pausa 45'),[['08:30','15:15',null,null,45]]);
eq('"6:45-15:15 pausa 30, 14:45-23:15 pausa 30"',parse('6:45-15:15 pausa 30, 14:45-23:15 pausa 30'),[['06:45','15:15',null,null,30],['14:45','23:15',null,null,30]]);
eq('"22:45-7:15 pausa 1 ora"',parse('22:45-7:15 pausa 1 ora'),[['22:45','07:15',null,null,60]]);
eq('"10-14 e 18:30-22:30"',parse('10-14 e 18:30-22:30'),[['10:00','14:00','18:30','22:30',0]]);
eq('"7.30-12.30"',parse('7.30-12.30'),[['07:30','12:30',null,null,0]]);
eq('"9-18 pausa 60"',parse('9-18 pausa 60'),[['09:00','18:00',null,null,60]]);
eq('"07:15 - 13:45 pausa 15 min"',parse('07:15 - 13:45 pausa 15 min'),[['07:15','13:45',null,null,15]]);
console.log('Generatore con orari particolari');
const shifts=[{code:'M',...S('06:45','15:15',30),need:2},{code:'T',...S('08:30','15:15',45),need:0},{code:'P',...S('14:45','23:15',30),need:2},{code:'N',...S('22:45','07:15',30),need:1},{code:'S',...S('10:00','14:00',0,'18:30','22:30'),need:1}];
const ids=[...'abcdefghij'],n=31,dow=d=>(d+4)%7,rules={maxConsec:5,maxConsecEx:6,minRest:11,restPerWeek:2,restAfterNight:2,restBlock:3,freeWeekends:1,noSingleDays:true};
const V=planVariants({shifts,memberIds:ids,n,rules,dow,memberRules:{},fixed:{},needs:[]},6);
const mm=x=>+x.slice(0,2)*60+ +x.slice(3,5),endAbs=s=>{const e=s.end2||s.end_time,st=s.start_time;let v=mm(e);if(v<=mm(st))v+=1440;return v};
for(const v of V){let rest=0,unc=v.result.uncovered;for(const id of ids){const q=v.result.seq[id];for(let d=1;d<n;d++){const a=shifts.find(s=>s.code===q[d-1]),b=shifts.find(s=>s.code===q[d]);if(a&&b&&1440+mm(b.start_time)-endAbs(a)<660)rest++}}
  eq(`versione "${v.key}": riposi sotto le 11 ore`,rest,0);o('    turni scoperti',unc)}
console.log(bad?`ORARI: ${bad} PROBLEMI`:'ORARI: TUTTO OK');process.exit(bad?1:0)
