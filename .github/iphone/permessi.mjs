// Turnario v160 con il motore di Safari e lo schermo di un iPhone: pagina vera, server vero, database finto in memoria (nessun dato, nessuna rete).
// Uso: node permessi.mjs <cartella dell'app> <cartella delle foto>    PW = package.json con playwright, MOTORE=edge per provarlo in locale
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const pw = createRequire(process.env.PW || import.meta.url)('playwright');
const [,, A, F] = process.argv, QUI = path.dirname(fileURLToPath(import.meta.url)); fs.mkdirSync(F, { recursive: true });
let ko = 0; const righe = [], di = t => { righe.push(t); console.log(t); };
const ok = (n, c, x) => { if (!c) ko++; di((c ? '✓ ' : '✗ ') + n + (c ? '' : ' → ' + JSON.stringify(x === undefined ? null : x).slice(0, 500))); };
const LINGUE = ['it', 'en', 'de', 'fr', 'es', 'pt', 'nl', 'pl', 'el', 'hr'];

async function server(porta, piano) {
  const p = spawn(process.execPath, [path.join(QUI, 'finto-sito.mjs'), A, porta, piano], { stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((si, no) => { p.stdout.on('data', d => /pronto/.test(String(d)) && si()); p.stderr.on('data', d => console.log('server!', String(d).slice(0, 300))); p.on('exit', c => no(new Error('server chiuso ' + c))); setTimeout(() => no(new Error('server lento')), 90000); });
  const base = 'http://localhost:' + porta;
  return { base, T: async () => (await fetch(base + '/__T')).json(), metti: o => fetch(base + '/__T', { method: 'POST', body: JSON.stringify(o) }), chiudi: () => p.kill() };
}
const b = process.env.MOTORE === 'edge' ? await pw.chromium.launch({ channel: 'msedge' }) : await pw.webkit.launch();
async function apri(s, chi, nome, tema, sigla) {
  const c = await b.newContext({ ...pw.devices[nome], colorScheme: tema, locale: 'it-IT', serviceWorkers: 'block' }), p = await c.newPage(), err = [];
  p.on('pageerror', e => err.push(String(e).slice(0, 300))); p.on('console', m => m.type() === 'error' && !/403|404|favicon|Failed to load resource/i.test(m.text()) && err.push(m.text().slice(0, 300)));
  await p.goto(`${s.base}/turnario/?chi=${chi}`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => { try { return ui.view === 'app' && !!D.me; } catch (_) { return false; } }, null, { timeout: 30000 }); await p.waitForTimeout(400);
  let n = 0;
  return { c, p, err,
    tab: async t => { await p.evaluate(t => { closeModal(); ui.tab = t; render(); scrollTo(0, 0); }, t); await p.waitForTimeout(350); },
    // il tocco vero, sul pulsante portato a metà schermo (le barre in alto e in basso coprono i bordi)
    tocca: async (a, v, k = 0) => { const q = p.locator(`[data-act="${a}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`).nth(k); await q.waitFor({ timeout: 8000 }); await q.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); await q.tap({ timeout: 8000 }); await p.waitForTimeout(500); },
    finestra: async () => (await p.evaluate(() => (document.querySelector('#modal .box') || {}).textContent || '')).replace(/[\s\u2060]+/g, ' ').trim(),
    testo: async () => (await p.evaluate(() => (document.querySelector('#app main') || {}).textContent || '')).replace(/[\s\u2060]+/g, ' ').trim(),
    lato: () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    // campi e pulsanti della finestra tutti dentro lo schermo, e facili da toccare
    dentro: () => p.evaluate(() => [...document.querySelectorAll('#modal .box button,#modal .box input,#modal .box label.permo')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 24) || e.id || e.name, Math.round(r.left), Math.round(r.right), Math.round(r.height), e.type]; }).filter(([, l, r, alto, tipo]) => l < 0 || r > innerWidth + .5 || (alto < 32 && tipo !== 'radio'))),
    foto: async t => p.screenshot({ path: `${F}/${sigla}-${chi}-${++n}-${t}.jpg`, type: 'jpeg', quality: 82 }) };
}
const domani = () => new Date().toISOString().slice(0, 10);

async function giro(nome, sigla, tema, porta) {
  const D = `${nome} ${tema}: `, s = await server(porta, 'completo');
  try {
    const T = await s.T(), a = T.assignments.filter(x => ['marco', 'giulia', 'pietro', 'sara', 'luca'].includes(x.member_id) && x.day > domani() && x.code === 'M').sort((x, y) => x.day < y.day ? -1 : 1)[0], g = String(+a.day.slice(8) - 1), m = a.day.slice(0, 7);
    // chi lavora chiede
    const q = await apri(s, a.member_id, nome, tema, sigla); await q.p.evaluate(m => { ui.month = m; return loadAll().then(() => { ui.tab = 'mese'; render(); }); }, m); await q.p.waitForTimeout(300);
    ok(D + 'niente scorrimento di lato ne "I miei turni"', await q.lato() <= 0, await q.lato());
    await q.tocca('permask', g); await q.foto('chiede'); await q.tocca('permhow', 'out'); await q.p.fill('#pq-a', '11:00'); await q.p.fill('#pq-b', '13:00'); await q.p.waitForTimeout(700);
    ok(D + 'la finestra dice come diventa il turno', /diventa 07:00–11:00, 13:00–15:30\. ?Ore di permesso: 2\./.test(await q.finestra()), await q.finestra());
    ok(D + 'finestra: tutto dentro lo schermo e facile da toccare', !(await q.dentro()).length, await q.dentro()); await q.foto('esco-e-torno');
    await q.p.fill('#pq-n', 'Visita medica'); await q.tocca('permsend'); await q.p.waitForTimeout(700);
    ok(D + 'richiesta inviata, si vede in attesa', !(await q.finestra()) && /Permesso 11:00–13:00 · in attesa/.test(await q.testo()), await q.finestra()); await q.foto('in-attesa');
    await q.tab('ferie'); await q.p.selectOption('#lv-kind', 'permesso'); await q.p.waitForTimeout(300); await q.p.evaluate(() => document.getElementById('lv-kind').scrollIntoView({ block: 'center' })); await q.p.waitForTimeout(200);
    const campi = await q.p.evaluate(() => ['lv-from', 'lv-h1', 'lv-h2'].map(i => { const r = document.getElementById(i).getBoundingClientRect(); return [i, Math.round(r.left), Math.round(r.right), innerWidth]; }));
    ok(D + 'Ferie e permessi: giorno e ore dentro il riquadro, niente scorrimento', campi.every(([, l, r, w]) => l >= 0 && r <= w - 8) && await q.lato() <= 0, campi); await q.foto('ferie');
    // il capo decide
    const c = await apri(s, 'elena', nome, tema, sigla); await c.tab('richieste'); await c.p.waitForTimeout(800); await c.foto('richieste'); await c.tocca('permok');
    ok(D + 'il capo ha tre strade, nessuna già scelta', await c.p.evaluate(() => { const x = [...document.querySelectorAll('#modal input[name=pm]')]; return x.length === 3 && !x.some(e => e.checked); }), await c.finestra());
    ok(D + 'finestra del capo: tutto dentro lo schermo', !(await c.dentro()).length, await c.dentro());
    await c.p.locator('#modal .permo').first().tap(); await c.p.waitForTimeout(200); await c.foto('decide'); await c.tocca('permgo'); await c.p.waitForTimeout(900);
    let x = (await s.T()).assignments.find(k => k.member_id === a.member_id && k.day === a.day), l = (await s.T()).leaves[0];
    ok(D + 'approvato: due pezzi di turno e due ore', x.custom_start === '07:00' && x.custom_end === '11:00' && x.custom_start2 === '13:00' && x.custom_end2 === '15:30' && l.hours === 2 && l.status === 'approved', [x, l]);
    await c.p.evaluate(m => { ui.month = m; ui.dept = 'fo'; return loadAll().then(() => { ui.tab = 'turni'; render(); }); }, m); await c.p.waitForTimeout(400);
    ok(D + 'sotto la griglia: orario nuovo e permesso', /07:00–11:00 \/ 13:00–15:30.*Permesso 11:00–13:00/.test(await c.testo()), (await c.testo()).slice(-500)); ok(D + 'Planning: niente scorrimento di lato', await c.lato() <= 0, await c.lato());
    await c.tocca('cell', a.member_id + '|' + g); await c.tocca('cellhrs', a.member_id + '|' + g);
    ok(D + 'orario a mano: si parte da quello intero', (await c.p.inputValue('#ch-s')) === '07:00' && (await c.p.inputValue('#ch-e')) === '15:30', await c.finestra()); ok(D + 'finestra dell\'orario: tutto dentro lo schermo', !(await c.dentro()).length, await c.dentro()); await c.foto('orario'); await c.p.evaluate(() => closeModal());
    await q.p.evaluate(() => loadAll().then(() => { ui.tab = 'mese'; render(); })); await q.p.evaluate(g => { const e = [...document.querySelectorAll('.day')].find(e => /Permesso \d/.test(e.textContent)); if (e) e.scrollIntoView({ block: 'center' }); }, g); await q.p.waitForTimeout(250);
    ok(D + 'chi ha chiesto vede il suo orario nuovo', /07:00–11:00 \/ 13:00–15:30/.test(await q.testo()), (await q.testo()).slice(0, 300)); await q.foto('orario-nuovo');
    // prima di calcolare: il mese dopo torna da fare, con un permesso approvato e uno in attesa
    const TT = await s.T(), m2 = TT.months[1].month.slice(0, 7), G = k => m2 + '-' + String(k).padStart(2, '0'), fo = ['elena', 'marco', 'giulia', 'pietro', 'sara', 'luca', 'davide'];
    const L = (id, chi, d, da, al, o = {}) => ({ id, business_id: 'hotel', member_id: chi, kind: 'permesso', date_from: G(d), date_to: G(d), time_from: da, time_to: al, days: 0, hours: 2, status: 'approved', mode: 'short', back: true, note: null, created_at: new Date().toISOString(), ...o });
    await s.metti({ leaves: [L('p1', 'sara', 12, '11:00', '13:00'), L('p2', 'giulia', 20, '16:00', '18:00', { status: 'pending', mode: null })], assignments: TT.assignments.filter(k => k.day < G(1) || !fo.includes(k.member_id)), publications: TT.publications.filter(k => !(k.department_id === 'fo' && k.month.startsWith(m2))) });
    await c.p.evaluate(m => { ui.month = m; return loadAll().then(() => { ui.tab = 'turni'; render(); }); }, m2); await c.p.waitForTimeout(400);
    await c.tocca(await c.p.locator('[data-act="genfull"]:visible').count() ? 'genfull' : 'generate'); await c.p.waitForFunction(() => /Prima di calcolare/.test((document.querySelector('#modal .box') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
    ok(D + 'la scheda "Prima di calcolare" elenca i due permessi', /Sara.*11:00–13:00.*Giulia.*16:00–18:00.*In attesa/.test(await c.finestra()), await c.finestra()); ok(D + 'scheda: tutto dentro lo schermo', !(await c.dentro()).length, await c.dentro()); await c.foto('prima-di-calcolare');
    await c.tocca('pcset', '0|off'); await c.p.waitForTimeout(900); ok(D + '"Giorno libero" si salva', (await s.T()).leaves.find(k => k.id === 'p1').mode === 'off', (await s.T()).leaves);
    await c.tocca('pcgo'); await c.p.waitForSelector('.vcard', { timeout: 40000 }).catch(() => {}); await c.p.waitForTimeout(300);
    ok(D + 'le versioni dicono che quel giorno è libero', /Permessi ?Sara · .*?: ?giorno libero/.test(await c.finestra()), (await c.finestra()).slice(0, 600)); await c.foto('versioni');
    ok(D + 'nessun errore', !q.err.length && !c.err.length, [q.err, c.err]); await q.c.close(); await c.c.close();
  } finally { s.chiudi(); }
}
// piano Turni, direzione: registro con il lucchetto, persone del piano, reparto con un capo; poi la barra in basso in dieci lingue
async function direzione(nome, sigla, tema, porta) {
  const D = `${nome} ${tema}, direzione: `, s = await server(porta, 'turni');
  try {
    const d = await apri(s, 'giorgia', nome, tema, sigla); await d.tab('staff'); ok(D + 'persone del piano', /14 di 15 persone · piano Turni/.test(await d.testo()), (await d.testo()).slice(0, 200)); await d.foto('personale');
    await d.tab('provv'); ok(D + 'registro chiuso, con i piani giusti', /Disponibile con i piani Completo e Senza limiti/.test(await d.testo()), await d.testo()); await d.foto('registro');
    await d.tab('turni'); ok(D + 'può preparare i turni di un reparto con un capo', /Di solito li prepara/.test(await d.testo()) && await d.p.locator('td.c.edit').count() > 100, (await d.testo()).slice(0, 200)); ok(D + 'niente scorrimento di lato', await d.lato() <= 0, await d.lato());
    const stretti = [];
    for (const chi of ['sara', 'giorgia']) { const q = chi === 'giorgia' ? d : await apri(s, chi, nome, tema, sigla);
      for (const l of LINGUE) { await q.p.evaluate(async l => { D.me.lang = l; await caricaLingua(l); ui.tab = 'dashboard'; render(); }, l); await q.p.waitForTimeout(80);
        stretti.push(...(await q.p.evaluate(() => [...document.querySelectorAll('nav.bottom button')].map(e => { const t = e.querySelector('span'); if (!t) return null; const r = document.createRange(); r.selectNodeContents(t); const T = r.getBoundingClientRect(), B = e.getBoundingClientRect(); return [t.textContent, +(T.left - B.left).toFixed(1), +(B.right - T.right).toFixed(1), Math.round(T.height)]; }).filter(x => x && (Math.min(x[1], x[2]) < 2 || x[3] > 24)))).map(x => [chi, l, ...x])); }
      ok(D + 'nessun errore (' + chi + ')', !q.err.length, q.err); if (q !== d) await q.c.close(); }
    ok(D + 'barra in basso: nessuna etichetta tocca il bordo, in dieci lingue', !stretti.length, stretti);
  } finally { s.chiudi(); }
}
// il sito: i due piani da 15 persone, il testo sta nella sua scheda
async function prezzi(nome, sigla, porta) {
  const s = await server(porta, 'turni');
  try {
    const c = await b.newContext({ ...pw.devices[nome], locale: 'it-IT', reducedMotion: 'reduce', serviceWorkers: 'block' }), p = await c.newPage(), male = [];
    for (const l of LINGUE) { await p.goto(s.base + '/turnario/sito.html?lang=' + l + '#prezzi', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(600);
      const x = await p.evaluate(() => { const L = [...document.querySelectorAll('#prezzi li,#prezzi .per')].filter(e => /\b15\b/.test(e.textContent)); return { n: L.length, fuori: L.filter(e => e.scrollWidth > e.clientWidth + 1).length, lato: document.documentElement.scrollWidth - innerWidth, t: L.map(e => e.textContent.trim()) }; });
      if (x.n !== 4 || x.fuori || x.lato > 0 || (l !== 'it' && x.t.some(t => /\b(persone|dipendenti)\b/.test(t)))) male.push([l, x]);
      if (['it', 'el'].includes(l)) { await p.locator('#prezzi').screenshot({ path: F + '/' + sigla + '-prezzi-' + l + '.jpg', type: 'jpeg', quality: 80 }); } }
    ok(nome + ', sito: "15 persone, direzione compresa" nella sua scheda in dieci lingue', !male.length, male); await c.close();
  } finally { s.chiudi(); }
}
const lavori = [() => giro('iPhone 15', 'i15', 'light', 8901), () => giro('iPhone 15', 'i15s', 'dark', 8902), () => giro('iPhone SE (3rd gen)', 'se', 'light', 8903), () => direzione('iPhone SE (3rd gen)', 'se', 'light', 8904), () => prezzi('iPhone 15', 'i15', 8905)];
for (let i = 0; i < lavori.length; i += 2) await Promise.all(lavori.slice(i, i + 2).map((f, k) => f().catch(e => { ko++; di(`✗ giro ${i + k + 1} interrotto: ` + String(e).slice(0, 500)); })));
await b.close(); di(ko ? ko + ' PROBLEMI' : 'PERMESSI SU IPHONE: TUTTO OK');
console.log('::notice title=permessi::' + righe.join('\n').replace(/%/g, '%25').replace(/\r/g, '').replace(/\n/g, '%0A'));
fs.writeFileSync(F + '/esito.txt', righe.join('\n') + '\n'); process.exit(ko ? 1 : 0);
