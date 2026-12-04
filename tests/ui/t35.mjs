// Formato "vecchio": crea 3 file Excel come li faceva un direttore, li fa imparare e ricrea il mese nuovo nello stesso formato
import {boot} from './h.mjs';
import XLSX from 'xlsx';
const o=(k,v)=>console.log(k,v);let bad=0;const ok=(what,cond,info='')=>{console.log(cond?'  ✓':'  ✗',what,cond?'':info);if(!cond)bad++};
const {w,errs,click}=await boot({role:'manager'});
w.eval(`(()=>{const nn=['Mario Rossi','Giulia Bianchi','Luca Ferrari','Sara Esposito','Marco Ricci','Anna Romano','Paolo Greco'];D.members.filter(m=>m.department_id).forEach((m,i)=>{m.name=nn[i];m.job=i%2?'Receptionist':'Portiere'});
  D.departments.push({id:'d2',name:'Ristorante',business_id:D.business.id});D.members.slice(5).forEach(m=>m.department_id='d2');render()})()`);
const names=w.eval('D.members.filter(m=>m.active&&m.department_id).map(m=>[m.name,m.department_id])');
const deps=w.eval('D.departments.map(d=>[d.id,d.name])');
// vecchio formato: titolo, riga giorni settimana sopra, giorni 01..30, nomi "COGNOME Nome", gruppi per reparto, colonne Mansione e Ore, sigle 7-15 / RIP / FER
function oldFile(monthIdx,year,nd){const wd=['D','L','M','M','G','V','S'],aoa=[[`TURNI DEL PERSONALE - ${['GENNAIO','FEBBRAIO','MARZO','APRILE','MAGGIO','GIUGNO','LUGLIO','AGOSTO','SETTEMBRE','OTTOBRE','NOVEMBRE','DICEMBRE'][monthIdx]} ${year}`],[],
  ['','',...Array.from({length:nd},(_,i)=>wd[new Date(year,monthIdx,i+1).getDay()])],['Dipendente','Mansione',...Array.from({length:nd},(_,i)=>String(i+1).padStart(2,'0')),'Ore']];
  for(const[id,dn] of deps.slice(0,2)){aoa.push([dn.toUpperCase()]);names.filter(n=>n[1]===id).forEach(([n],k)=>{const p=n.split(' ');aoa.push([`${p.slice(1).join(' ').toUpperCase()} ${p[0]}`,'Addetto',...Array.from({length:nd},(_,i)=>(i+k)%7===0?'RIP':(i+k)%11===0?'FER':(i+k)%2?'7-15':'15-23'),'']) })}
  aoa.push([]);aoa.push(['Legenda: 7-15 mattina, 15-23 pomeriggio, RIP riposo, FER ferie']);
  const ws=XLSX.utils.aoa_to_sheet(aoa);ws['!merges']=[{s:{r:0,c:0},e:{r:0,c:10}}];ws['!cols']=[{wch:22},{wch:12}];return{rows:XLSX.utils.sheet_to_json(ws,{header:1,raw:false,defval:''}),merges:ws['!merges'],cols:ws['!cols']}}
const files=[oldFile(8,2026,30),oldFile(9,2026,31),oldFile(10,2026,30)];
w.__of=files;const T=w.eval('(()=>{const T=ofLearn(window.__of);T.map={};Object.keys(T.vocab).forEach(k=>T.map[k]=ofGuess(k));T.groupMap={};T.groups.forEach(g=>T.groupMap[g]=ofGroupGuess(g));return T})()');
console.log('Cosa ha capito');
ok('righe = persone',T.orient==='rows');ok('giorni dal 1',T.n>=30,T.n);ok('giorni a due cifre (01, 02…)',T.pad);ok('riga dei giorni della settimana sopra',T.wd&&T.wd.off===-1,JSON.stringify(T.wd));
ok('nomi "COGNOME Nome"',T.nameFmt.order==='sf'&&T.nameFmt.surnameUpper,JSON.stringify(T.nameFmt));ok('2 reparti',T.groups.length===2,T.groups);
ok('colonna Mansione',T.extras.some(e=>e.kind==='job'),JSON.stringify(T.extras));ok('colonna Ore',T.totals.some(t=>t.kind==='hours'),JSON.stringify(T.totals));
ok('titolo con il mese',T.titleRows[0][0].includes('NOVEMBRE'),T.titleRows[0]);ok('legenda in fondo',T.footer.length>0,JSON.stringify(T.footer));
ok('RIP = riposo',T.map['RIP']==='R',T.map['RIP']);ok('FER = ferie',T.map['FER']==='FE',T.map['FER']);o('  sigle',JSON.stringify(T.map));
ok('reparti collegati',Object.values(T.groupMap).every(Boolean),JSON.stringify(T.groupMap));
console.log('Mese nuovo nello stesso formato');
const out=w.eval(`ofBuild(${JSON.stringify(T)},ui.month)`),A=out.aoa,mo=w.eval('ui.month');
o('  mese',mo);ok('titolo aggiornato al mese nuovo',/TURNI DEL PERSONALE - [A-Z]+ \d{4}/.test(A[0][0])&&!A[0][0].includes('NOVEMBRE 2026')||mo==='2026-11',A[0][0]);
const hr=A.findIndex(r=>r.includes('01'));ok('intestazione con 01, 02…',hr>0,hr);ok('riga dei giorni della settimana sopra',A[hr-1].slice(2,9).every(x=>/^[DLMGVS]$/.test(x)),A[hr-1].slice(2,9));
ok('colonna Ore in fondo',A[hr].includes('Ore'));const pr=A.slice(hr+1).filter(r=>r[2]);ok('persone presenti',pr.length>2,pr.length);
ok('nomi in formato COGNOME Nome',/^[A-ZÀ-Ú' ]+ [A-Z][a-zà-ú]+$/.test(pr[0][0]),pr[0][0]);ok('mansione compilata',pr.some(r=>r[1]),'');
const cells=new Set(pr.flatMap(r=>r.slice(2,-1)));o('  sigle usate',[...cells].slice(0,12).join(' | '));ok('usa le sigle vecchie (es. RIP)',cells.has('RIP'));ok('ore calcolate',pr.some(r=>/\d/.test(String(r[r.length-1]))),pr[0].slice(-1));
ok('legenda copiata',A.some(r=>String(r[0]).startsWith('Legenda')));
console.log('Formato girato (giorni in riga, persone in colonna)');
{const f=oldFile(9,2026,31);const T2=XLSX.utils.aoa_to_sheet(f.rows[0].map((_,i)=>f.rows.map(r=>r[i]??'')));const rows=XLSX.utils.sheet_to_json(T2,{header:1,raw:false,defval:''});
 const tr=[];const W2=Math.max(...f.rows.map(r=>r.length));for(let c=0;c<W2;c++)tr.push(f.rows.map(r=>r[c]??''));w.__of2=[{rows:tr,merges:[],cols:null}];
 const R=w.eval('(()=>{const T=ofLearn(window.__of2);T.map={};Object.keys(T.vocab).forEach(k=>T.map[k]=ofGuess(k));T.groupMap={};T.groups.forEach(g=>T.groupMap[g]=ofGroupGuess(g));const o=ofBuild(T,ui.month);return{orient:T.orient,people:T.people.length,first:o.aoa.slice(0,6).map(r=>r.slice(0,4))}})()');
 ok('riconosce le colonne = persone',R.orient==='cols',R.orient);ok('trova le persone',R.people>3,R.people);o('  inizio del foglio',JSON.stringify(R.first))}
console.log('Foglio come la foto (DATA 1/12, MAR sotto, reparti a fasce, colori)');
{const mem=w.eval('D.members.filter(m=>m.active&&m.department_id).slice(0,4).map(m=>m.name.toUpperCase())');const wd=['DOM','LUN','MAR','MER','GIO','VEN','SAB'];
 const rows=[['DATA',...Array.from({length:30},(_,i)=>`${i+1}/11`)],['NOMINATIVI',...Array.from({length:30},(_,i)=>wd[new Date(2026,10,i+1).getDay()])],['RICEVIMENTO',...Array(30).fill('')]];
 const fills=[[null,...Array.from({length:30},(_,i)=>new Date(2026,10,i+1).getDay()===0?'FFFF00':null)],[],['2F5597']];
 mem.forEach((n,k)=>{const r=[n],f=[null];for(let d=1;d<=30;d++){const t=(d+k)%5===0?'R':(d+k)%2?'MA':'PO';r.push(t);f.push(t==='R'?'92D050':null)}rows.push(r);fills.push(f)});
 w.__of3=[{rows,merges:[],cols:null,fills}];
 const R=w.eval(`(()=>{const T=ofLearn(window.__of3);T.map={};Object.keys(T.vocab).forEach(k=>T.map[k]=ofGuess(k));T.groupMap={};T.groups.forEach(g=>T.groupMap[g]=ofGroupGuess(g));const o=ofBuild(T,ui.month);
   const P=ofPresetBoard();const o2=ofBuild(P,ui.month);return{tpl:T.headerTpl,map:T.map,style:T.style,left:T.wd&&T.wd.left,h:o.aoa[0].slice(0,3),w:o.aoa[1].slice(0,3),sty:o.sty,aoa:o.aoa,b:o2.aoa.slice(0,4).map(r=>r.slice(0,3)),bs:o2.sty}})()`);
 o('  modello data',R.tpl);ok('data con il mese (1/12)',R.h[1]===`1/${+mo.slice(5)}`,R.h);ok('NOMINATIVI sotto DATA',R.w[0]==='NOMINATIVI',R.w);
 ok('MA = mattina, non malattia',String(R.map.MA||'').startsWith('S:'),R.map.MA);ok('riposo verde imparato',R.style.tok.R==='92D050',R.style.tok);ok('domenica gialla imparata',R.style.holiday==='FFFF00',R.style.holiday);ok('fascia reparto blu imparata',R.style.group==='2F5597',R.style.group);
 const sun=Array.from({length:31},(_,i)=>i+1).find(d=>new Date(+mo.slice(0,4),+mo.slice(5)-1,d).getDay()===0);ok('domenica colorata nel nuovo mese',R.sty[0][sun].fill==='FFFF00',R.sty[0][sun]);
 const ri=R.aoa.findIndex((r,i)=>i>1&&r.includes('R'));ok('R colorato di verde',ri>0&&R.sty[ri][R.aoa[ri].indexOf('R')].fill==='92D050');
 ok('stile bacheca: DATA/NOMINATIVI',R.b[0][0]==='DATA'&&R.b[1][0]==='NOMINATIVI',JSON.stringify(R.b));ok('stile bacheca: reparto in fascia',R.bs[2][0].fill==='2F5597',R.bs[2][0]);o('  bacheca',JSON.stringify(R.b))}
w.eval("ui.tab='formato';render()");await new Promise(r=>setTimeout(r,200));ok('pagina si apre',w.document.getElementById('app').textContent.includes('Esporta nel tuo formato'));
ok('nessun errore',errs.length===0,errs);console.log(bad?`FORMATO: ${bad} PROBLEMI`:'FORMATO: TUTTO OK');process.exit(bad?1:0)
