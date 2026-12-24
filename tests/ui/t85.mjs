// v158: ogni turno ha di nuovo il suo colore pieno, come fino alla v153. Dalla v154 alla v157 erano gradazioni di blu e si distinguevano meno.
// Il resto dell'app resta nero, grigio e blu.
import {boot} from './h.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const T0=(code,color,x={})=>({id:'z'+code,business_id:'b1',department_id:'d9',code,name:'Turno '+code,start_time:'07:00',end_time:'15:00',need:1,color,position:0,...x});
// Value: protects=ogni turno si riconosce dal suo colore, lo stesso in tutte le pagine; fails_when=si perde il colore salvato, due turni dello stesso reparto si confondono, una pagina
//   dipinge i turni con le gradazioni di blu o la scritta bianca non si legge; why_new=decisione del titolare; seam=dati finti con i colori salvati; no_claim=i colori di avvisi, eventi e festivi
console.log('Un colore per ogni turno');
{const {w}=await boot({role:'manager'});const colori=L=>w.eval(`coloraTurni(${JSON.stringify(L)}).map(s=>s.code+s.color).join(' ')`);
 ok('resta il colore salvato per l\'hotel',colori([T0('N','#4C1D95',{position:2}),T0('M','#D97706'),T0('P','#2563EB',{position:1})])==='N#4C1D95 M#D97706 P#2563EB');
 const due=colori([T0('M','#d97706'),T0('S','#D97706',{position:99}),T0('P','#2563EB',{position:1})]);ok('due uguali nello stesso reparto: l\'ultimo arrivato prende il primo colore libero',due==='M#D97706 S#4C1D95 P#2563EB',due);
 const tre=colori([T0('M','#D97706'),T0('B','#D97706',{position:1}),T0('P','#2563EB',{position:2})]);ok('… senza togliere il colore a chi ne ha uno suo',tre==='M#D97706 B#4C1D95 P#2563EB',tre);
 ok('due reparti possono usare lo stesso colore',colori([T0('M','#D97706'),T0('P','#D97706',{department_id:'d8'})])==='M#D97706 P#D97706');
 ok('senza un colore salvato ne prende uno',colori([T0('M',null),T0('P','rosso',{position:1})])==='M#D97706 P#2563EB',colori([T0('M',null),T0('P','rosso',{position:1})]));
 const tanti=[...'ABCDEFGHI'].map((c,i)=>T0(c,'#D97706',{position:i})),v=colori(tanti).split(' ').map(x=>x.slice(1));ok('nove turni: tutti colorati, i primi sette diversi',v.every(x=>/^#[0-9A-F]{6}$/.test(x))&&new Set(v.slice(0,7)).size===7,v);
 const L=h=>{const[r,g,b]=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b},basso=w.eval('TINTE').filter(c=>1.05/(L(c)+.05)<3);
 ok('la sigla bianca in grassetto si legge su ogni colore (contrasto almeno 3)',!basso.length,basso);}
console.log('Pagine');
for(const role of['emp','fom','manager']){const {w,errs}=await boot({role}),d=w.document;await wait(200);const pagine=w.eval("navItems().map(x=>x.id)"),salvati=new Set(w.eval('D.shifts.map(s=>s.color)'));let viste=0,colorati=0;const male=[];
 for(const p of pagine){w.eval(`ui.tab=${JSON.stringify(p)};render()`);await wait(20);viste++;
  for(const e of d.querySelectorAll('#app td.c[style],#app .pill[style],#app .code[style]')){const c=(/(?:--c:|background:)(#[0-9A-F]{6})/.exec(e.getAttribute('style'))||[])[1];if(c&&salvati.has(c))colorati++;else if(!/#8E8E93/.test(e.getAttribute('style')))male.push(p+': '+e.getAttribute('style').slice(0,80))}}
 ok(`${role}: ${viste} pagine, ${colorati} caselle ed etichette con il colore del loro turno`,!male.length&&viste>5&&colorati>20,male.slice(0,4));ok(`${role}: nessun errore`,!errs.length,errs.slice(0,2))}
console.log(bad?`\n${bad} PROVE FALLITE`:'\nTUTTO OK');process.exit(bad?1:0);
