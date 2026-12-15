// Esegue scenario.json con gesti veri del dito e annota la posizione della pagina dopo ogni gesto.
import { remote } from 'webdriverio';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const sc = JSON.parse(fs.readFileSync('scenario.json', 'utf8'));
const { UDID } = process.env, misure = [];
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));

const d = await remote({ hostname: '127.0.0.1', port: 4723, logLevel: 'error', connectionRetryTimeout: 600_000, capabilities: {
  platformName: 'iOS', browserName: 'Safari', 'appium:automationName': 'XCUITest', 'appium:udid': UDID, 'appium:noReset': true,
  'appium:wdaLaunchTimeout': 480_000, 'appium:wdaConnectionTimeout': 480_000, 'appium:newCommandTimeout': 300 } });
let video, errore;
try {
  await d.execute('mobile: setAppearance', { style: sc.tema || 'light' });
  const web = await d.getContext();
  const { width: W, height: H } = await (async () => { await d.switchContext('NATIVE_APP'); const r = await d.getWindowSize(); await d.switchContext(web); return r; })();
  await d.url('http://127.0.0.1:4321/' + sc.pagina);
  await attendi(4000);
  video = spawn('xcrun', ['simctl', 'io', UDID, 'recordVideo', '--codec=h264', '--force', 'out/video.mp4'], { stdio: 'inherit' });
  await attendi(2000);
  const stato = () => d.execute((sel) => { const e = sel && document.querySelector(sel), r = e && e.getBoundingClientRect(), v = window.visualViewport;
    return { scrollY: Math.round(scrollY), innerHeight, vv: v && Math.round(v.height), sezione: r && { alto: Math.round(r.top), altezza: Math.round(r.height) }, larghezza: document.documentElement.scrollWidth }; }, sc.sezione || null);
  let n = 0;
  for (const p of sc.passi) {
    n++;
    if (p.vai) await d.execute((sel, prima) => window.scrollTo({ top: document.querySelector(sel).getBoundingClientRect().top + scrollY - prima, behavior: 'instant' }), p.vai, p.prima || 0);
    if (p.dito) { // dito: "lento" o "veloce"; px positivi = si scende nella pagina
      const px = p.px || 300, x = W / 2, y0 = H / 2 + px / 2, y1 = H / 2 - px / 2;
      await d.switchContext('NATIVE_APP');
      await d.execute('mobile: dragFromToWithVelocity', { fromX: x, fromY: y0, toX: x, toY: y1, pressDuration: 0.01, holdDuration: p.dito === 'lento' ? 0.15 : 0, velocity: p.dito === 'lento' ? 250 : 1800 });
      await d.switchContext(web);
    }
    await attendi(p.attendi ?? 1200);
    misure.push({ n, ...p, ...(await stato()) });
    await d.saveScreenshot(`out/${String(n).padStart(2, '0')}-${(p.nome || p.dito || 'passo').replace(/\W+/g, '-')}.png`);
  }
} catch (e) { errore = e; console.error(e); } finally {
  if (video) { const fine = new Promise((r) => video.on('exit', r)); video.kill('SIGINT'); await Promise.race([fine, attendi(15_000)]); }
  fs.writeFileSync('out/misure.json', JSON.stringify({ errore: errore && String(errore.message), misure }, null, 1));
  console.log(misure); await d.deleteSession().catch(() => {});
}
process.exit(errore ? 1 : 0);
