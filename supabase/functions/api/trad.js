// Traduttore di Turnario. L'app e il server scrivono in italiano: per le altre lingue ogni testo passa da qui.
// Lo stesso codice sta in index.html (tra i segni "traduttore"): se cambi uno, copia nell'altro (lo controlla t87).
// Dizionario, uno per lingua in lingue/<sigla>.json (docs/LINGUE.md):
//   f = frasi. {0} è un nome, una data o un numero; {1=giorno|giorni} è una di queste parole; nella traduzione {0:Tag|Tage} è il plurale
//       di {0} e {-1:…} o {+1:…} il plurale del numero scritto subito prima o subito dopo (quello in grassetto, per esempio)
//   c = frasi corte che si traducono in modi diversi: [testo prima, testo dopo, traduzione]
//   d = giorni, mesi e forma delle date
/* traduttore: inizio */
function faiTraduttore(lingua,dz,nomi,prima){
  const F=dz.f||{},C=dz.c||{},G=dz.d,PL=new Intl.PluralRules(lingua==='pt'?'pt-PT':lingua),memo=new Map();
  const GG=['dom','lun','mar','mer','gio','ven','sab'],GL=['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'];
  const MM=['gen','feb','mar','apr','mag','giu','lug','ago','set','ott','nov','dic'],ML=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
  const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),SEGNATA=/\u2060[^\u2060]*\u2060/g,lettere=s=>s.replace(SEGNATA,'').replace(/[^A-Za-zÀ-ÿ]/g,'').length;
  // solo numeri, orari e simboli: niente da tradurre
  const muto=t=>!/[A-Za-zÀ-ÿ]/.test(t);
  // le frasi con i buchi, dalla più precisa alla più generica
  const BUCO=/\{(\d+)(?:=([^}]*))?\}/g,modelli=[];
  for(const k of Object.keys(F)){if(k.indexOf('{')<0||k.search(BUCO)<0)continue;const lit=[];let i=0,peso=0;
    k.replace(BUCO,(m,b,a,p)=>{lit.push(k.slice(i,p));i=p+m.length;if(a)peso+=Math.min(...a.split('|').map(lettere));return m});lit.push(k.slice(i));
    modelli.push({k,peso:peso+lit.reduce((s,x)=>s+lettere(x),0),lung:lit.join('').length,ch:lit.reduce((a,b)=>b.length>a.length?b:a,'').trim(),re:null,n:null})}
  modelli.sort((a,b)=>b.peso-a.peso||b.lung-a.lung);
  const apri=m=>{let re='',i=0,u=null;m.n=[];m.k.replace(BUCO,(x,b,a,p)=>{const lit=m.k.slice(i,p);i=p+x.length;if(a===undefined&&!lit&&u&&u.libero){u.push(+b);return x}
    re+=esc(lit)+(a===undefined?'(.+?)':'('+a.split('|').map(esc).join('|')+')');u=[+b];u.libero=a===undefined;m.n.push(u);return x});m.re=new RegExp('^'+re+esc(m.k.slice(i))+'$')};
  // date: "Mar 22 dic", "22 dicembre 2026", "Dicembre 2026", "Mar 22"
  const mesi=ML.concat(MM).join('|'),RD=new RegExp('(?:(^|[^A-Za-zÀ-ÿ])('+GL.concat(GG).join('|')+')\\.?,? )?(^|[^\\d:.,/]|\\b)(\\d{1,2}) ('+mesi+')(?![A-Za-zÀ-ÿ])\\.?(?:,? (\\d{4})(?!\\d))?','gi');
  const RG=new RegExp('(^|[^A-Za-zÀ-ÿ])('+GL.concat(GG).join('|')+') (\\d{1,2})(?![\\d:.,/′%]|[ -]?[A-Za-zÀ-ÿ°])','gi'),RM=new RegExp('(^|[^A-Za-zÀ-ÿ])('+ML.join('|')+') (\\d{4})(?!\\d)','gi');
  const maiusc=s=>s[0]!==s[0].toLowerCase(),alza=(s,su)=>su?s[0].toUpperCase()+s.slice(1):lingua==='de'||lingua==='en'?s:s[0].toLowerCase()+s.slice(1);
  const giorno=g=>{const k=g.toLowerCase(),i=GL.indexOf(k);return alza(i>=0?G.gl[i]:G.g3[GG.indexOf(k)],maiusc(g))};
  const forma=(m,o)=>m.replace(/\{(\w)\}/g,(_,x)=>o[x]);
  // una data già scritta nella lingua giusta sta tra due segni invisibili (U+2060): non si tocca
  const date=t=>t.indexOf('\u2060')<0?date0(t):t.split(/(\u2060[^\u2060]*\u2060)/).map((x,i)=>i%2?x:date0(x)).join('');
  const date0=t=>/\d/.test(t)?t.replace(RD,(_,p1,g,p2,d,m,a)=>{const k=m.toLowerCase(),i=ML.indexOf(k),lunga=i>=0,o={g:g?giorno(g):'',d,m:lunga?G.ml[i]:G.m3[MM.indexOf(k)]};
      return(p1||'')+(g?'':p2||'')+forma(g?(lunga?G.gdml:G.gdm):(lunga?G.dml:G.dm),o)+(a?forma(lunga?G.al:G.a,{a}):'')})
    .replace(RM,(_,p,m,a)=>p+forma(G.ma,{m:maiusc(m)?G.ms[ML.indexOf(m.toLowerCase())]:G.ms[ML.indexOf(m.toLowerCase())].replace(/^./,x=>lingua==='de'||lingua==='en'?x:x.toLowerCase()),a}))
    .replace(RG,(_,p,g,d)=>p+forma(G.gd,{g:giorno(g),d})):t;
  const nudo=t=>t.replace(SEGNATA,' ').replace(RD,' ').replace(RM,' ').replace(RG,' ');
  const numero=(s,ultimo)=>{const a=String(s||'').match(/\d+(?:[.,]\d+)?/g);return a?+(ultimo?a[a.length-1]:a[0]).replace(',','.'):2};
  const plurale=(f,n)=>{const c=PL.select(Math.abs(n));return f.length<3?f[c==='one'?0:f.length-1]:f[c==='one'?0:c==='few'||(c==='other'&&lingua==='pl')?1:2]};
  const fermo=t=>muto(t)||nomi().has(t)||/^\u2060[^\u2060]*\u2060$/.test(t)||/^\S+@\S+\.\S+$|^https?:\S+$/.test(t);// nomi, date già scritte, email e indirizzi
  // il pezzo che sta in un buco: un nome resta com'è, il resto si traduce
  const valore=(c,g)=>{if(g>4||fermo(c))return c;const z=/^(\s*)([\s\S]*?)(\s*)$/.exec(c);return z[1]+trad(z[2],null,g+1)+z[3]};
  const usciti=new Set(Object.values(F));// parole già tradotte dalla pagina
  const noto=c=>fermo(c)||F[c]!==undefined||usciti.has(c)||muto(nudo(c))||/^[A-ZÀ-Þ0-9 .·–-]+$/.test(c)||(prima&&!!prima(c));
  // due buchi attaccati ("dal {1}{2}." con "3 lug al 5 lug"): si prova ogni punto di taglio e vince quello che lascia meno parole in italiano
  const costo=(c,g)=>!c||noto(c.trim())?0:g>4?lettere(c):pezzo(c,null,g+1)[1];
  const dividi=(v,n,g)=>{if(n.length<2)return[[v],costo(v,g)];let b=null;for(let i=v.length;i>=0;i--){if(i&&i<v.length&&(/[A-Za-zÀ-ÿ0-9]/.test(v[i])||/\s/.test(v[i-1])))continue;const r=dividi(v.slice(i),n.slice(1),g),c=costo(v.slice(0,i),g)+r[1]+(i?0:.5);if(!b||c<b[1])b=[[v.slice(0,i)].concat(r[0]),c];if(!c)break}return b};
  const riempi=(v,cap,g,cx)=>v.indexOf('{')<0?v:v.replace(/\{([-+]?\d+)(?::([^}]*))?\}/g,(_,i,f)=>f===undefined?(cap[i]===undefined?'':valore(cap[i],g)):plurale(f.split('|'),numero(i==='-1'?cx&&cx()[0]:i==='+1'?cx&&cx()[1]:cap[i],i==='-1')));
  // stessa parola, traduzioni diverse: decide il testo che ha vicino
  const vicino=(p,t)=>{if(!p)return t?0:1;if(!t)return 0;if(p===t)return 2;if(p.search(BUCO)<0)return 0;const m={k:p};apri(m);return m.re.test(t)?2:0};
  const scegli=(k,cx)=>{const L=C[k];if(!L||!cx)return F[k];const[p,d]=cx();let v=F[k],b=0;for(const[a,z,x]of L){const s=vicino(a,p)+vicino(z,d);if(s>b){b=s;v=x}}return b>1?v:F[k]};
  const SEP=[' · ',' — ',' – ',' → ',' | ','; ',': ',' / ',' + ',' (',', '];
  // cerca torna [testo tradotto, lettere rimaste in italiano]: tra più strade vince quella che ne lascia meno
  const ORA=/(\d{1,2}:\d{2}(?: ?[–-] ?\d{1,2}:\d{2})?)/;
  function cerca(k,cx,g,app){
    if(prima){const e=prima(k);if(e)return[e,0]}
    if(F[k]!==undefined)return[riempi(scegli(k,cx),[],g,cx),0];
    if(muto(nudo(k)))return[date(k),0];
    // un giorno o un mese da solo ("lun", "dic")
    const z=k.toLowerCase();if(GG.includes(z)||GL.includes(z))return[giorno(k),0];if(MM.includes(z))return[alza(G.m3[MM.indexOf(z)],maiusc(k)),0];
    // più giorni in fila ("Lun Mer Ven")
    const gs=k.split(' ');if(gs.length>1&&gs.every(x=>GG.includes(x.toLowerCase())))return[gs.map(giorno).join(' '),0];
    const tutte=lettere(k);let best=[date(k),tutte],viste=0;const prova=(t,m)=>{if(m<best[1])best=[t,m];return best[1]===0};
    const unisci=(a,sep)=>{let m=0;const t=a.map(x=>{const r=pezzo(x,null,g+1);m+=r[1];return r[0]}).join(sep);return[t,m]};
    for(const m of modelli){if(m.ch&&k.indexOf(m.ch)<0)continue;if(!m.re)apri(m);const q=m.re.exec(k);if(!q)continue;const cap=[],nn=[].concat(...m.n);m.n.forEach((n,i)=>{if(n.length<2){if(cap[n[0]]===undefined)cap[n[0]]=q[i+1]}else dividi(q[i+1],n,g)[0].forEach((x,j)=>{if(cap[n[j]]===undefined)cap[n[j]]=x})});
      // un nome che non conosco pesa poco; un pezzo con altre frasi dentro pesa per intero
      let resto=0;for(const n of new Set(nn)){const c=cap[n].trim();if(noto(c))continue;const r=g>4?1:pezzo(c,null,g+1)[1];resto+=r===0?0:/ · |[.!?;:] | — | → /.test(c)?r:Math.min(r,1)}
      if(m.peso<6&&!nn.every(n=>noto(cap[n].trim())||pezzo(cap[n],null,g+1)[1]===0))continue;
      if(prova(riempi(scegli(m.k,cx),cap,g,cx),resto))return best;if(++viste>3)break}
    if(g>5)return best;
    // segni davanti o in fondo ("🔔 Attiva", "Riposo:"), poi frase per frase, poi i pezzi tra un separatore e l'altro, poi quelli tra gli orari
    const q=/^([^A-Za-zÀ-ÿ0-9{]*)([\s\S]*?)([^A-Za-zÀ-ÿ0-9}]*)$/.exec(k);
    // la parentesi o le virgolette che chiudono restano con la frase: "… (riposi o giorni di fila)."
    if(q){const c=q[3][0],n=x=>q[2].split(x).length-1;if((c===')'&&n('(')>n(')'))||(c==='"'&&n('"')%2)){q[2]+=c;q[3]=q[3].slice(1)}}
    if(q&&q[2]&&q[2]!==k){const r=pezzo(q[2],cx,g+1,app);if(prova(q[1]+r[0]+q[3],r[1]))return best}
    const fr=k.replace(/([.!?…]["”»)]?) (?=[A-ZÀ-Þ"“«(])/g,'$1\u0003').split('\u0003');if(fr.length>1){const r=unisci(fr,' ');if(prova(r[0],r[1]))return best}
    for(const s of SEP){if(k.indexOf(s)<0)continue;const r=unisci(k.split(s),s);if((s!==', '||r[1]===0)&&prova(r[0],r[1]))return best}
    // numero e parola ("25 Natale")
    const nu=/^(\d+(?:[.,]\d+)?) (\D[\s\S]*)$/.exec(k);if(nu){const r=pezzo(nu[2],null,g+1,true);if(prova(nu[1]+' '+r[0],r[1]))return best}
    if(ORA.test(k)){const a=k.split(ORA);if(a.length>1){let m=0;const t=a.map((x,i)=>{if(i%2||!lettere(x))return x;const z=/^(\s*)([\s\S]*?)(\s*)$/.exec(x),r=pezzo(z[2],null,g+1);m+=r[1];return z[1]+r[0]+z[3]}).join('');prova(t,m)}}
    return best}
  // un testo o un suo pezzo, ricordando quelli già visti. Un testo uguale a un nome resta com'è; con app è di sicuro una parola dell'app, anche se
  // una persona si chiama così ("Natale", "Domenica")
  function pezzo(t,cx,g,app){const k=String(t).replace(/\s+/g,' ').trim();if(!k||(fermo(k)&&!(app&&nomi().has(k))))return[t,0];let r=memo.get(k);if(!r){let usato=false;r=cerca(k,cx?()=>{usato=true;return cx()}:null,g,app);if(!usato){if(memo.size>6000)memo.clear();memo.set(k,r)}}return r[0]===k?[t,r[1]]:r}
  // t: il testo italiano; cx: funzione che dà il testo prima e quello dopo (serve solo alle frasi corte che cambiano); app: vedi pezzo
  const trad=(t,cx,g=0,app)=>t==null?t:pezzo(t,cx,g,app)[0];
  trad.vuota=()=>memo.clear();trad.dz=dz;return trad}
/* traduttore: fine */
export { faiTraduttore };
