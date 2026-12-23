// Frasi dell'app in dieci lingue (docs/LINGUE.md). Uso, dalla cartella del progetto:
//   node strumenti/lingue.mjs cerca "3 turni da confermare"     come viene un testo in ogni lingua
//   node strumenti/lingue.mjs aggiungi frasi.txt                aggiunge o corregge frasi: una riga in italiano, poi en=… de=… (riga vuota tra una frase e l'altra)
import fs from 'node:fs';
import {faiTraduttore} from '../supabase/functions/api/trad.js';
import SRV from '../supabase/functions/api/lingue.js';

const LINGUE = ['en', 'de', 'fr', 'es', 'pt', 'nl', 'pl', 'el', 'hr'], TRE_FORME = ['pl', 'hr'];
const file = (f) => new URL('../' + f, import.meta.url);
const leggi = (l) => JSON.parse(fs.readFileSync(file(`lingue/${l}.json`), 'utf8'));
// una frase per riga: si legge e si confronta meglio
const elenco = (o) => '{' + Object.entries(o).map(([k, v]) => '\n' + JSON.stringify(k) + ':' + JSON.stringify(v)).join(',') + '\n}';
const righe = (D) => `{"d":${JSON.stringify(D.d)},\n"c":${elenco(D.c)},\n"f":${elenco(D.f)}}`;
const [, , comando, dato] = process.argv;
const buchi = (s) => [...new Set([...s.matchAll(/\{(\d+)/g)].map((m) => m[1]))].sort().join();

if (comando === 'cerca' && dato) {
  for (const l of LINGUE) console.log(l, faiTraduttore(l, leggi(l), () => new Set(), null)(dato).replace(/\u2060/g, ''));
} else if (comando === 'aggiungi' && dato) {
  const errori = [], frasi = fs.readFileSync(dato, 'utf8').replace(/\r/g, '').trim().split(/\n\s*\n/).map((b) => {
    const [prima, ...altre] = b.split('\n'), server = prima.startsWith('server '), it = (server ? prima.slice(7) : prima).replace(/\s+/g, ' ').trim();
    const t = Object.fromEntries(altre.map((r) => [r.slice(0, 2), r.slice(3).trim()]));
    if (/<\/?[a-z]/i.test(it)) errori.push(`"${it}": senza segni HTML, un pezzo per volta`);
    for (const l of LINGUE) {
      if (!t[l]) errori.push(`"${it}": manca ${l}`);
      else if (buchi(it) !== buchi(t[l])) errori.push(`"${it}": in ${l} i buchi sono diversi`);
      else for (const m of t[l].matchAll(/\{[+-]?\d+:([^}]*)\}/g)) if (m[1].split('|').length !== (TRE_FORME.includes(l) ? 3 : 2)) errori.push(`"${it}": in ${l} il plurale vuole ${TRE_FORME.includes(l) ? 3 : 2} forme`);
    }
    return { it, server, t };
  });
  if (errori.length) { console.log(errori.join('\n') + '\nNiente cambiato.'); process.exit(1); }
  for (const l of LINGUE) {
    const D = leggi(l);
    for (const f of frasi) { D.f[f.it] = f.t[l]; if (f.server || SRV[l].f[f.it] !== undefined) SRV[l].f[f.it] = f.t[l]; }
    fs.writeFileSync(file(`lingue/${l}.json`), righe(D) + '\n');
  }
  const testa = fs.readFileSync(file('supabase/functions/api/lingue.js'), 'utf8').split('\n')[0];
  fs.writeFileSync(file('supabase/functions/api/lingue.js'), `${testa}\nexport default {\n${Object.entries(SRV).map(([l, D]) => l + ': ' + righe(D)).join(',\n')}\n};\n`);
  console.log(frasi.length + (frasi.length === 1 ? ' frase aggiunta' : ' frasi aggiunte') + ' in nove lingue. Ora: sh tests/ui/run.sh');
} else console.log('Uso: node strumenti/lingue.mjs cerca "testo" | aggiungi file.txt (docs/LINGUE.md)');
