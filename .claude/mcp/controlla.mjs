import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync('/opt/pw-browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = '/opt/pw-browsers';
const { webkit, chromium, devices } = (await import(path.join(DIR, 'node_modules/playwright/index.js'))).default;

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const base = opt('base', 'http://127.0.0.1:4321/');
const tag = opt('tag', new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19));
const attesa = Number(opt('attesa', '1500'));
const full = args.includes('--full') && args.splice(args.indexOf('--full'), 1);
const ridotte = args.includes('--ridotte') && args.splice(args.indexOf('--ridotte'), 1);
const pages = args.length ? args : ['?anteprima', 'sito.html', 'privacy.html', 'status.html', 'lavoro.html', 'demo.html'];
const out = path.join(DIR, 'out', tag);
fs.mkdirSync(out, { recursive: true });

const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const net = proxy ? { proxy: { server: proxy, bypass: 'localhost,127.0.0.1,::1' } } : {};
const { defaultBrowserType, ...iphone } = devices['iPhone 15'];
const profili = [
  { nome: 'iphone-webkit', bt: webkit, launch: { ...net }, ctx: { ...iphone } },
  { nome: 'computer-chrome', bt: chromium, launch: { ...net, executablePath: fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined }, ctx: { viewport: { width: 1280, height: 800 } } },
];

let problemi = 0;
for (const p of profili) {
  const b = await p.bt.launch(p.launch);
  const ctx = await b.newContext({ ...p.ctx, locale: 'it-IT', timezoneId: 'Europe/Rome', serviceWorkers: 'block', reducedMotion: ridotte ? 'reduce' : 'no-preference' });
  for (const pg of pages) {
    const page = await ctx.newPage();
    const log = [];
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text())) log.push(`[${m.type()}] ${m.text()}`); });
    page.on('pageerror', (e) => log.push(`[pageerror] ${e.message}`));
    page.on('requestfailed', (r) => log.push(`[rete] ${r.url()} ${r.failure()?.errorText}`));
    page.on('response', (r) => { if (r.status() >= 400) log.push(`[rete] ${r.status()} ${r.url()}`); });
    await page.goto(new URL(pg, base).href, { waitUntil: 'load' }).catch((e) => log.push(`[goto] ${e.message}`));
    await page.waitForTimeout(attesa);
    const lay = await page.evaluate(() => ({ w: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth, img: [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src) }));
    const file = path.join(out, `${p.nome}-${pg.replace(/\W+/g, '_') || 'home'}.png`);
    await page.screenshot({ path: file, fullPage: !!full });
    const overflow = lay.sw > lay.w + 1;
    if (log.length || overflow || lay.img.length) problemi++;
    console.log(`${p.nome} ${pg}: ${overflow ? `ESCE DALLO SCHERMO (${lay.sw}px su ${lay.w}px) ` : ''}${lay.img.length ? `immagini rotte: ${lay.img.join(', ')} ` : ''}${log.length ? `\n  ${log.slice(0, 8).join('\n  ')}` : 'ok'}`);
    console.log(`  screenshot: ${file}`);
    await page.close();
  }
  await b.close();
}
console.log(problemi ? `PAGINE CON SEGNALAZIONI: ${problemi}` : 'NESSUN PROBLEMA RILEVATO');
