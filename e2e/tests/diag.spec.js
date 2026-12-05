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
  for (const [tab, sel] of [['flex', '[data-act="flsave"]'], ['regole', '#app main [data-act="tab"]']]) {
    await page.evaluate((t) => { closeModal(); ui.tab = t; render(); }, tab); await page.waitForTimeout(2500);
    const r = await page.evaluate(async (sel) => {
      const W = (ms) => new Promise((r) => setTimeout(r, ms)), out = [], cs = (e) => { const c = getComputedStyle(e); return `ov=${c.overflow}/${c.overflowY} h=${c.height} pos=${c.position} ob=${c.overscrollBehavior} touch=${c.touchAction}`; };
      let renders = 0; const R = window.render; window.render = function () { renders++; return R.apply(this, arguments); };
      out.push('scroller=' + (document.scrollingElement || {}).tagName + ' html[' + cs(document.documentElement) + '] body[' + cs(document.body) + '] main[' + cs(document.querySelector('#app main')) + ']');
      out.push('sh=' + document.documentElement.scrollHeight + ' bodySH=' + document.body.scrollHeight + ' inner=' + innerHeight + ' y=' + scrollY);
      // altezza delle parti più alte della pagina
      out.push('alti: ' + [...document.querySelectorAll('#app main > *')].map((e) => e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 12) + '=' + Math.round(e.getBoundingClientRect().height)).sort((a, b) => +b.split('=').pop() - +a.split('=').pop()).slice(0, 6).join(' '));
      window.__log = [];
      scrollTo(0, 800); out.push('dopo scrollTo(0,800): y=' + scrollY); await W(300); out.push('+300ms y=' + scrollY);
      document.documentElement.scrollTop = 600; out.push('dopo html.scrollTop=600: y=' + scrollY + ' bodyTop=' + document.body.scrollTop);
      const el = document.querySelector(sel); if (!el) return out.concat('pulsante non trovato');
      scrollTo(0, 0); await W(200);
      el.scrollIntoView({ block: 'center' }); const a = Math.round(el.getBoundingClientRect().top); out.push('scrollIntoView: y=' + scrollY + ' top=' + a);
      for (const ms of [100, 400, 1500]) { await W(ms); out.push(`+${ms}ms y=${Math.round(scrollY)} top=${Math.round(el.getBoundingClientRect().top)}`); }
      out.push('render chiamati in 2s: ' + renders); out.push('eventi: ' + window.__log.slice(0, 30).join(' | '));
      window.render = R; return out; }, sel);
    console.log(`DIAG2 ${tab}:\n  ` + r.join('\n  '));
    const el = page.locator(sel).first(); const t0 = Date.now();
    await el.click({ timeout: 5000, trial: true }).then(() => console.log(`DIAG2 ${tab}: prova di clic riuscita in ${Date.now() - t0}ms`)).catch((e) => console.log(`DIAG2 ${tab}: prova di clic fallita: ` + e.message.split('\n').slice(-6).join(' | ')));
  }
});
