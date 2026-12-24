// v155: l'app in dieci lingue. Dizionari interi e uguali tra pagina e server, pagine senza parole italiane rimaste in mezzo, e il questionario
// di chi si iscrive da solo (piano Gratis) che crea reparti e turni nella sua lingua. Come funziona: docs/LINGUE.md
import fs from 'node:fs';import {boot} from './h.mjs';import {italiano,diz,LINGUE} from './italiano.mjs';import SRV from '../../supabase/functions/api/lingue.js';
let bad=0;const ok=(n,c,x)=>{console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x===undefined?null:x).slice(0,900)));if(!c)bad++};const wait=ms=>new Promise(r=>setTimeout(r,ms));
const leggi=f=>fs.readFileSync(new URL('../../'+f,import.meta.url),'utf8').replace(/\r/g,''),flat=e=>(e?e.textContent:'').replace(/\s+/g,' ').trim();

// Value: protects=notifiche e pagine parlano con le stesse regole; fails_when=si corregge il traduttore in un posto solo; why_new=il codice sta in due file
//   perché la pagina non ha moduli; seam=nessuna; no_claim=la logica, che si prova sotto e in t82
console.log('Traduttore e dizionari');
{const pezzo=s=>s.split('/* traduttore: inizio */')[1].split('/* traduttore: fine */')[0].trim(),A=pezzo(leggi('index.html')),B=pezzo(leggi('supabase/functions/api/trad.js'));ok('lo stesso traduttore nella pagina e nel server',A===B&&A.length>2000,[A.length,B.length])}
// Value: protects=nessuna frase tradotta perde un nome, una data o un numero, né porta codice nella pagina; fails_when=una traduzione dimentica un buco, ne inventa uno,
//   sbaglia le forme del plurale o cambia i segni HTML; why_new=migliaia di frasi fatte da un programma; seam=nessuna; no_claim=se la traduzione è bella
const buchi=(s,tutti)=>[...new Set([...s.matchAll(tutti?/\{(\d+)/g:/\{(\d+)[:}]/g)].map(m=>m[1]))].sort(),segni=s=>(s.match(/<\/?[a-z][^>]*>/gi)||[]).sort().join(''),chiavi={};
for(const l of LINGUE){let vuote=0;const D=diz(l),no=[],TR=[...Object.entries(D.f),...Object.entries(D.c).flatMap(([k,L])=>L.map(x=>[k,x[2]]))];chiavi[l]=new Set(Object.keys(D.f).map(k=>k.replace(/^[^A-Za-zÀ-ÿ0-9{“"«(]+/,'')));
 for(const[k,v]of TR){if(typeof v!=='string'){no.push(['niente',k]);continue}if(!v.trim()){vuote++;continue}
  const suoi=buchi(v,1),tutti=buchi(k,1);if(!buchi(k).every(b=>suoi.includes(b))||!suoi.every(b=>tutti.includes(b)))no.push(['buchi',k,v]);if(segni(k)!==segni(v))no.push(['segni',k,v]);if(/undefined|\bNaN\b|⟦|javascript:|\son\w+=/i.test(v))no.push(['codice',k,v]);
  for(const m of v.matchAll(/\{[+-]?\d+:([^}]*)\}/g))if(m[1].split('|').length!==(l==='pl'||l==='hr'?3:2))no.push(['plurale',k,v])}
 const S=SRV[l],serv=Object.entries(S?S.f:{}).filter(([k,v])=>D.f[k]!==v);if(serv.length)no.push(['server diverso',serv.length,serv[0]]);if(!S||JSON.stringify(S.d)!==JSON.stringify(D.d))no.push(['date del server']);
 ok(l+': '+TR.length+' frasi, nel server '+Object.keys(S?S.f:{}).length,!no.length&&vuote<4&&TR.length>3500,[no.length,vuote,...no.slice(0,6)])}
{const base=chiavi.de,no=LINGUE.filter(l=>l!=='en').flatMap(l=>[...[...base].filter(k=>!chiavi[l].has(k)),...[...chiavi[l]].filter(k=>!base.has(k))].slice(0,3).map(k=>[l,k]));ok('le stesse frasi in tutte e otto le lingue nuove',!no.length,no.slice(0,6))}

// Value: protects=chi sceglie una lingua la trova in tutte le pagine, non metà e metà; fails_when=una frase nuova della pagina non entra nel dizionario, il dizionario non si
//   carica, o restano i segni invisibili delle date; why_new=le frasi nuove si scrivono in italiano e il resto lo fa il dizionario; seam=finto server dell'app;
//   no_claim=le finestre che si aprono con i tasti e i testi scritti dalle persone
// testi inventati dal finto server: li scrivono le persone, restano come sono
const LORO=['Persona','Giorgio Bellini','Hotel Demo Riviera','Front Office','Riunione martedì','Sala Riviera alle 15','Nuovo menu','Bassa stagione','Antincendio','Sede Rimini','Inglese','Gruppo in arrivo','Receptionist','Housekeeping','Turnario','menu bar','opera protel mews ericsoft cloud scrigno passepartout welcome bedzzle cloudbeds zak suite'];
for(const[role,l,pagina,titolo]of[['emp','el','richieste','Richieste'],['fom','de','richieste','Richieste'],['manager','pl','staff','Personale']]){console.log({emp:'Dipendente',fom:'Capo reparto',manager:'Direzione'}[role]+' in '+l);const {w,errs,T}=await boot({role,published:true}),d=w.document;await wait(150);
 T.members.find(m=>m.id===w.eval('D.me.id')).lang=l;w.eval('loadAll().then(()=>render())');for(let i=0;i<60&&w.eval('lingua()')!==l;i++)await wait(50);
 const D=diz(l),resta=italiano(l,LORO),no=[],invis=[];let n=0;const voci=[...new Set(w.eval('navItems().map(x=>x.id)'))];
 for(const v of voci){w.eval('closeModal();ui.tab='+JSON.stringify(v)+';render()');await wait(130);const tw=d.createTreeWalker(d.querySelector('#app'),4);let k;
  while((k=tw.nextNode())){const p=k.parentElement,t=k.nodeValue.replace(/\s+/g,' ').trim();if(!t||/^(SCRIPT|STYLE)$/.test(p.nodeName))continue;n++;if(t.includes('\u2060'))invis.push([v,t]);if(p.closest('[data-notr],textarea'))continue;const r=resta(t);if(r.length)no.push([v,t.slice(0,90),r.slice(0,4)])}}
 w.eval("ui.tab='"+pagina+"';render()");await wait(130);const h2=flat(d.querySelector('#app main h2'));ok('lingua caricata e titolo della pagina tradotto',w.eval('lingua()')===l&&!!D.f[titolo]&&h2===D.f[titolo],[w.eval('lingua()'),h2,titolo,D.f[titolo]]);
 ok(voci.length+' pagine, '+n+' scritte: niente italiano',n>300&&!no.length,[no.length,...no.slice(0,8)]);ok('nessun segno invisibile',!invis.length,invis.slice(0,4));ok('nessun errore',!errs.length,errs.slice(0,3))}

// Value: protects=chi si iscrive da solo trova domande, reparti e turni nella sua lingua, e il server accetta i codici dei turni; fails_when=i nomi pronti restano in italiano
//   o un nome greco dà un codice che non è di lettere latine (il server lo cambierebbe in "T"); why_new=in app i nomi salvati non si traducono più; seam=finto server
console.log('Questionario del piano Gratis');
for(const l of['el','fr','it']){const {w,errs}=await boot({role:'manager'}),d=w.document;for(let i=0;i<100&&!w.eval('!!(D&&D.me)');i++)await wait(100);w.eval(`localStorage.setItem('turnario-lingua','${l}');D.me.lang='${l}'`);await w.eval(`caricaLingua('${l}')`);
 const resta=l==='it'?()=>[]:italiano(l,[...LORO,'mario esempio it part time']),no=[];let P=null;w.eval("wzOpen({name:'Prova'});ui.wz.quick=true;ui.wz.ans.biz={choice:'hotel'};wzRender()");
 for(let i=0;i<25;i++){await wait(15);const s=w.eval('(()=>{const s=wzSteps()[ui.wz.i];return JSON.stringify({id:s.id,type:s.type,o:(s.options||[]).map(o=>String(o[0]))})})()'),q=JSON.parse(s);
  const tw=d.createTreeWalker(d.getElementById('wz'),4);let k;while((k=tw.nextNode())){const p=k.parentElement,t=k.nodeValue.replace(/\s+/g,' ').trim();if(!t||p.closest('[data-notr],script,style,textarea'))continue;const r=resta(t);if(r.length)no.push([q.id,t.slice(0,90),r.slice(0,4)])}
  if(q.type==='summary')break;if(q.id==='depts')for(const o of q.o.slice(0,3))w.eval('A.wzpick('+JSON.stringify(o)+')');else if(q.type==='single'&&q.o.length&&!w.eval('wzA(wzSteps()[ui.wz.i].id).choice'))w.eval('A.wzpick('+JSON.stringify(q.o[0])+')');await w.eval('A.wznext()')}
 try{P=JSON.parse(w.eval('JSON.stringify(wzDepts())'))}catch(e){P=String(e)}
 const turni=Array.isArray(P)?P.flatMap(r=>r.shifts||[]):[],codici=turni.map(s=>s.code);
 ok(l+': domande senza italiano',!no.length,no.slice(0,6));ok(l+': reparti e turni con nomi della lingua e codici di lettere latine',turni.length>3&&codici.every(c=>/^[A-Z]{1,2}$/.test(c)&&c!=='R')&&(l==='it'?turni.some(s=>s.name==='Mattina'):turni.every(s=>!resta(s.name).length)&&P.every(r=>!resta(r.name).length)),[P&&P.map?P.map(r=>[r.name,(r.shifts||[]).map(s=>s.code+' '+s.name)]):P]);ok(l+': nessun errore',!errs.length,errs.slice(0,3))}
// Value: protects=il link con ?lang= apre l'app in quella lingua senza cambiare il profilo, e uno scritto male non la rompe; fails_when=si accetta come lingua una parola
//   che esiste in ogni oggetto (constructor), e la pagina cerca un dizionario che non c'è; why_new=il link lo può scrivere chiunque; seam=finto server
console.log('Link con la lingua');
for(const[q,l]of[['de','de'],['constructor','it'],['toString','it'],['xx','it']]){const {w,errs}=await boot({role:'emp',published:true,coda:'?lang='+q}),d=w.document;for(let i=0;i<60&&!(w.eval('!!(D&&D.me)')&&w.eval('lingua()')===l);i++)await wait(50);await wait(150);
 const v=flat(d.querySelector('nav .on, .tabbar .on, #app nav'))||flat(d.querySelector('#app'));ok('?lang='+q+': pagina in '+l+', profilo italiano',w.eval('lingua()')===l&&w.eval('D.me.lang||"it"')==='it'&&d.documentElement.lang===l&&v.length>3&&!errs.length,[w.eval('lingua()'),d.documentElement.lang,v.slice(0,60),errs.slice(0,2)])}
console.log(bad?`LINGUE: ${bad} PROBLEMI`:'LINGUE: TUTTO OK');process.exit(bad?1:0);
