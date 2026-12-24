// Diagnosi: toccare una casella del planning con il motore di Safari. Uso: node cella.mjs <app> <foto>
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const pw = createRequire(process.env.PW || import.meta.url)('playwright');
const [,, A, F] = process.argv, QUI = path.dirname(fileURLToPath(import.meta.url)); fs.mkdirSync(F, { recursive: true });
const righe = [], di = (...x) => { const t = x.map(y => typeof y === 'string' ? y : JSON.stringify(y)).join(' '); righe.push(t); console.log(t); };
const p0 = spawn(process.execPath, [path.join(QUI, 'finto-sito.mjs'), A, 8911, 'completo'], { stdio: ['ignore', 'pipe', 'pipe'] });
await new Promise((si, no) => { p0.stdout.on('data', d => /pronto/.test(String(d)) && si()); p0.stderr.on('data', d => console.log('server!', String(d).slice(0, 300))); setTimeout(() => no(new Error('server lento')), 90000); });
const base = 'http://localhost:8911', T = await (await fetch(base + '/__T')).json(), oggi = new Date().toISOString().slice(0, 10);
const b = process.env.MOTORE === 'edge' ? await pw.chromium.launch({ channel: 'msedge' }) : await pw.webkit.launch();
try {
  const c = await b.newContext({ ...pw.devices['iPhone 15'], locale: 'it-IT', serviceWorkers: 'block' }), p = await c.newPage();
  p.on('pageerror', e => di('ERRORE PAGINA', String(e).slice(0, 300)));
  await p.goto(`${base}/turnario/?chi=elena`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => { try { return ui.view === 'app' && !!D.me; } catch (_) { return false; } }, null, { timeout: 30000 }); await p.waitForTimeout(400);
  const a = T.assignments.filter(x => ['marco', 'giulia', 'pietro', 'sara', 'luca'].includes(x.member_id) && x.day > oggi && x.code === 'M').sort((x, y) => x.day < y.day ? -1 : 1)[0], g = String(+a.day.slice(8) - 1), m = a.day.slice(0, 7);
  await p.evaluate(m => { ui.month = m; ui.dept = 'fo'; return loadAll().then(() => { ui.tab = 'turni'; render(); }); }, m); await p.waitForTimeout(500);
  await p.evaluate(() => { window.__ev = []; for (const t of ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'click', 'contextmenu', 'scroll']) addEventListener(t, e => { const q = e.target, r = q.closest ? q.closest('[data-act]') : null; __ev.push(t + ':' + (q.tagName || 'doc') + (r ? '[' + r.dataset.act + ' ' + r.dataset.v + ']' : '') + '@' + Math.round(e.clientX || 0) + ',' + Math.round(e.clientY || 0) + (e.button ? ' b' + e.button : '')); }, true); });
  const stato = async t => { di(t, await p.evaluate(() => { const x = window.__ev.slice(-24); window.__ev.length = 0; return { ev: x, modale: (document.querySelector('#modal .box') || {}).textContent?.replace(/\s+/g, ' ').slice(0, 160) || null, blocco: ui.lockMode || null, scroll: [scrollX, scrollY], dopo: [...document.querySelectorAll('.gridwrap')].map(w => [w.scrollLeft, w.scrollWidth, w.clientWidth]) }; })); };
  const dove = q => q.evaluate(e => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return { r: [r.left, r.top, r.width, r.height].map(Math.round), vista: [innerWidth, innerHeight, visualViewport.width, visualViewport.scale], sotto: document.elementsFromPoint(x, y).slice(0, 4).map(k => k.tagName + '.' + k.className + (k.dataset && k.dataset.v ? '{' + k.dataset.v + '}' : '')) }; });
  const chiudi = async () => { await p.evaluate(() => { closeModal(); ui.lockMode = false; }); await p.waitForTimeout(300); };
  const cella = v => p.locator(`[data-act="cell"][data-v="${v}"]:visible`).first();
  // 1: come nella prova
  let q = cella(a.member_id + '|' + g); await q.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150); di('cella', a.member_id + '|' + g, await dove(q)); await p.screenshot({ path: F + '/c1-prima.jpg', type: 'jpeg', quality: 80 });
  await q.tap({ timeout: 8000 }); await p.waitForTimeout(700); await stato('TOCCO 1'); await p.screenshot({ path: F + '/c1-dopo.jpg', type: 'jpeg', quality: 80 }); await chiudi();
  // 2: di nuovo, con la griglia ferma da un pezzo
  await p.waitForTimeout(800); di('di nuovo', await dove(q)); await q.tap({ timeout: 8000 }); await p.waitForTimeout(700); await stato('TOCCO 2'); await chiudi();
  // 3: con il clic
  await q.click({ timeout: 8000 }); await p.waitForTimeout(700); await stato('CLIC'); await chiudi();
  // 4: una casella già in vista, senza scorrere di lato
  await p.evaluate(() => document.querySelectorAll('.gridwrap').forEach(w => { w.scrollLeft = 0; })); await p.waitForTimeout(400);
  for (const v of ['sara|1', 'marco|2', 'luca|3']) { q = cella(v); await q.evaluate(e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); di('cella', v, await dove(q)); await q.tap({ timeout: 8000 }).catch(e => di('tap no', String(e).slice(0, 200))); await p.waitForTimeout(700); await stato('TOCCO ' + v); await chiudi(); }
  // 5: a metà della griglia
  await p.evaluate(v => { const e = document.querySelector(`[data-act="cell"][data-v="${v}"]`); e.scrollIntoView({ block: 'center', inline: 'center' }); }, a.member_id + '|' + g); await p.waitForTimeout(500); q = cella(a.member_id + '|' + g); di('al centro', await dove(q)); await q.tap({ timeout: 8000 }).catch(e => di('tap no', String(e).slice(0, 200))); await p.waitForTimeout(700); await stato('TOCCO al centro'); await p.screenshot({ path: F + '/c5-dopo.jpg', type: 'jpeg', quality: 80 });
} catch (e) { di('INTERROTTO', String(e.stack || e).slice(0, 700)); }
await b.close(); p0.kill();
console.log('::notice title=cella::' + righe.join('\n').replace(/%/g, '%25').replace(/\r?\n/g, '%0A').slice(0, 60000)); process.exit(0);
