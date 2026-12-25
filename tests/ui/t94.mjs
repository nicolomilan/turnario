// v160: permessi di poche ore, il conto (supabase/functions/api/permessi.js).
// Value: un permesso di due ore non deve mai diventare un giorno intero, e l'orario di prima deve tornare quando il permesso si annulla.
// Il conto si confronta con un modello rifatto da capo, minuto per minuto, su turni e permessi inventati (anche di notte e spezzati).
import {effetto,sistema,vincoli,durata,pezzi,oreDi,orarioAMano,SENZA_ORARI} from '../../supabase/functions/api/permessi.js';
import {netMinutes} from '../../supabase/functions/api/logic.js';
let bad=0;const ok=(t,c,x)=>{console.log(`  ${c?'✓':'✗'} ${t}`,c?'':JSON.stringify(x)??'');if(!c)bad++};
const T=(code,a,z,pausa=30,o={})=>({code,start_time:a,end_time:z,break_min:pausa,start2:null,end2:null,...o});
const M=T('M','07:00','15:30'),P=T('P','15:00','23:30'),N=T('N','23:00','07:30'),S=T('S','10:00','14:00',0,{start2:'18:00',end2:'22:00'}),CO=T('CO','09:00','17:00',60,{is_course:true});
const G='2027-01-14',perm=(da,a,o={})=>({id:'p1',date_from:G,time_from:da,time_to:a,back:true,status:'approved',mode:'short',...o});
const testo=o=>o.custom_start?`${o.custom_start}-${o.custom_end}${o.custom_start2?` ${o.custom_start2}-${o.custom_end2}`:''}`:'normale';
const e=(t,p,g=G)=>{const x=effetto(t,null,g,[p]);return`${testo(x.orari)} · ${x.minuti[p.id]??0} min · resta ${x.resta}${x.mezzo[p.id]?' · a metà':''}${x.vuoto?' · riposo':''}`};

console.log('Un permesso, un turno');
for(const[nome,ha,vuole]of[
  ['esce prima (13:30–15:30 di una mattina)',e(M,perm('13:30','15:30')),'07:00-13:30 · 120 min · resta 360'],
  ['entra più tardi (07:00–10:00)',e(M,perm('07:00','10:00')),'10:00-15:30 · 180 min · resta 300'],
  ['a metà turno e rientra: due pezzi, si scalano due ore',e(M,perm('11:00','13:00')),'07:00-11:00 13:00-15:30 · 120 min · resta 360 · a metà'],
  ['a metà turno e non rientra: si scalano solo le ore chieste',e(M,perm('11:00','13:00',{back:false})),'07:00-11:00 · 120 min · resta 210 · a metà'],
  ['fuori dal turno: non cambia niente',e(P,perm('11:00','13:00')),'normale · 0 min · resta 480'],
  ['tutto il turno coperto: riposo, si scalano le ore nette (la pausa no)',e(M,perm('06:00','16:00')),'normale · 480 min · resta 0 · riposo'],
  ['resta meno della pausa: riposo',e(M,perm('07:00','15:10')),'normale · 480 min · resta 0 · riposo'],
  ['turno di notte del giorno prima, uscita alle 5',e(N,perm('05:00','07:30'),'2027-01-13'),'23:00-05:00 · 150 min · resta 330'],
  ['turno di notte, entrata dopo mezzanotte',e(N,perm('23:00','01:30')),'01:30-07:30 · 150 min · resta 330'],
  ['spezzato: il permesso tocca le due parti, il buco non si scala',e(S,perm('13:00','19:00')),'10:00-13:00 19:00-22:00 · 120 min · resta 360 · a metà'],
  ['spezzato con permesso in mezzo a una parte: resta il pezzo più lungo',e(S,perm('11:00','12:00')),'12:00-14:00 18:00-22:00 · 60 min · resta 360 · a metà'],
])ok(nome,ha===vuole,{ha,vuole});

console.log('Confronto con il modello minuto per minuto');
{let s=7;const r=n=>{s=(s*1103515245+12345)%2147483648;return s%n},h=m=>`${String(Math.floor(m%1440/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;let casi=0;const rotti=[];
  for(let i=0;i<4000;i++){const a=r(96)*15,l=(16+r(24))*15,pausa=[0,30,60][r(3)],due=r(5)===0;
    const t=due?T('X',h(a),h(a+240),pausa,{start2:h(a+360),end2:h(a+600)}):T('X',h(a),h(a+l),pausa),veri=due?[[a,a+240],[a+360,a+600]]:[[a,a+l]];
    const da=r(96)*15,d=(1+r(48))*15,k=r(3)-1,back=r(2)===0,p={id:'q',date_from:G,time_from:h(da),time_to:h(da+d),back},giorno=['2027-01-13','2027-01-14','2027-01-15'][k+1];
    if(d===1440)continue;const w0=da-1440*k,w1=w0+d;
    let lavoro=new Set();veri.forEach(([x,y])=>{for(let m=x;m<y;m++)lavoro.add(m)});const lordo=lavoro.size,netto=lordo-pausa;
    let comuni=0;for(let m=w0;m<w1;m++)if(lavoro.delete(m))comuni++;
    const prima=[...lavoro].some(m=>m<w0),dopo=[...lavoro].some(m=>m>=w1);
    if(comuni&&prima&&dopo&&!back)lavoro=new Set([...lavoro].filter(m=>m<w0));
    let blocchi=[];for(const m of [...lavoro].sort((x,y)=>x-y)){const u=blocchi.at(-1);if(u&&u[1]===m)u[1]++;else blocchi.push([m,m+1])}
    // due parti attaccate dal permesso non si fondono: il modello guarda i pezzi veri del turno
    if(blocchi.length>2){const c=Math.min(...blocchi.map(([x,y])=>y-x));blocchi.splice(blocchi.findIndex(([x,y])=>y-x===c),1)}
    const resta=Math.max(0,blocchi.reduce((z,[x,y])=>z+y-x,0)-pausa),x=effetto(t,null,giorno,[p]);casi++;
    const orari=resta&&comuni?blocchi.map(([x,y])=>h(x)+'-'+h(y)).join(' '):'normale';
    if(x.resta!==(comuni?resta:netto)||(x.minuti.q||0)!==Math.min(comuni,netto)||testo(x.orari)!==orari||x.vuoto!==(!!comuni&&!resta)||(comuni&&x.mezzo.q!==(prima&&dopo)))rotti.push({t:t.start_time+'-'+t.end_time+(t.start2?' '+t.start2+'-'+t.end2:''),pausa,giorno,p:p.time_from+'-'+p.time_to,back,x,orari,resta,comuni});
    if(comuni&&!x.vuoto&&netMinutes(t,x.orari)!==x.resta)rotti.push({netto:netMinutes(t,x.orari),x});
    // riletti dalla casella, i pezzi stanno alla stessa ora dello stesso giorno: una notte accorciata non si sposta di 24 ore
    if(comuni&&resta&&JSON.stringify(pezzi(t,x.orari))!==JSON.stringify(blocchi))rotti.push({riletti:pezzi(t,x.orari),blocchi,t})}
  ok(`${casi} casi inventati uguali al modello`,!rotti.length,rotti.slice(0,2))}

console.log('A che ora comincia davvero');
{const o=(a,z,a2,z2)=>({custom_start:a,custom_end:z,custom_start2:a2||null,custom_end2:z2||null}),p=(t,...x)=>pezzi(t,o(...x)).map(y=>y.join('-')).join(' ');
  for(const[nome,ha,vuole]of[
    ['notte accorciata all\'inizio: 01:30–07:30 è del giorno dopo',p(N,'01:30','07:30'),'1530-1890'],
    ['notte in due pezzi',p(N,'23:00','02:00','04:00','07:30'),'1380-1560 1680-1890'],
    ['notte che comincia a mezzanotte in punto',p(N,'00:00','07:30'),'1440-1890'],
    ['notte allungata a mano al mattino',p(N,'01:30','08:30'),'1530-1950'],
    ['notte anticipata a mano: resta la sera',p(N,'22:00','06:00'),'1320-1800'],
    ['orario personale di giorno su una notte: resta di giorno',p(N,'08:30','15:15'),'510-915'],
    ['mattina anticipata a mano: resta quel giorno',p(M,'05:00','13:00'),'300-780'],
    ['turno serale che finisce dopo mezzanotte',p(T('L','18:00','02:00'),'00:30','02:00'),'1470-1560'],
  ])ok(nome,ha===vuole,{ha,vuole})}

console.log('Le caselle: si accorciano, tornano com\'erano, rifarlo non cambia niente');
const turni={M,P,N,S,CO},turno=c=>turni[c],fatto=()=>true;
const riga=(day,code,o={})=>({day,code,...SENZA_ORARI,...o});
// applica i cambi come fa il server
const gira=(caselle,permessi,o={})=>{const r=sistema({caselle,turno,permessi,fatto,da:'2027-01-12',a:'2027-01-16',...o});for(const c of r.cambi){if(c.riposo)delete caselle[c.day];else Object.assign(caselle[c.day],c.orari)}
  for(const x of r.permessi)Object.assign(permessi.find(p=>p.id===x.id),{hours:x.hours,cut:x.cut});return r};
{const c={[G]:riga(G,'M')},p=[perm('13:30','15:30')];gira(c,p);
  ok('approvato: la mattina finisce alle 13:30 e si scalano 2 ore',testo(c[G])==='07:00-13:30'&&p[0].hours===2,{c,p});
  const r2=gira(c,p);ok('rifatto: nessun cambio',!r2.cambi.length&&p[0].hours===2,r2);
  c[G]=riga(G,'P');gira(c,p);ok('il capo mette il pomeriggio (15:00): resta mezz\'ora in comune',testo(c[G])==='15:30-23:30'&&p[0].hours===0.5,{c,p});
  delete c[G];gira(c,p);ok('il giorno diventa riposo: nessuna ora scalata',p[0].hours===0,p);
  c[G]=riga(G,'M');gira(c,p);p[0].status='cancelled';gira(c,p);ok('annullato: torna l\'orario del turno, e la casella non porta più il nome del permesso',testo(c[G])==='normale'&&c[G].custom_ref===null,{c,p})}
{const c={[G]:riga(G,'M',orarioAMano('08:00','16:00',45))},p=[perm('14:00','16:00')],suo=c[G].custom_ref;gira(c,p);
  ok('orario scritto a mano dal capo: si accorcia quello',testo(c[G])==='08:00-14:00'&&c[G].custom_break===45,c);
  ok('nella casella un numero c\'è sempre: da fuori un permesso e un orario a mano sono uguali',!!suo&&!!c[G].custom_ref&&suo!==c[G].custom_ref,c);
  Object.assign(c[G],orarioAMano('09:00','17:00',45));gira(c,p);ok('il capo lo cambia dopo: si riparte dal nuovo',testo(c[G])==='09:00-14:00 16:00-17:00',c);
  p[0].status='cancelled';gira(c,p);ok('annullato: torna l\'orario del capo',testo(c[G])==='09:00-17:00'&&c[G].custom_break===45,c)}
{const c={[G]:riga(G,'M')},p=[perm('07:00','15:30')];const r=gira(c,p);ok('tutto il turno: la casella diventa riposo e si scalano 8 ore',!c[G]&&r.cambi[0].riposo&&p[0].hours===8,{r,p});
  gira(c,p);ok('rifatto: le 8 ore restano scalate',p[0].hours===8,p);
  gira(c,p,{rifatto:g=>g==='2027-01-13'});ok('ricalcolato un altro giorno: le 8 ore restano',p[0].hours===8,p);
  gira(c,p,{rifatto:g=>g===G});ok('ricalcolato quel giorno: è un riposo normale, nessuna ora scalata',p[0].hours===0&&p[0].cut===null,p)}
{const c={'2027-01-13':riga('2027-01-13','N')},p=[perm('05:00','07:30'),perm('23:00','23:45',{id:'p2',date_from:'2027-01-13'})];gira(c,p);
  ok('due permessi nella stessa notte: 23:45–05:00, ognuno scala le sue ore',testo(c['2027-01-13'])==='23:45-05:00'&&p[0].hours===2.5&&p[1].hours===0.75,{c,p});
  p[1].status='cancelled';gira(c,p);ok('se ne annulla uno, l\'altro resta',testo(c['2027-01-13'])==='23:00-05:00'&&p[0].hours===2.5,{c,p})}
// le caselle passano di mano tra due permessi: chi le firma può anche essere annullato, gli orari di prima non si perdono
{const c={'2027-01-13':riga('2027-01-13','N',orarioAMano('22:30','07:00'))},p=[perm('05:00','07:30'),perm('22:30','23:45',{id:'p2',date_from:'2027-01-13'})];gira(c,p);const primo=c['2027-01-13'].custom_ref;
  p.find(x=>x.id===primo).status='cancelled';gira(c,p);const secondo=c['2027-01-13'].custom_ref;p.find(x=>x.id===secondo).status='cancelled';gira(c,p);
  ok('annullati uno dopo l\'altro: torna l\'orario scritto a mano',primo!==secondo&&testo(c['2027-01-13'])==='22:30-07:00',{primo,secondo,c})}
{const c={[G]:riga(G,'CO',{custom_start:'09:00',custom_end:'17:00'})},p=[perm('16:00','17:00')];gira(c,p);ok('un corso non si accorcia (l\'ora si scala lo stesso)',testo(c[G])==='09:00-17:00'&&p[0].hours===1,{c,p})}
{const Q=T('Q','16:00','23:00'),in_prestito=()=>({[G]:{code:'Q',prestito:Q}}),p=[perm('15:00','18:00')];const r=gira(in_prestito(),p);ok('in prestito a un altro reparto: l\'orario non si tocca, si scalano solo le ore di quel turno',!r.cambi.length&&p[0].hours===2,{r,p});
  const l=[perm('13:30','15:30')];gira(in_prestito(),l);ok('in prestito in altre ore: niente da scalare',l[0].hours===0,l)}
{const c={[G]:riga(G,'ZZ')},p=[perm('16:00','18:00')];const r=gira(c,p);ok('turno che non si conosce più: si scalano le ore chieste',!r.cambi.length&&p[0].hours===2,{r,p})}
{const c={[G]:riga(G,'M')},p=[perm('13:30','15:30')];gira(c,p);const x=p[0].cut[G];p[0].cut={[G]:{h:x.h,b:x.b}};const r=gira(c,p);ok('la memoria riletta dal database in un altro ordine è la stessa: niente da riscrivere',!r.cambi.length&&r.permessi.every(y=>!y.diverso),r)}
{const p=[perm('10:00','12:00')];gira({},p,{fatto:()=>false});ok('turni non ancora fatti: valgono le ore chieste',p[0].hours===2,p);
  const l=[perm('10:00','12:00',{mode:'off'})];gira({},l,{fatto:()=>false});ok('giorno libero: nessuna ora scalata',l[0].hours===0,l)}

console.log('Tante modifiche in fila, confrontate con un modello che ricorda l\'orario vero di ogni giorno');
{let s=11;const r=n=>{s=(s*1103515245+12345)%2147483648;return (s>>8)%n},giorno=k=>'2027-01-'+String(10+k).padStart(2,'0'),rotti=[];let mosse=0;
  for(let g=0;g<120&&!rotti.length;g++){const c={},p=[],vero={};let n=0; // vero: orario deciso dal capo, senza permessi; null = nessun turno
    const N7=[...Array(7).keys()];N7.forEach(k=>{const code='MPNNS'[r(5)];c[giorno(k)]=riga(giorno(k),code);vero[k]={code,o:{...SENZA_ORARI}}});
    // come il server: dopo una modifica del giorno k si rifanno i giorni k-1..k+1 con i permessi k-2..k+2
    const sync=k=>{const da=giorno(k-1),a=giorno(k+1),vicini=p.filter(x=>(x.status==='approved'||x.cut)&&x.k>=k-2&&x.k<=k+2);const q=sistema({caselle:c,turno,permessi:vicini,fatto,da,a});
      for(const x of q.cambi){if(x.riposo){delete c[x.day]}else Object.assign(c[x.day],x.orari)}for(const x of q.permessi)Object.assign(p.find(y=>y.id===x.id),{hours:x.hours,cut:x.cut})};
    for(let m=0;m<14;m++){const k=1+r(5),che=r(6);mosse++;
      if(che<=2&&!p.some(x=>x.k===k&&x.status==='approved')){const da=r(24)*60+[0,15,30,45][r(4)],d=(1+r(16))*15,h=z=>String(Math.floor(z%1440/60)).padStart(2,'0')+':'+String(z%60).padStart(2,'0');p.push({id:'x'+(++n),k,date_from:giorno(k),time_from:h(da),time_to:h(da+d),back:r(3)>0,mode:'short',status:'approved',hours:null,cut:null});sync(k)}
      else if(che===3){const x=p.filter(y=>y.status==='approved')[0];if(x){x.status='cancelled';sync(x.k)}}
      else if(che===4){const code='MPNS'[r(4)];vero[k]={code,o:{...SENZA_ORARI}};c[giorno(k)]=riga(giorno(k),code);sync(k)}
      else if(c[giorno(k)]&&c[giorno(k)].code!=='S'){const o=orarioAMano('09:00','16:30',r(2)?20:null);vero[k].o=o;Object.assign(c[giorno(k)],o);sync(k)}
      // il modello: ogni casella è l'orario vero tagliato da tutti i permessi approvati di quei giorni
      for(const j of N7){const x=c[giorno(j)];if(!x){vero[j]=vero[j]&&{...vero[j],via:true};continue}if(vero[j].via)vero[j]={...vero[j],via:false};
        const e=effetto(turno(x.code),vero[j].o,giorno(j),p.filter(y=>y.status==='approved'&&Math.abs(y.k-j)<=1));
        if(x.code!==vero[j].code||testo(x)!==testo(e.orari))rotti.push({g,m,j,x,atteso:e,p})}
      if(rotti.length)break}
    // tutto annullato: ogni casella rimasta torna com'era
    if(!rotti.length){for(const x of p)if(x.status==='approved'){x.status='cancelled';sync(x.k)}for(const j of N7){const x=c[giorno(j)];if(x&&(testo(x)!==testo(vero[j].o)||x.custom_ref!==vero[j].o.custom_ref))rotti.push({g,fine:1,j,x,vero:vero[j]})}}}
  ok(`${mosse} modifiche: orari sempre giusti, e alla fine tutto torna com'era`,!rotti.length,rotti.slice(0,1))}

console.log('Le ore, giorno per giorno');
{const c={'2027-01-13':riga('2027-01-13','N')},p=[perm('05:00','07:30')];gira(c,p);ok('le ore tolte alla notte del 13 sono del 13, anche se il permesso è del 14',JSON.stringify(oreDi(p[0]))==='{"2027-01-13":2.5}',oreDi(p[0]));
  ok('turni non ancora fatti: sono del giorno del permesso',JSON.stringify(oreDi(perm('10:00','12:00',{hours:2})))===`{"${G}":2}`&&!Object.keys(oreDi(perm('10:00','12:00',{hours:0}))).length)}

console.log('Il calcolo dei turni');
{const v=vincoli([M,P,N,CO],perm('13:00','15:30')),g=v.find(x=>x.day===G);
  ok('la mattina si accorcia (e costa di più del pomeriggio), niente vietato',v.length===1&&!g.vietati.length&&g.accorciati.map(x=>x.code+x.ore).join()==='M2.5,P0.5',v);
  const corto=vincoli([M,P,N],perm('08:00','15:30')).find(x=>x.day===G);ok('resterebbe un\'ora di mattina: quel turno non si dà',corto.vietati.join()==='M',corto);
  const notte=vincoli([M,P,N],perm('04:00','06:00'));ok('un permesso all\'alba tocca la notte del giorno prima',notte.length===1&&notte[0].day==='2027-01-13'&&notte[0].accorciati[0].code==='N',notte);
  const suo=vincoli([M,P,N],perm('07:00','09:00'),c=>c==='M'?{custom_start:'09:30',custom_end:'15:30'}:null);ok('chi la mattina comincia alle 9:30 quel giorno non perde niente',!suo.some(x=>x.day===G),suo);
  const libero=vincoli([M,P,N],perm('05:00','08:00',{mode:'off'}));ok('giorno libero: riposo quel giorno, e niente notte la sera prima',libero.length===2&&libero[0].vietati.join()==='N'&&!libero[0].riposo&&libero[1].riposo,libero)}
ok('durata oltre la mezzanotte',durata('23:00','01:30')===150&&durata('13:00','15:30')===150);
console.log(bad?`\nT94: ${bad} FALLITI`:'\nT94 OK');process.exit(bad?1:0);
