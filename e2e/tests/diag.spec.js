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
  const FIX = {
    nessuna: () => {},
    senza_has: () => { for (const sh of document.styleSheets) { try { for (let k = sh.cssRules.length - 1; k >= 0; k--) if ((sh.cssRules[k].selectorText || '').includes(':has(')) sh.deleteRule(k); } catch (_) {} } },
    senza_animazioni: () => { const st = document.createElement('style'); st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}'; document.head.appendChild(st); },
    senza_sfocatura: () => { const st = document.createElement('style'); st.textContent = '*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}'; document.head.appendChild(st); },
    senza_fixed_box: () => { const st = document.createElement('style'); st.textContent = '#modal .box{max-height:85vh;overflow:auto;position:static!important}'; document.head.appendChild(st); },
    senza_observer: () => { window.__noobs = true; },
    senza_tutto: () => { const st = document.createElement('style'); st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}'; document.head.appendChild(st); for (const sh of document.styleSheets) { try { for (let k = sh.cssRules.length - 1; k >= 0; k--) if ((sh.cssRules[k].selectorText || '').includes(':has(')) sh.deleteRule(k); } catch (_) {} } },
  };
  for (const [name, fn] of Object.entries(FIX)) {
    await page.reload(); await page.waitForFunction(() => typeof D !== 'undefined' && D && D.me, null, { timeout: 45_000 }).catch(() => {});
    await page.evaluate(`(${fn.toString()})()`); await page.evaluate(() => { closeModal(); ui.tab = 'dashboard'; render(); }); await page.waitForTimeout(1200);
    const d0 = await M();
    await page.evaluate(() => A.notifs()); await page.waitForTimeout(900); const d1 = await M();
    await page.evaluate(() => closeModal()); await page.waitForTimeout(600); const d2 = await M();
    await page.evaluate(() => { const st = document.createElement('style'); st.id = 'xx'; st.textContent = 'html{outline:0}'; document.head.appendChild(st); document.documentElement.offsetHeight; st.remove(); }); const d3 = await M();
    console.log(`DIAG4 ${name}: deficit prima=${d0} con finestra=${d1} dopo chiusura=${d2} dopo ricalcolo=${d3}`);
  }
});
