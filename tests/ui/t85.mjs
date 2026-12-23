// v154: i turni si vedono in gradazioni di blu, dalla mattina chiara alla notte scura. Prima il server dava a ogni turno nuovo un colore a caso
// (arancio, viola, verde, rosso) e nell'app non si poteva cambiare.
import {boot} from './h.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x)));if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const VECCHI=/#D97706|#2563EB|#4C1D95|#0F9F6E|#BE123C|#0E7490|#A21CAF|#6D28D9|#B45309|#5E5CE6/i;
// Value: protects=nessun turno torna colorato e la scritta si legge sempre sul suo fondo; fails_when=una pagina dipinge ancora il colore salvato, un turno resta senza
//   gradazione o la scritta non ha contrasto; why_new=decisione del titolare sui colori; seam=dati finti con i colori vecchi; no_claim=i colori di avvisi e festivi
const T0=(code,start_time,end_time,x={})=>({id:'z'+code+start_time,business_id:'b1',department_id:'d9',code,name:'Turno '+code,start_time,end_time,need:1,color:'#D97706',position:0,...x});
console.log('Gradazione secondo l\'orario');
{const {w}=await boot({role:'manager'});const toni=L=>w.eval(`toniTurni(${JSON.stringify(L)}).map(s=>s.code+s.tono).join(' ')`);
 ok('mattina, pomeriggio e notte: chiaro, blu, scuro',toni([T0('N','23:00','07:00'),T0('M','07:00','15:00'),T0('P','15:00','23:00')])==='N6 M1 P4',toni([T0('N','23:00','07:00'),T0('M','07:00','15:00'),T0('P','15:00','23:00')]));
 ok('pranzo e cena: la cena non è una notte',toni([T0('S','18:00','00:30'),T0('P','10:00','15:30')])==='S4 P1');
 ok('un turno solo ha il blu dell\'app; i corsi sono grigi',toni([T0('G','09:00','17:00'),T0('CO','09:00','13:00',{is_course:true})])==='G4 CO8');
 ok('ogni reparto conta per sé',toni([T0('M','07:00','15:00'),T0('P','15:00','23:00'),T0('G','09:00','17:00',{department_id:'d8'})])==='M1 P4 G4');
 ok('nove turni di giorno: nessuno resta senza gradazione',!/undefined|NaN/.test(toni([...'ABCDEFGHI'].map((c,i)=>T0(c,`0${i}:30`.slice(-5),'18:00')))));
 const tutti=toni([...'ABCDE'].map((c,i)=>T0(c,`0${i+5}:00`,'18:00')));ok('cinque turni di giorno: cinque gradazioni diverse',new Set(tutti.split(' ').map(x=>x.slice(1))).size===5,tutti);}
console.log('Pagine');
for(const role of['emp','fom','manager']){const {w,errs}=await boot({role}),d=w.document;await wait(200);const pagine=w.eval("navItems().map(x=>x.id)");let viste=0;const male=[];
 for(const p of pagine){w.eval(`ui.tab=${JSON.stringify(p)};render()`);await wait(20);viste++;for(const e of d.querySelectorAll('#app [style]'))if(VECCHI.test(e.getAttribute('style')))male.push(p+': '+e.getAttribute('style').slice(0,80))}
 ok(`${role}: ${viste} pagine senza i colori vecchi`,!male.length&&viste>5,male.slice(0,4));ok(`${role}: nessun errore`,!errs.length,errs.slice(0,2))}
console.log('Scritte leggibili');
{const {w}=await boot({role:'emp'});const css=[...w.document.querySelectorAll('style')].map(s=>s.textContent).join('\n'),blocchi=[...css.matchAll(/:root\{(--tn1:[^}]*)\}/g)].map(m=>m[1]);ok('i toni ci sono per il tema chiaro e per quello scuro',blocchi.length===2,blocchi.length);
 const L=h=>{const x=h.length===4?[...h.slice(1)].map(k=>k+k).join(''):h.slice(1);const[r,g,b]=[0,2,4].map(i=>parseInt(x.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
 const cr=(a,b)=>{const[x,y]=[L(a),L(b)].sort((p,q)=>q-p);return(x+.05)/(y+.05)};
 blocchi.forEach((b,i)=>{const v=Object.fromEntries([...b.matchAll(/--(t[nid]\d):(#[0-9a-fA-F]+)/g)].map(m=>[m[1],m[2]])),basso=[1,2,3,4,5,6,7,8].map(k=>[k,+cr(v['tn'+k],v['ti'+k]).toFixed(2)]).filter(([,c])=>!(c>=4.5));ok(`tema ${i?'scuro':'chiaro'}: ogni scritta ha contrasto almeno 4,5`,!basso.length,basso)})}
console.log(bad?`\n${bad} PROVE FALLITE`:'\nTUTTO OK');process.exit(bad?1:0);
