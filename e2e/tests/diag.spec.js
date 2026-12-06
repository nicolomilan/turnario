// Diagnosi mirata (solo a mano, DIAG=1): perché su iPhone alcuni pulsanti in fondo alla pagina non si riescono a portare sullo schermo
const { test } = require('@playwright/test');
const PW = process.env.COLLAUDO_PASSWORD;
test('diagnosi scorrimento', async ({ page }) => {
  test.skip(!PW || !process.env.DIAG, 'solo a mano');
  test.setTimeout(5 * 60_000);
  await page.addInitScript(() => { ['emp', 'lead', 'dir'].forEach((k) => localStorage.setItem('turnario:tour:' + k, '1')); window.__COLLAUDO = true;
    const of = window.fetch; window.fetch = function (u, o) { try { if (String(u).includes('/functions/v1/') && o && o.body) { const a = JSON.parse(o.body).action; if (!['dev_status', 'alerts', 'director_settings', 'my_prefs', 'templates', 'ping'].includes(a)) return Promise.resolve(new Response('{"ok":true,"items":[]}', { status: 200, headers: { 'Content-Type': 'application/json' } })); } } catch (_) {} return of.apply(this, arguments); };
    window.__log = []; const T0 = () => Math.round(performance.now());
    const st = window.scrollTo; window.scrollTo = function () { window.__log.push(T0() + ' scrollTo(' + [...arguments].map((x) => JSON.stringify(x)).join(',') + ') ' + (new Error().stack || '').split('\n').slice(1, 3).join(' / ').slice(0, 200)); return st.apply(this, arguments); };
    addEventListener('scroll', () => window.__log.push(T0() + ' scroll y=' + Math.round(scrollY)), { passive: true });
  });
  await page.goto('./');
  await page.locator('#f-login input[name=email]').fill('collaudo.direzione@turnario.test');
  await page.locator('#f-login input[name=password]').fill(PW);
  await page.locator('#f-login .primary').first().click();
  await page.waitForFunction(() => typeof D !== 'undefined' && D && D.me, null, { timeout: 45_000 });
  const M = async (lab) => { const r = await page.evaluate(() => { const pad = document.createElement('div'); pad.style.height = '3000px'; document.body.appendChild(pad); const max = document.documentElement.scrollHeight - innerHeight; const y0 = scrollY; scrollTo(0, 1e7); const real = scrollY; pad.remove(); scrollTo(0, y0); const vv = visualViewport || {}; return `max=${max} reale=${real} deficit=${max - real} vv=${Math.round(vv.height)}@${vv.scale}+${Math.round(vv.offsetTop)} ih=${innerHeight}`; }); console.log(`DIAG3 ${lab}: ${r}`); };
  const go = async (t) => { await page.evaluate((t) => { closeModal(); ui.tab = t; render(); }, t); await page.waitForTimeout(1500); };
  await go('dashboard'); await M('inizio');
  await page.evaluate(() => { A.notifs(); }); await page.waitForTimeout(800); await page.evaluate(() => closeModal()); await page.waitForTimeout(500); await M('dopo finestra aperta e chiusa da codice');
  const bell = page.locator('#app main [data-act="notifs"], [data-act="notifs"]').first();
  await bell.click({ timeout: 5000 }).catch((e) => console.log('DIAG3 campanella non premuta: ' + e.message.split('\n')[0])); await page.waitForTimeout(800); await M('finestra aperta col tocco');
  await page.locator('#modal [data-act="mclose"]').first().click({ timeout: 5000 }).catch((e) => console.log('DIAG3 chiudi non premuto: ' + e.message.split('\n')[0])); await page.waitForTimeout(800); await M('chiusa col tocco su Chiudi');
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); await M('dopo scrollTo(0,0)');
  await page.mouse.wheel(0, 200).catch(() => {}); await page.waitForTimeout(300); await M('dopo rotellina');
  await go('flex'); await M('pagina flex');
  await page.locator('[data-act="flsave"]').first().click({ timeout: 5000, trial: true }).then(() => console.log('DIAG3 flsave raggiungibile')).catch((e) => console.log('DIAG3 flsave NON raggiungibile: ' + e.message.split('\n').slice(-3).join(' | ')));
});
