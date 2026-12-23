// scrive come avvisi di GitHub la fine dell'uscita dei test falliti
import { readFileSync, existsSync } from 'node:fs';
const tutto = readFileSync('/tmp/tutto.txt', 'utf8'), pulisci = (s) => s.replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A');
const nomi = [...new Set([...tutto.matchAll(/(?:FALLITO|ERRORE in) (t\d+)/g)].map((m) => m[1]))];
for (const t of nomi) { const f = `/tmp/out-${t}.txt`; const u = existsSync(f) ? readFileSync(f, 'utf8') : ''; console.log(`::error title=${t}::` + pulisci(u.split('\n').filter((r) => !/^\s*(ok|✓)/i.test(r)).slice(-60).join('\n').slice(-6000))); }
console.log('::notice title=riassunto::' + pulisci(tutto.split('\n').slice(-40).join('\n').slice(-5000)));
