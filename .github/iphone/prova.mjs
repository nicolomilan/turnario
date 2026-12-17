// Esegue scenario.json con gesti veri del dito e annota la posizione della pagina dopo ogni gesto.
import { remote } from 'webdriverio';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const sc = JSON.parse(fs.readFileSync('scenario.json', 'utf8'));
const { UDID } = process.env, misure = [], fotogrammi = [];
const wda = fs.existsSync('wda') && fs.readdirSync('wda').find((f) => f.endsWith('.app'));
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));

const d = await remote({ hostname: '127.0.0.1', port: 4723, logLevel: 'error', connectionRetryTimeout: 600_000, capabilities: {
  platformName: 'iOS', browserName: 'Safari', 'appium:automationName': 'XCUITest', 'appium:udid': UDID, 'appium:noReset': true,
  'appium:wdaLaunchTimeout': 480_000, 'appium:wdaConnectionTimeout': 480_000, 'appium:newCommandTimeout': 300,
  ...(wda ? { 'appium:usePreinstalledWDA': true, 'appium:prebuiltWDAPath': process.cwd() + '/wda/' + wda } : {}) } });
let video, errore;
const chiudiVideo = async () => { if (!video) return; const v = video; video = null; const fine = new Promise((r) => v.on('exit', r)); v.kill('SIGINT'); await Promise.race([fine, attendi(15_000)]); };
try {
  await d.execute('mobile: setAppearance', { style: sc.tema || 'light' });
  const web = await d.getContext();
  await d.updateSettings({ waitForIdleTimeout: 0, animationCoolOffTimeout: 0 }); // gesti subito uno dopo l'altro, anche a pagina in movimento
  const { width: W, height: H } = await (async () => { await d.switchContext('NATIVE_APP'); const r = await d.getWindowSize(); await d.switchContext(web); return r; })();
  // primo avvio: un tocco fuori chiude il suggerimento di Safari, che altrimenti ferma i gesti
  await d.url('http://127.0.0.1:4321/' + sc.pagine[0].file); await attendi(7000);
  await d.switchContext('NATIVE_APP');
  for (const y of [330, 330]) { await d.execute('mobile: tap', { x: 14, y }); await attendi(2000); }
  await d.switchContext(web);
  for (const pg of sc.pagine) {
  await d.execute(() => sessionStorage.clear());
  await d.url('http://127.0.0.1:4321/' + pg.file + '?giro=' + pg.nome);
  await attendi(5000);
  video = spawn('xcrun', ['simctl', 'io', UDID, 'recordVideo', '--codec=h264', '--force', `out/${pg.nome}.mp4`], { stdio: 'inherit' });
  await attendi(2000);
  const stato = () => d.execute((sel) => { const e = sel && document.querySelector(sel), r = e && e.getBoundingClientRect(), v = window.visualViewport;
    return { scrollY: Math.round(scrollY), innerHeight, vv: v && Math.round(v.height), sezione: r && { alto: Math.round(r.top), altezza: Math.round(r.height) }, larghezza: document.documentElement.scrollWidth }; }, sc.sezione || null);
  // registro di ogni fotogramma: posizione visibile della sezione, scorrimento, blocco attivo
  await d.execute(() => { const L = window.__fot = []; window.__dita = []; ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((k) => document.addEventListener(k, (e) => window.__dita.push([Math.round(performance.now() - t0), k, Math.round(e.changedTouches[0].clientY)]), { passive: true, capture: true })); const pin = document.querySelector('#pin .pin-in'); const t0 = performance.now();
    (function f() { L.push([Math.round(performance.now() - t0), +pin.getBoundingClientRect().top.toFixed(1), Math.round(scrollY), document.documentElement.classList.contains('lockt') ? 1 : 0, innerHeight, [].findIndex.call(document.querySelectorAll('.sc'), (e) => e.classList.contains('on') && e.style.getPropertyValue('--p') !== '0') + 1, [].map.call(document.querySelectorAll('.sc'), (e) => e.classList.contains('on') ? e.style.getPropertyValue('--p') : '-').join('/')]); requestAnimationFrame(f); })(); });
  let n = 0;
  for (const p of pg.passi || sc.passi) {
    n++;
    if (p.vai) await d.execute((sel, prima) => window.scrollTo({ top: document.querySelector(sel).getBoundingClientRect().top + scrollY - prima, behavior: 'instant' }), p.vai, p.prima || 0);
    if (p.dito) { // dito: "lento" o "veloce"; px positivi = si scende nella pagina
      const px = p.px || 300, x = W / 2, y0 = H / 2 + px / 2, y1 = H / 2 - px / 2;
      await d.switchContext('NATIVE_APP');
      await d.execute('mobile: dragFromToWithVelocity', { fromX: x, fromY: y0, toX: x, toY: y1, pressDuration: 0.01, holdDuration: p.dito === 'lento' ? 0.15 : 0, velocity: p.dito === 'lento' ? 250 : 1800 });
      await d.switchContext(web);
    }
    if (p.raffica) { // piu' scorrimenti in un colpo solo, cosi' cadono dentro le animazioni; positivo = si scende
      const x = Math.round(W / 2), a = [];
      for (const px of p.raffica) { const [da, al] = Array.isArray(px) ? px : [Math.round(H / 2 + px / 2), Math.round(H / 2 - px / 2)]; a.push({ type: 'pointerMove', duration: 0, x, y: da }, { type: 'pointerDown', button: 0 }, { type: 'pointerMove', duration: p.durata || 160, x, y: al }, { type: 'pause', duration: p.tieni ?? 30 }, { type: 'pointerUp', button: 0 }, { type: 'pause', duration: p.pausa || 500 }); }
      await d.switchContext('NATIVE_APP');
      await d.performActions([{ type: 'pointer', id: 'dito', parameters: { pointerType: 'touch' }, actions: a }]);
      await d.switchContext(web);
    }
    if (p.dita) { // un dito diverso per ogni scorrimento [da, a, ritardo in ms]: nessun tocco fantasma in mezzo
      const x = Math.round(W / 2);
      await d.switchContext('NATIVE_APP');
      await d.performActions(p.dita.map(([da, al, rit], i) => ({ type: 'pointer', id: 'dito' + i, parameters: { pointerType: 'touch' }, actions: [{ type: 'pause', duration: rit }, { type: 'pointerMove', duration: 0, x, y: da }, { type: 'pointerDown', button: 0 }, { type: 'pointerMove', duration: p.durata || 100, x, y: al }, { type: 'pointerUp', button: 0 }] })));
      await d.switchContext(web);
    }
    await attendi(p.attendi ?? 1200);
    const fot = await d.execute(() => window.__fot.splice(0)); fotogrammi.push({ giro: pg.nome, n, passo: p, fot, dita: await d.execute(() => window.__dita.splice(0)) });
    // scatto = inversione di direzione o salto isolato tra due fotogrammi vicini
    const dy = fot.slice(1).map((f, i) => +(f[1] - fot[i][1]).toFixed(1)); let inversioni = 0, salto = 0;
    dy.forEach((v, i) => { if (i && Math.abs(v) > 2 && Math.abs(dy[i - 1]) > 2 && Math.sign(v) !== Math.sign(dy[i - 1])) inversioni++; if (Math.abs(v) > Math.abs(salto)) salto = v; });
    misure.push({ giro: pg.nome, n, ...p, ...(await stato()), fotogrammi: fot.length, inversioni, saltoMassimo: salto });
    fs.writeFileSync('out/fotogrammi.json', JSON.stringify(fotogrammi));
    await d.saveScreenshot(`out/${pg.nome}-${String(n).padStart(2, '0')}-${(p.nome || p.dito || 'passo').replace(/\W+/g, '-')}.png`);
  }
  await chiudiVideo();
  }
} catch (e) { errore = e; console.error(e); } finally {
  await chiudiVideo();
  fs.writeFileSync('out/misure.json', JSON.stringify({ errore: errore && String(errore.message), misure }, null, 1));
  console.log(misure); await d.deleteSession().catch(() => {});
}
process.exit(errore ? 1 : 0);
