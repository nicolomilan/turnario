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
  const M = async () => page.evaluate(() => { const pad = document.createElement('div'); pad.style.height = '3000px'; document.body.appendChild(pad); const max = document.documentElement.scrollHeight - innerHeight; const y0 = scrollY; scrollTo(0, 1e7); const real = scrollY; pad.remove(); scrollTo(0, y0); return max - real; });
  const CASES = {
    niente: () => {},
    finestra_generica: () => { modal('<p>prova</p>', ''); },
    strato_fisso: () => { const d = document.createElement('div'); d.id = 'zz'; d.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.2);z-index:50'; document.body.appendChild(d); },
    modal_non_fisso: () => { document.getElementById('modal').innerHTML = '<div style="height:50px">x</div>'; },
    notifiche: () => { A.notifs(); },
  };
  for (const [name, fn] of Object.entries(CASES)) {
    await page.reload(); await page.waitForFunction(() => typeof D !== 'undefined' && D && D.me, null, { timeout: 45_000 }).catch(() => {});
    await page.evaluate(() => { closeModal(); ui.tab = 'flex'; render(); }); await page.waitForTimeout(1200);
    await page.evaluate(`(${fn.toString()})()`); await page.waitForTimeout(800);
    await page.evaluate(() => { closeModal(); const z = document.getElementById('zz'); if (z) z.remove(); }); await page.waitForTimeout(500);
    const d = await M(); const se = await page.evaluate(() => { const e = document.scrollingElement; e.scrollTop = 1e7; const r = e.scrollTop; e.scrollTop = 0; return r + '/' + (e.scrollHeight - e.clientHeight); });
    const ok = await page.locator('[data-act="flsave"]').first().click({ timeout: 4000, trial: true }).then(() => 'Salva raggiungibile').catch(() => 'Salva NON raggiungibile');
    console.log(`DIAG5 ${name}: deficit=${d} scrollingElement=${se} → ${ok}`);
  }
});
