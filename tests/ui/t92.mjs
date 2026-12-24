// v158: la guida video per chi installa (pagina non collegata dal sito) e i video fuori dalla memoria dell'app
import {readFileSync,statSync,readdirSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {JSDOM} from 'jsdom';import vm from 'node:vm';
const ROOT=fileURLToPath(new URL('../../',import.meta.url)),leggi=f=>readFileSync(ROOT+f,'utf8');let guai=0;
const ok=(n,c,x)=>{if(!c)guai++;console.log((c?'  ✓ ':'  ✗ ')+n+(c?'':' → '+JSON.stringify(x)))};

console.log('I video non passano dalla memoria dell\'app');
// Value: protects=chi guarda un video con l'app installata; fails_when=il service worker prende in carico anche i file mp4 (grandi, chiesti a pezzi) o smette di servire la pagina;
//   why_new=la guida pesa decine di MB; seam=service worker vero in una stanza isolata; no_claim=quanto è veloce il video
{const E={},presi=[],W={location:{origin:'https://x.test'},addEventListener:(n,f)=>E[n]=f,skipWaiting(){},clients:{claim(){}},registration:{}};
 vm.runInNewContext(leggi('sw.js'),{self:W,location:W.location,URL,Request:class{constructor(r){Object.assign(this,typeof r==='string'?{url:r}:{url:r.url})}},caches:{open:async()=>({put:async()=>{},addAll:async()=>{}}),match:async()=>null,keys:async()=>[]},fetch:async()=>({clone(){return{}}}),Promise});
 const chiedi=u=>{let preso=false;E.fetch({request:{method:'GET',url:u,mode:'cors',headers:new Map()},respondWith(){preso=true}});return preso};
 ok('un video lo chiede direttamente il browser',!chiedi('https://x.test/turnario/sito/video/installatore-it.mp4?v=1'));
 ok('la pagina dell\'app passa ancora dal service worker',chiedi('https://x.test/turnario/index.html'));
 ok('anche le immagini',chiedi('https://x.test/turnario/icons/icon-192.png'))}

console.log('La guida per chi installa');
// Value: protects=la guida si apre solo da chi ha il link e ogni argomento porta al punto giusto; fails_when=la pagina finisce nei motori di ricerca o in un menu, manca un file, i tempi non sono in ordine o due argomenti hanno lo stesso link;
//   why_new=pagina nuova scritta dal montaggio del video; seam=file veri; no_claim=che cosa dice il video
{const d=new JSDOM(leggi('installatore.html')).window.document,A=[...d.querySelectorAll('.capitoli a[data-t]')],V=d.querySelector('video');
 ok('i motori di ricerca non la mostrano',/noindex/.test(d.querySelector('meta[name=robots]').content));
 const legate=readdirSync(ROOT).filter(f=>/\.(html|js|webmanifest)$/.test(f)&&f!=='installatore.html'&&leggi(f).includes('installatore.html'));ok('nessun\'altra pagina la collega',!legate.length,legate);
 const file=[V.getAttribute('src'),V.getAttribute('poster')].map(x=>x.split('?')[0]),mb=file.map(f=>statSync(ROOT+f).size/1e6);ok('il video e la copertina ci sono, sotto il limite di GitHub (100 MB)',mb[0]>1&&mb[0]<100&&mb[1]>.01,mb);
 const t=A.map(a=>+a.dataset.t);ok('i tempi sono in ordine ('+A.length+' link)',t.length>50&&t.every((x,i)=>Number.isFinite(x)&&x>=0&&(!i||x>=t[i-1])),t.slice(0,8));
 const h=A.map(a=>a.getAttribute('href'));ok('ogni link è diverso e porta a un punto della pagina',new Set(h).size===h.length&&h.every(x=>d.getElementById(x.slice(1))),h.filter((x,i)=>h.indexOf(x)!==i))}
console.log('Riprendere da dove si era arrivati');
// Value: protects=chi guarda mezz'ora di guida in più volte e ritrova il punto; fails_when=la pagina ricaricata con un argomento nel link (l'iPhone lo fa spesso) non propone più di riprendere, o lo propone a chi apre per la prima volta;
//   why_new=trovato con il motore di Safari prima di pubblicare; seam=pagina vera con un video finto; no_claim=la riproduzione, provata sui browser veri
{const apri=(hash,salvato)=>{const w=new JSDOM(leggi('installatore.html'),{url:'https://x.test/turnario/installatore.html'+hash,runScripts:'dangerously',beforeParse(w){w.matchMedia=()=>({matches:false,addEventListener(){}});w.HTMLMediaElement.prototype.load=()=>{};w.HTMLMediaElement.prototype.play=()=>Promise.resolve();if(salvato)w.localStorage.setItem('turnario:guida',String(salvato))}}).window;
  const r=w.document.getElementById('riprendi'),scritta=r.hidden?null:r.textContent;w.close();return scritta},t=+new JSDOM(leggi('installatore.html')).window.document.querySelector('a[href="#tel-libero"]').dataset.t;
 const x=[apri('',0),apri('#tel-libero',0),apri('',1500),apri('#tel-libero',1500),apri('#tel-libero',Math.round(t)+4)];
 ok('la prima volta non lo propone, nemmeno da un link diretto',x[0]===null&&x[1]===null,x);ok('la volta dopo sì',x[2]==='Riprendi da 25:00',x);
 ok('anche se la pagina si riapre su un argomento',x[3]==='Riprendi da 25:00',x);ok('non lo propone se il punto è quello dell\'argomento',x[4]===null,x)}
console.log(guai?`T92: ${guai} PROBLEMI`:'T92: TUTTO OK');process.exit(guai?1:0);
