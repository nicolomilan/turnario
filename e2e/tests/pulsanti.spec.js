// Preme tutti i pulsanti di ogni pagina, per ogni ruolo, e cerca errori.
// Le azioni che cambierebbero dati vengono intercettate: il server risponde "ok" finto e non cambia niente.
const { test, expect } = require('@playwright/test');
const PW = process.env.COLLAUDO_PASSWORD || '';
const ROLES = [['direzione', 'collaudo.direzione@turnario.test'], ['responsabile', 'collaudo.responsabile@turnario.test'], ['dipendente', 'collaudo.dipendente@turnario.test']];
// azioni del server che leggono soltanto: passano davvero
const READ = new Set(['alerts', 'ann_list', 'att_imports', 'att_my', 'att_report', 'calendar_link', 'code_status', 'course_check', 'course_my', 'courses', 'director_report', 'director_settings',
  'fairness', 'group_overview', 'history', 'hours_balance', 'leaves_overview', 'my_businesses', 'my_prefs', 'payroll_export', 'ping', 'prepublish_check', 'push_key', 'staff_kpi', 'swap_options',
  'team_personal', 'team_setup', 'templates', 'week_view', 'preview_request', 'dev_status']);
// pulsanti da non premere: uscire, permessi del telefono, stampa
const SKIP = new Set(['logout', 'hardlogout', 'sesothers', 'pushon', 'pushoff', 'pushtest', 'passkeylogin', 'passkeyadd', 'print', 'printmonth', 'codeprint', 'wzcreds', 'impexit', 'devhome', 'impchoose', 'impset', 'bizswitch', 'go']);
// testi quasi invisibili (contrasto < 2.5 rispetto allo sfondo reale)
const LOWC = () => { const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const mix = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
  const base = matchMedia('(prefers-color-scheme: dark)').matches ? { r: 6, g: 7, b: 10, a: 1 } : { r: 242, g: 242, b: 247, a: 1 };
  const out = [];
  for (const el of document.querySelectorAll('#app main *, #modal *')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue; const cs = getComputedStyle(el); if (cs.visibility === 'hidden') continue;
    if (el.closest('[disabled],.past')) continue; let e = el, layers = [], op = 1, img = false;
    while (e && e.nodeType === 1) { const s2 = getComputedStyle(e); op *= Number(s2.opacity); if (s2.backgroundImage !== 'none') img = true; const c = parse(s2.backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 0.99) break; } e = e.parentElement; }
    if (img) continue; let bg = base; for (let i = layers.length - 1; i >= 0; i--) bg = mix(layers[i], bg);
    const fg = parse(cs.color); if (!fg) continue; const f2 = mix({ ...fg, a: fg.a * op }, bg); const L1 = lum(f2), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    if (ratio < 2.5) out.push(`«${el.textContent.trim().slice(0, 30)}» contrasto ${ratio.toFixed(1)}`);
  } return [...new Set(out)].slice(0, 3); };
const BAD = /Qualcosa non è partito|undefined|NaN|\[object Object\]/;

for (const [role, email] of ROLES) {
  test(`${role}: tutti i pulsanti`, async ({ page }) => {
    test.skip(!PW, 'Manca il segreto COLLAUDO_PASSWORD');
    test.setTimeout(20 * 60_000);
    const problems = [];
    let where = 'accesso';
    page.on('pageerror', (e) => problems.push(`${where}: errore JavaScript «${e.message}»`));
    page.on('dialog', (d) => d.dismiss().catch(() => {}));
    // conta le chiamate al server ancora in corso: prima di andare avanti si aspetta la risposta,
    // come farebbe una persona (altrimenti una finestra che arriva in ritardo copre il pulsante dopo)
    let inflight = 0;
    const isData = (r) => /\/(functions|rest)\/v1\//.test(r.url());
    page.on('request', (r) => { if (isData(r)) inflight++; });
    const done = (r) => { if (isData(r)) inflight = Math.max(0, inflight - 1); };
    page.on('requestfinished', done); page.on('requestfailed', done);
    const settle = async (max = 12_000) => { const t0 = Date.now(); await page.waitForTimeout(150);
      while (inflight > 0 && Date.now() - t0 < max) await page.waitForTimeout(100);
      await page.waitForTimeout(250); };
    await page.addInitScript(() => { ['emp', 'lead', 'dir'].forEach((k) => localStorage.setItem('turnario:tour:' + k, '1')); window.__COLLAUDO = true; window.print = () => {}; window.open = () => null;
      // seconda sicurezza, dentro la pagina: nessuna azione che modifica i dati arriva mai al server vero
      const READ = new Set(['alerts', 'ann_list', 'att_imports', 'att_my', 'att_report', 'calendar_link', 'code_status', 'course_check', 'course_my', 'courses', 'director_report', 'director_settings', 'fairness', 'group_overview', 'history', 'hours_balance', 'leaves_overview', 'my_businesses', 'my_prefs', 'payroll_export', 'ping', 'prepublish_check', 'push_key', 'staff_kpi', 'swap_options', 'team_personal', 'team_setup', 'templates', 'week_view', 'preview_request', 'dev_status']);
      const of = window.fetch; window.fetch = function (u, o) {
        try { if (String(u).includes('/functions/v1/') && o && o.body) { const a = JSON.parse(o.body).action; if (!READ.has(a)) return Promise.resolve(new Response(JSON.stringify({ ok: true, message: '(collaudo: niente cambiato)', items: [], variants: [], people: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } })); } } catch (_) {}
        return of.apply(this, arguments); };
      try { navigator.serviceWorker && navigator.serviceWorker.getRegistrations().then((r) => r.forEach((x) => x.unregister())); } catch (_) {}
    });
    await page.route('**/functions/v1/api', async (route) => {
      let a = ''; try { a = JSON.parse(route.request().postData() || '{}').action; } catch (_) {}
      if (READ.has(a)) return route.continue();
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, message: '(collaudo: niente cambiato)', items: [], variants: [], people: [] }) });
    });
    await page.goto('./');
    await page.locator('#f-login input[name=email]').fill(email);
    await page.locator('#f-login input[name=password]').fill(PW);
    await page.locator('#f-login .primary').first().click();
    await page.waitForFunction(() => typeof D !== 'undefined' && D && D.me, null, { timeout: 45_000 });
    const tabs = await page.evaluate(() => navItems().filter((x) => x.show).map((x) => x.id));
    let pressed = 0;
    for (const t of tabs) {
      where = `pagina ${t}`;
      await page.evaluate((id) => { closeModal(); ui.tab = id; ui.preview = null; render(); }, t);
      await settle(); await page.waitForTimeout(300);
      // la pagina non deve essere più larga del telefono (altrimenti iPhone la rimpicciolisce)
      if (!globalThis.__probeBroken) { const pr = await page.evaluate(() => { const pad = document.createElement('div'); pad.style.height = '3000px'; document.body.appendChild(pad); const max = document.documentElement.scrollHeight - innerHeight; const y0 = scrollY; scrollTo(0, 1e7); const real = scrollY; pad.remove(); scrollTo(0, y0);
          if (max - real <= 60) return null; const out = [...document.body.children].map((e) => e.tagName.toLowerCase() + '#' + e.id + '.' + String(e.className).slice(0, 12) + '=' + Math.round(e.getBoundingClientRect().height)).join(' ');
          return `arriva a ${real} su ${max} (sh=${document.documentElement.scrollHeight} ch=${document.documentElement.clientHeight} ih=${innerHeight} bodyH=${Math.round(document.body.getBoundingClientRect().height)} vv=${Math.round((visualViewport||{}).height)}) figli: ${out}`; }).catch(() => null);
        if (pr) { globalThis.__probeBroken = true; console.log(`SONDA scorrimento rotto all'apertura di ${where}: ${pr}`); } }
      const vw = (page.viewportSize() || { width: 390 }).width;
      const wide = await page.evaluate((vw) => { const sw = document.documentElement.scrollWidth; if (sw <= vw + 2) return null;
        const el = [...document.querySelectorAll('#app main *')].find((e) => { const r = e.getBoundingClientRect(); return r.right > vw + 2 && ![...e.children].some((c) => c.getBoundingClientRect().right > vw + 2) && !e.closest('[style*="overflow"],.scroll,.gridwrap'); });
        return sw + 'px ' + (el ? el.tagName.toLowerCase() + '.' + el.className + ' «' + (el.textContent || '').trim().slice(0, 30) + '»' : ''); }, vw);
      if (wide) problems.push(`pagina ${t}: più larga dello schermo (${wide})`);
      const acts = await page.evaluate((skip) => [...document.querySelectorAll('#app main [data-act]')].filter((b) => b.offsetParent && !skip.includes(b.dataset.act))
        .map((b) => [b.dataset.act, b.dataset.v ?? null]).filter((x, i, arr) => arr.findIndex((y) => y[0] === x[0]) === i).slice(0, 18), [...SKIP]);
      for (const [act, v] of acts) {
        where = `pagina ${t} › pulsante ${act}`;
        await page.evaluate(([id]) => { closeModal(); ui.tab = id; ui.preview = null; render(); }, [t]);
        // una finestra aperta in ritardo dal pulsante precedente non deve coprire il prossimo
        await settle(); await page.evaluate(() => closeModal());
        const el = page.locator(v == null ? `#app main [data-act="${act}"]` : `#app main [data-act="${act}"][data-v="${String(v).replace(/"/g, '\\"')}"]`).first();
        if (!(await el.isVisible().catch(() => false))) continue;
        // come una persona: porta il pulsante al centro dello schermo, poi lo preme
        await el.evaluate((b) => b.scrollIntoView({ block: 'center' })).catch(() => {});
        await page.waitForTimeout(150);
        // su Safari, dopo molti pulsanti di fila, lo scorrimento automatico a volte non arriva in tempo:
        // come farebbe una persona si riprova una volta con calma (scorrimento esplicito, pausa), e solo se fallisce ancora è un problema
        const tryClick = async () => { await el.click({ timeout: 4000 }).catch(async (e1) => {
          await el.evaluate((b) => { const r = b.getBoundingClientRect(); window.scrollTo({ top: Math.max(0, scrollY + r.top - innerHeight / 3), behavior: 'instant' }); }).catch(() => {});
          await page.waitForTimeout(700);
          await el.click({ timeout: 4000 }).then(() => console.log(`NOTA ${where}: premuto al secondo tentativo (scorrimento lento di Safari)`)).catch(() => { throw e1; }); }); };
        await tryClick().catch(async (e) => {
          // dati per capire il perché: posizione del pulsante, finestra visibile, zoom, cosa c'è sopra
          const diag = await el.evaluate((b) => { const r = b.getBoundingClientRect(), vv = window.visualViewport || {}; const x = r.left + r.width / 2, y = r.top + r.height / 2; const top = document.elementFromPoint(x, y);
            const anc = []; let p = b.parentElement; while (p && p !== document.body) { const cs = getComputedStyle(p); if (cs.overflow !== 'visible' || cs.transform !== 'none' || cs.position !== 'static' || cs.contain !== 'none') anc.push(p.tagName.toLowerCase() + '.' + String(p.className).slice(0, 20) + '[' + cs.overflow + ',' + cs.position + ',' + (cs.transform !== 'none' ? 't' : '') + ',' + cs.contain + ']'); p = p.parentElement; }
            const y0 = scrollY; window.scrollTo(0, y0 + 300); const y1 = scrollY; window.scrollTo(0, y0); const ae = document.activeElement; const fx = [...document.querySelectorAll('body *')].filter((e) => { const c = getComputedStyle(e); return c.position === 'fixed' && e.getBoundingClientRect().height > 200; }).map((e) => e.tagName.toLowerCase() + '#' + e.id + '.' + String(e.className).slice(0, 15)).slice(0, 5);
            const extra = ` prova-scroll=${y0}->${y1} focus=${ae ? ae.tagName.toLowerCase() + '.' + String(ae.className).slice(0, 15) + (ae.type ? '[' + ae.type + ']' : '') : '-'} htmlStyle="${document.documentElement.getAttribute('style') || ''}" bodyStyle="${document.body.getAttribute('style') || ''}" htmlCls="${document.documentElement.className}" bodyCls="${document.body.className}" fissi=${fx.join(',')} dialog=${document.querySelectorAll('dialog[open]').length} modal=${(document.getElementById('modal') || {}).innerHTML ? 'aperto' : 'vuoto'} scrollTo=${String(window.scrollTo).slice(0, 40)} siv=${String(Element.prototype.scrollIntoView).slice(0, 40)}`;
            return extra + ` rect=${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}x${Math.round(r.height)} inner=${innerWidth}x${innerHeight} vv=${Math.round(vv.width)}x${Math.round(vv.height)}@${vv.scale}+${Math.round(vv.offsetTop)} scrollY=${Math.round(scrollY)}/${document.documentElement.scrollHeight} sw=${document.documentElement.scrollWidth} top=${top ? top.tagName.toLowerCase() + '.' + String(top.className).slice(0, 20) : '-'} anc=${anc.join('>')}`; }).catch(() => '');
          console.log(`DIAG ${where}: ${diag}`); const cover = (e.message.match(/<[^>]+> (?:from <[^>]+> subtree )?intercepts pointer events/) || [''])[0];
          const why = e.message.split('\n').filter((l) => /not visible|not enabled|not stable|outside of the viewport|detached|disabled|intercepts|retrying/.test(l)).slice(-2).map((l) => l.trim()).join(' | ').slice(0, 220);
          problems.push(`${where}: non si riesce a premere${cover ? ' — coperto da ' + cover.replace(/ intercepts pointer events/, '') : ' — ' + (why || e.message.split('\n')[0])}`); });
        pressed++;
        await settle();
        const txt = (await page.locator('#modal').innerText().catch(() => '')) + ' ' + (await page.locator('#app main').innerText().catch(() => ''));
        const lowc = await page.evaluate(LOWC).catch(() => []); if (lowc.length) problems.push(`${where}: testo poco leggibile ${lowc.join(' · ')}`);
        const m = txt.match(BAD); if (m) problems.push(`${where}: compare «${txt.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\s+/g, ' ')}»`);
        // dentro la finestra che si è aperta, prova anche i suoi pulsanti (uno per tipo, senza salvare davvero)
        const inner = await page.evaluate((skip) => [...document.querySelectorAll('#modal [data-act]')].filter((b) => b.offsetParent && !skip.includes(b.dataset.act) && b.dataset.act !== 'mclose')
          .map((b) => b.dataset.act).filter((x, i, a) => a.indexOf(x) === i).slice(0, 4), [...SKIP]);
        for (const ia of inner) {
          where = `pagina ${t} › ${act} › ${ia}`;
          const b = page.locator(`#modal [data-act="${ia}"]`).first();
          if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 3000 }).catch(() => {}); pressed++; await settle(); }
        }
        await page.evaluate(() => { closeModal(); const w = document.getElementById('wz'); if (w) w.remove(); });
        await settle();
        // sonda: la pagina si lascia ancora scorrere? (si annota il primo pulsante dopo cui smette)
        if (!globalThis.__probeBroken) { const pr = await page.evaluate(() => { const pad = document.createElement('div'); pad.style.height = '3000px'; document.body.appendChild(pad); const max = document.documentElement.scrollHeight - innerHeight; const y0 = scrollY; scrollTo(0, 1e7); const real = scrollY; pad.remove(); scrollTo(0, y0);
          if (max - real <= 60) return null; const out = [...document.body.children].map((e) => e.tagName.toLowerCase() + '#' + e.id + '.' + String(e.className).slice(0, 12) + '=' + Math.round(e.getBoundingClientRect().height)).join(' ');
          return `arriva a ${real} su ${max} (sh=${document.documentElement.scrollHeight} ch=${document.documentElement.clientHeight} ih=${innerHeight} bodyH=${Math.round(document.body.getBoundingClientRect().height)} vv=${Math.round((visualViewport||{}).height)}) figli: ${out}`; }).catch(() => null);
          if (pr) { globalThis.__probeBroken = true; console.log(`SONDA scorrimento rotto dopo ${where}: ${pr}`); } }
      }
    }
    console.log(`${role}: premuti ${pressed} pulsanti in ${tabs.length} pagine`);
    expect(problems, 'Problemi trovati premendo i pulsanti').toEqual([]);
  });
}
