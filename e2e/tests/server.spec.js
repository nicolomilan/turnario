// Prova diretta del server con gli account di prova: solo letture (non modifica dati).
const { test, expect } = require('@playwright/test');
const PW = process.env.COLLAUDO_PASSWORD || '';
const URL = 'https://tsqxwhfdkqaychjdggvs.supabase.co';
const KEY = 'sb_publishable_AuehOlLIRjVW6EGPB8bCmA_PgxtrE3f';
const NOID = '00000000-0000-0000-0000-000000000000';
async function login(request, email) {
  const r = await request.post(`${URL}/auth/v1/token?grant_type=password`, { headers: { apikey: KEY }, data: { email, password: PW } });
  expect(r.ok(), 'accesso ' + email).toBeTruthy();
  return (await r.json()).access_token;
}
const call = (request, tok) => async (action, p = {}) => {
  const r = await request.post(`${URL}/functions/v1/api`, { headers: { apikey: KEY, Authorization: `Bearer ${tok}` }, data: { action, ...p } });
  let body = null; try { body = await r.json(); } catch (_) { /* niente */ }
  return { status: r.status(), body };
};
test.beforeEach(({}, ti) => { test.skip(ti.project.name !== 'Computer (Chrome)', 'una volta sola basta'); test.skip(!PW, 'Manca il segreto COLLAUDO_PASSWORD su GitHub'); });

test('server: abitudini e comunicazioni rispondono', async ({ request }) => {
  const dir = call(request, await login(request, 'collaudo.direzione@turnario.test'));
  const emp = call(request, await login(request, 'collaudo.dipendente@turnario.test'));
  const bad = [];
  const want = (name, r, st = 200) => { if (r.status !== st) bad.push(`${name}: risposta ${r.status} invece di ${st} ${JSON.stringify(r.body || '').slice(0, 160)}`); return r.body || {}; };
  for (const months of [6, 12]) {
    const h = want(`people_habits ${months} mesi`, await dir('people_habits', { months }));
    if (!Array.isArray(h.rows)) bad.push('people_habits: manca l\'elenco');
    else if (h.rows.some((x) => (x.flags || []).some((f) => /malatt|assen/i.test(f)))) bad.push('people_habits: la malattia è diventata un segnale');
  }
  want('people_habits oltre 12 mesi (si ferma a 12)', await dir('people_habits', { months: 99 }));
  const mh = want('my_habits (dipendente)', await emp('my_habits'));
  if (mh.me && 'flags' in mh.me) bad.push('my_habits: il dipendente vede i segnali');
  want('people_habits vietato al dipendente', await emp('people_habits'), 403);
  const im = want('inc_mine (dipendente)', await emp('inc_mine'));
  if (!Array.isArray(im.items)) bad.push('inc_mine: manca l\'elenco');
  want('inc_ask_seen di una richiesta che non esiste', await emp('inc_ask_seen', { id: NOID }), 404);
  want('inc_ask_reply di una richiesta che non esiste', await emp('inc_ask_reply', { id: NOID, text: 'prova' }), 404);
  want('inc_ask vietato al dipendente', await emp('inc_ask', { id: NOID, text: 'prova di collaudo' }), 403);
  expect(bad, bad.join('\n')).toEqual([]);
});
