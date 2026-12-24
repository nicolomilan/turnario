// Riassunto delle schermate: raggruppa i difetti uguali in più lingue. Uso: node leggi.mjs <cartella di uscita> [tipo] [massimo]
import fs from 'node:fs';import path from 'node:path';
const [, , cart, filtro = '', max = '60'] = process.argv;
const F = fs.readdirSync(cart).filter((f) => /^esito-.*\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(cart, f), 'utf8')));
let viste = 0, foto = 0; const err = {}, G = {}, C = {};
for (const x of F) {
  viste += x.viste || 0; foto += x.foto.length; for (const e of new Set(x.errs)) (err[e] = err[e] || []).push(x.caso);
  for (const g of x.guai) { const k = g.tipo + ' | ' + g.dove.replace(/\s*\(avviso\)/, '') + ' | ' + g.el; const y = G[k] = G[k] || { n: 0, casi: new Set(), max: 0, es: [] }; y.n++; y.casi.add(x.caso.split(':').slice(1, 2).join() + '/' + x.caso.split(':')[0][0]); y.max = Math.max(y.max, g.px); y.es.push([x.caso.split(':')[1], g.altro && g.tipo === 'parola spezzata' ? g.altro + ' in «' + g.testo + '»' : g.testo + (g.altro ? ' [' + g.altro + ']' : '')]); }
  for (const [k, v] of Object.entries(x.colori || {})) { const y = C[k] = C[k] || { n: 0, dove: v.dove, el: v.el, testo: v.testo, casi: new Set() }; y.n += v.n; y.casi.add(x.caso); }
}
console.log(F.length + ' giri, ' + viste + ' schermate misurate, ' + foto + ' foto');
for (const [e, c] of Object.entries(err)) console.log('ERRORE ' + e.slice(0, 200) + ' · ' + c.join(' '));
if (filtro === 'colori') { for (const [k, v] of Object.entries(C).sort((a, b) => b[1].n - a[1].n).slice(0, +max)) console.log(k.padEnd(44) + String(v.n).padStart(6) + '  ' + v.dove + ' · ' + v.el.slice(0, 60) + ' · ' + v.testo); process.exit(0); }
const L = Object.entries(G).filter(([k]) => !filtro || k.startsWith(filtro)).sort((a, b) => a[0].localeCompare(b[0]) || b[1].n - a[1].n), T = {};
for (const [k, v] of L) T[k.split(' | ')[0]] = (T[k.split(' | ')[0]] || 0) + 1; console.log(JSON.stringify(T));
for (const [k, v] of L.slice(0, +max)) console.log(`${k}  ×${v.n} max ${v.max} [${[...v.casi].join(' ')}]\n      ${v.es.slice(0, 3).map(([l, t]) => l + ': ' + t.slice(0, 130)).join('\n      ')}`);
if (L.length > +max) console.log('… altri ' + (L.length - max));
