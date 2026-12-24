// La pagina del video per chi installa, con il motore di Safari e lo schermo di un iPhone. Uso: node guida.mjs <cartella dell'app> <cartella delle foto>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
const pw = createRequire(process.env.PW || import.meta.url)('playwright');
const [,, A, F] = process.argv; fs.mkdirSync(F, { recursive: true });
const tipi = { '.html': 'text/html; charset=utf-8', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => {
  const f = path.join(A, decodeURIComponent(q.url.split('?')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  const N = fs.statSync(f).size, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''), a = m ? +m[1] : 0, z = m && m[2] ? Math.min(+m[2], N - 1) : N - 1;
  r.writeHead(m ? 206 : 200, { 'content-type': tipi[path.extname(f)] || 'application/octet-stream', 'accept-ranges': 'bytes', 'content-length': z - a + 1, ...(m ? { 'content-range': `bytes ${a}-${z}/${N}` } : {}) });
  fs.createReadStream(f, { start: a, end: z }).on('error', () => {}).pipe(r);
}).listen(0);
await new Promise(r => srv.on('listening', r));
const U = 'http://127.0.0.1:' + srv.address().port + '/installatore.html';
const b = await pw.webkit.launch(); let ko = 0; const righe = [];
const di = t => { righe.push(t); console.log(t); };
const ok = (n, c, x) => { if (!c) ko++; di((c ? '✓ ' : '✗ ') + n + (c ? '' : ' → ' + JSON.stringify(x))); };
const giro = async (nome, sigla, tema) => {
  const c = await b.newContext({ ...pw.devices[nome], colorScheme: tema, locale: 'it-IT' }), p = await c.newPage(), err = [], D = nome + ' ' + tema + ': ';
  p.on('pageerror', e => err.push(String(e))); p.on('console', m => m.type() === 'error' && err.push(m.text()));
  await p.goto(U, { waitUntil: 'load' });
  const pronto = await p.waitForFunction(() => document.getElementById('film').readyState > 0, null, { timeout: 30000 }).then(() => true, () => false);
  const stato = () => p.evaluate(() => { const v = document.getElementById('film'); return { t: v.currentTime, fermo: v.paused, d: v.duration, pronto: v.readyState, err: v.error && v.error.message, l: v.videoWidth, titolo: document.getElementById('adesso').textContent, largo: document.documentElement.scrollWidth, finestra: innerWidth }; });
  let s = await stato();
  ok(D + 'il video si carica (durata e misura giuste)', pronto && Math.abs(s.d - 1973.76) < 2 && s.l === 1920 && !s.err, s);
  ok(D + 'niente scorrimento di lato', s.largo <= s.finestra, s);
  await p.screenshot({ path: `${F}/${sigla}-1.jpg`, type: 'jpeg', quality: 85 });
  const a = p.locator('a[href="#tel-libero"]'), t = +(await a.getAttribute('data-t'));
  await a.scrollIntoViewIfNeeded(); await a.tap(); await p.waitForTimeout(3500); s = await stato();
  ok(D + 'un tocco su un argomento porta il video lì', Math.abs(s.t - t) < 6 && /Chiedere un giorno libero/.test(s.titolo), { t, s });
  const prima = s.t; await p.waitForTimeout(2500); s = await stato();
  ok(D + 'il video va avanti da solo dopo il tocco', !s.fermo && s.t > prima + 1, { prima, s });
  await p.screenshot({ path: `${F}/${sigla}-2.jpg`, type: 'jpeg', quality: 85 });
  if (!/landscape/.test(nome)) {
    await p.evaluate(() => window.scrollTo(0, 1500)); await p.waitForTimeout(500);
    ok(D + 'il video resta in alto mentre si scorre', await p.evaluate(() => { const r = document.getElementById('film').getBoundingClientRect(); return r.top >= -1 && r.bottom < innerHeight / 2 + 40; }), await p.evaluate(() => document.getElementById('film').getBoundingClientRect().toJSON()));
    await p.screenshot({ path: `${F}/${sigla}-3.jpg`, type: 'jpeg', quality: 85 });
  }
  const bassi = await p.evaluate(() => [...document.querySelectorAll('.capitoli a,.b,.theme,.login,.brand')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 39.5).map(e => e.textContent.trim().slice(0, 30)));
  ok(D + 'righe e pulsanti facili da toccare', !bassi.length, bassi);
  await p.tap('#dopo'); await p.waitForTimeout(900); s = await stato(); ok(D + '«Dopo» passa all’argomento seguente', !/Chiedere un giorno libero/.test(s.titolo), s);
  await p.evaluate(() => { const v = document.getElementById('film'); v.currentTime = 760; return v.play().catch(() => {}); }); await p.waitForTimeout(2500);
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(800);
  ok(D + 'ricaricata su un argomento, offre di riprendere', /#tel-/.test(p.url()) && /Riprendi da 12:4/.test(await p.textContent('#riprendi')) && !(await p.evaluate(() => document.getElementById('riprendi').hidden)), await p.textContent('#riprendi'));
  await p.goto('about:blank'); await p.goto(U + '#conviene', { waitUntil: 'load' });
  await p.waitForFunction(() => /Conviene assumere/.test(document.getElementById('adesso').textContent), null, { timeout: 20000 }).catch(() => {}); s = await stato();
  ok(D + 'il link a un argomento apre quello', /Conviene assumere/.test(s.titolo) && s.fermo, s);
  ok(D + 'nessun errore', !err.length, err); await c.close();
};
const lavori = [['iPhone 15', 'i15', 'light'], ['iPhone 15', 'i15-scuro', 'dark'], ['iPhone SE (3rd gen)', 'se', 'light'], ['iPhone 15 landscape', 'i15-lato', 'dark']];
for (let i = 0; i < lavori.length; i += 2) await Promise.all(lavori.slice(i, i + 2).map(x => giro(...x).catch(e => { ko++; di('✗ ' + x[1] + ' ' + String(e).slice(0, 400)); })));
await b.close(); srv.close(); di(ko ? ko + ' PROBLEMI' : 'GUIDA SU IPHONE: TUTTO OK');
console.log('::notice title=guida::' + righe.join('\n').replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A'));
fs.writeFileSync(F + '/esito.txt', righe.join('\n') + '\n'); process.exit(ko ? 1 : 0);
