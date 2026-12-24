// Ogni pagina, ogni finestra e ogni opzione dell'app disegnate davvero, in tutte le lingue, su tre schermi: computer (Edge), iPhone (motore di
// Safari), telefono vero (Chrome di Android). Dati finti, niente rete: l'indirizzo è inventato e tutto il resto è bloccato.
// Cerca: pagina più larga dello schermo, finestre più larghe del loro riquadro, scritte tagliate o fuori dal pulsante, colori fuori dalla
// tavolozza, scritte che si leggono male. Salva la foto delle pagine (e delle finestre con FINESTRE=1).
// Uso: node schermate.mjs <cartella dell'app> <pc|wk|tel> <larghezza|iphone|tel> <cartella di uscita> <ruolo:lingua[:stato[:tema[:piano]]] …>
import fs from 'node:fs';import path from 'node:path';import { createRequire } from 'node:module';import { pathToFileURL, fileURLToPath } from 'node:url';
const QUI = path.dirname(fileURLToPath(import.meta.url));
const [cart, motore, largo, uscita, ...casi] = process.argv.slice(2);
const FOTO = process.env.FOTO !== '0', FINESTRE = process.env.FINESTRE === '1', PARALLELI = +process.env.PARALLELI || (motore === 'tel' ? 1 : 4);
fs.mkdirSync(uscita, { recursive: true });
const pw = createRequire(process.env.PW)('playwright');
const { boot } = await import(pathToFileURL(cart + '/tests/ui/h.mjs').href);
const H = fs.readFileSync(cart + '/tests/ui/h.mjs', 'utf8');
const html = fs.readFileSync(cart + '/index.html', 'utf8').replace(/<script src=[^>]*><\/script>/g, '').replace(/<link[^>]*leaflet[^>]*>/g, '');
const pezzo = (t, a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('non trovo ' + a); return t.slice(i, j); };
const FINTO = pezzo(H, 'const q=(t)=>', 'const dom=new JSDOM');
const URLO = 'https://prova.test/turnario/';

// il giro (tutte le pagine, tutti i pulsanti, tutte le finestre) è lo stesso delle prove interne: qui misura e fotografa invece di leggere le frasi
let G = fs.readFileSync(QUI + '/giro-base.mjs', 'utf8'); G = G.slice(G.indexOf('const RUOLO=process.argv[2]'));
const cambia = (a, b) => { const n = G.split(a).length - 1; if (n !== 1) throw new Error(n + ' volte: ' + a.slice(0, 80)); G = G.replace(a, () => b); };
G = G.replace(/const \{w,errs,T:DB\}=await boot\([^\n]*?\);const doc=w\.document;w\.__T=DB;/, 'const w=window,errs=window.__errs,doc=document;');
if (/await boot\(/.test(G)) throw new Error('boot');
cambia('const intere={};const guarda=(dove,sel)=>{', "const intere={};const guarda=(dove,sel)=>{try{window.__misura(dove,sel)}catch(e){window.__errs.push('misura: '+e.message)}");
cambia("loadAll().then(()=>render())`);await wait(500);", "loadAll().then(()=>render())`);await wait(500);{const l=process.env.LINGUA;for(let i=0;i<80&&l&&l!=='it'&&!w.eval(\"TRAD['\"+l+\"']\");i++)await wait(100);w.eval('render()');await wait(200)}");
cambia("await ferma();guarda(v,'#app');", "await ferma();guarda(v,'#app');await window.__scatta(v);");
cambia("if(!M)return;guarda(dove,'#modal');if(liv>=2)return;", "if(!M)return;guarda(dove,'#modal');if(window.__finestre)await window.__scatta(dove);if(liv>=2)return;");
G = G.slice(0, G.indexOf('fs.writeFileSync('));

// misure nella pagina
const MISURA = `(()=>{const out=window.__guai=[],visti=new Set();window.__viste=0;window.__colori={};
const breve=e=>(e.innerText||e.textContent||'').replace(/\\s+/g,' ').trim().slice(0,90);
const chi=e=>e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.trim().replace(/\\s+/g,'.'):'');
const segna=(tipo,dove,e,px,altro)=>{const k=tipo+'|'+chi(e)+'|'+breve(e).replace(/\\d+/g,'#')+(altro||'');if(visti.has(k))return;visti.add(k);out.push({tipo,dove,el:chi(e),px:Math.round(px*10)/10,testo:breve(e),altro})};
const scorre=(e,fin)=>{let p=e.parentElement;while(p&&p!==fin){if(/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX))return true;p=p.parentElement}return false};
const rgba=c=>{const m=/rgba?\\(([^)]+)\\)/.exec(c);if(!m){const s=/color\\(srgb ([^)]+)\\)/.exec(c);if(!s)return null;const v=s[1].split(/[ \\/]+/).map(Number);return[v[0]*255,v[1]*255,v[2]*255,v[3]===undefined?1:v[3]]}const v=m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);return[v[0],v[1],v[2],v[3]===undefined?1:v[3]]};
const tinta=([r,g,b])=>{r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m;if(!d)return{h:0,s:0,v:M};let h=M===r?((g-b)/d)%6:M===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360;return{h,s:d/M,v:M,c:d}};
const lum=([r,g,b])=>{const f=x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
const sopra=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);
const fondo=e=>{const L=[];let p=e,img=false;while(p){const cs=getComputedStyle(p),c=rgba(cs.backgroundColor);if(cs.backgroundImage!=='none')img=true;if(c&&c[3]>0){L.push(c);if(c[3]>=.98)break}p=p.parentElement}let f=matchMedia('(prefers-color-scheme: dark)').matches?[0,0,0,1]:[255,255,255,1];for(const c of L.reverse())f=sopra(c,f);return{f,img}};
// tavolozza: neri, grigi e blu; rosso, verde e ambra solo per dire qualcosa (errore, fatto, attenzione)
const famiglia=c=>{const t=tinta(c);if(c[3]<.08||t.c<.09||t.s<.16)return null;if(t.h>=192&&t.h<=238)return null;if(t.h<=16||t.h>=344)return 'rosso';if(t.h>=24&&t.h<=54)return 'ambra';if(t.h>=95&&t.h<=168)return 'verde';return 'fuori'};
window.__misura=(dove,sel)=>{const root=typeof sel==='string'?document.querySelector(sel):sel;if(!root)return;window.__viste++;const W=document.documentElement.clientWidth;
 if(document.documentElement.scrollWidth>W){const L=[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>W+.5&&!scorre(e,document.body)});for(const e of L.filter(e=>!L.some(x=>x!==e&&e.contains(x))))segna('pagina più larga',dove,e,e.getBoundingClientRect().right-W)}
 const box=root.id==='modal'?root.querySelector('.box'):null;if(box&&box.scrollWidth>box.clientWidth+1){const R=box.getBoundingClientRect(),L=[...box.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>R.right-1&&!scorre(e,box)});for(const e of L.filter(e=>!L.some(x=>x!==e&&e.contains(x))))segna('finestra più larga',dove,e,e.getBoundingClientRect().right-R.right)}
 for(const e of root.querySelectorAll('button,.tag,.chip,a.btn,summary,th,td,label,select,.seg button,.badge,small,b,h1,h2,h3')){if(!e.offsetWidth)continue;const cs=getComputedStyle(e);if(e.tagName==='SELECT')continue;const t=breve(e);if(!t)continue;
  if(/hidden|clip/.test(cs.overflowX)&&e.scrollWidth>e.clientWidth+1){segna('scritta tagliata',dove,e,e.scrollWidth-e.clientWidth);continue}
  if(cs.display==='inline'||/auto|scroll/.test(cs.overflowX))continue;const g=document.createRange();g.selectNodeContents(e);const r=g.getBoundingClientRect(),b=e.getBoundingClientRect(),pul=/^(BUTTON|SUMMARY) |tag|chip|badge/.test(e.tagName+' '+e.className);
  if(r.width&&(r.right>b.right+1.5||r.left<b.left-1.5)&&pul)segna('scritta fuori dal riquadro',dove,e,Math.max(r.right-b.right,b.left-r.left));else if(r.width&&pul&&parseFloat(cs.paddingLeft)>=8&&(r.right>b.right-4||r.left<b.left+4))segna('scritta attaccata al bordo',dove,e,Math.max(r.right-b.right,b.left-r.left)+4);
  if(e.tagName==='BUTTON'&&r.height>b.height+2&&r.width)segna('scritta più alta del pulsante',dove,e,r.height-b.height)}
 // parole spezzate a metà: una parola intera non sta nella sua colonna
 const tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n,prec=null;while((n=tw.nextNode())){const v=n.nodeValue;if(!/\\S/.test(v)||!n.parentElement||!n.parentElement.offsetWidth)continue;const e=n.parentElement;
  if(prec&&/^[A-Za-z0-9\\u00c0-\\u03ff]/.test(v)&&/[A-Za-z0-9\\u00c0-\\u03ff,;]$/.test(prec.nodeValue)){const g1=document.createRange(),g2=document.createRange(),L=prec.nodeValue.length;g1.setStart(prec,L-1);g1.setEnd(prec,L);g2.setStart(n,0);g2.setEnd(n,1);const x=g1.getBoundingClientRect(),y=g2.getBoundingClientRect();if(x.width&&y.width&&Math.abs(x.bottom-y.bottom)<6&&Math.abs(y.left-x.right)<1.2)segna('parole attaccate',dove,e,0,prec.nodeValue.slice(-24)+'|'+v.slice(0,24))}prec=n;
  if(/[A-Za-zÀ-ɏΑ-ώ]{4}/.test(v)&&!e.closest('[data-notr],textarea,.itorig'))for(const m of v.matchAll(/[A-Za-zÀ-ɏͰ-Ͽἀ-῿]{4,}/g)){const g=document.createRange();g.setStart(n,m.index);g.setEnd(n,m.index+m[0].length);const q=g.getClientRects();if(q.length>1&&q[q.length-1].top>q[0].top+4){segna('parola spezzata',dove,e,0,m[0]);break}}
  const cs=getComputedStyle(e);if(cs.visibility==='hidden'||+cs.opacity<.35)continue;const c=rgba(cs.color);if(!c)continue;const F=fondo(e);if(F.img)continue;const t=sopra(c,F.f),a=lum(t),b=lum(F.f),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<3&&!e.closest('[disabled],.off,.disabled')&&/[A-Za-z0-9À-ɏΑ-ώ]/.test(v))segna('si legge male',dove,e,k,cs.color+' su '+F.f.slice(0,3).map(Math.round).join(',')+' in '+(e.parentElement?chi(e.parentElement)+' «'+breve(e.parentElement)+'»':''))}
 for(const e of [root,...root.querySelectorAll('*')]){if(!e.offsetWidth)continue;const cs=getComputedStyle(e);for(const[q,v]of[['fondo',cs.backgroundColor],['scritta',e.childNodes.length&&[...e.childNodes].some(x=>x.nodeType===3&&/[A-Za-z0-9]/.test(x.nodeValue))?cs.color:''],['bordo',parseFloat(cs.borderTopWidth)?cs.borderTopColor:'']]){const c=v&&rgba(v);if(!c)continue;const f=famiglia(c);if(!f)continue;const k=f+' '+q+' '+v;const x=window.__colori[k]=window.__colori[k]||{n:0,dove,el:chi(e),testo:breve(e).slice(0,40)};x.n++}}}})();`;

let br, telefono = null;
if (motore === 'tel') { const T = await import(pathToFileURL(QUI + '/../../pw/tel.mjs').href); telefono = { T, ...(await T.collegaTelefono()) }; br = telefono.browser; }
else br = motore === 'wk' ? await pw.webkit.launch({ headless: true }) : await pw.chromium.launch({ channel: process.env.CANALE || 'msedge', headless: true });
const CTX = { locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block' };
const opz = (tema) => largo === 'iphone' ? { ...pw.devices[process.env.IPHONE || 'iPhone 15'], ...CTX, colorScheme: tema } : { viewport: { width: +largo, height: +process.env.ALTO || 800 }, deviceScaleFactor: 1, ...CTX, colorScheme: tema };
const NOMI = ['Chiara Lombardi', 'Marco Esposito', 'Youssef Benali', 'Francesca Romano', 'Alessandro Ferraris', 'Elena Conti', 'Davide Marchetti'];
let presa = ''; const fatti = [], t0 = Date.now(), JSONL = (l) => fs.readFileSync(path.join(cart, 'lingue', l + '.json'), 'utf8');

async function caso(c) {
  const [ruolo, lingua, stato = '', tema = 'light', piano = ''] = c.split(':');
  const { w, T } = await boot({ role: { emp: 'emp', head: 'fom', manager: 'manager' }[ruolo], published: stato !== 'vuoto' });
  if (piano) T.businesses[0].plan = piano;
  T.members.forEach((m) => { const k = /^m(\d)$/.exec(m.id); if (k) m.name = NOMI[(k[1] - 1) % NOMI.length]; });
  let ctx, p;
  if (telefono) { ctx = telefono.page.context(); p = telefono.page; await p.emulateMedia({ colorScheme: tema }); }
  else { ctx = await br.newContext(opz(tema)); p = await ctx.newPage(); }
  const sigla = c.replace(/:/g, '-').replace(/-+$/, ''), foto = [], errori = [];
  const rotta = (r) => (r.request().url().startsWith(URLO) && r.request().resourceType() === 'document' ? r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }) : r.abort());
  await p.route('**/*', rotta);
  const ponte = async (tipo, dato) => {
    if (tipo === 'api') { const r = await w.fetch('x', { body: dato }); return JSON.stringify(await r.json()); }
    if (tipo === 'lingua') return JSONL(dato);
    if (tipo === 'foto') { if (!FOTO) return ''; if (telefono) await telefono.controlla(); const f = `${sigla}__${dato.replace(/[^\w]+/g, '-').slice(0, 60)}.jpg`; try { const d = await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.style.display = 'none'; scrollTo(0, 0); const b = document.querySelector('#modal .box'); return { w: innerWidth, h: b && b.offsetWidth ? innerHeight : Math.min(document.documentElement.scrollHeight, innerHeight * 3) }; }); await p.waitForTimeout(120); await p.screenshot({ path: path.join(uscita, f), type: 'jpeg', quality: 72, ...(telefono ? {} : { fullPage: true, clip: { x: 0, y: 0, width: d.w, height: d.h } }) }); await p.evaluate(() => { const t = document.getElementById('toast'); if (t) t.style.display = ''; }); foto.push(f); } catch (e) { errori.push('foto ' + dato + ': ' + e.message.slice(0, 80)); } return ''; }
  };
  if (!p.__ponte) { p.__ponte = { f: ponte }; const P = p.__ponte; await p.exposeFunction('__ponte', (a, b) => P.f(a, b)); } else p.__ponte.f = ponte;
  const dial = (d) => d.accept().catch(() => {}); p.on('dialog', dial);
  const script = await p.addInitScript(({ T, FINTO, now, finestre }) => {
    if (location.hostname !== 'prova.test') return;
    window.__errs = []; window.__finestre = finestre; addEventListener('error', (e) => window.__errs.push(e.message));
    const RD = Date, off = new RD(now).getTime() - RD.now(); function FD(...a) { if (!new.target) return new RD(RD.now() + off).toString(); return a.length ? new RD(...a) : new RD(RD.now() + off); } FD.prototype = RD.prototype; FD.now = () => RD.now() + off; FD.UTC = RD.UTC; FD.parse = RD.parse; window.Date = FD;
    window.__T = JSON.parse(T); const sb = new Function('T', 'process', FINTO + ';return sb')(window.__T, { env: {} }); const fisso = { createClient: () => sb }; Object.defineProperty(window, 'supabase', { get: () => fisso, set() {} });
    try { localStorage.clear(); ['emp', 'lead', 'dir'].forEach((k) => localStorage.setItem('turnario:tour:' + k, '1')); localStorage.setItem('turnario:pk-offerta', String(Date.now() + 9e9)); } catch (_) {}
    window.print = () => {}; window.open = () => null;
    if (navigator.share) { navigator.share = async () => {}; navigator.canShare = () => true; }
    if (window.Notification) { try { Notification.requestPermission = async () => 'denied'; } catch (_) {} }
    addEventListener('click', (e) => { const t = e.target, a = t && t.closest && t.closest('a[href]'); if (t && t.type === 'file') e.preventDefault(); if (a && !a.href.startsWith('blob:') && (!/^https?:/.test(a.href) || new URL(a.href).host !== location.host)) e.preventDefault(); }, true); window.__scatta = (d) => window.__ponte('foto', d);
    window.fetch = async (u, o) => { const li = /lingue\/([a-z]+)\.json/.exec(String(u)); const j = li ? await window.__ponte('lingua', li[1]) : await window.__ponte('api', o && typeof o.body === 'string' ? o.body : '{}'); return { ok: true, status: 200, json: async () => JSON.parse(j) }; };
  }, { T: JSON.stringify(T), FINTO, now: '2026-12-19T10:00:00', finestre: FINESTRE });
  const t1 = Date.now(); let r;
  try {
    await p.goto(URLO + '?p=' + sigla, { waitUntil: 'load' }); await p.waitForTimeout(500); await p.evaluate(MISURA);
    const corpo = `(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),process={env:{LINGUA:${JSON.stringify(lingua)},STATO:${JSON.stringify(stato)}},argv:['','',${JSON.stringify(ruolo)}]};const console={log:x=>window.__note=(window.__note||[]).concat(String(x))};\n${G}\nreturn{guai:window.__guai,viste:window.__viste,colori:window.__colori,errs:window.__errs,note:window.__note||[],pagine:voci.length,lingua:document.documentElement.lang}})()`;
    r = await Promise.race([p.evaluate(corpo), new Promise((_, j) => setTimeout(() => j(new Error('troppo lento')), +process.env.MASSIMO || 240000))]);
  } catch (e) { r = { guai: [], colori: {}, viste: await p.evaluate(() => window.__viste).catch(() => 0), errs: ['GIRO: ' + e.message.slice(0, 300)], note: [] }; }
  if (presa) throw new Error(presa); // giro interrotto: non vale, si rifà
  p.off('dialog', dial); await p.unroute('**/*', rotta).catch(() => {});
  if (script && script.dispose) await script.dispose().catch(() => {});
  if (!telefono) await ctx.close();
  fatti.push({ caso: c, motore, largo, secondi: Math.round((Date.now() - t1) / 1000), foto, ...r, errs: [...r.errs, ...errori] });
  console.log(`${c}: ${r.pagine || '?'} pagine, ${r.viste} schermate, lingua ${r.lingua}, ${r.guai.length} da guardare, ${foto.length} foto, ${Math.round((Date.now() - t1) / 1000)} s${r.errs.length + errori.length ? ', errori: ' + [...new Set([...r.errs, ...errori])].slice(0, 4).join(' / ') : ''}${r.note.length ? ', note: ' + r.note.slice(0, 3).join(' / ') : ''}`);
  fs.writeFileSync(path.join(uscita, 'esito-' + sigla + '.json'), JSON.stringify(fatti[fatti.length - 1]));
}
// Il telefono lo usa anche un'altra sessione (regola di Nicolò): mentre provo, davanti deve esserci Chrome con la MIA pagina. Se no mi fermo del tutto,
// non premo niente e lascio il telefono com'è: questo giro si rifà quando torna alla Home.
const coda = [...casi]; let ko = 0;
if (telefono) {
  let guardo = false;
  // la prima scheda dell'elenco di Chrome è quella che si vede: deve essere la mia (la pagina, se glielo chiedo, dice sempre di essere visibile)
  const davanti = async () => { for (let k = 0; k < 2; k++) try { const l = (await (await fetch('http://127.0.0.1:9222/json/list', { signal: AbortSignal.timeout(2500) })).json()).filter((t) => t.type === 'page'); return !!l[0] && /(?:nicolomilan\.github\.io|prova\.test)\/turnario\/(?!sito)/.test(l[0].url); } catch (_) {} return false; };
  telefono.controlla = async () => {
    if (presa) throw new Error(presa);
    const r = telefono.T.telefonoPronto(), mia = r.chrome && r.sveglio && await davanti();
    if (mia) return;
    presa = 'TELEFONO PRESO DA UN ALTRO LAVORO (' + (r.chrome ? 'in Chrome c\'è un\'altra pagina' : (r.top.match(/ u\d+ ([^ }]+)/) || [])[1] || r.err || r.top) + ')';
    telefono.T.cedi(); coda.length = 0;
    telefono.page.goto('https://nicolomilan.github.io/turnario/', { waitUntil: 'commit', timeout: 15000 }).catch(() => {}); // ferma il giro nella mia scheda, che resta nascosta
    throw new Error(presa);
  };
  telefono.guardia = setInterval(async () => { if (guardo || presa) return; guardo = true; try { await telefono.controlla(); } catch (e) { console.log(e.message); } guardo = false; }, 3000);
}
await Promise.all([...Array(Math.min(PARALLELI, casi.length))].map(async () => { let c; while ((c = coda.shift())) try { await caso(c); } catch (e) { ko++; console.log(c + ': NON RIUSCITO ' + e.message.slice(0, 300)); if (telefono) coda.length = 0; } }));
if (telefono) { clearInterval(telefono.guardia); await telefono.page.emulateMedia({ colorScheme: null }).catch(() => {}); await telefono.page.goto('https://nicolomilan.github.io/turnario/', { waitUntil: 'load', timeout: 30000 }).catch(() => {}); telefono.T.tornaAllaHome(); }
await br.close().catch(() => {});
console.log('finito in', Math.round((Date.now() - t0) / 1000) + ' s'); process.exit(presa ? 76 : ko ? 1 : 0);
