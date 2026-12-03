// Riassume results.json in last.json (letto da Segreteria e Direttore)
const fs = require('fs');
let r; try { r = JSON.parse(fs.readFileSync('results.json', 'utf8')); } catch (e) { fs.writeFileSync('last.json', JSON.stringify({ ok: 0, ko: 1, sk: 0, failures: ['Nessun risultato: ' + e.message] })); process.exit(0); }
const out = []; let ok = 0, ko = 0, sk = 0;
const clean = (s) => String(s || '').replace(/\u001b\[[0-9;]*m/g, '').split('\n').slice(0, 8).join(' ').slice(0, 700);
const walk = (s) => { (s.suites || []).forEach(walk); (s.specs || []).forEach((sp) => sp.tests.forEach((t) => { const x = t.results[t.results.length - 1] || {}; if (x.status === 'passed') ok++; else if (x.status === 'skipped') sk++; else { ko++; out.push(`- ${sp.title} (${t.projectName}): ${clean(x.error && x.error.message)}`); } })); };
walk(r); (r.errors || []).forEach((e) => { ko++; out.push('- Errore di configurazione: ' + clean(e.message)); });
fs.writeFileSync('last.json', JSON.stringify({ at: new Date().toISOString(), ok, ko, sk, failures: out, sha: process.env.GITHUB_SHA, run: `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` }, null, 1));
console.log(`Collaudo: ${ok} ok, ${ko} falliti, ${sk} saltati`); out.forEach((l) => console.log(l));
