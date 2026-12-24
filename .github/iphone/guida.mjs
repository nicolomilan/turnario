// Il sito di presentazione online, con il motore di Safari e gli schermi dell'iPhone. Sola lettura: foto e misure.
// Uso: node guida.mjs <ignorata> <cartella delle foto>   (MOTORE=edge per provare lo strumento sul computer)
import { createRequire } from 'node:module';
import fs from 'node:fs';
const pw = createRequire(process.env.PW || import.meta.url)('playwright');
const F = process.argv[3]; fs.mkdirSync(F, { recursive: true });
const SITO = process.env.SITO || 'https://nicolomilan.github.io/turnario/';
const b = process.env.MOTORE === 'edge' ? await pw.chromium.launch({ channel: 'msedge' }) : await pw.webkit.launch();
const righe = []; let ko = 0;
const di = t => { righe.push(t); console.log(t); };
const ok = (n, c, x) => { if (!c) ko++; di((c ? '✓ ' : '✗ ') + n + (c ? '' : ' → ' + JSON.stringify(x))); };
const foto = (p, n) => p.screenshot({ path: F + '/' + n + '.jpg', type: 'jpeg', quality: 78, scale: 'css' });

const nuova = async (nome, tema, url, visti) => {
  const c = await b.newContext({ ...pw.devices[nome], colorScheme: tema, locale: 'it-IT' });
  await c.addInitScript(v => { window.__COLLAUDO = 1; try { if (v) sessionStorage.setItem('turnario-trepassi', '{"far":3,"done":true}'); } catch (_) {} }, visti);
  const p = await c.newPage(), err = [];
  p.on('pageerror', e => err.push(String(e))); p.on('console', m => m.type() === 'error' && err.push(m.text()));
  await p.goto(SITO + url, { waitUntil: 'load', timeout: 45000 }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900);
  return { c, p, err };
};
const scorri = (p, y, passo = 90) => p.evaluate(([y, passo]) => new Promise(r => { const da = scrollY, d = y - da, n = Math.max(1, Math.ceil(Math.abs(d) / passo)); let i = 0; (function f() { i++; scrollTo({ top: da + d * i / n, behavior: 'instant' }); if (i < n) requestAnimationFrame(f); else setTimeout(r, 300); })(); }), [y, passo]);
const misura = p => p.evaluate(() => {
  const W = innerWidth, male = [];
  const vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && +s.opacity > .05 && r.bottom > 0 && r.top < innerHeight; };
  const tag = e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : '') + ' "' + (e.textContent || '').trim().slice(0, 34).replace(/\s+/g, ' ') + '"';
  const chiuso = e => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(x).overflowX)) return true; return false; };
  for (const e of document.querySelectorAll('body *')) {
    if (e.children.length || !vis(e) || !(e.textContent || '').trim()) continue;
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if ((r.right > W + 1 || r.left < -1) && !chiuso(e)) male.push('esce di lato: ' + tag(e) + ' ' + Math.round(r.left) + '…' + Math.round(r.right));
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && s.overflowX !== 'visible') male.push('tagliato: ' + tag(e));
  }
  return { largo: document.documentElement.scrollWidth - W, male: [...new Set(male)].slice(0, 8) };
});
const stato = p => p.evaluate(() => {
  const d = document.documentElement, pin = document.getElementById('pin'), r = pin.getBoundingClientRect(), q = pin.querySelector('.pin-in').getBoundingClientRect(), on = document.querySelector('#pin .steps>div.on');
  return { classi: [...d.classList].filter(x => /^(lockt|pin|hint|iv)/.test(x)).join(' '), y: Math.round(scrollY), corsia: Math.round(r.top) + '/' + Math.round(r.height), scena: +q.top.toFixed(1), passo: [...document.querySelectorAll('#pin .steps>div')].indexOf(on) + 1, p: [...document.querySelectorAll('.sc')].map(x => x.style.getPropertyValue('--p')).join(' '), titolo: on ? on.innerText.replace(/\s+/g, ' ').slice(0, 60) : '' };
});
const dito = (p, dy) => p.evaluate(dy => new Promise(r => {
  const X = innerWidth / 2, Y = innerHeight * .7, T = document.querySelector('#pin .scene') || document.body;
  const manda = (t, y, su) => { const e = new Event(t, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'touches', { value: su ? [] : [{ clientX: X, clientY: y }] }); T.dispatchEvent(e); };
  manda('touchstart', Y); let i = 0; (function f() { i++; manda('touchmove', Y + dy * i / 10); if (i < 10) requestAnimationFrame(f); else { manda('touchend', Y + dy, true); r(); } })();
}), dy);
const trema = p => p.evaluate(() => new Promise(r => { const q = document.querySelector('#pin .pin-in'), t0 = performance.now(), v = []; (function f() { v.push(q.getBoundingClientRect().top); if (performance.now() - t0 < 1200) requestAnimationFrame(f); else r([Math.min(...v), Math.max(...v)].map(x => +x.toFixed(1))); })(); }));

const sezioni = async (nome, sigla, tema) => {
  const { c, p, err } = await nuova(nome, tema, 'sito.html?lang=it', true), D = nome + ' ' + tema + ': ';
  const fine = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight), passo = await p.evaluate(() => Math.round(innerHeight * .8)); let n = 0; const tutti = [];
  for (let y = 0; y <= fine + passo; y += passo) { await scorri(p, Math.min(y, fine)); await p.waitForTimeout(650); const m = await misura(p); if (m.largo > 0) tutti.push('la pagina scorre di lato di ' + m.largo); tutti.push(...m.male); await foto(p, sigla + '-' + tema + '-' + String(++n).padStart(2, '0')); if (n > 34) break; }
  ok(D + 'sito, ' + n + ' schermate: niente fuori posto', !tutti.length, [...new Set(tutti)].slice(0, 14)); ok(D + 'sito: nessun errore', !err.length, err.slice(0, 4)); await c.close();
};
const passi = async (nome, sigla, tema) => {
  const { c, p, err } = await nuova(nome, tema, 'sito.html?lang=it', false), D = nome + ' ' + tema + ', Tre passi: ';
  const top = await p.evaluate(() => document.getElementById('pin').getBoundingClientRect().top + scrollY), H = await p.evaluate(() => innerHeight);
  await scorri(p, top - H); await scorri(p, top + 30, 28); const S = [await stato(p)];
  di('  ' + D + 'arrivo   ' + JSON.stringify(S[0])); ok(D + 'arrivando la sezione si ferma', /lockt/.test(S[0].classi), S[0]);
  const t = await trema(p); ok(D + 'da ferma non trema', t[1] - t[0] <= 2 || Math.abs(t[0]) > 40, t); di('  ' + D + 'posizione della scena in 1,2 secondi: ' + t.join(' … ')); await p.waitForTimeout(2600);
  for (let i = 1; i <= 3; i++) {
    const s = await stato(p); di('  ' + D + 'passo ' + i + '  ' + JSON.stringify(s)); await foto(p, sigla + '-' + tema + '-passo' + i);
    ok(D + 'si vede il passo ' + i + ', finito e al suo posto', s.passo === i && +s.p.split(' ')[i - 1] > .98 && Math.abs(s.scena) < 3, s);
    await dito(p, -170); await p.waitForTimeout(i < 3 ? 3600 : 1800);
  }
  const f = await stato(p); di('  ' + D + 'uscita   ' + JSON.stringify(f)); await foto(p, sigla + '-' + tema + '-passo4-uscita'); ok(D + 'dopo il terzo la pagina prosegue', !/lockt/.test(f.classi) && f.scena < -40, f);
  const y1 = await p.evaluate(() => scrollY); await scorri(p, y1 + H); const y2 = await p.evaluate(() => scrollY); ok(D + 'poi si scorre in basso', y2 > y1 + H * .8, { y1, y2 });
  await scorri(p, y2 - H * 2); const y3 = await p.evaluate(() => scrollY); ok(D + 'e si torna in alto', y3 < y2 - H, { y2, y3 }); ok(D + 'nessun errore', !err.length, err.slice(0, 4)); await c.close();
};
const demo = async (nome, sigla, tema) => {
  const { c, p, err } = await nuova(nome, tema, 'demo.html?lang=it', true), D = nome + ' ' + tema + ', demo: ', tutti = [];
  const fine = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight), passo = await p.evaluate(() => Math.round(innerHeight * .85)); let n = 0;
  for (let y = 0; y <= fine + passo; y += passo) { await scorri(p, Math.min(y, fine)); await p.waitForTimeout(450); const m = await misura(p); if (m.largo > 0) tutti.push('la pagina scorre di lato di ' + m.largo); tutti.push(...m.male); await foto(p, sigla + '-' + tema + '-demo' + (++n)); if (n > 9) break; }
  ok(D + n + ' schermate: niente fuori posto', !tutti.length, [...new Set(tutti)].slice(0, 10)); ok(D + 'nessun errore', !err.length, err.slice(0, 4)); await c.close();
};
const giri = [];
for (const [nome, sigla] of [['iPhone 15', 'i15'], ['iPhone SE (3rd gen)', 'se']]) for (const tema of sigla === 'i15' ? ['light', 'dark'] : ['light']) giri.push([sezioni, nome, sigla, tema], [passi, nome, sigla, tema], [demo, nome, sigla, tema]);
await Promise.all([0, 1, 2].map(async k => { for (const [i, [f, ...x]] of giri.entries()) if (i % 3 === k) try { await f(...x); } catch (e) { ko++; di('✗ ' + f.name + ' ' + x.join(' ') + ' interrotto: ' + String(e).slice(0, 300)); } }));
di(ko ? ko + ' COSE DA GUARDARE' : 'SITO SU IPHONE: TUTTO OK'); fs.writeFileSync(F + '/esito.txt', righe.join('\n') + '\n'); await b.close(); process.exit(0);
