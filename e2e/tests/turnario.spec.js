// Il robot entra come direzione, responsabile e dipendente, apre ogni pagina e le finestre principali.
// Non modifica dati: legge e apre soltanto.
const { test, expect } = require('@playwright/test');
const PW = process.env.COLLAUDO_PASSWORD || '';
const ROLES = [
  ['direzione', 'collaudo.direzione@turnario.test'],
  ['responsabile', 'collaudo.responsabile@turnario.test'],
  ['dipendente', 'collaudo.dipendente@turnario.test'],
];
const BAD = /Qualcosa non è partito|undefined|NaN|\[object Object\]/;

function watch(page) {
  const errors = [];
  page.on('pageerror', (e) => errors.push('Errore JavaScript: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource|net::ERR|ResizeObserver/i.test(m.text())) errors.push('Console: ' + m.text().slice(0, 200)); });
  page.on('response', (r) => { if (r.url().includes('/functions/v1/api') && r.status() >= 500) errors.push(`Server ${r.status()} su ${r.url()}`); });
  return errors;
}
async function quiet(page) {
  // niente giro guidato e niente sentinella durante il collaudo
  await page.addInitScript(() => { ['emp', 'lead', 'dir'].forEach((k) => localStorage.setItem('turnario:tour:' + k, '1')); window.__COLLAUDO = true; });
}

test('pagina di stato: tutto risponde', async ({ page }) => {
  await page.goto('status.html');
  await expect(page.locator('#sum .state')).not.toHaveText(/Controllo in corso/, { timeout: 30_000 });
  const rows = await page.locator('#list .row').allInnerTexts();
  const down = rows.filter((r) => /Non risponde/.test(r));
  expect(down, 'Servizi che non rispondono: ' + down.join(' · ')).toEqual([]);
});

test('pagina di accesso senza errori', async ({ page }) => {
  const errors = watch(page); await quiet(page);
  await page.goto('./');
  await expect(page.locator('#f-login')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Entra con il codice o il QR')).toBeVisible();
  expect(errors).toEqual([]);
});

for (const [role, email] of ROLES) {
  test(`${role}: tutte le pagine e le finestre si aprono`, async ({ page }) => {
    test.skip(!PW, 'Manca il segreto COLLAUDO_PASSWORD su GitHub');
    test.setTimeout(4 * 60_000);
    const errors = watch(page); await quiet(page);
    await page.goto('./');
    await page.locator('#f-login input[name=email]').fill(email);
    await page.locator('#f-login input[name=password]').fill(PW);
    await page.locator('#f-login button[type=submit], #f-login .primary').first().click();
    await page.waitForFunction(() => typeof D !== 'undefined' && D && D.me, null, { timeout: 45_000 });
    const tabs = await page.evaluate(() => navItems().filter((x) => x.show).map((x) => x.id));
    expect(tabs.length).toBeGreaterThan(3);
    const broken = [];
    for (const t of tabs) {
      // nel registro resta la pagina in corso: se il Safari simulato si blocca, si sa dove
      const t0 = Date.now(); console.log(`VOCE ${role} › ${t}`);
      await page.evaluate((id) => { ui.tab = id; ui.preview = null; render(); window.scrollTo(0, 0); }, t);
      if (Date.now() - t0 > 5000) {
        console.log(`LENTA ${role} › ${t}: ${Math.round((Date.now() - t0) / 1000)} s per disegnare la pagina`);
        // dove va il tempo: costruire il testo della pagina (JavaScript) o creare gli elementi (motore del browser)
        const why = await page.evaluate((id) => { const T = () => performance.now(); let a = T(); const html = V[id] ? V[id]() : ''; const js = T() - a;
          a = T(); const box = document.createElement('div'); box.innerHTML = html; const dom = T() - a;
          const n = (q) => box.querySelectorAll(q).length;
          return `testo ${Math.round(js)} ms (${Math.round(html.length / 1024)} kB), elementi ${Math.round(dom)} ms (${n('*')} el, ${n('input')} input di cui ${n('input[type=time]')} ora e ${n('input[type=date]')} data, ${n('select')} select, ${n('option')} option), reparti ${D.departments.length}, persone ${D.members.length}`; }, t).catch((e) => 'non misurato: ' + e.message.slice(0, 80));
        console.log(`MISURA ${role} › ${t}: ${why}`);
      }
      await page.waitForTimeout(1200);
      const txt = await page.locator('#app main').innerText().catch(() => '');
      const m = txt.match(BAD);
      if (m) broken.push(`${t}: «${txt.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, ' ')}»`);
    }
    // finestre principali
    for (const act of ['profile', 'calendar']) {
      await page.evaluate((a) => { closeModal(); A[a](); }, act);
      await page.waitForTimeout(1500);
      const t = await page.locator('#modal').innerText().catch(() => '');
      if (BAD.test(t)) broken.push(`finestra ${act}`);
    }
    await page.evaluate(() => closeModal());
    // assistente
    await page.locator('.asfab').click();
    await page.locator('#as-q').fill('come chiedo le ferie');
    await page.locator('[data-act=asask]').click();
    await expect(page.locator('#as-log')).toContainText(/ferie/i);
    expect(broken, 'Pagine con problemi').toEqual([]);
    expect(errors, 'Errori durante il collaudo').toEqual([]);
  });
}
