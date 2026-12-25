// Turnario API — tutte le scritture passano da qui (il client ha solo lettura via RLS).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { findOffers, offerValid, swapOptions, CTX_DAYS, planVariants, planMetrics, holidaysOfMonth, italianHolidays, nightCodes, targetDays, slotsFor, applyAdjust, peakAdjust, precheck, mixShares, restRuns, flowPeaks, flowWindows, comfortStats, weekendsOf, netMinutes, priorityLevels, habitsRows, reportState, matchBug, bugAutoFix, mixMet } from './logic.js';
import { faiTraduttore } from './trad.js';
import LINGUE from './lingue.js';
import { SENZA_ORARI, orarioAMano, orariDi, oreDi, pezzi, effetto, sistema, vincoli, durata, testoOre } from './permessi.js';
import { leaveCount, balance, queueAfterYearEnd, previewAfterYearEnd, DEFAULT_CONTRACT } from './ferie.js';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const RESEND = Deno.env.get('RESEND_API_KEY') || '';
const FROM = Deno.env.get('EMAIL_FROM') || 'Turnario <onboarding@resend.dev>';
const APP_URL = Deno.env.get('APP_URL') || '';
const db = createClient(URL_, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });

// CORS: solo il sito di Turnario (e le prove in locale) può chiamare l'API dal browser
const SITE = 'https://nicolomilan.github.io';
const ORIGINS = new Set([SITE, ...(APP_URL ? [(() => { try { return new URL(APP_URL).origin; } catch { return ''; } })()] : [])].filter(Boolean));
const corsFor = (origin: string) => ({
  'Access-Control-Allow-Origin': ORIGINS.has(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ? origin : SITE,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
});
class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }
const fail = (status: number, msg: string): never => { throw new HttpError(status, msg); };
const MESI = ['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const GG = ['dom','lun','mar','mer','gio','ven','sab'];

/* ---------- date ---------- */
const pad = (x: number) => String(x).padStart(2, '0');
const monthOf = (date: string) => date.slice(0, 7);                // 'YYYY-MM'
const monthAdd = (m: string, k: number) => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + k, 1)); return d.toISOString().slice(0, 7); };
const daysIn = (m: string) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo, 0)).getUTCDate(); };
const dateOf = (m: string, d: number) => `${m}-${pad(d + 1)}`;
const idxOf = (date: string) => Number(date.slice(8, 10)) - 1;
const addDays = (date: string, k: number) => { const t = new Date(date + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
// giorni interi approvati di ferie/permesso/malattia → { 'member|YYYY-MM-DD': kind }. Un permesso di poche ore non è un giorno
// di assenza: finisce in `ore`, per chi deve saperlo
async function leaveDays(b: string, from: string, to: string, ore: any[] = []) {
  const rows = await q(db.from('leaves').select('id,member_id,kind,date_from,date_to,time_from,time_to,back').eq('business_id', b).eq('status', 'approved').lte('date_from', to).gte('date_to', from)) as any[];
  const out = new Map<string, string>();
  for (const l of rows) { if (l.time_from) { ore.push(l); continue; }
    for (let d = l.date_from < from ? from : l.date_from; d <= l.date_to && d <= to; d = addDays(d, 1)) out.set(`${l.member_id}|${d}`, l.kind); }
  return out;
}
// Codici dei giorni [from..to] per ogni persona (R se nessun turno): serve a collegare i mesi.
async function ctxDays(b: string, from: string, to: string, ids: string[]) {
  const rows = await q(db.from('assignments').select('member_id,day,code').eq('business_id', b).gte('day', from).lte('day', to)) as any[];
  const days: string[] = []; for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const out: Record<string, string[]> = {};
  ids.forEach((id) => (out[id] = days.map(() => 'R')));
  rows.forEach((r) => { if (out[r.member_id]) out[r.member_id][days.indexOf(r.day)] = r.code; });
  return out;
}
const fmt = (date: string) => { const dt = new Date(date + 'T12:00:00Z'); return `${GG[dt.getUTCDay()]} ${dt.getUTCDate()} ${MESI[dt.getUTCMonth()].slice(0, 3)}`; };
// le stesse date e gli stessi nomi in inglese, per gli avvisi di chi usa l'app in inglese
const MESI_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const GG_EN = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const fmtE = (date: string) => { const dt = new Date(date + 'T12:00:00Z'); return `${GG_EN[dt.getUTCDay()]} ${dt.getUTCDate()} ${MESI_EN[dt.getUTCMonth()].slice(0, 3)}`; };
// i turni predefiniti hanno un nome inglese; quelli chiamati in altro modo dall'hotel restano com'è
const TURNI_EN: Record<string, string> = { Mattina: 'Morning', Pomeriggio: 'Afternoon', Notte: 'Night', Spezzato: 'Split', Sera: 'Evening', Giornata: 'Day', Giorno: 'Day', Centrale: 'Midday', Pranzo: 'Lunch', Cena: 'Dinner', Colazione: 'Breakfast', Colazioni: 'Breakfast', Apertura: 'Opening' };
const shE = (name: string) => TURNI_EN[name] || name;
const isUuid = (x: unknown) => typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const isMonth = (m: unknown) => typeof m === 'string' && /^\d{4}-\d{2}$/.test(m);
const isDate = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);

/* ---------- helper db ---------- */
async function q<T = any>(p: PromiseLike<{ data: T; error: any }>): Promise<T> {
  const { data, error } = await p;
  if (error) { console.error(error); fail(500, error.message || 'Errore database'); }
  return data;
}
// limite di frequenza: protegge da abusi e da bollette impreviste
// strict: se il contatore non risponde si blocca (accesso, iscrizione, codici)
async function limit(key: string, max: number, windowS: number, strict = false) {
  const { data, error } = await db.rpc('rl_hit', { p_key: key, p_max: max, p_window_s: windowS });
  if (error) { console.warn('rate limit', error.message); if (strict) fail(503, 'Servizio momentaneamente non disponibile: riprova tra poco.'); return; }
  if (data === false) fail(429, 'Troppe richieste in poco tempo: riprova tra qualche minuto.');
}
async function log(b: string, text: string) { await db.from('audit_log').insert({ business_id: b, text }); }

const APRI: Record<string, string> = { it: 'Apri Turnario', en: 'Open Turnario', de: 'Turnario öffnen', fr: 'Ouvrir Turnario', es: 'Abrir Turnario', pt: 'Abrir o Turnario', nl: 'Turnario openen', pl: 'Otwórz Turnario', el: 'Άνοιξε το Turnario', hr: 'Otvori Turnario' };
async function sendEmail(to: string, subject: string, text: string, lingua = 'it') {
  if (!RESEND || !to) return;
  try {
    const body = text + (APP_URL ? `\n\n${APRI[lingua] || APRI.it}: ${APP_URL}` : '');
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [to], subject, text: body }),
    });
    if (!r.ok) console.warn('resend', r.status, await r.text());
  } catch (e) { console.warn('resend error', e); }
}
type Member = { id: string; business_id: string; user_id: string | null; department_id: string | null; name: string; email: string; role: string; job: string | null; active: boolean; skills: string[]; lang?: string | null; _dev?: boolean; _imp?: boolean };
// avvisi nella lingua scelta nel profilo. Italiano e inglese sono scritti qui ([italiano, inglese]); le altre lingue, e gli avvisi scritti solo in
// italiano, escono dal testo italiano con lo stesso traduttore dell'app (trad.js) e il dizionario degli avvisi (lingue.js, fatto da docs/LINGUE.md)
type Txt = string | [it: string, en: string];
const LINGUE_OK = ['it', 'en', 'de', 'fr', 'es', 'pt', 'nl', 'pl', 'el', 'hr'];
const linguaDi = (m: { lang?: string | null }) => (m.lang && LINGUE_OK.includes(m.lang) ? m.lang : 'it');
// chi viene aggiunto parte con la lingua di chi lo aggiunge, email di benvenuto compresa; poi la cambia quando vuole dal profilo
const linguaNuovi = (me: { lang?: string | null }) => (linguaDi(me) === 'it' ? {} : { lang: linguaDi(me) });
const TRAD: Record<string, any> = {}, NOMI = new Map<string, { t: number; n: Set<string> }>();
let nomiOra = new Set<string>();
// nomi di persone, reparti e hotel: dentro un avviso non si traducono mai, anche quando sono parole comuni ("Domenica", "Bar")
async function nomiDi(biz: string) {
  const c = NOMI.get(biz); if (!biz || (c && Date.now() - c.t < 3e5)) return c?.n || new Set<string>();
  const n = new Set<string>();
  try {
    const [ms, ds, b] = await Promise.all([q(db.from('members').select('name').eq('business_id', biz)), q(db.from('departments').select('name').eq('business_id', biz)), q(db.from('businesses').select('name').eq('id', biz))]) as any[];
    (ms || []).forEach((m: any) => { n.add(m.name); n.add(String(m.name || '').split(' ')[0]); }); [...(ds || []), ...(b || [])].forEach((x: any) => n.add(x.name));
  } catch (e: any) { console.warn('nomi', e?.message); return n; }
  NOMI.set(biz, { t: Date.now(), n }); return n;
}
async function say(m: { lang?: string | null; business_id?: string }, x: Txt): Promise<string> {
  const l = linguaDi(m), it = Array.isArray(x) ? x[0] : x;
  if (l === 'it') return it;
  if (l === 'en' && Array.isArray(x)) return x[1];
  const dz = (LINGUE as any)[l]; if (!dz) return it;
  const biz = m.business_id || '', n = await nomiDi(biz);
  try {
    const T = TRAD[l] ||= faiTraduttore(l, dz, () => nomiOra, null);
    if (nomiOra !== n) { nomiOra = n; Object.values(TRAD).forEach((t: any) => t.vuota()); } // un altro hotel, o i nomi riletti
    return T(it) || it;
  } catch (e: any) { console.warn('lingua', l, e?.message); return it; } // meglio un avviso in italiano che nessun avviso
}
async function notify(m: Member | undefined, msg: Txt, subject?: Txt, opts?: PushOpts) {
  if (!m) return;
  const text = await say(m, msg);
  await db.from('notifications').insert({ business_id: m.business_id, member_id: m.id, text });
  await sendPush(m.id, text, opts ?? { urgent: urgentText(Array.isArray(msg) ? msg[0] : msg) }).catch((e) => console.warn('push', e?.message));
  if (subject) await sendEmail(m.email, await say(m, subject), text, linguaDi(m));
}
// notifiche push sul telefono (Web Push, gratis): chiavi VAPID salvate nel database
let _wp: any = null;
async function webpush() {
  if (_wp) return _wp;
  const rows = await q(db.from('app_secrets').select('name,value').in('name', ['vapid_public', 'vapid_private'])) as any[];
  const pub = rows.find((r: any) => r.name === 'vapid_public')?.value, prv = rows.find((r: any) => r.name === 'vapid_private')?.value;
  if (!pub || !prv) return null;
  const mod: any = await import('npm:web-push@3.6.7'); const wp = mod.default || mod;
  wp.setVapidDetails('mailto:turnario@example.com', pub, prv); _wp = wp; return wp;
}
async function sendPush(memberId: string, text: string, opts: PushOpts = {}) {
  const subs = await q(db.from('push_subs').select('*').eq('member_id', memberId)) as any[]; if (!subs.length) return;
  if (!opts.force && await quietHold(memberId, !!opts.urgent)) return; // "Non disturbare": resta solo nell'app
  const wp = await webpush(); if (!wp) return;
  const payload = JSON.stringify({ title: 'Turnario', body: text.slice(0, 240), url: './' });
  await Promise.all(subs.map(async (s: any) => {
    try { await wp.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: 86400 }); await db.from('push_subs').update({ last_ok: new Date().toISOString() }).eq('endpoint', s.endpoint); }
    catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint); else console.warn('push', e?.statusCode, e?.body); }
  }));
}
// avvisi allo sviluppatore (il titolare): report del Direttore e allarmi, come notifica sul telefono
async function devPush(title: string, text: string) {
  const subs = await q(db.from('dev_push').select('*')) as any[]; if (!subs.length) return 0;
  const wp = await webpush(); if (!wp) return 0;
  const payload = JSON.stringify({ title, body: text.slice(0, 240), url: './?dev=report' });
  let n = 0;
  await Promise.all(subs.map(async (s: any) => {
    try { await wp.sendNotification({ endpoint: s.endpoint, keys: s.keys }, payload, { TTL: 86400 }); n++; }
    catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) await db.from('dev_push').delete().eq('endpoint', s.endpoint); else console.warn('devpush', e?.statusCode); }
  }));
  return n;
}
// Avvisi al titolare: POCHI e IMPORTANTI. notify=true → notifica sul telefono (con orari di silenzio e tetto giornaliero);
// notify=false → solo nello storico dei report, per gli agenti.
async function devAlarm(title: string, body: string, notify = true, kind = 'alarm', bugId: string | null = null) {
  const recent = await q(db.from('dev_reports').select('id').eq('notify', true).gte('created_at', new Date(Date.now() - 3600e3).toISOString())) as any[];
  if (notify && recent.length >= 6) notify = false; // valanga: il resto finisce solo nello storico
  return await q(db.from('dev_reports').insert({ kind, title: title.slice(0, 120), body: body.slice(0, 2000), notify, bug_id: bugId, author: 'sistema' }).select('id').single());
}
// ora di Roma (0-23.99) per gli orari di silenzio
const romeHour = (d = new Date()) => { const p = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d); return Number(p.find((x) => x.type === 'hour')?.value || 0) + Number(p.find((x) => x.type === 'minute')?.value || 0) / 60; };
const first = (m?: Member) => (m ? m.name.split(' ')[0] : '—');

/* ---------- contesto del mese ---------- */
async function loadMonth(b: string, month: string) {
  const n = daysIn(month);
  const [biz, members, shifts, asg, locks, depts, needs, mrules] = await Promise.all([
    q(db.from('businesses').select('*').eq('id', b).single()),
    q(db.from('members').select('*').eq('business_id', b)),
    q(db.from('shift_types').select('*').eq('business_id', b).order('position')),
    q(db.from('assignments').select('member_id,day,code,skill').eq('business_id', b).gte('day', dateOf(month, 0)).lte('day', dateOf(month, n - 1))),
    q(db.from('request_days').select('member_id,day').eq('business_id', b).in('status', ['approved', 'awaiting_manager']).gte('day', dateOf(month, 0)).lte('day', dateOf(month, n - 1))),
    q(db.from('departments').select('*').eq('business_id', b)),
    q(db.from('shift_needs').select('*').eq('business_id', b)),
    q(db.from('member_rules').select('*').eq('business_id', b)),
  ]);
  const skillSeqs: Record<string, (string | null)[]> = {};
  (members as Member[]).forEach((m) => (skillSeqs[m.id] = Array(n).fill(null)));
  (asg as any[]).forEach((a) => { if (skillSeqs[a.member_id]) skillSeqs[a.member_id][idxOf(a.day)] = a.skill; });
  const memberRules = rulesByMember(mrules as any[]);
  const [yy, mm] = month.split('-').map(Number);
  const dow = (d: number) => new Date(Date.UTC(yy, mm - 1, d + 1)).getUTCDay();
  const seqs: Record<string, string[]> = {};
  (members as Member[]).forEach((m) => (seqs[m.id] = Array(n).fill('R')));
  (asg as any[]).forEach((a) => { if (seqs[a.member_id]) seqs[a.member_id][idxOf(a.day)] = a.code; });
  const lockSet = new Set((locks as any[]).map((l) => `${l.member_id}|${idxOf(l.day)}`));
  // chi è in ferie o malattia non può coprire né essere spostato in quei giorni
  const ore: any[] = [];
  (await leaveDays(b, addDays(dateOf(month, 0), -1), addDays(dateOf(month, n - 1), 1), ore)).forEach((_k, key) => { const [id, d] = key.split('|'); if (monthOf(d) === month) lockSet.add(`${id}|${idxOf(d)}`); });
  // chi quel giorno riposa e ha un permesso di poche ore non viene proposto per un turno
  ore.forEach((l) => { const d = idxOf(l.date_from); if (monthOf(l.date_from) === month && (seqs[l.member_id]?.[d] || 'R') === 'R') lockSet.add(`${l.member_id}|${d}`); });
  const byId = new Map((members as Member[]).map((m) => [m.id, m]));
  // e nemmeno per il turno di un giorno vicino che entra in quelle ore (la notte prima di un permesso all'alba)
  const tocca = (id: string, d: number, code: string) => { const m = byId.get(id), sh = (shifts as any[]).find((x) => x.department_id === m?.department_id && x.code === code);
    return !!sh && ore.some((l) => l.member_id === id && effetto(sh, orarioSuo(m, code), dateOf(month, d), [l]).tocca); };
  const ids = (members as Member[]).map((m) => m.id);
  const first0 = dateOf(month, 0), last0 = dateOf(month, n - 1);
  const [pre, post] = await Promise.all([ctxDays(b, addDays(first0, -CTX_DAYS), addDays(first0, -1), ids), ctxDays(b, addDays(last0, 1), addDays(last0, CTX_DAYS), ids)]);
  return { biz: biz as any, rules: (biz as any).rules, members: members as Member[], byId, shifts: shifts as any[], depts: depts as any[], needs: needs as any[], skillSeqs, memberRules, dow, seqs, n, month, pre, post, tocca, locked: (id: string, d: number) => lockSet.has(`${id}|${d}`) };
}
type Ctx = Awaited<ReturnType<typeof loadMonth>>;
function deptCtx(c: Ctx, deptId: string | null) {
  return {
    seqs: c.seqs, n: c.n, rules: c.rules, locked: c.locked, tocca: c.tocca, pre: c.pre, post: c.post,
    skillSeqs: c.skillSeqs, memberRules: c.memberRules, dow: c.dow,
    skills: Object.fromEntries(c.members.map((m) => [m.id, m.skills || []])),
    shifts: c.shifts.filter((s) => s.department_id === deptId),
    colleagues: c.members.filter((m) => m.active && m.department_id === deptId).map((m) => m.id),
    open: (d: number, code: string) => { const g = dateOf(c.month, d), t = romeDate(), s = c.shifts.find((x) => x.department_id === deptId && x.code === code); return g > t || (g === t && !!s && hm(s.start_time)! > romeHour() * 60); },
  };
}
// ogni modifica di un turno finisce nello storico (con chi l'ha fatta), così si può annullare
type Meta = { actor?: string | null; source?: string; batch?: string; hoursLater?: boolean }; // hoursLater: gli orari li rimette a posto chi chiama, una volta sola
async function setCode(b: string, memberId: string, day: string, code: string, skill: string | null = null, meta: Meta = {}) {
  const old = (await q(db.from('assignments').select('code,skill').eq('member_id', memberId).eq('day', day)) as any[])[0];
  const oc = old?.code || 'R', os = old?.skill ?? null;
  if (oc === code && (code === 'R' || os === skill)) return;
  if (code === 'R') await q(db.from('assignments').delete().eq('member_id', memberId).eq('day', day));
  // un orario scritto a mano vale per quel turno: se il turno cambia, si riparte dall'orario normale
  else await q(db.from('assignments').upsert({ business_id: b, member_id: memberId, day, code, skill, ...(oc === code ? {} : SENZA_ORARI) }));
  await db.from('change_log').insert({ business_id: b, batch: meta.batch || crypto.randomUUID(), member_id: memberId, day, old_code: oc, new_code: code, old_skill: os, new_skill: code === 'R' ? null : skill, actor: meta.actor || null, source: meta.source || 'sistema' });
  if (meta.hoursLater) return;
  if (code !== 'R' && oc !== code) await syncPersonalHours(b, [memberId], day, day, new Set([`${memberId}|${day}`]));
  await syncPermits(b, [memberId], day, day, meta);
}
function rulesByMember(rows: any[]) {
  return Object.groupBy(rows, (r) => r.member_id) as Record<string, any[]>;
}
// chi gestisce le richieste di un dipendente: responsabile del suo team e sostituto (altrimenti la direzione)
function managersFor(c: Ctx, memberId: string) {
  const m = c.byId.get(memberId), dp = c.depts.find((d: any) => d.id === m?.department_id);
  const ids = [dp?.scheduler_id, dp?.deputy_id, dp && delegActive(dp) ? dp.delegate_id : null].filter(Boolean);
  const list = c.members.filter((x) => x.active && ids.includes(x.id) && x.id !== memberId);
  return list.length ? list : c.members.filter((x) => x.active && x.role === 'manager' && x.id !== memberId);
}
const shiftName = (c: Ctx, deptId: string | null, code: string) => c.shifts.find((s) => s.department_id === deptId && s.code === code)?.name || code;

async function sendOffers(c: Ctx, req: any, day: any, offs: any[]) {
  if (!offs.length) return;
  const A = c.byId.get(req.member_id)!;
  const rows = offs.map((o, i) => ({
    business_id: req.business_id, request_id: req.id, request_day_id: day.id, from_member: req.member_id, to_member: o.to,
    day: day.day, shift_code: day.shift_code, type: o.type, day2: o.type === 'swap' ? dateOf(c.month, o.d2) : null, shift2_code: o.s2 || null,
    rank: (day.asked || []).length + i + 1, score: o.score ?? null, forced: !!o.forced, warn: o.warn || null, direct: !!o.direct,
  }));
  await q(db.from('offers').insert(rows));
  day.asked = [...(day.asked || []), ...offs.map((o) => o.to)];
  await q(db.from('request_days').update({ asked: day.asked }).eq('id', day.id));
  for (const o of offs) {
    const B = c.byId.get(o.to);
    const extra = o.type === 'swap' ? ` In cambio saresti libero/a ${fmt(dateOf(c.month, o.d2))}.` : ' È una copertura senza scambio.';
    const extraE = o.type === 'swap' ? ` In return you'd be off on ${fmtE(dateOf(c.month, o.d2))}.` : " It's cover only, with no day off in return.";
    const sn = shiftName(c, A.department_id, day.shift_code), snE = shE(sn);
    if (req.kind === 'malattia') await notify(B, [`Urgente: ${A.name} è assente. Puoi coprire ${fmt(day.day)} (${sn})?${extra} Il primo che accetta prende il turno.`, `Urgent: ${A.name} is absent. Can you cover ${fmtE(day.day)} (${snE})?${extraE} The first to accept takes the shift.`], [`Turnario: urgente, serve una copertura ${fmt(day.day)}`, `Turnario: urgent, cover needed on ${fmtE(day.day)}`]);
    else if (req.kind === 'scambio') await notify(B, [`${A.name} ti propone uno scambio: tu lavori ${fmt(day.day)} (${sn}), lui/lei lavora il tuo ${fmt(dateOf(c.month, o.d2))}. Serve poi l'ok del responsabile.`, `${A.name} is offering you a swap: you work ${fmtE(day.day)} (${snE}), they work your ${fmtE(dateOf(c.month, o.d2))}. It then needs your manager's OK.`], [`Turnario: ${first(A)} ti propone uno scambio`, `Turnario: ${first(A)} is offering you a swap`]);
    else if (o.forced) await notify(B, [`${A.name} chiede proprio a te un cambio: lavoreresti ${fmt(day.day)} (${sn}).${extra}${o.warn ? ' Attenzione: ' + o.warn + '.' : ''}`, `${A.name} is asking you personally for a swap: you'd work ${fmtE(day.day)} (${snE}).${extraE}${o.warn ? ' Please note: ' + warnEn(o.warn) + '.' : ''}`], [`Turnario: ${first(A)} ti chiede un cambio per ${fmt(day.day)}`, `Turnario: ${first(A)} is asking you for a swap on ${fmtE(day.day)}`]);
    else await notify(B, [`${A.name} ti chiede un cambio: lavoreresti ${fmt(day.day)} (${sn}).${extra} Il primo collega che accetta ottiene il cambio.`, `${A.name} is asking you for a swap: you'd work ${fmtE(day.day)} (${snE}).${extraE} The first colleague to accept gets it.`], [`Turnario: ${first(A)} ti chiede un cambio per ${fmt(day.day)}`, `Turnario: ${first(A)} is asking you for a swap on ${fmtE(day.day)}`]);
  }
}

async function afterOfferClosed(c: Ctx, dayId: string) {
  const day = await q(db.from('request_days').select('*').eq('id', dayId).single()) as any;
  if (day.status !== 'pending') return;
  const pend = await q(db.from('offers').select('id').eq('request_day_id', dayId).eq('status', 'pending')) as any[];
  if (pend.length) return;
  const req = await withReason(await q(db.from('requests').select('*').eq('id', day.request_id).single()));
  const A = c.byId.get(req.member_id)!;
  // richiesta a un collega preciso: se dice di no non si chiede ad altri da soli
  const dir = await q(db.from('offers').select('to_member').eq('request_day_id', dayId).eq('direct', true)) as any[];
  if (dir.length) {
    await q(db.from('request_days').update({ status: 'cancelled' }).eq('id', dayId));
    await notify(A, [`${first(c.byId.get(dir[0].to_member))} non può fare il cambio per ${fmt(day.day)}. Puoi chiedere a un altro collega o fare una richiesta a tutti.`, `${first(c.byId.get(dir[0].to_member))} can't do the swap on ${fmtE(day.day)}. You can ask another colleague or send a request to everyone.`]);
    return;
  }
  if (req.kind === 'scambio') {
    await q(db.from('request_days').update({ status: 'cancelled' }).eq('id', dayId));
    await notify(A, [`Lo scambio proposto per ${fmt(day.day)} non è andato in porto.`, `The swap you offered for ${fmtE(day.day)} didn't go through.`]);
    return;
  }
  const ex = rangeIdx(req.date_from, req.date_to);
  const offs = findOffers(deptCtx(c, A.department_id), A.id, idxOf(day.day), ex, day.asked || []).slice(0, c.rules.sendTo);
  if (offs.length) {
    await sendOffers(c, req, day, offs);
    const chi = offs.map((o) => first(c.byId.get(o.to))).join(', ');
    await notify(A, [`Per ${fmt(day.day)} nessuno dei colleghi contattati ha accettato: ho ricalcolato e chiesto a ${chi}.`, `None of the colleagues contacted accepted for ${fmtE(day.day)}: I recalculated and asked ${chi}.`]);
  } else {
    await q(db.from('request_days').update({ status: 'failed' }).eq('id', dayId));
    await notify(A, [`Per ${fmt(day.day)} non ci sono altri colleghi compatibili: la richiesta passa al responsabile.`, `There are no other suitable colleagues for ${fmtE(day.day)}: the request goes to your manager.`], ['Turnario: richiesta passata al responsabile', 'Turnario: request passed to your manager']);
    for (const m of managersFor(c, A.id)) await notify(m, [`${A.name}: nessun collega disponibile per ${fmt(day.day)}.`, `${A.name}: no colleague available for ${fmtE(day.day)}.`], [`Turnario: serve il tuo intervento per ${A.name}`, `Turnario: your help is needed for ${A.name}`]);
  }
}
const rangeIdx = (from: string, to: string) => { const a: number[] = []; for (let d = idxOf(from); d <= idxOf(to); d++) a.push(d); return a; };

// le richieste le leggono tutti nell'hotel: per la malattia non si scrive il motivo. Chi le gestisce lo ricava dall'assenza registrata nello stesso momento
const isSickReq = (r: any, lv: any[]) => r.kind === 'malattia' || lv.some((l: any) => l.kind === 'malattia' && l.member_id === r.member_id && l.date_from <= r.date_from && l.date_to >= r.date_from && Math.abs(Date.parse(l.created_at) - Date.parse(r.created_at)) < 3e5);
async function withReason(r: any) {
  if (!r?.member_id || r.kind === 'scambio') return r;
  const lv = await q(db.from('leaves').select('member_id,kind,date_from,date_to,created_at').eq('member_id', r.member_id).eq('kind', 'malattia').lte('date_from', r.date_from).gte('date_to', r.date_from)) as any[];
  return isSickReq(r, lv) ? { ...r, kind: 'malattia' } : r;
}
// chi accetta una richiesta mentre è in ferie rientra solo per quel giorno: le ferie di quel giorno si tolgono (il resto resta)
async function leaveOffDay(b: string, memberId: string, day: string) {
  const ls = (await q(db.from('leaves').select('*').eq('member_id', memberId).eq('status', 'approved').lte('date_from', day).gte('date_to', day)) as any[]).filter((l) => !l.time_from); // un permesso di poche ore resta
  if (!ls.length) return;
  for (const l of ls) {
    const note = `${l.note ? l.note + ' · ' : ''}rientrato il ${fmt(day)} per un cambio turno`.slice(0, 300);
    if (l.date_from === day && l.date_to === day) { await q(db.from('leaves').update({ status: 'cancelled', note }).eq('id', l.id)); continue; }
    if (l.date_from === day) { await q(db.from('leaves').update({ date_from: addDays(day, 1), days: leaveCount(addDays(day, 1), l.date_to), note }).eq('id', l.id)); continue; }
    if (l.date_to === day) { await q(db.from('leaves').update({ date_to: addDays(day, -1), days: leaveCount(l.date_from, addDays(day, -1)), note }).eq('id', l.id)); continue; }
    await q(db.from('leaves').update({ date_to: addDays(day, -1), days: leaveCount(l.date_from, addDays(day, -1)), note }).eq('id', l.id));
    const { id: _id, created_at: _c, ...rest } = l;
    await q(db.from('leaves').insert({ ...rest, date_from: addDays(day, 1), days: leaveCount(addDays(day, 1), l.date_to), note }));
  }
}
// richiesta a un collega preciso: cerca lo scambio migliore con lui; se è in ferie o se si supera qualche limite, lo dice
async function directOffer(c: any, A: any, toId: string, day: string) {
  const B = c.byId.get(toId);
  if (!B || !B.active || B.id === A.id || B.department_id !== A.department_id) fail(400, 'Scegli un collega del tuo reparto.');
  const d = idxOf(day), code = c.seqs[A.id][d];
  if (!code || code === 'R') fail(400, 'Quel giorno sei già a riposo.');
  if (c.seqs[B.id][d] !== 'R') fail(409, `${first(B)} lavora già quel giorno: non può prendere anche il tuo turno.`);
  const lv = (await leaveDays(c.biz.id, day, day)).get(`${B.id}|${day}`);
  // a un collega si dice solo che è assente, mai il motivo
  if (lv === 'malattia' || (lv && c.rules?.leaveSwap === false)) fail(409, `${first(B)} è assente quel giorno: non si può chiedere.`);
  if (await permitOn(B.id, day, c.shifts.find((x: any) => x.department_id === B.department_id && x.code === code))) fail(409, `${first(B)} quel giorno non è disponibile in quelle ore: non si può chiedere.`);
  const warns: string[] = [];
  if (lv) warns.push(`${first(B)} è assente quel giorno`);
  const dc = deptCtx(c, A.department_id);
  const nice = lv ? null : findOffers(dc, A.id, d, [d]).find((o: any) => o.to === B.id);
  if (nice) return { to: B.id, type: nice.type, d2: nice.d2, s2: nice.s2, score: nice.score, forced: false, warn: null, warns };
  if (!lv) warns.push(`con questo cambio ${first(B)} supera qualche limite (riposi o giorni di fila)`);
  return { to: B.id, type: 'cover', forced: true, warn: warns.join('; '), warns };
}
// gli avvisi di directOffer si salvano in italiano nella richiesta: qui la versione inglese per le notifiche
const warnEn = (w: string) => w.split('; ').map((x) => x
  .replace(/^(.+) è (in ferie|in permesso|in malattia|assente) quel giorno$/, (_, n, k) => `${n} is ${({ 'in ferie': 'on holiday', 'in permesso': 'on time off', 'in malattia': 'off sick' } as Record<string, string>)[k] || 'away'} that day`)
  .replace(/^con questo cambio (.+) supera qualche limite \(riposi o giorni di fila\)$/, 'with this swap $1 goes over some limits (rest or days in a row)')).join('; ');
async function applyOffer(c: Ctx, o: any) {
  const b = o.business_id, mt: Meta = { actor: o.to_member, source: o.type === 'swap' ? 'scambio' : 'copertura', batch: crypto.randomUUID() };
  const skA = c.skillSeqs[o.from_member]?.[idxOf(o.day)] ?? null, skB = o.day2 ? (c.skillSeqs[o.to_member]?.[idxOf(o.day2)] ?? null) : null;
  await setCode(b, o.from_member, o.day, 'R', null, mt);
  if (o.forced) await leaveOffDay(b, o.to_member, o.day);
  await setCode(b, o.to_member, o.day, o.shift_code, skA, mt);
  if (o.type === 'swap') { await setCode(b, o.from_member, o.day2, o.shift2_code, skB, mt); await setCode(b, o.to_member, o.day2, 'R', null, mt); }
  const A = c.byId.get(o.from_member), B = c.byId.get(o.to_member);
  await log(b, `Turno aggiornato: ${B?.name} copre ${A?.name} ${fmt(o.day)}` + (o.type === 'swap' ? `, in cambio ${A?.name} lavora ${fmt(o.day2)}.` : ' (copertura).'));
}
const toLogicOffer = (o: any) => ({ from: o.from_member, to: o.to_member, d: idxOf(o.day), shift: o.shift_code, type: o.type, d2: o.day2 ? idxOf(o.day2) : null, s2: o.shift2_code });

/* ---------- template iniziale ---------- */
const TEMPLATES: Record<string, any[]> = {
  hotel: [
    { name: 'Ricevimento', shifts: [
      { code: 'M', name: 'Mattina', start_time: '07:00', end_time: '15:30', break_min: 30, need: 2, color: '#D97706' },
      { code: 'P', name: 'Pomeriggio', start_time: '15:00', end_time: '23:30', break_min: 30, need: 1, color: '#2563EB' },
      { code: 'N', name: 'Notte', start_time: '23:00', end_time: '07:30', break_min: 30, need: 1, color: '#4C1D95' }] },
    { name: 'Ristorante', shifts: [
      { code: 'C', name: 'Colazione e pranzo', start_time: '06:00', end_time: '14:30', break_min: 30, need: 2, color: '#0F9F6E' },
      { code: 'S', name: 'Cena', start_time: '15:00', end_time: '23:30', break_min: 30, need: 3, color: '#BE123C' }] },
  ],
  ristorante: [
    { name: 'Sala', shifts: [
      { code: 'P', name: 'Pranzo', start_time: '10:00', end_time: '15:30', break_min: 30, need: 3, color: '#D97706' },
      { code: 'S', name: 'Cena', start_time: '18:00', end_time: '23:30', break_min: 30, need: 4, color: '#BE123C' }] },
    { name: 'Cucina', shifts: [
      { code: 'P', name: 'Pranzo', start_time: '09:00', end_time: '15:30', break_min: 30, need: 3, color: '#0F9F6E' },
      { code: 'S', name: 'Cena', start_time: '17:00', end_time: '23:30', break_min: 30, need: 3, color: '#2563EB' }] },
  ],
};
function tempPassword() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint8Array(8));
  return 'Turni-' + Array.from(r, (x) => abc[x % abc.length]).join('');
}
const cleanEmail = (e: unknown) => String(e || '').trim().toLowerCase();
const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

async function createAuthUser(email: string, password: string, name: string, mustChange = false) {
  // con una password temporanea, al primo accesso si deve sceglierne una nuova
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name, must_change: mustChange } });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) fail(409, 'Esiste già un account con questa email.');
    fail(400, error.message);
  }
  return data.user!;
}

/* ---------- azioni ---------- */
type Me = Member;
const H: Record<string, (me: Me | null, p: any) => Promise<any>> = {};

// "Contattaci per un preventivo" (sito e demo pubblica): nessun accesso richiesto
H.lead = async (_me, p) => {
  const str2 = (x: any, n: number) => String(x ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
  if (p.website) return { ok: true, message: 'Grazie!' }; // trappola per i robot
  const name = str2(p.name, 80), contact = str2(p.contact, 120), business = str2(p.business, 120), message = str2(p.message, 1500), source = str2(p.source, 30) || 'sito';
  if (name.length < 2) fail(400, 'Scrivi il tuo nome.');
  if (!/@.+\./.test(contact) && (contact.replace(/\D/g, '').length < 8)) fail(400, 'Scrivi un\'email o un numero di telefono valido.');
  const staff = Math.max(0, Math.min(5000, Math.round(Number(p.staff) || 0))) || null;
  await q(db.from('leads').insert({ name, contact, business: business || null, message: message || null, staff, source }));
  try { await devAlarm('💼 Nuova richiesta di preventivo', `${business || 'Struttura'}${staff ? ' · ' + staff + ' persone' : ''} · da ${source}. Contatto nel pannello sviluppatore.`, true, 'report'); } catch (_) { /* no */ }
  return { ok: true, message: 'Grazie! Ti ricontattiamo entro un giorno lavorativo con un preventivo su misura.' };
};
H.signup_business = async (_me, p) => {
  const email = cleanEmail(p.email), name = String(p.name || '').trim(), bname = String(p.business_name || '').trim();
  const kind = TEMPLATES[p.kind] || ['bar', 'negozio', 'altro'].includes(p.kind) ? p.kind : 'hotel';
  if (!bname || !name) fail(400, 'Inserisci nome dell\'attività e il tuo nome.');
  if (!validEmail(email)) fail(400, 'Email non valida.');
  if (String(p.password || '').length < 8) fail(400, 'La password deve avere almeno 8 caratteri.');
  const user = await createAuthUser(email, p.password, name);
  // chi si iscrive da solo parte dal piano Gratis (10 persone, 2 reparti da 6, 2 in direzione, con pubblicità della casa)
  const biz = await q(db.from('businesses').insert({ name: bname, kind, plan: 'free' }).select().single()) as any;
  let i = 0;
  // questionario rapido (piano Gratis): reparti, turni e persone li crea chi si iscrive, rispondendo a poche domande
  if (p.quick) await q(db.from('businesses').update({ rules: { setup: { pending: true, quick: true } } }).eq('id', biz.id));
  for (const t of (p.quick ? [] : (TEMPLATES[kind] || TEMPLATES.hotel))) {
    const dep = await q(db.from('departments').insert({ business_id: biz.id, name: t.name, position: i++ }).select().single()) as any;
    await q(db.from('shift_types').insert(t.shifts.map((s: any, k: number) => ({ ...s, business_id: biz.id, department_id: dep.id, position: k }))));
  }
  const boss = await q(db.from('members').insert({ business_id: biz.id, user_id: user.id, name, email, role: 'manager', job: 'Responsabile' }).select().single()) as any;
  // all'inizio il responsabile fa i turni di tutti i team: poi li assegna ad altri da Personale
  await q(db.from('departments').update({ scheduler_id: boss.id }).eq('business_id', biz.id));
  await log(biz.id, `${name} ha creato ${bname}.`);
  return { ok: true, business_id: biz.id };
};

function needManager(me: Me | null): asserts me is Me { if (!me || me.role !== 'manager') fail(403, 'Solo il responsabile può farlo.'); }
function needMember(me: Me | null): asserts me is Me { if (!me) fail(401, 'Accesso richiesto.'); }
async function deptRow(me: Me, deptId: string | null) {
  if (!deptId) return null;
  return (await q(db.from('departments').select('*').eq('id', deptId).eq('business_id', me.business_id)) as any[])[0] || null;
}
// fa i turni di quel team (responsabile o sostituto)?
const todayRome = () => new Date(Date.now() + 3600e3).toISOString().slice(0, 10);
function delegActive(dp: any) { return !!dp?.delegate_id && (!dp.delegate_from || dp.delegate_from <= todayRome()) && (!dp.delegate_to || dp.delegate_to >= todayRome()); }
const delegated = (me: Me, dp: any) => !!dp && dp.delegate_id === me.id && delegActive(dp);
const schedulesDept = (me: Me, dp: any) => !!dp && (dp.scheduler_id === me.id || dp.deputy_id === me.id || delegated(me, dp));
// può modificare turni, fabbisogni e corsi del team: responsabile, sostituto o direzione (che può fare tutto, anche nei reparti con un capo: 24/12/2026)
async function needTeamEditor(me: Me | null, deptId: string | null) {
  needMember(me);
  const dp = await deptRow(me, deptId);
  if (!dp) fail(400, 'Team non valido.');
  if (!(schedulesDept(me, dp) || me.role === 'manager')) fail(403, 'Non gestisci i turni di questo team.');
  return dp;
}
// chi può gestire una persona: chi fa i turni del suo team; per chi non ha un team, la direzione
async function needMemberEditor(me: Me | null, m: Member) {
  if (m.department_id) return needTeamEditor(me, m.department_id);
  needManager(me);
}
// account da non toccare dagli hotel: sviluppatore o persona presente in più attività
async function sharedAccount(uid: string | null) {
  if (!uid) return false;
  if ((await q(db.from('platform_admins').select('user_id').eq('user_id', uid)) as any[]).length) return true;
  return (await q(db.from('members').select('id').eq('user_id', uid)) as any[]).length > 1;
}
async function devReadsNotes() {
  const r = (await q(db.from('platform_settings').select('value').eq('key', 'dev_reads_notes')) as any[])[0];
  return r ? r.value === true : false;
}
// note riservate: solo responsabile/sostituto del team (e lo sviluppatore finché l'impostazione è attiva)
// solo il responsabile (o sostituto) del team; in "Vedi come" lo sviluppatore le vede solo se l'impostazione lo consente
async function needNotesFor(me: Me, dp: any) {
  if (!schedulesDept(me, dp)) fail(403, 'Queste informazioni sono riservate al responsabile del team.');
  if (me._imp && !(await devReadsNotes())) fail(403, 'Accesso dello sviluppatore alle note disattivato.');
}
async function needNotesAccess(me: Me | null, memberId: string) {
  needMember(me);
  const m = (await q(db.from('members').select('*').eq('id', memberId).eq('business_id', me.business_id)) as Member[])[0];
  if (!m) fail(404, 'Persona non trovata.');
  const dp = await deptRow(me, m.department_id);
  // chi fa i turni del proprio team (es. F&B manager) ha come superiore la direzione
  const leads = me.role === 'manager' && me.id !== m.id
    ? ((await q(db.from('departments').select('id').eq('business_id', me.business_id).or(`scheduler_id.eq.${m.id},deputy_id.eq.${m.id}`)) as any[]).length > 0) : false;
  if (leads) {
    if (me._imp && !(await devReadsNotes())) fail(403, 'Accesso dello sviluppatore alle note disattivato.');
    return { m, dp };
  }
  await needNotesFor(me, dp);
  return { m, dp };
}
const RULE_KINDS = ['avoid_shift', 'prefer_shift', 'only_shifts', 'max_per_month', 'unavailable_weekday', 'avoid_weekday', 'max_weekends_per_month', 'only_if_short', 'if_other', 'no_split'];
async function cleanRules(me: Me, m: Member, rules: any[], source: 'pref' | 'note') {
  if (!Array.isArray(rules) || rules.length > 12) fail(400, 'Regole non valide.');
  const codes = ((await q(db.from('shift_types').select('code').eq('department_id', m.department_id)) as any[]) || []).map((x) => x.code);
  return rules.map((r: any) => {
    if (!RULE_KINDS.includes(r.kind)) fail(400, 'Tipo di regola non valido.');
    const row: any = { business_id: m.business_id, member_id: m.id, source, kind: r.kind, created_by: me.id, label: String(r.label || '').slice(0, 140) || r.kind };
    const w = Math.round(Number(r.weight) || 2); row.weight = Math.min(source === 'pref' ? 2 : 3, Math.max(1, w));
    if (r.kind === 'only_if_short') { if (!codes.includes(r.shift_code)) fail(400, 'Turno non valido nella regola.'); row.shift_code = r.shift_code; row.weight = 3; }
    if (r.kind === 'if_other') {
      if (!codes.includes(r.shift_code) || !codes.includes((r.shift_codes || [])[0])) fail(400, 'Turni non validi nella regola.');
      if (!r.other_member || r.other_member === m.id) fail(400, 'Scegli il collega.');
      row.shift_code = r.shift_code; row.shift_codes = [r.shift_codes[0]]; row.other_member = r.other_member;
    }
    if (['avoid_shift', 'prefer_shift', 'max_per_month'].includes(r.kind)) { if (!codes.includes(r.shift_code)) fail(400, 'Turno non valido nella regola.'); row.shift_code = r.shift_code; }
    if (r.kind === 'only_shifts') { const l = (r.shift_codes || []).filter((x: string) => codes.includes(x)); if (!l.length) fail(400, 'Turni non validi nella regola.'); row.shift_codes = l; }
    if (r.kind === 'max_per_month') { const v = Math.round(Number(r.value)); if (!(v >= 0 && v <= 31)) fail(400, 'Numero non valido.'); row.value = v; }
    if (r.kind === 'max_weekends_per_month') { const v = Math.round(Number(r.value)); if (!(v >= 0 && v <= 5)) fail(400, 'Numero di weekend non valido.'); row.value = v; }
    if (['unavailable_weekday', 'avoid_weekday'].includes(r.kind)) { const d = Math.round(Number(r.weekday)); if (!(d >= 0 && d <= 6)) fail(400, 'Giorno non valido.'); row.weekday = d; }
    return row;
  });
}
async function accessLog(me: Me, action: string, target: string | null) {
  await db.from('access_log').insert({ business_id: me.business_id, actor_member: me.id, actor_user: me.user_id, action: (me._dev ? 'dev:' : '') + action, target });
}

// ---------- Preferenze a sezioni ----------
// per tutti: rules.empPrefs { on, weight }; per persona: pref_control (null = come per tutti)
const empPrefDef = (r: any) => ({ on: r?.empPrefs?.on !== false, weight: Math.min(100, Math.max(0, Math.round(Number(r?.empPrefs?.weight ?? 50)))) });
function prefEff(def: { on: boolean; weight: number }, c: any) {
  const on = c?.enabled ?? def.on; return { on, weight: c?.weight ?? def.weight, custom: c?.enabled != null || c?.weight != null };
}
async function prefSetup(b: string, biz: any, memberRules: Record<string, any[]>) {
  const [pp, pc] = await Promise.all([q(db.from('pref_profiles').select('*').eq('business_id', b)), q(db.from('pref_control').select('*').eq('business_id', b))]) as any[];
  const def = empPrefDef(biz.rules), ctrl = new Map((pc as any[]).map((x: any) => [x.member_id, x]));
  const eff = (id: string) => { const e = prefEff(def, ctrl.get(id)); return { on: e.on, w: e.on ? e.weight / 100 : 0 }; };
  // le vecchie preferenze scritte a parole seguono le stesse scelte del responsabile
  // una preferenza del dipendente non diventa mai una regola rigida: "il sabato non posso" scritto a parole diventa "evita il sabato"
  const soften = (r: any) => r.source !== 'pref' ? [r] : r.kind === 'unavailable_weekday' ? [{ ...r, kind: 'avoid_weekday', weight: Math.max(3, r.weight || 0) }]
    : r.kind === 'only_shifts' ? (r.shift_codes || []).map((c: string) => ({ ...r, kind: 'prefer_shift', shift_code: c, weight: 3 }))
    : r.kind === 'max_per_month' && !r.value ? [{ ...r, kind: 'avoid_shift', weight: 3 }] : r.kind === 'max_per_month' ? [] : [r];
  for (const id of Object.keys(memberRules)) memberRules[id] = (memberRules[id] as any[]).flatMap(soften);
  for (const [id, list] of Object.entries(memberRules)) { const e = eff(id); memberRules[id] = (list as any[]).filter((r: any) => r.source !== 'pref' || r.kind === 'avoid_day' || (e.on && e.w > 0)).map((r: any) => r.source === 'pref' && r.kind !== 'avoid_day' ? { ...r, pw: e.w } : r); }
  const prefs: Record<string, any> = {};
  for (const x of pp as any[]) {
    const e = eff(x.member_id), o = (prefs[x.member_id] ||= {}), v = { mix: x.mix || {}, block: x.off_block || 0, single: x.single_off || null, rhythm: x.rhythm || null };
    if (x.side === 'mgr') o.mgr = { ...v, s: (x.strength ?? 60) / 100 }; else if (e.on && e.w > 0) o.emp = { ...v, w: e.w };
  }
  return prefs;
}
function cleanMix(mix: any, codes: string[]) {
  const out: Record<string, number> = {};
  if (mix && typeof mix === 'object') for (const c of codes) if (c in mix) { const v = Math.round(Number(mix[c])); if (Number.isFinite(v)) out[c] = Math.min(100, Math.max(0, v)); }
  return Object.values(out).some((v) => v > 0) ? out : {};
}
async function cleanProfile(m: any, p: any) {
  const codes = ((await q(db.from('shift_types').select('code').eq('department_id', m.department_id)) as any[]) || []).map((x) => x.code).filter((c: string) => c !== 'R');
  const ob = Math.round(Number(p.off_block));
  return { mix: cleanMix(p.mix, codes), off_block: ob >= 1 && ob <= 4 ? ob : null, single_off: ['ok', 'avoid', 'no'].includes(p.single_off) ? p.single_off : null, rhythm: ['low', 'normal', 'high'].includes(p.rhythm) ? p.rhythm : null };
}

// piano Gratis: massimo 10 persone attive in tutto, 6 per reparto, 2 senza reparto (direzione) e 2 reparti
const FREE = { total: 10, perDept: 6, noDept: 2, depts: 2 };
// piani Turni e Completo: 15 persone attive in tutto, direzione compresa. Chi è già sopra resta com'è, ma non aggiunge altri
const CAP15: Record<string, string> = { turni: 'Turni', completo: 'Completo' }, CAP15_N = 15;
const pieno15 = (cap: string) => `Il piano ${cap} arriva a ${CAP15_N} persone, direzione compresa: per aggiungerne altre passa al piano Senza limiti, oppure togli chi non lavora più.`;
const freePlan = async (b: string) => ((await q(db.from('businesses').select('plan').eq('id', b)) as any[])[0] || {}).plan === 'free';
const FREE_UP = 'per aggiungerne altre passa al piano Turni (ora con lo sconto del 50%).';
async function planRoom(b: string, deptId: string | null, adding = 1, moving = false) {
  const plan = ((await q(db.from('businesses').select('plan').eq('id', b)) as any[])[0] || {}).plan, cap = CAP15[plan];
  if (plan !== 'free' && (!cap || moving)) return;
  const ms = await q(db.from('members').select('id,department_id').eq('business_id', b).eq('active', true)) as any[];
  if (cap) { if (ms.length + adding > CAP15_N) fail(402, pieno15(cap)); return; }
  if (!moving && ms.length + adding > FREE.total) fail(402, `Il piano Gratis arriva a ${FREE.total} persone in tutto: ${FREE_UP}`);
  if (!deptId) { if (ms.filter((m: any) => !m.department_id).length + adding > FREE.noDept) fail(402, `Il piano Gratis ha al massimo ${FREE.noDept} persone in direzione (senza reparto): ${FREE_UP}`); return; }
  if (ms.filter((m: any) => m.department_id === deptId).length + adding > FREE.perDept) { const dn = ((await q(db.from('departments').select('name').eq('id', deptId)) as any[])[0] || {}).name || 'questo reparto';
    fail(402, `Il piano Gratis arriva a ${FREE.perDept} persone per reparto e ${dn} è al completo: ${FREE_UP}`); }
}
H.add_member = async (me, p) => {
  needManager(me);
  if (!me._dev) await planRoom(me.business_id, p.department_id || null);
  const name = String(p.name || '').trim();
  if (!name) fail(400, 'Inserisci il nome.');
  if (p.department_id && !(await q(db.from('departments').select('id').eq('id', p.department_id).eq('business_id', me.business_id)) as any[]).length) fail(400, 'Team non valido.');
  // persona di prova (senza account) creata dallo sviluppatore
  if (me._dev && !p.email) {
    const m = await q(db.from('members').insert({ business_id: me.business_id, department_id: p.department_id || null, name, email: demoEmail(name), role: p.role === 'manager' ? 'manager' : 'employee', job: String(p.job || '').trim() || null, skills: cleanSkills(p.skills), ...linguaNuovi(me) }).select().single()) as Member;
    await log(me.business_id, `Aggiunta persona di prova ${name}.`);
    return { ok: true, member: m };
  }
  // persona senza email: entrerà con il codice di accesso (o QR) creato dal responsabile
  if (p.no_email) {
    const m = await q(db.from('members').insert({ business_id: me.business_id, department_id: p.department_id || null, name, email: `senza-email-${crypto.randomUUID().slice(0, 8)}@turnario.invalid`, role: 'employee', job: String(p.job || '').trim() || null, skills: cleanSkills(p.skills), ...linguaNuovi(me) }).select().single()) as Member;
    await log(me.business_id, `${me.name} ha aggiunto ${name} (accesso con codice).`);
    return { ok: true, member: m };
  }
  const email = cleanEmail(p.email);
  if (!validEmail(email)) fail(400, 'Inserisci un\'email valida.');
  const role = p.role === 'manager' ? 'manager' : 'employee';
  let dept: string | null = p.department_id || null;
  if (dept) {
    const d = await q(db.from('departments').select('id').eq('id', dept).eq('business_id', me.business_id)) as any[];
    if (!d.length) fail(400, 'Team non valido.');
  } else if (role === 'employee') fail(400, 'Scegli un team.');
  const pw = tempPassword();
  const user = await createAuthUser(email, pw, name, true);
  const m = await q(db.from('members').insert({ business_id: me.business_id, user_id: user.id, department_id: dept, name, email, role, job: String(p.job || '').trim() || null, skills: cleanSkills(p.skills), ...linguaNuovi(me) }).select().single()) as Member;
  await log(me.business_id, `${me.name} ha aggiunto ${name}.`);
  NOMI.delete(me.business_id); // il nome nuovo vale da subito ("Ciao …,")
  const benvenuto: Txt[] = [[`Ciao ${name.split(' ')[0]},`, `Hi ${name.split(' ')[0]},`], [`${me.name} ti ha aggiunto su Turnario.`, `${me.name} has added you to Turnario.`], '', `Email: ${email}`,
    [`Password temporanea: ${pw}`, `Temporary password: ${pw}`], '', ['Al primo accesso cambiala dal tuo profilo.', 'Please change it from your profile the first time you sign in.']];
  const righe: string[] = []; for (const r of benvenuto) righe.push(r ? await say(m, r) : '');
  await sendEmail(email, await say(m, ['Il tuo account Turnario', 'Your Turnario account']), righe.join('\n'), linguaDi(m));
  return { ok: true, member: m, password: pw };
};

H.remove_member = async (me, p) => {
  needManager(me);
  const m = await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member;
  if (m.id === me.id) fail(400, 'Non puoi rimuovere te stesso.');
  const today = new Date().toISOString().slice(0, 10);
  const keepUser = await sharedAccount(m.user_id);
  await q(db.from('members').update({ active: false, user_id: null }).eq('id', m.id));
  await q(db.from('assignments').delete().eq('member_id', m.id).gte('day', today));
  await q(db.from('offers').update({ status: 'withdrawn' }).eq('to_member', m.id).eq('status', 'pending'));
  if (m.user_id && !keepUser) await db.auth.admin.deleteUser(m.user_id);
  await log(me.business_id, `${me.name} ha rimosso ${m.name}. Rigenera i turni per ridistribuire i suoi giorni.`);
  return { ok: true };
};

H.reset_password = async (me, p) => {
  needManager(me);
  const m = await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member;
  if (!m.user_id) fail(400, 'Questa persona non ha un account.');
  if (await sharedAccount(m.user_id)) fail(403, 'Questo account è usato anche in un\'altra attività: la password la cambia solo la persona interessata.');
  const pw = tempPassword();
  const { error } = await db.auth.admin.updateUserById(m.user_id, { password: pw, user_metadata: { name: m.name, must_change: true } });
  if (error) fail(400, error.message);
  await sendEmail(m.email, await say(m, ['Nuova password Turnario', 'Your new Turnario password']), await say(m, [`La tua nuova password temporanea è: ${pw}`, `Your new temporary password is: ${pw}`]), linguaDi(m));
  return { ok: true, password: pw };
};

// regole di occupazione del team: [{min|max: %, shift_code, skill, delta}]
function occAdjust(dp: any, rooms: number | undefined, total: number) {
  if (rooms == null || !total) return [];
  const pct = (rooms / total) * 100;
  return (dp.occ_rules || []).filter((r: any) => (r.min != null && pct >= r.min) || (r.max != null && pct <= r.max))
    .map((r: any) => ({ department_id: dp.id, shift_code: r.shift_code, skill: r.skill || null, delta: Number(r.delta) || 0 }));
}
// Turni lavorati negli ultimi 12 mesi (notti, weekend, festivi): servono all'equità nel tempo
async function historyFor(b: string, month: string, members: any[], shifts: any[]) {
  const end = addDays(dateOf(month, 0), -1), [y, mo] = month.split('-').map(Number);
  const start = `${mo === 12 ? y : y - 1}-${pad(mo === 12 ? 1 : mo)}-01`;
  const rows: any[] = [];
  for (let from = 0; ; from += 1000) {
    const part = await q(db.from('assignments').select('member_id,day,code').eq('business_id', b).gte('day', start).lte('day', end).in('member_id', members.map((m) => m.id).concat(['00000000-0000-0000-0000-000000000000'])).range(from, from + 999)) as any[];
    rows.push(...part); if (part.length < 1000) break;
  }
  const nightsBy: Record<string, Set<string>> = {};
  for (const m of members) nightsBy[m.id] = nightCodes(shifts.filter((s: any) => s.department_id === m.department_id));
  const holCache: Record<number, Record<string, string>> = {};
  const out: Record<string, { nights: number; weekends: number; holidays: number; splits: number }> = {};
  members.forEach((m) => (out[m.id] = { nights: 0, weekends: 0, holidays: 0, splits: 0 }));
  const splitBy: Record<string, Set<string>> = {};
  for (const m of members) splitBy[m.id] = new Set(shifts.filter((s: any) => s.department_id === m.department_id && s.start2 && s.end2).map((s: any) => s.code));
  for (const r of rows) {
    const h = out[r.member_id]; if (!h) continue;
    const yy = Number(r.day.slice(0, 4)), wd = new Date(r.day + 'T12:00:00Z').getUTCDay();
    if (nightsBy[r.member_id].has(r.code)) h.nights++;
    if (splitBy[r.member_id].has(r.code)) h.splits++;
    if (wd === 0 || wd === 6) h.weekends++;
    if ((holCache[yy] ||= italianHolidays(yy))[r.day.slice(5)]) h.holidays++;
  }
  return out;
}

// Calcola 3 versioni del piano (senza salvarle nei turni): la direzione sceglie e applica.
// Opzioni: department_id, from (data: ricalcola solo da quel giorno), member_ids (solo quelle persone).
// modello di mese: stessi giorni della settimana del mese di origine
function templateSeqs(tpl: any, month: string, n: number, ids: string[]) {
  const src = String(tpl.source_month).slice(0, 7), ns = daysIn(src);
  const w0 = new Date(`${src}-01T12:00:00Z`).getUTCDay(), w1 = new Date(`${month}-01T12:00:00Z`).getUTCDay(), off = (w1 - w0 + 7) % 7;
  return Object.fromEntries(ids.map((id) => { const sq = tpl.data?.members?.[id]; return [id, [...Array(n).keys()].map((d) => { let t = d + off; while (t >= ns) t -= 7; return sq?.[t] || 'R'; })]; }));
}
H.generate = async (me, p) => {
  needMember(me);
  if (!isMonth(p.month)) fail(400, 'Mese non valido.');
  const b = me.business_id, month = p.month, n = daysIn(month);
  const first0 = dateOf(month, 0), last0 = dateOf(month, n - 1);
  const tpl = p.template_id ? (await q(db.from('month_templates').select('*').eq('id', p.template_id).eq('business_id', me.business_id)) as any[])[0] : null;
  if (p.template_id && !tpl) fail(404, 'Modello non trovato.');
  const [biz, allDepts, shifts, allMembers, needsRows, ruleRows, evRows, asg, locks, reqLocks] = await Promise.all([
    q(db.from('businesses').select('*').eq('id', b).single()),
    q(db.from('departments').select('*').eq('business_id', b)),
    q(db.from('shift_types').select('*').eq('business_id', b)),
    q(db.from('members').select('*').eq('business_id', b).eq('active', true)),
    q(db.from('shift_needs').select('*').eq('business_id', b)),
    q(db.from('member_rules').select('*').eq('business_id', b)),
    q(db.from('events').select('*').eq('business_id', b).lte('date_from', last0).gte('date_to', first0)),
    q(db.from('assignments').select('member_id,day,code,skill').eq('business_id', b).gte('day', first0).lte('day', last0)),
    q(db.from('cell_locks').select('member_id,day').eq('business_id', b).gte('day', first0).lte('day', last0)),
    q(db.from('request_days').select('member_id,day').eq('business_id', b).in('status', ['approved', 'awaiting_manager']).gte('day', first0).lte('day', last0)),
  ]) as any[];
  // la direzione genera tutti i team; un responsabile solo i suoi
  const depts = allDepts.filter((d: any) => (me.role === 'manager' || schedulesDept(me, d)) && (!p.department_id || d.id === p.department_id));
  if (!depts.length) fail(403, 'Non gestisci i turni di nessun team.');
  // piano Gratis: per ogni team, un solo calcolo al mese (le 3 versioni); i calcoli successivi sono del piano Turni
  const freeRuns = biz.plan === 'free' && !p.simulate && !p.precheck && !me._dev;
  if (freeRuns) {
    const used = await q(db.from('plan_runs').select('department_id').eq('business_id', b).eq('month', first0).in('department_id', depts.map((d: any) => d.id))) as any[];
    if (used.length) { const names = [...new Set(used.map((u: any) => (depts.find((d: any) => d.id === u.department_id) || {}).name).filter(Boolean))].join(', ');
      fail(402, `Con il piano Gratis hai 3 versioni dei turni al mese per team${names ? ` e per ${names} le hai già usate` : ''}. Puoi ancora modificare le caselle a mano; per calcolarne altre passa al piano Turni (ora con lo sconto del 50%).`); }
  }
  if (p.simulate?.contract && JOB_LOCKED_PLANS.includes(biz.plan)) fail(402, "Valuta un'assunzione è disponibile con i piani Completo e Senza limiti.");
  let members = allMembers.filter((m: any) => depts.some((d: any) => d.id === m.department_id));
  // simulatore: "se X va via" / "se arrivano N persone" (nessun salvataggio)
  if (p.simulate) {
    const ex = new Set(Array.isArray(p.simulate.exclude) ? p.simulate.exclude : []);
    members = members.filter((m: any) => !ex.has(m.id));
    const extra = Math.max(0, Math.min(10, Number(p.simulate.extra) || 0));
    for (let i = 1; i <= extra && depts.length === 1; i++) members.push({ id: `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`, name: `Nuovo ${i}`, department_id: depts[0].id, skills: p.simulate.skills || [], active: true });
  }
  const onlyIds: string[] | null = Array.isArray(p.member_ids) && p.member_ids.length ? p.member_ids.filter((x: any) => members.some((m: any) => m.id === x)) : null;
  if (onlyIds && !onlyIds.length) fail(400, 'Nessuna persona valida.');
  // da quale giorno ricalcolare: mai i giorni già passati di un mese che ha già i turni
  const today = new Date().toISOString().slice(0, 10);
  let fromIdx = isDate(p.from) && monthOf(p.from) === month ? idxOf(p.from) : 0;
  if (asg.length && monthOf(today) === month) fromIdx = Math.max(fromIdx, idxOf(today));
  if (asg.length && today > last0 && !p.allow_past) fail(400, 'Questo mese è già passato.');
  const memberRules = rulesByMember(ruleRows);
  // la direzione può lavorare nei giorni con eventi anche se di solito non fa il weekend
  if (biz.rules?.directionEvents) { const evDays: number[] = [];
    for (const e of evRows as any[]) for (let d = 0; d < n; d++) { const day = dateOf(month, d); if (e.date_from <= day && e.date_to >= day) evDays.push(d); }
    if (evDays.length) for (const list of Object.values(memberRules)) for (const r of list as any[]) if (r.kind === 'unavailable_weekday' || r.kind === 'max_weekends_per_month') r.except = evDays; }
  const dow = (d: number) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, d + 1)).getUTCDay();
  const holidays = holidaysOfMonth(month, biz.rules?.patron);
  const [y, mo] = month.split('-').map(Number);
  const cur: Record<string, string[]> = {}, curSk: Record<string, (string | null)[]> = {};
  members.forEach((m: any) => { cur[m.id] = Array(n).fill('R'); curSk[m.id] = Array(n).fill(null); });
  asg.forEach((a: any) => { if (cur[a.member_id]) { cur[a.member_id][idxOf(a.day)] = a.code; curSk[a.member_id][idxOf(a.day)] = a.skill; } });
  // giorni da tenere segnati dalle persone nella raccolta "rifacciamo i turni" (ancora da applicare)
  const wins = await q(db.from('rework_windows').select('id').eq('business_id', b).eq('month', first0).is('applied_at', null)) as any[];
  const keeps = wins.length ? await q(db.from('keep_days').select('id,member_id,day,code').in('window_id', wins.map((w: any) => w.id))) as any[] : [];
  const lockSet = new Set([...locks, ...reqLocks, ...keeps].map((l: any) => `${l.member_id}|${idxOf(l.day)}`));
  // ferie e malattie approvate: riposo fisso e monte giorni ridotto in proporzione
  const lv = await leaveDays(b, first0, last0), leaveBy: Record<string, number> = {};
  // permessi di poche ore: quelli approvati guidano il calcolo, quelli in attesa li vede prima chi prepara i turni
  const perms = (await q(db.from('leaves').select('id,member_id,date_from,time_from,time_to,mode,back,status,note').eq('business_id', b).in('status', ['approved', 'pending']).gte('time_from', '00:00').gte('date_from', addDays(first0, -1)).lte('date_from', addDays(last0, 1)).order('date_from')) as any[]).filter((l) => members.some((m: any) => m.id === l.member_id));
  const permOff = new Set<string>(), hisHours = (id: string) => (code: string) => orarioSuo(members.find((m: any) => m.id === id), code);
  // disponibilità: "non posso" = riposo fisso, "preferirei libero" = preferenza
  const crs = await courseCells(b, first0, last0), courseWarnAll: string[] = [];
  const onlyDays: Set<number> | null = Array.isArray(p.only_days) && p.only_days.length ? new Set(p.only_days.filter(isDate).filter((x: string) => x.startsWith(month)).map(idxOf)) : null;
  const avail = (await q(db.from('availability').select('member_id,day,kind,status,busy_from,busy_to,rest,late,codes').eq('business_id', b).gte('day', first0).lte('day', last0)) as any[]).map((x: any) => x.kind === 'part' ? { ...x, soft: x.status !== 'ok' || (x.late && biz.rules?.availabilityLate !== 'approve') } : x.status === 'ok' ? x : { ...x, kind: 'pref' }).filter((x: any) => !(x.kind === 'part' && x.status === 'rejected'));
  for (const a of avail) if (a.kind === 'pref') (memberRules[a.member_id] ||= []).push({ kind: 'avoid_day', day: idxOf(a.day), weight: 2, source: 'pref' });
  const peakRows = await q(db.from('dept_peaks').select('*').eq('business_id', b)) as any[];
  // prestiti: chi è prestato a un altro reparto quel giorno non lavora nel suo (ma il giorno conta come lavorato)
  const loanRows = await q(db.from('loans').select('member_id,day,department_id,code').eq('business_id', b).gte('day', first0).lte('day', last0)) as any[];
  const patRows = (await q(db.from('avail_patterns').select('member_id,date_from,date_to,grid,status').eq('business_id', b).neq('status', 'rejected')) as any[]).filter((x: any) => (!x.date_to || x.date_to >= first0) && (!x.date_from || x.date_from <= last0));
  const prefs = await prefSetup(b, biz, memberRules);
  lv.forEach((_k, key) => { const [id] = key.split('|'); leaveBy[id] = (leaveBy[id] || 0) + 1; });
  const T0 = targetDays(n, biz.rules), targetAdj: Record<string, number> = Object.fromEntries(Object.entries(leaveBy).map(([id, k]) => [id, Math.round((k * T0) / n)]));
  // contratto: giorni a settimana (part time compreso) cambiano il monte giorni; i part time con giorni fissi lavorano solo quelli
  const cts = await q(db.from('contracts').select('*').eq('business_id', b)) as any[];
  if (p.simulate && p.simulate.contract) { const c = p.simulate.contract; for (const m of members) if (String(m.id).startsWith('00000000-0000-0000-0000-')) cts.push({ member_id: m.id, days_per_week: Math.max(1, Math.min(6, Number(c.days_per_week) || 5)), part_days: Array.isArray(c.part_days) ? c.part_days.filter((x: any) => Number.isInteger(x) && x >= 0 && x <= 6) : null }); }
  const ctBy = new Map(cts.map((c: any) => [c.member_id, c]));
  for (const l of loanRows) { const d = idxOf(l.day); (memberRules[l.member_id] ||= []).push({ kind: 'day_codes', day: d, codes: [] }); targetAdj[l.member_id] = (targetAdj[l.member_id] || 0) + 1; }
  // monte ore: ore del contratto nel mese (meno ferie e assenze); così i turni corti non valgono come un giorno intero
  const hoursT: Record<string, number> = {};
  if (biz.rules?.hoursTarget !== false) for (const m of members as any[]) { const c = ctBy.get(m.id) as any; if (c && c.kind === 'call') continue;
    const wh = Number(c?.weekly_hours ?? 40), dw = Number(c?.days_per_week ?? 5) || 5; hoursT[m.id] = Math.max(0, Math.round((wh * n) / 7 - (leaveBy[m.id] || 0) * (wh / dw))); }
  const caps: Record<string, number> = {}, lastResort: Record<string, boolean> = {};
  for (const c of cts) {
    if (c.kind === 'call') {
      // a chiamata: il monte giorni è il minimo concordato (zero se "solo se serve"), il tetto è il massimo a settimana
      const mn = c.only_if_needed ? 0 : Number(c.min_week ?? 0), mx = Number(c.max_week ?? c.days_per_week ?? 5);
      targetAdj[c.member_id] = (targetAdj[c.member_id] || 0) + Math.max(0, T0 - Math.round((n * mn) / 7));
      caps[c.member_id] = Math.round((n * mx) / 7); if (c.only_if_needed) lastResort[c.member_id] = true;
      if (c.max_week != null) (memberRules[c.member_id] ||= []).push({ kind: 'max_per_week', value: Number(c.max_week) });
      continue; }
    const tgt = Math.round((n * Number(c.days_per_week)) / 7); targetAdj[c.member_id] = (targetAdj[c.member_id] || 0) + Math.max(0, T0 - tgt); }
  // recupero: chi il mese prima ha coperto un collega (giorno in più) ora lavora un giorno in meno; chi è stato coperto uno in più
  if (biz.rules?.swapExtra === 'recupero') { const pm = monthAdd(month, -1), p0 = dateOf(pm, 0), p1 = dateOf(pm, daysIn(pm) - 1);
    const cov = await q(db.from('change_log').select('member_id,old_code,new_code').eq('business_id', b).eq('source', 'copertura').is('undone_at', null).gte('day', p0).lte('day', p1)) as any[];
    for (const r of cov) { if (r.old_code === 'R' && r.new_code !== 'R') targetAdj[r.member_id] = (targetAdj[r.member_id] || 0) + 1; else if (r.old_code !== 'R' && r.new_code === 'R') targetAdj[r.member_id] = (targetAdj[r.member_id] || 0) - 1; } }
  const pre = await ctxDays(b, addDays(first0, -CTX_DAYS), addDays(first0, -1), members.map((m: any) => m.id));
  const history = await historyFor(b, month, members, shifts);
  // occupazione prevista (dal PMS): sopra/sotto una soglia aggiunge o toglie persone
  const occRows = await q(db.from('occupancy').select('day,rooms,arrivals,departures').eq('business_id', b).gte('day', first0).lte('day', last0)) as any[];
  const occ = new Map(occRows.map((r: any) => [r.day, r.rooms])), totalRooms = Number(biz.rules?.totalRooms) || 0;
  // stagioni (si ripetono ogni anno): chiusura o personale in più/in meno
  const seasons = await q(db.from('seasons').select('*').eq('business_id', b)) as any[];
  const seasonOn = (day: string) => { const md = day.slice(5); return seasons.filter((x: any) => x.from_md <= x.to_md ? md >= x.from_md && md <= x.to_md : md >= x.from_md || md <= x.to_md); };
  const variants: any[] = [], prechecks: any[] = [];
  // il server concede circa due secondi di calcolo a richiesta (poi risponde 546): il motore ne usa meno della metà, divisi tra i reparti che restano
  let locked = 0, tempo = p.simulate ? 500 : 800;
  for (const [nd, dp] of depts.entries()) {
    const ids = members.filter((m: any) => m.department_id === dp.id).map((m: any) => m.id);
    const sh = shifts.filter((s: any) => s.department_id === dp.id);
    if (!ids.length || !sh.length) continue;
    const needs = needsRows.filter((x: any) => sh.some((s: any) => s.id === x.shift_type_id)).map((x: any) => ({ ...x, shift_code: sh.find((s: any) => s.id === x.shift_type_id).code }));
    const skills = Object.fromEntries(members.map((m: any) => [m.id, m.skills || []]));
    // corsi: chi partecipa ha turni compatibili con l'orario (o il corso al posto del turno)
    const coShift = sh.find((s: any) => s.is_course), courseFixed = new Map<string, any>(), courseAdj: Record<number, any[]> = {};
    for (const c of crs) { if (!ids.includes(c.member_id)) continue; const d = idxOf(c.day); if (d < fromIdx) continue;
      const rr = courseRules(sh.filter((s: any) => !s.is_course), c, biz.rules);
      if (rr.fixed) courseFixed.set(`${c.member_id}|${d}`, rr.fixed === 'CO' ? (coShift ? coShift.code : 'R') : 'R');
      const add = (dd: number, codes: string[]) => { if (dd < 0 || dd >= n) return; const list = (memberRules[c.member_id] ||= []); const ex = list.find((r: any) => r.kind === 'day_codes' && r.day === dd);
        if (ex) ex.codes = ex.codes.filter((x: string) => codes.includes(x)); else list.push({ kind: 'day_codes', day: dd, codes }); };
      if (rr.codes) add(d, rr.codes); if (rr.prev) add(d - 1, rr.prev); if (rr.next) add(d + 1, rr.next);
      if (rr.warn && !courseWarnAll.includes(rr.warn)) courseWarnAll.push(rr.warn);
      if (c.mode === 'within' && c.cover_gap && rr.codes && rr.codes.length) (courseAdj[d] ||= []).push({ department_id: dp.id, shift_code: rr.codes[0], skill: null, delta: 1 }); }
    // richieste a orario: la persona lavora quel giorno solo con turni che non toccano l'impegno (e il riposo prima/dopo, se l'ha chiesto)
    for (const a of avail) { if (a.kind !== 'part' || !ids.includes(a.member_id)) continue; const d = idxOf(a.day); if (d < fromIdx) continue;
      const pr = a.codes && a.codes.length ? { codes: a.codes as string[], prev: null, next: null } : partRules(sh.filter((s: any) => !s.is_course), a);
      if (a.soft) { const all = sh.map((s: any) => s.code), bad = (l: string[] | null) => l ? all.filter((c: string) => !l.includes(c)) : [];
        const soft = (dd: number, codes: string[]) => { if (dd >= 0 && dd < n && codes.length) (memberRules[a.member_id] ||= []).push({ kind: 'avoid_codes', day: dd, codes, weight: 2 }); };
        soft(d, bad(pr.codes)); soft(d - 1, bad(pr.prev)); soft(d + 1, bad(pr.next)); continue; }
      const add = (dd: number, codes: string[]) => { if (dd < 0 || dd >= n) return; const list = (memberRules[a.member_id] ||= []); const ex = list.find((r: any) => r.kind === 'day_codes' && r.day === dd);
        if (ex) ex.codes = ex.codes.filter((x: string) => codes.includes(x)); else list.push({ kind: 'day_codes', day: dd, codes }); };
      add(d, pr.codes); if (pr.prev) add(d - 1, pr.prev); if (pr.next) add(d + 1, pr.next); }
    // permessi di poche ore: prima si cerca un turno che non li tocca, se no si accorcia quello che perde meno; "giorno libero" = riposo
    for (const l of perms) { if (l.status !== 'approved' || !ids.includes(l.member_id)) continue; const list = (memberRules[l.member_id] ||= []), all = sh.filter((s: any) => !s.is_course).map((s: any) => s.code);
      for (const v of vincoli(sh, l, hisHours(l.member_id))) { const d = idxOf(v.day); if (monthOf(v.day) !== month || d < fromIdx) continue;
        if (v.riposo) permOff.add(`${l.member_id}|${d}`);
        if (v.vietati.length) { const ex = list.find((r: any) => r.kind === 'day_codes' && r.day === d); if (ex) ex.codes = ex.codes.filter((x: string) => !v.vietati.includes(x)); else list.push({ kind: 'day_codes', day: d, codes: all.filter((x: string) => !v.vietati.includes(x)) }); }
        for (const x of v.accorciati) list.push({ kind: 'avoid_codes', day: d, codes: [x.code], weight: 8 + x.ore }); } }
    // settimana tipo (anche solo per un periodo): approvata vale come regola, in attesa come preferenza
    for (const pt of patRows) { if (!ids.includes(pt.member_id)) continue; const all = sh.filter((s: any) => !s.is_course).map((s: any) => s.code);
      for (let d = fromIdx; d < n; d++) { const day = dateOf(month, d); if ((pt.date_from && day < pt.date_from) || (pt.date_to && day > pt.date_to)) continue;
        const g = (pt.grid || {})[String(new Date(day + 'T12:00:00Z').getUTCDay())]; if (!Array.isArray(g)) continue; const okc = all.filter((c: string) => g.includes(c));
        const list = (memberRules[pt.member_id] ||= []);
        if (pt.status === 'ok') { const ex = list.find((r: any) => r.kind === 'day_codes' && r.day === d); if (ex) ex.codes = ex.codes.filter((x: string) => okc.includes(x)); else list.push({ kind: 'day_codes', day: d, codes: okc }); }
        else { const bad = all.filter((c: string) => !okc.includes(c)); if (bad.length) list.push({ kind: 'avoid_codes', day: d, codes: bad, weight: 2 }); } } }
    // lavoro del giorno: arrivi, partenze, camere da pulire (se il reparto lo usa)
    const occBy = new Map(occRows.map((r: any) => [r.day, r])), flowDay = (d: number) => flowPeaks(dp.flow, occBy.get(dateOf(month, d)));
    // turni corti delle punte: li prendono di preferenza i part time, chi è a tempo pieno li fa solo se serve
    if (dp.flow && dp.flow.on && dp.flow.partShifts) { const short = sh.filter((x: any) => !x.is_course && netMinutes(x) <= 300).map((x: any) => x.code);
      if (short.length) for (const id of ids) { const c: any = ctBy.get(id), list = (memberRules[id] ||= []); for (const code of short) list.push({ kind: c && c.kind === 'part' ? 'prefer_shift' : 'avoid_shift', shift_code: code, weight: c && c.kind === 'part' ? 2 : 1 }); } }
    const dayAdjust = (d: number) => { const day = dateOf(month, d);
      const ev = evRows.filter((e: any) => e.date_from <= day && e.date_to >= day).flatMap((e: any) => (e.adjustments || []).filter((a: any) => a.department_id === dp.id));
      const ss = seasonOn(day).flatMap((x: any) => x.closed ? sh.map((s: any) => ({ department_id: dp.id, shift_code: s.code, skill: null, delta: -99 })) : (x.adjustments || []).filter((a: any) => a.department_id === dp.id));
      return ev.concat(occAdjust(dp, occ.get(day), totalRooms), ss, courseAdj[d] || [], loanRows.filter((l: any) => l.department_id === dp.id && l.day === day).map((l: any) => ({ department_id: dp.id, shift_code: l.code, skill: null, delta: -1 }))); };
    // celle fisse: bloccate, prima del giorno scelto, persone escluse
    const fixed: Record<string, Record<number, any>> = {};
    for (const id of ids) {
      fixed[id] = {};
      for (let d = 0; d < n; d++) {
        if (onlyDays && !onlyDays.has(d) && d >= fromIdx) { fixed[id][d] = { code: cur[id][d], skill: curSk[id][d] }; continue; }
        if (lv.has(`${id}|${dateOf(month, d)}`) && d >= fromIdx) { fixed[id][d] = { code: 'R', skill: null }; continue; }
        if (courseFixed.has(`${id}|${d}`) && !lockSet.has(`${id}|${d}`)) { fixed[id][d] = { code: courseFixed.get(`${id}|${d}`), skill: null }; continue; }
        if (permOff.has(`${id}|${d}`) && !lockSet.has(`${id}|${d}`)) { fixed[id][d] = { code: 'R', skill: null }; continue; }
        if (d >= fromIdx && !lockSet.has(`${id}|${d}`) && avail.some((a: any) => a.member_id === id && a.kind === 'no' && idxOf(a.day) === d)) { fixed[id][d] = { code: 'R', skill: null }; continue; }
        const ct: any = ctBy.get(id);
        if (ct && ct.part_days && ct.part_days.length && !ct.part_days.includes(dow(d)) && d >= fromIdx && !lockSet.has(`${id}|${d}`)) { fixed[id][d] = { code: 'R', skill: null }; continue; }
        const isLocked = lockSet.has(`${id}|${d}`);
        if (isLocked || d < fromIdx || (onlyIds && !onlyIds.includes(id))) { fixed[id][d] = { code: cur[id][d], skill: curSk[id][d] }; if (isLocked && d >= fromIdx) locked++; }
      }
    }
    let current = asg.length ? Object.fromEntries(ids.map((id: string) => [id, cur[id]])) : null;
    if (tpl && tpl.department_id === dp.id) current = templateSeqs(tpl, month, n, ids);
    // squadra: coppie, nuovi da affiancare, lingue
    const pairs: Record<string, any[]> = {};
    for (const r of ruleRows) if ((r.kind === 'not_with' || r.kind === 'with') && r.other_member && ids.includes(r.member_id) && ids.includes(r.other_member)) {
      (pairs[r.member_id] ||= []).push({ other: r.other_member, kind: r.kind === 'not_with' ? 'not' : 'with', code: r.shift_code || null });
      (pairs[r.other_member] ||= []).push({ other: r.member_id, kind: r.kind === 'not_with' ? 'not' : 'with', code: r.shift_code || null });
    }
    const conds: Record<string, any[]> = {}, condsRev: Record<string, any[]> = {};
    for (const r of ruleRows) if (r.kind === 'if_other' && r.other_member && ids.includes(r.member_id) && ids.includes(r.other_member) && (r.shift_codes || [])[0]) {
      (conds[r.member_id] ||= []).push({ other: r.other_member, oc: r.shift_codes[0], my: r.shift_code });
      (condsRev[r.other_member] ||= []).push({ e: r.member_id, oc: r.shift_codes[0], my: r.shift_code });
    }
    const team = { pairs, conds, condsRev, trainees: members.filter((m: any) => ids.includes(m.id) && m.trainee_until && m.trainee_until >= first0).map((m: any) => m.id),
      langs: Object.fromEntries(members.filter((m: any) => ids.includes(m.id)).map((m: any) => [m.id, m.languages || []])), langRules: dp.lang_rules || [] };
    // a chiamata: solo nei giorni offerti (se scelto) e niente chiamate nuove dentro il preavviso
    const today0 = todayRome();
    for (const id of ids) { const c = ctBy.get(id) as any; if (!c || c.kind !== 'call') continue; const list = (memberRules[id] ||= []);
      const lim = (d: number, codes: string[]) => { const ex = list.find((r: any) => r.kind === 'day_codes' && r.day === d); if (ex) ex.codes = ex.codes.filter((x: string) => codes.includes(x)); else list.push({ kind: 'day_codes', day: d, codes }); };
      for (let d = fromIdx; d < n; d++) { const day = dateOf(month, d), cur0 = current && current[id] ? current[id][d] : 'R';
        if (c.offer_only && !avail.some((a: any) => a.member_id === id && a.kind === 'yes' && a.day === day) && (!cur0 || cur0 === 'R')) lim(d, []);
        if (c.notice_days && day < addDays(today0, Number(c.notice_days))) lim(d, cur0 && cur0 !== 'R' ? [cur0] : []); } }
    if (p.precheck) { const pc = precheck({ shifts: sh.filter((x: any) => !x.is_course), memberIds: ids, n, needs, memberRules, dow, dayAdjust, fixed, peaks: peakRows.filter((x: any) => x.department_id === dp.id), dayPeaks: flowDay, holidays, rules: biz.rules, targetAdj, caps, from: fromIdx });
      // i permessi di poche ore del reparto: chi prepara i turni sceglie se accorciare il turno o dare il giorno libero
      const permits = perms.filter((l) => ids.includes(l.member_id) && monthOf(l.date_from) === month && idxOf(l.date_from) >= fromIdx).map((l) => ({ id: l.id, member_id: l.member_id, day: l.date_from, from: l.time_from, to: l.time_to, mode: l.mode, back: l.back, status: l.status, note: l.note || null,
        shifts: sh.filter((s: any) => !s.is_course).map((s: any) => { const x = effetto(s, hisHours(l.member_id)(s.code), l.date_from, [l]); return x.tocca ? { code: s.code, name: s.name, hours: x.vuoto ? null : testoOre(s, x.orari) } : null; }).filter(Boolean) }));
      prechecks.push({ department_id: dp.id, name: dp.name, ...pc, permits, days: pc.days.map((x: any) => ({ ...x, day: dateOf(month, x.d) })) }); continue; }
    const t0 = performance.now();
    const V = planVariants({ shifts: sh, memberIds: ids, n, rules: biz.rules, seedBase: y * 12 + mo + Math.floor(Math.random() * 1000), pre, skills, needs, memberRules, dow, dayAdjust, fixed, history, holidays, current, targetAdj, team, prefs, caps, lastResort, hoursT, peaks: peakRows.filter((x: any) => x.department_id === dp.id), dayPeaks: flowDay, from: fromIdx }, 2, p.simulate ? 5000 : 8000, tempo / (depts.length - nd));
    tempo = Math.max(1, tempo - (performance.now() - t0));
    V.forEach((v: any, k: number) => {
      const t = variants[k] ||= { key: v.key, label: v.label, hint: v.hint, metrics: null, rows: [] };
      const m = planMetrics(v.result, ids, sh, dow, holidays, history);
      if (!t.metrics) t.metrics = m;
      else for (const key of Object.keys(m)) t.metrics[key] = /Spread$/.test(key) ? Math.max(t.metrics[key], (m as any)[key]) : t.metrics[key] + (m as any)[key];
      for (const id of ids) v.result.seq[id].forEach((c: string, d: number) => { if (c !== 'R') t.rows.push([id, d, c, v.result.skillSeq[id][d]]); });
      // chi ha il turno in più in questa versione (ore oltre il monte o giorni oltre il contratto): i team si uniscono per persona
      t.over ||= {}; Object.assign(t.over, v.result.over || {});
      // riposi scomodi: chi e in quali giorni
      t.shortRests ||= {}; Object.assign(t.shortRests, v.result.shortRests || {});
      // permessi di poche ore: chi ha un turno più corto in questa versione e chi no
      t.permits ||= [];
      for (const l of perms) { if (l.status !== 'approved' || !ids.includes(l.member_id) || monthOf(l.date_from) !== month || idxOf(l.date_from) < fromIdx) continue;
        const cut = [-1, 0, 1].map((k) => { const g = addDays(l.date_from, k), c = monthOf(g) === month ? v.result.seq[l.member_id][idxOf(g)] : 'R', s = sh.find((x: any) => x.code === c); if (!s || s.is_course) return null;
          const x = effetto(s, hisHours(l.member_id)(c), g, [l]); return x.tocca ? { day: g, code: c, hours: x.vuoto ? null : testoOre(s, x.orari) } : null; }).filter(Boolean);
        t.permits.push({ id: l.member_id, day: l.date_from, from: l.time_from, to: l.time_to, mode: l.mode || 'short', code: v.result.seq[l.member_id][idxOf(l.date_from)], cut }); }
      // quanto la versione rispetta le preferenze di ognuno (dipendente) e le indicazioni del responsabile
      t.prefs ||= [];
      for (const id of ids) { const pf = prefs[id]; if (!pf) continue; const sq = v.result.seq[id];
        const emp = pf.emp ? mixMet(pf.emp.mix, sq) : null, mgr = pf.mgr ? mixMet(pf.mgr.mix, sq) : null;
        if (emp != null || mgr != null) t.prefs.push({ id, emp, mgr, clash: !!(pf.emp && pf.mgr && (mixMet(pf.emp.mix, Object.entries(pf.mgr.mix).flatMap(([k, x]: any) => Array(Math.round(x)).fill(k))) ?? 100) < 70) }); }
    });
  }
  if (p.precheck) return { ok: true, precheck: prechecks };
  if (!variants.length) fail(400, 'Mancano persone o turni nei team.');
  if (p.simulate) return { ok: true, simulate: true, variants: variants.map((v) => ({ key: v.key, label: v.label, metrics: v.metrics, rows: v.rows.filter((r: any) => String(r[0]).startsWith('00000000-0000-0000-0000-')) })), shifts: shifts.filter((s: any) => depts.some((d: any) => d.id === s.department_id)).map((s: any) => ({ code: s.code, name: s.name, start_time: s.start_time, end_time: s.end_time, start2: s.start2, end2: s.end2, break_min: s.break_min })), hourlyCost: baseHourly(biz.rules) };
  const scope = { depts: depts.map((d: any) => d.id), from: fromIdx, members: onlyIds, days: onlyDays && [...onlyDays], month };
  await db.from('plan_drafts').delete().eq('business_id', b).eq('created_by', me.id);
  const draft = await q(db.from('plan_drafts').insert({ business_id: b, month: first0, scope, variants, created_by: me.id }).select('id').single()) as any;
  if (freeRuns) await q(db.from('plan_runs').insert(depts.map((d: any) => ({ business_id: b, department_id: d.id, month: first0, created_by: me.id }))));
  const pubs = await q(db.from('publications').select('department_id').eq('month', first0).in('department_id', scope.depts)) as any[];
  return { ok: true, draft_id: draft.id, from: dateOf(month, fromIdx), courseWarnings: courseWarnAll, locked, keeps: keeps.filter((k: any) => members.some((m: any) => m.id === k.member_id)), published: pubs.length === scope.depts.length, partial: pubs.length > 0 && pubs.length < scope.depts.length,
    variants: variants.map((v: any) => ({ key: v.key, label: v.label, hint: v.hint, metrics: v.metrics, rows: v.rows, prefs: v.prefs || [], over: v.over || {}, shortRests: v.shortRests || {}, permits: v.permits || [] })) };
};

// Applica la versione scelta: cambia solo le celle diverse, le registra nello storico, avvisa chi è toccato se il mese è pubblicato
H.apply_plan = async (me, p) => {
  needMember(me);
  const dr = (await q(db.from('plan_drafts').select('*').eq('id', p.draft_id).eq('business_id', me.business_id).eq('created_by', me.id)) as any[])[0];
  if (!dr) fail(404, 'Proposta scaduta: rigenera.');
  const v = dr.variants.find((x: any) => x.key === p.key); if (!v) fail(400, 'Versione non valida.');
  const { month, from, depts } = dr.scope, n = daysIn(month), b = me.business_id;
  const allDepts = await q(db.from('departments').select('*').eq('business_id', b).in('id', depts)) as any[];
  if (!allDepts.every((d: any) => me.role === 'manager' || schedulesDept(me, d))) fail(403, 'Non gestisci più questi team.');
  const members = await q(db.from('members').select('*').eq('business_id', b).in('department_id', depts).eq('active', true)) as any[];
  const ids = dr.scope.members || members.map((m: any) => m.id);
  const fromDay = dateOf(month, from), last0 = dateOf(month, n - 1);
  const [asg, locks, reqLocks] = await Promise.all([
    q(db.from('assignments').select('member_id,day,code,skill,custom_start,custom_end,custom_start2,custom_end2,custom_break,custom_ref').eq('business_id', b).in('member_id', ids).gte('day', fromDay).lte('day', last0)),
    q(db.from('cell_locks').select('member_id,day').eq('business_id', b).gte('day', fromDay).lte('day', last0)),
    q(db.from('request_days').select('member_id,day').eq('business_id', b).in('status', ['approved', 'awaiting_manager']).gte('day', fromDay).lte('day', last0)),
  ]) as any[];
  const lockSet = new Set([...locks, ...reqLocks].map((l: any) => `${l.member_id}|${l.day}`));
  const lvA = await leaveDays(b, fromDay, last0);
  const cur = new Map(asg.map((a: any) => [`${a.member_id}|${a.day}`, a]));
  const want = new Map<string, any>();
  for (const [id, d, c, sk] of v.rows) if (d >= from && ids.includes(id)) want.set(`${id}|${dateOf(month, d)}`, { code: c, skill: sk });
  const batch = crypto.randomUUID(), logs: any[] = [], ups: any[] = [], dels: Record<string, string[]> = {}, touched: Record<string, number> = {}, rifatti = new Set<string>();
  for (const id of ids) for (let d = from; d < n; d++) {
    const day = dateOf(month, d), key = `${id}|${day}`;
    if (lockSet.has(key) || (lvA.has(key) && !cur.get(key))) continue;
    if (!dr.scope.days || dr.scope.days.includes(d)) rifatti.add(key);
    const o = cur.get(key) as any, w = want.get(key);
    const oc = o?.code || 'R', nc = w?.code || 'R';
    if (oc === nc && (nc === 'R' || (o?.skill ?? null) === (w?.skill ?? null))) continue;
    if (nc === 'R') (dels[id] ||= []).push(day); else ups.push({ business_id: b, member_id: id, day, code: nc, skill: w.skill ?? null, ...(oc === nc ? orariDi(o) : SENZA_ORARI) }); // gli orari scritti a mano valgono per il turno di prima
    logs.push({ business_id: b, batch, member_id: id, day, old_code: oc, new_code: nc, old_skill: o?.skill ?? null, new_skill: w?.skill ?? null, actor: me.id, source: 'piano' });
    if (oc !== nc) touched[id] = (touched[id] || 0) + 1;
  }
  for (const [id, days] of Object.entries(dels)) await q(db.from('assignments').delete().eq('member_id', id).in('day', days));
  for (let i = 0; i < ups.length; i += 500) await q(db.from('assignments').upsert(ups.slice(i, i + 500)));
  for (let i = 0; i < logs.length; i += 500) await q(db.from('change_log').insert(logs.slice(i, i + 500)));
  await syncCourseTimes(b, ids, fromDay, last0);
  await syncPersonalHours(b, ids, fromDay, last0);
  await syncPermits(b, ids, fromDay, last0, { actor: me.id, source: 'piano', batch, rifatti });
  await q(db.from('months').upsert({ business_id: b, month: dateOf(month, 0), generated_at: new Date().toISOString() }));
  await db.from('plan_drafts').delete().eq('id', dr.id);
  // la raccolta dei giorni da tenere è servita: si chiude
  const nowIso = new Date().toISOString();
  await db.from('rework_windows').update({ applied_at: nowIso }).in('department_id', depts).eq('month', dateOf(month, 0)).is('applied_at', null);
  await db.from('rework_windows').update({ closed_at: nowIso }).in('department_id', depts).eq('month', dateOf(month, 0)).is('closed_at', null);
  const [y, mo] = month.split('-').map(Number), label = `${MESI[mo - 1]} ${y}`, labelE = `${MESI_EN[mo - 1]} ${y}`;
  const pubs = new Set((await q(db.from('publications').select('department_id').eq('month', dateOf(month, 0)).in('department_id', depts)) as any[]).map((x) => x.department_id));
  // bozza visibile al team in automatico, se la struttura lo ha scelto
  const bzr = ((await q(db.from('businesses').select('rules').eq('id', b).single()) as any).rules) || {};
  if (bzr.draftShare === 'auto') for (const d of depts) if (!pubs.has(d)) await db.from('draft_shares').upsert({ business_id: b, department_id: d, month: dateOf(month, 0), shared_by: me.id });
  for (const m of members) if (touched[m.id] && pubs.has(m.department_id)) await notify(m, [`I tuoi turni di ${label} sono cambiati (${touched[m.id]} ${touched[m.id] === 1 ? 'giorno' : 'giorni'}).`, `Your ${labelE} shifts have changed (${touched[m.id]} ${touched[m.id] === 1 ? 'day' : 'days'}).`], [`Turnario: turni di ${label} aggiornati`, `Turnario: ${labelE} shifts updated`]);
  await snapshot(depts, month, me.id, `Piano "${v.label}" applicato`);
  await log(b, `${me.name} ha applicato il piano "${v.label}" per ${label} (${allDepts.map((d: any) => d.name).join(', ')}${from ? `, dal ${fmt(fromDay)}` : ''}): ${logs.length} celle cambiate.`);
  return { ok: true, changed: logs.length, batch };
};

// Pubblica il mese: da bozza (visibile solo a chi fa i turni) a visibile per tutti, con una notifica a ognuno
H.publish_month = async (me, p) => {
  needMember(me);
  if (!isMonth(p.month)) fail(400, 'Mese non valido.');
  const b = me.business_id, first0 = dateOf(p.month, 0);
  const all = await q(db.from('departments').select('*').eq('business_id', b)) as any[];
  const depts = all.filter((d: any) => (me.role === 'manager' || schedulesDept(me, d)) && (!p.department_id || d.id === p.department_id));
  if (!depts.length) fail(403, 'Non gestisci i turni di nessun team.');
  const already = new Set((await q(db.from('publications').select('department_id').eq('month', first0).in('department_id', depts.map((d: any) => d.id))) as any[]).map((x) => x.department_id));
  const todo = depts.filter((d: any) => !already.has(d.id));
  if (!todo.length) return { ok: true, already: true };
  // controlli automatici prima di pubblicare: gli errori bloccano, gli avvisi si possono superare
  if (!p.force) for (const d of todo) { const ck = await prepublishChecks(me, p.month, d); const errs = ck.filter((c: any) => c.level === 'error');
    if (errs.length) fail(409, `${d.name}: ${errs.map((c: any) => c.text).join(' · ')}`); }
  await q(db.from('publications').insert(todo.map((d: any) => ({ business_id: b, department_id: d.id, month: first0, published_by: me.id }))));
  const [y, mo] = p.month.split('-').map(Number), label = `${MESI[mo - 1]} ${y}`, labelE = `${MESI_EN[mo - 1]} ${y}`;
  const ms = await q(db.from('members').select('*').eq('business_id', b).eq('active', true).in('department_id', todo.map((d: any) => d.id))) as Member[];
  for (const m of ms) if (m.id !== me.id) await notify(m, [`Sono pubblicati i turni di ${label}.`, `The ${labelE} shifts are published.`], [`Turnario: turni di ${label} pubblicati`, `Turnario: ${labelE} shifts published`]);
  await snapshot(todo.map((d: any) => d.id), p.month, me.id, 'Pubblicazione');
  await log(b, `${me.name} ha pubblicato i turni di ${label} (${todo.map((d: any) => d.name).join(', ')}).`);
  return { ok: true, published: todo.length };
};
H.unpublish_month = async (me, p) => {
  needMember(me);
  // una volta pubblicati i turni non tornano indietro: si riaprono solo su richiesta, dal nostro team
  if (!(me as any)._dev) fail(403, 'I turni pubblicati non tornano in bozza. Per riaprirli chiedi al nostro team: la richiesta arriva con priorità.');
  if (!isMonth(p.month)) fail(400, 'Mese non valido.');
  const all = await q(db.from('departments').select('*').eq('business_id', me.business_id)) as any[];
  const depts = all.filter((d: any) => (me.role === 'manager' || schedulesDept(me, d)) && (!p.department_id || d.id === p.department_id));
  if (!depts.length) fail(403, 'Non gestisci i turni di nessun team.');
  const was = new Set((await q(db.from('publications').select('department_id').eq('month', dateOf(p.month, 0)).in('department_id', depts.map((d: any) => d.id))) as any[]).map((x) => x.department_id));
  await q(db.from('publications').delete().eq('month', dateOf(p.month, 0)).in('department_id', depts.map((d: any) => d.id)));
  await log(me.business_id, `${me.name} ha riportato in bozza i turni di ${p.month}.`);
  // avviso al team: i turni che aveva visto possono cambiare
  if (was.size) { const [y, mo] = p.month.split('-').map(Number), label = `${MESI[mo - 1]} ${y}`, labelE = `${MESI_EN[mo - 1]} ${y}`;
    const ms = await q(db.from('members').select('*').eq('business_id', me.business_id).eq('active', true).in('department_id', [...was])) as Member[];
    for (const m of ms) if (m.id !== me.id) await notify(m, [`I turni di ${label} sono tornati in bozza: possono ancora cambiare. Ti avvisiamo quando vengono ripubblicati.`, `The ${labelE} shifts are back to draft: they can still change. We'll let you know when they are published again.`]); }
  return { ok: true };
};

// Registro indelebile: salva una versione dei turni pubblicati (solo se è cambiato qualcosa)
async function snapshot(depIds: string[], month: string, actor: string | null, why: string) {
  const first0 = month.length === 7 ? dateOf(month, 0) : month;
  const pubs = new Set((await q(db.from('publications').select('department_id').eq('month', first0).in('department_id', depIds)) as any[]).map((x) => x.department_id));
  for (const d of depIds) if (pubs.has(d)) await db.rpc('take_snapshot', { dep: d, mon: first0, actor, why });
}
// Lucchetto su una cella: la rigenerazione non la tocca
H.toggle_lock = async (me, p) => {
  needMember(me);
  if (!isDate(p.day)) fail(400, 'Data non valida.');
  const m = await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member;
  await needTeamEditor(me, m.department_id);
  const ex = await q(db.from('cell_locks').select('day').eq('member_id', m.id).eq('day', p.day)) as any[];
  const on = p.on ?? !ex.length;
  if (on && !ex.length) await q(db.from('cell_locks').insert({ business_id: me.business_id, member_id: m.id, day: p.day }));
  if (!on && ex.length) await q(db.from('cell_locks').delete().eq('member_id', m.id).eq('day', p.day));
  return { ok: true, locked: on };
};

// blocca (o sblocca) tutti i turni di un giorno di un team: es. si mostra la bozza garantendo che i primi giorni non cambiano
H.lock_day = async (me, p) => {
  needMember(me);
  if (!isDate(p.day)) fail(400, 'Data non valida.');
  await needTeamEditor(me, p.department_id);
  const ms = await q(db.from('members').select('id').eq('business_id', me.business_id).eq('department_id', p.department_id).eq('active', true)) as any[];
  const ids = ms.map((m: any) => m.id); if (!ids.length) return { ok: true, locked: !!p.on };
  await q(db.from('cell_locks').delete().in('member_id', ids).eq('day', p.day));
  if (p.on) await q(db.from('cell_locks').insert(ids.map((id: string) => ({ business_id: me.business_id, member_id: id, day: p.day }))));
  return { ok: true, locked: !!p.on };
};
// Equità nel tempo: notti, weekend e festivi degli ultimi 12 mesi (per il Report)
H.fairness = async (me, p) => {
  needMember(me);
  if (!isMonth(p.month)) fail(400, 'Mese non valido.');
  const ms = await editableMemberIds(me);
  const shifts = await q(db.from('shift_types').select('*').eq('business_id', me.business_id)) as any[];
  return { history: await historyFor(me.business_id, p.month, ms, shifts) };
};
// Storico delle modifiche (raggruppate) per chi fa i turni
async function editableMemberIds(me: Me) {
  const ds = await q(db.from('departments').select('*').eq('business_id', me.business_id)) as any[];
  const mine = ds.filter((d: any) => me.role === 'manager' || schedulesDept(me, d)).map((d: any) => d.id);
  if (!mine.length) fail(403, 'Non gestisci i turni di nessun team.');
  const ms = await q(db.from('members').select('id,name,department_id').eq('business_id', me.business_id).in('department_id', mine)) as any[];
  return ms;
}
H.history = async (me, p) => {
  needMember(me);
  const ms = await editableMemberIds(me), names = new Map(ms.map((m: any) => [m.id, m.name]));
  const all = await q(db.from('members').select('id,name').eq('business_id', me.business_id)) as any[];
  const anyName = new Map(all.map((m: any) => [m.id, m.name]));
  let qq = db.from('change_log').select('*').eq('business_id', me.business_id).in('member_id', ms.map((m: any) => m.id)).order('id', { ascending: false }).limit(400);
  if (isMonth(p.month)) qq = qq.gte('day', dateOf(p.month, 0)).lte('day', dateOf(p.month, daysIn(p.month) - 1));
  const rows = await q(qq) as any[];
  const groups: any[] = [], byB = new Map<string, any>();
  for (const r of rows) {
    let g = byB.get(r.batch);
    if (!g) { g = { batch: r.batch, at: r.created_at, source: r.source, actor: anyName.get(r.actor) || null, undone: !!r.undone_at, items: [] }; byB.set(r.batch, g); groups.push(g); }
    g.items.push({ member: names.get(r.member_id), day: r.day, from: r.old_code, to: r.new_code });
  }
  return { groups: groups.slice(0, 60) };
};
H.undo_change = async (me, p) => {
  needMember(me);
  const ms = await editableMemberIds(me), ok = new Set(ms.map((m: any) => m.id));
  const rows = await q(db.from('change_log').select('*').eq('business_id', me.business_id).eq('batch', p.batch).is('undone_at', null).order('id', { ascending: false })) as any[];
  if (!rows.length) fail(404, 'Niente da annullare.');
  // dopo la pubblicazione una modifica resta: si corregge con una modifica nuova (che finisce nello storico)
  if (!(me as any)._dev) { const deps = [...new Set((await q(db.from('members').select('department_id').in('id', [...new Set(rows.map((r) => r.member_id))])) as any[]).map((x) => x.department_id))];
    const pub = await q(db.from('publications').select('published_at').in('department_id', deps).eq('month', dateOf(monthOf(rows[0].day), 0))) as any[];
    if (pub.some((x: any) => x.published_at && new Date(x.published_at) < new Date(rows[0].created_at))) fail(403, 'Questa modifica è stata fatta sui turni già pubblicati: resta nello storico. Per tornare indietro cambia di nuovo le celle.'); }
  if (!rows.every((r) => ok.has(r.member_id))) fail(403, 'Non gestisci tutti i turni di questa modifica.');
  const batch = crypto.randomUUID(), rimesse = new Set<string>(); let done = 0, skipped = 0;
  for (const r of rows) {
    const curr = (await q(db.from('assignments').select('code').eq('member_id', r.member_id).eq('day', r.day)) as any[])[0]?.code || 'R';
    if (curr !== r.new_code) { skipped++; continue; } // nel frattempo è cambiato di nuovo: non lo tocco
    await setCode(me.business_id, r.member_id, r.day, r.old_code, r.old_skill, { actor: me.id, source: 'annulla', batch, hoursLater: true });
    rimesse.add(`${r.member_id}|${r.day}`); done++;
  }
  { const gg = rows.map((r) => r.day).sort(), who = [...new Set(rows.map((r) => r.member_id))] as string[], a0 = gg[0], z0 = gg[gg.length - 1];
    await syncPersonalHours(me.business_id, who, a0, z0, rimesse); await syncPermits(me.business_id, who, a0, z0, { actor: me.id, source: 'annulla', batch }); }
  await q(db.from('change_log').update({ undone_at: new Date().toISOString() }).eq('batch', p.batch));
  { const mm = monthOf(rows[0].day), ds = [...new Set((await q(db.from('members').select('department_id').in('id', [...new Set(rows.map((r) => r.member_id))])) as any[]).map((x) => x.department_id))];
    await snapshot(ds, mm, me.id, 'Modifica annullata'); }
  await log(me.business_id, `${me.name} ha annullato una modifica (${done} celle${skipped ? `, ${skipped} lasciate perché cambiate dopo` : ''}).`);
  return { ok: true, done, skipped };
};

// Storico calendario: tutto quello che è cambiato DOPO la pubblicazione ufficiale, visibile a tutto il team (tutela di chi lavora)
H.calendar_history = async (me, p) => {
  needMember(me);
  if (!isMonth(p.month)) fail(400, 'Mese non valido.');
  const b = me.business_id, m0 = dateOf(p.month, 0), m1 = dateOf(p.month, daysIn(p.month) - 1);
  const deps = await q(db.from('departments').select('id,name').eq('business_id', b)) as any[];
  // la direzione vede tutti i team; gli altri il proprio e quelli di cui fanno i turni
  const mine = me.role === 'manager' ? deps.map((d: any) => d.id) : [...new Set([me.department_id, ...deps.filter((d: any) => schedulesDept(me, d)).map((d: any) => d.id)].filter(Boolean))];
  const want = p.department_id && mine.includes(p.department_id) ? [p.department_id] : mine;
  if (!want.length) return { teams: [] };
  const [pubs, ms] = await Promise.all([
    q(db.from('publications').select('department_id,published_at,published_by').in('department_id', want).eq('month', m0)),
    q(db.from('members').select('id,name,department_id').eq('business_id', b)),
  ]) as any[];
  const nm = new Map(ms.map((x: any) => [x.id, x.name])), dep = new Map(ms.map((x: any) => [x.id, x.department_id]));
  const out: any[] = [];
  for (const d of want) {
    const pb = pubs.find((x: any) => x.department_id === d);
    if (!pb?.published_at) { out.push({ department_id: d, name: deps.find((x: any) => x.id === d)?.name, published: false }); continue; }
    const ids = ms.filter((x: any) => x.department_id === d).map((x: any) => x.id).concat(['00000000-0000-0000-0000-000000000000']);
    const rows = await q(db.from('change_log').select('batch,member_id,day,old_code,new_code,actor,source,created_at,note,undone_at').eq('business_id', b).in('member_id', ids).gte('day', m0).lte('day', m1).gt('created_at', pb.published_at).order('id', { ascending: false }).limit(500)) as any[];
    const groups: any[] = [], byB = new Map<string, any>();
    for (const r of rows) { if (dep.get(r.member_id) !== d) continue;
      let g = byB.get(r.batch); if (!g) { g = { batch: r.batch, at: r.created_at, source: r.source, actor: nm.get(r.actor) || null, note: null, items: [] }; byB.set(r.batch, g); groups.push(g); }
      if (r.note && !g.note) g.note = r.note;
      g.items.push({ member_id: r.member_id, member: nm.get(r.member_id) || '', day: r.day, from: r.old_code, to: r.new_code }); }
    out.push({ department_id: d, name: deps.find((x: any) => x.id === d)?.name, published: true, published_at: pb.published_at, published_by: nm.get(pb.published_by) || null, groups });
  }
  return { teams: out };
};
// commento alla modifica appena fatta (dopo la pubblicazione): finisce nello storico sotto la modifica
H.change_note = async (me, p) => {
  needMember(me);
  const note = String(p.note || '').trim().slice(0, 300); if (!note) fail(400, 'Scrivi il commento.');
  const since = new Date(Date.now() - 3600e3).toISOString();
  const last = (await q(db.from('change_log').select('id,batch').eq('business_id', me.business_id).eq('actor', me.id).gte('created_at', since).in('member_id', [p.member_id || '00000000-0000-0000-0000-000000000000']).eq('day', isDate(p.day) ? p.day : '1900-01-01').order('id', { ascending: false }).limit(1)) as any[])[0];
  if (!last) fail(404, 'Non trovo la modifica da commentare.');
  await q(db.from('change_log').update({ note }).eq('batch', last.batch));
  return { ok: true };
};
H.set_cell = async (me, p) => {
  needMember(me);
  if (!isDate(p.day)) fail(400, 'Data non valida.');
  const m = await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member;
  await needTeamEditor(me, m.department_id);
  let skill: string | null = null;
  if (p.code !== 'R') {
    const ok = await q(db.from('shift_types').select('*').eq('department_id', m.department_id).eq('code', p.code)) as any[];
    if (!ok.length) fail(400, 'Turno non valido per questo reparto.');
    const pr = await permitOn(m.id, p.day, ok[0], orarioSuo(m, p.code));
    if (pr?.vuoto) fail(400, `${first(m)} quel giorno ha un permesso dalle ${pr.l.time_from} alle ${pr.l.time_to}: di questo turno non resterebbe niente.`);
    const nd = await q(db.from('shift_needs').select('skill').eq('shift_type_id', ok[0].id)) as any[];
    skill = (p.skill && (m.skills || []).includes(p.skill)) ? p.skill : (nd.map((x) => x.skill).find((sk) => sk && (m.skills || []).includes(sk) && sk !== 'manager') || nd.map((x) => x.skill).find((sk) => sk && (m.skills || []).includes(sk)) || null);
  }
  const oldCode = ((await q(db.from('assignments').select('code').eq('member_id', m.id).eq('day', p.day)) as any[])[0]?.code) || 'R';
  await setCode(me.business_id, m.id, p.day, p.code, skill, { actor: me.id, source: 'manuale' });
  // mese già pubblicato: la persona viene avvisata del cambio (p.quiet per i cambi in serie)
  if (oldCode !== p.code && m.id !== me.id && !p.quiet && m.department_id) {
    const pub = await q(db.from('publications').select('department_id').eq('department_id', m.department_id).eq('month', p.day.slice(0, 8) + '01')) as any[];
    if (pub.length) { const st = p.code === 'R' ? null : (await q(db.from('shift_types').select('*').eq('department_id', m.department_id).eq('code', p.code)) as any[])[0];
      const cella = st && (await q(db.from('assignments').select('*').eq('member_id', m.id).eq('day', p.day)) as any[])[0]; // l'orario vero: personale o accorciato da un permesso
      const ore = (f: any) => { if (!st?.start_time) return ''; const g = giornoVero(p.day, st, cella); return ` (${g === p.day ? '' : f(g) + ' '}${testoOre(st, cella)})`; }, nome = st?.name || p.code;
      await notify(m, p.code === 'R' ? [`Turno cambiato: ${fmt(p.day)} ora sei di riposo.`, `Shift changed: you're now off on ${fmtE(p.day)}.`]
        : [`Turno cambiato: ${fmt(p.day)} ora sei di ${nome}${ore(fmt)}.`, `Shift changed: on ${fmtE(p.day)} you now work ${shE(nome)}${ore(fmtE)}.`]); } }
  // una cella messa a mano resta bloccata: la rigenerazione non la sposta
  if (p.lock !== false) await db.from('cell_locks').upsert({ business_id: me.business_id, member_id: m.id, day: p.day });
  await log(me.business_id, `Modifica manuale: ${m.name} ${fmt(p.day)} → ${p.code === 'R' ? 'Riposo' : p.code}.`);
  return { ok: true };
};

// pausa: 0 solo per spezzati e turni fino a 6 ore; altrimenti da 10 minuti a 2 ore
function breakCheck(sh: any) {
  const b = Math.round(Number(sh.break_min) || 0), m = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5)), one = (a: string, z: string) => { let d = m(z) - m(a); if (d <= 0) d += 1440; return d; };
  const split = !!(sh.start2 && sh.end2), len = one(sh.start_time, sh.end_time) + (split ? one(sh.start2, sh.end2) : 0);
  if (b === 0) { if (!split && len > 360) fail(400, `Turno "${String(sh.name || sh.code || '').trim()}": oltre le 6 ore serve una pausa (da 10 minuti a 2 ore).`); return 0; }
  return Math.min(120, Math.max(10, b));
}
H.save_settings = async (me, p) => {
  needManager(me);
  const r = p.rules || {};
  const int = (v: any, lo: number, hi: number, d: number) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
  const maxConsec = int(r.maxConsec, 1, 14, 5);
  const rules = { maxConsec, maxConsecEx: int(r.maxConsecEx ?? maxConsec + 1, maxConsec, 14, maxConsec + 1), minRest: int(r.minRest, 0, 24, 11), restPerWeek: int(r.restPerWeek, 0, 4, 2), restAfterNight: int(r.restAfterNight ?? 2, 0, 4, 2), restBlock: int(r.restBlock ?? 3, 0, 7, 3), freeWeekends: int(r.freeWeekends ?? 1, 0, 2, 1), noSingleDays: r.noSingleDays !== false, sendTo: int(r.sendTo, 1, 10, 3), managerApproval: !!r.managerApproval, offerExpiryH: int(r.offerExpiryH ?? 12, 1, 72, 12), leaveDays: int(r.leaveDays ?? 26, 0, 60, 26), availabilityDeadline: int(r.availabilityDeadline ?? 20, 1, 28, 20), availabilityMaxNo: int(r.availabilityMaxNo ?? 4, 0, 15, 4), availabilityOverflow: r.availabilityOverflow === 'leave' ? 'leave' : 'block',
    availabilityLate: ['no', 'pref', 'approve'].includes(r.availabilityLate) ? r.availabilityLate : 'pref', publishBy: int(r.publishBy ?? 25, 1, 28, 25), draftShare: r.draftShare === 'auto' ? 'auto' : 'manual',
    availabilityWeekly: { full: int(r.availabilityWeekly?.full ?? 3, 0, 7, 3), partV: int(r.availabilityWeekly?.partV ?? 4, 0, 7, 4), partO: int(r.availabilityWeekly?.partO ?? 3, 0, 7, 3) } };
  (rules as any).offerExpiryMode = r.offerExpiryMode === 'auto' ? 'auto' : 'fixed'; (rules as any).offerExpiryH = int(r.offerExpiryH, 1, 168, 12);
  if (r.directionEvents != null) (rules as any).directionEvents = !!r.directionEvents;
  if (r.dirNoLimit != null) (rules as any).dirNoLimit = !!r.dirNoLimit;
  // Santo Patrono del comune: 'MM-GG' (vuoto = nessuno)
  if (typeof r.patron === 'string' && /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(r.patron)) (rules as any).patron = r.patron;
  if (['approve', 'notify'].includes(r.swapMode)) (rules as any).swapMode = r.swapMode;
  if (['straordinario', 'recupero'].includes(r.swapExtra)) (rules as any).swapExtra = r.swapExtra;
  if (r.leaveSwap != null) (rules as any).leaveSwap = r.leaveSwap !== false && r.leaveSwap !== 'no';
  if (r.empPrefs != null) (rules as any).empPrefs = empPrefDef({ empPrefs: r.empPrefs });
  if (r.hoursTarget != null) (rules as any).hoursTarget = !!r.hoursTarget;
  if (['strict', 'soft', 'off'].includes(r.rhythm)) (rules as any).rhythm = r.rhythm;
  if (r.rhythmW != null) (rules as any).rhythmW = int(r.rhythmW, 0, 100, 50);
  if (['full', 'lean'].includes(r.staffing)) (rules as any).staffing = r.staffing;
  if (r.splitMaxWeek != null) (rules as any).splitMaxWeek = int(r.splitMaxWeek, 0, 7, 0);
  if (r.splitMinPause != null) (rules as any).splitMinPause = int(r.splitMinPause, 0, 360, 0);
  if (r.maxWeekHours != null) (rules as any).maxWeekHours = int(r.maxWeekHours, 0, 80, 48);
  if (r.tbd && typeof r.tbd === 'object') (rules as any).tbd = Object.fromEntries(Object.entries(r.tbd).slice(0, 50).map(([k, v]: any) => [String(k).slice(0, 40), (Array.isArray(v) ? v : []).slice(0, 10).map((x: any) => String(x).slice(0, 2))]));
  if (['often', 'rare'].includes(r.customTimes)) (rules as any).customTimes = r.customTimes;
  if (typeof r.pms === 'string') (rules as any).pms = r.pms.trim().slice(0, 40) || undefined;
  // le altre impostazioni salvate nelle regole (presenze, report direzione, camere…) restano com'erano
  const old = ((await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any).rules) || {};
  await q(db.from('businesses').update({ rules: { ...old, ...rules }, ...(p.name ? { name: String(p.name).trim() } : {}) }).eq('id', me.business_id));
  for (const s of p.shifts || []) {
    const t = /^\d\d:\d\d$/;
    if (!t.test(s.start_time) || !t.test(s.end_time)) fail(400, 'Orari non validi.');
    const sp = t.test(s.start2 || '') && t.test(s.end2 || '');
    // spezzato: pausa minima tra le due parti (se impostata)
    const minP = Number(r.splitMinPause ?? 0); if (sp && minP > 0) { let gap = tmin(s.start2) - tmin(s.end_time); if (gap < 0) gap += 1440; if (gap < minP) fail(400, `Spezzato "${String(s.name || '').trim()}": tra le due parti servono almeno ${Math.floor(minP / 60)} ore${minP % 60 ? ' e ' + (minP % 60) + ' minuti' : ''} di pausa.`); }
    await q(db.from('shift_types').update({ name: String(s.name).trim() || 'Turno', start_time: s.start_time, end_time: s.end_time, start2: sp ? s.start2 : null, end2: sp ? s.end2 : null, need: int(s.need, 0, 50, 1), ...(s.break_min != null ? { break_min: breakCheck({ ...s, start2: sp ? s.start2 : null, end2: sp ? s.end2 : null }) } : {}) }).eq('id', s.id).eq('business_id', me.business_id));
  }
  // orari o pause dei turni cambiati: i permessi di poche ore già dati si rifanno sui turni nuovi
  if ((p.shifts || []).length) { const ls = await q(db.from('leaves').select('member_id,date_from').eq('business_id', me.business_id).eq('status', 'approved').gte('time_from', '00:00').gte('date_from', addDays(todayRome(), -1)).order('date_from')) as any[];
    if (ls.length) await syncPermits(me.business_id, ls.map((l) => l.member_id), ls[0].date_from, ls[ls.length - 1].date_from, { actor: me.id }); }
  await log(me.business_id, `${me.name} ha aggiornato le regole.`);
  return { ok: true };
};

// gestionale (PMS) da cui si importa l'occupazione: lo sceglie la direzione o chi fa i turni di un team
H.save_pms = async (me, p) => {
  needMember(me);
  if (me.role !== 'manager') {
    const dps = await q(db.from('departments').select('*').eq('business_id', me.business_id)) as any[];
    if (!dps.some((dp: any) => schedulesDept(me, dp))) fail(403, 'Il gestionale lo sceglie la direzione o chi prepara i turni.');
  }
  const pms = String(p.pms ?? '').trim().slice(0, 40);
  const rules = { ...(((await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any).rules) || {}) };
  if (pms) rules.pms = pms; else delete rules.pms;
  await q(db.from('businesses').update({ rules }).eq('id', me.business_id));
  await log(me.business_id, pms ? `${me.name} ha scelto il gestionale ${pms}.` : `${me.name} ha tolto il gestionale.`);
  return { ok: true, pms: pms || null };
};

// regole flessibili: quanto rispettare ogni regola (100 = sempre, 0 = si può ignorare) e i limiti di emergenza
H.save_flex = async (me, p) => {
  needManager(me);
  const KEYS = ['minRest', 'maxConsec', 'restAfterNight', 'weekend', 'block', 'isolated'];
  const f = p.flex || {}, flex: any = {};
  KEYS.forEach((k) => { const v = Math.round(Number(f[k])); if (Number.isFinite(v)) flex[k] = Math.max(0, Math.min(100, v)); });
  const old = ((await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any).rules) || {};
  const int = (v: any, lo: number, hi: number, d: number) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
  const next = { ...old, flex, minRestFloor: int(p.minRestFloor ?? old.minRestFloor, 6, old.minRest ?? 11, 8), maxConsecMax: int(p.maxConsecMax ?? old.maxConsecMax, 6, 12, 8), restAfterNightMin: int(p.restAfterNightMin ?? old.restAfterNightMin, 0, 3, 1), ...(['full', 'lean'].includes(p.staffing) ? { staffing: p.staffing } : {}) };
  await q(db.from('businesses').update({ rules: next }).eq('id', me.business_id));
  await log(me.business_id, `${me.name} ha cambiato le regole del planning.`);
  return { ok: true, message: 'Regole del planning salvate: valgono dalla prossima generazione dei turni.' };
};
/* ===================== Registro provvedimenti (solo direzione) ===================== */
// vedi docs/PROVVEDIMENTI.md. Niente si cancella: ogni movimento (creazione, modifica campo per campo, prova, notifica, risposta, esito, annullamento)
// finisce in incident_events con data, autore e variazione del costo, come un estratto conto.
const INC_CAT = ['ritardo', 'assenza', 'errore', 'danno', 'comportamento', 'sicurezza', 'altro'];
const INC_OUT = ['archiviato', 'rimprovero verbale', 'richiamo scritto', 'multa', 'sospensione', 'licenziamento'];
const INC_METHOD: Record<string, string> = { mano: 'consegna a mano con firma per ricevuta', rifiuto: 'consegna a mano rifiutata, letta davanti a testimoni', raccomandata: 'raccomandata con avviso di ricevimento', giacenza: 'raccomandata non ritirata (compiuta giacenza)', pec: 'PEC (posta elettronica certificata)', altro: 'altro metodo' };
async function needIncMgr(me: any) {
  needManager(me);
  if (me._imp && !(await devReadsNotes())) fail(403, 'Registro riservato alla direzione (accesso dello sviluppatore disattivato).');
  if (await incLocked(me)) fail(402, 'Il Registro provvedimenti è disponibile con i piani Completo e Senza limiti.');
}
// come sul sito: il registro c'è con Completo e Senza limiti (e negli hotel senza piano, quelli di prima). Negli altri piani quello che è
// già scritto resta conservato, e chi ha ricevuto una contestazione può ancora leggerla e rispondere
const incLocked = async (me: any) => !me._dev && JOB_LOCKED_PLANS.includes(((await q(db.from('businesses').select('plan').eq('id', me.business_id)) as any[])[0] || {}).plan);
async function incGet(me: any, id: string) {
  const r = (await q(db.from('incidents').select('*').eq('id', String(id || '')).eq('business_id', me.business_id)) as any[])[0];
  if (!r) fail(404, 'Episodio non trovato.');
  return r;
}
async function incEvent(inc: any, me: any, kind: string, detail = '', delta = 0, data: any = null) {
  await db.from('incident_events').insert({ incident_id: inc.id, business_id: inc.business_id, member_id: inc.member_id, actor: me?.id || null, actor_name: me?.name || null, kind, detail: String(detail).slice(0, 2000), delta_eur: Math.round(delta * 100) / 100, data });
}
const LBL: Record<string, string> = { member_id: 'persona', occurred_at: 'data del fatto', category: 'categoria', title: 'titolo', description: 'descrizione', witnesses: 'testimoni', cost_eur: 'costo effettivo', cost_potential_eur: 'costo potenziale', cost_note: 'nota sui costi', letter: 'lettera' };
H.inc_list = async (me, p) => {
  await needIncMgr(me);
  let qq = db.from('incidents').select('*').eq('business_id', me.business_id).order('occurred_at', { ascending: false }).limit(1000);
  if (p.member_id) qq = qq.eq('member_id', p.member_id);
  const items = await q(qq) as any[];
  const ids = items.map((x) => x.id);
  const files = ids.length ? await q(db.from('incident_files').select('*').in('incident_id', ids).order('uploaded_at')) as any[] : [];
  let events: any[] = [];
  if (p.id) events = await q(db.from('incident_events').select('*').eq('incident_id', p.id).order('at')) as any[];
  return { items: items.map((x) => ({ ...x, files: files.filter((f) => f.incident_id === x.id) })), events };
};
// tutti i movimenti, dal più recente: come l'estratto conto
H.inc_ledger = async (me, p) => {
  await needIncMgr(me);
  let qq = db.from('incident_events').select('id,incident_id,member_id,actor_name,kind,detail,delta_eur,at').eq('business_id', me.business_id).order('at', { ascending: false }).order('id', { ascending: false }).limit(Math.min(2000, Number(p.limit) || 500));
  if (p.member_id) qq = qq.eq('member_id', p.member_id);
  return { items: await q(qq) };
};
H.inc_save = async (me, p) => {
  await needIncMgr(me);
  const m = (await q(db.from('members').select('id,name').eq('id', String(p.member_id || '')).eq('business_id', me.business_id)) as any[])[0];
  if (!m) fail(400, 'Scegli la persona.');
  const title = String(p.title || '').trim().slice(0, 140); if (!title) fail(400, 'Scrivi un titolo.');
  const when = new Date(p.occurred_at || ''); if (isNaN(+when)) fail(400, 'Data del fatto non valida.');
  if (+when > Date.now() + 3600e3) fail(400, 'La data del fatto è nel futuro.');
  const row: any = { member_id: m.id, occurred_at: when.toISOString(), category: INC_CAT.includes(p.category) ? p.category : 'altro', title,
    description: String(p.description || '').slice(0, 8000), witnesses: String(p.witnesses || '').slice(0, 500) || null,
    cost_eur: Math.max(0, Math.min(1e7, Math.round(Number(p.cost_eur || 0) * 100) / 100)),
    cost_potential_eur: Math.max(0, Math.min(1e7, Math.round(Number(p.cost_potential_eur || 0) * 100) / 100)), cost_note: String(p.cost_note || '').trim().slice(0, 500) || null };
  if (p.id) {
    const inc = await incGet(me, p.id);
    if (inc.status === 'void') fail(409, 'Episodio annullato: non si modifica.');
    const diff: Record<string, [any, any]> = {};
    for (const k of Object.keys(row)) { const a = k === 'occurred_at' ? new Date(inc[k]).toISOString() : (k === 'cost_eur' || k === 'cost_potential_eur') ? Number(inc[k] || 0) : (inc[k] ?? null), b = row[k] ?? null; if (String(a ?? '') !== String(b ?? '')) diff[k] = [a, b]; }
    if (!Object.keys(diff).length) return { ok: true, id: inc.id, message: 'Nessuna modifica.' };
    await q(db.from('incidents').update({ ...row, updated_at: new Date().toISOString() }).eq('id', inc.id));
    const delta = diff.cost_eur ? Number(diff.cost_eur[1]) - Number(diff.cost_eur[0]) : 0;
    await incEvent({ ...inc, member_id: row.member_id }, me, 'modifica', Object.keys(diff).map((k) => k === 'description' ? 'descrizione cambiata' : `${LBL[k] || k}: ${k === 'member_id' ? '' : `"${String(diff[k][0] ?? '').slice(0, 60)}" → "${String(diff[k][1] ?? '').slice(0, 60)}"`}`).join(' · ') + (inc.status !== 'draft' ? ' (dopo la notifica)' : ''), delta, diff);
    return { ok: true, id: inc.id };
  }
  const r = await q(db.from('incidents').insert({ ...row, business_id: me.business_id, created_by: me.id }).select('*').single()) as any;
  await incEvent(r, me, 'registrato', `${title} · ${row.category}`, row.cost_eur, { initial: row });
  return { ok: true, id: r.id };
};
// annullare (mai cancellare): resta nello storico con il motivo, il costo esce dal totale
H.inc_void = async (me, p) => {
  await needIncMgr(me);
  const inc = await incGet(me, p.id); if (inc.status === 'void') return { ok: true };
  const why = String(p.reason || '').trim().slice(0, 500); if (why.length < 5) fail(400, 'Scrivi il motivo dell\'annullamento.');
  await q(db.from('incidents').update({ status: 'void', void_reason: why, updated_at: new Date().toISOString() }).eq('id', inc.id));
  await incEvent(inc, me, 'annullato', why, -Number(inc.cost_eur || 0), { prev_status: inc.status, set: { status: 'void', void_reason: why } });
  return { ok: true };
};
H.inc_delete = async () => fail(409, 'Nel registro non si cancella nulla: usa "Annulla" con il motivo.');
H.inc_note = async (me, p) => {
  await needIncMgr(me);
  const inc = await incGet(me, p.id); const t = String(p.text || '').trim(); if (!t) fail(400, 'Scrivi la nota.');
  await incEvent(inc, me, 'nota', t.slice(0, 2000));
  return { ok: true };
};
H.inc_upload_url = async (me, p) => {
  await needIncMgr(me);
  const inc = await incGet(me, p.incident_id);
  const size = Number(p.size || 0); if (!(size > 0) || size > 10 * 1024 * 1024) fail(400, 'File troppo grande (massimo 10 MB).');
  const safe = String(p.name || 'file').replace(/[^\w.\-]+/g, '_').slice(-80);
  const path = `${me.business_id}/${inc.id}/${crypto.randomUUID()}-${safe}`;
  const { data, error } = await db.storage.from('incidents').createSignedUploadUrl(path);
  if (error) fail(500, error.message);
  return { path, token: (data as any).token, url: (data as any).signedUrl };
};
H.inc_file_done = async (me, p) => {
  await needIncMgr(me);
  const inc = await incGet(me, p.incident_id);
  const path = String(p.path || ''); if (!path.startsWith(`${me.business_id}/${inc.id}/`)) fail(400, 'Percorso non valido.');
  const kind = p.kind === 'notifica' ? 'notifica' : 'prova';
  const row = { incident_id: inc.id, business_id: me.business_id, path, name: String(p.name || 'file').slice(0, 120), mime: String(p.mime || '').slice(0, 80), size: Number(p.size || 0), kind,
    sha256: /^[a-f0-9]{64}$/.test(p.sha256 || '') ? p.sha256 : null, shared: kind === 'prova' && p.shared !== false, after_contest: !!inc.notified_at, note: String(p.note || '').slice(0, 300) || null, uploaded_by: me.id };
  await q(db.from('incident_files').insert(row));
  await incEvent(inc, me, kind === 'notifica' ? 'prova di notifica' : 'prova', `${row.name}${row.sha256 ? ' · SHA-256 ' + row.sha256 : ''}${row.after_contest && kind === 'prova' ? ' · aggiunta dopo la notifica' : ''}`);
  return { ok: true };
};
H.inc_file_url = async (me, p) => {
  needMember(me);
  const f = (await q(db.from('incident_files').select('*').eq('id', String(p.id || '')).eq('business_id', me.business_id)) as any[])[0];
  if (!f) fail(404, 'File non trovato.');
  const inc = (await q(db.from('incidents').select('*').eq('id', f.incident_id)) as any[])[0];
  const isMgr = me.role === 'manager' && !(me._imp && !(await devReadsNotes())) && !(await incLocked(me));
  if (!isMgr && !(inc && inc.member_id === me.id && inc.alert_at && f.shared)) fail(403, 'Non puoi vedere questo file.');
  const { data, error } = await db.storage.from('incidents').createSignedUrl(f.path, 300);
  if (error) fail(500, error.message);
  if (isMgr) await incEvent(inc, me, 'consultato', f.name);
  return { url: (data as any).signedUrl, name: f.name, mime: f.mime };
};
// la lettera si prepara e si modifica liberamente (ogni versione resta nello storico)
H.inc_letter = async (me, p) => {
  await needIncMgr(me);
  const inc = await incGet(me, p.id);
  const letter = String(p.letter || '').trim().slice(0, 12000); if (letter.length < 40) fail(400, 'Il testo della contestazione è troppo corto: descrivi i fatti in modo specifico.');
  if (letter === (inc.letter || '')) return { ok: true };
  await q(db.from('incidents').update({ letter, updated_at: new Date().toISOString() }).eq('id', inc.id));
  await incEvent(inc, me, inc.letter ? 'lettera modificata' : 'lettera preparata', inc.notified_at ? 'Attenzione: modificata dopo la notifica' : '', 0, { before: inc.letter || null, after: letter });
  return { ok: true, message: 'Lettera salvata.' };
};
// notifica FORMALE (a mano, raccomandata, PEC…): da qui partono i 5 giorni
H.inc_notice = async (me, p) => {
  await needIncMgr(me);
  const inc = await incGet(me, p.id);
  if (!inc.letter) fail(400, 'Prima prepara la lettera di contestazione.');
  const method = INC_METHOD[p.method] ? p.method : null; if (!method) fail(400, 'Scegli come è stata notificata.');
  const at = new Date(p.date || ''); if (isNaN(+at) || +at > Date.now() + 864e5) fail(400, 'Data di ricezione non valida.');
  const dl = new Date(+at + 5 * 864e5);
  await q(db.from('incidents').update({ status: inc.status === 'draft' ? 'notified' : inc.status, notice_method: method, notice_ref: String(p.ref || '').slice(0, 200) || null, notified_at: at.toISOString(), deadline_at: dl.toISOString(), contested_at: inc.contested_at || new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', inc.id));
  await incEvent(inc, me, inc.notified_at ? 'notifica corretta' : 'notifica formale', `${INC_METHOD[method]} · ricevuta il ${at.toISOString().slice(0, 10)}${p.ref ? ' · rif. ' + String(p.ref).slice(0, 120) : ''} · giustificazioni fino al ${dl.toISOString().slice(0, 10)}`, 0, { prev_status: inc.status, prev: { notice_method: inc.notice_method, notice_ref: inc.notice_ref, notified_at: inc.notified_at, deadline_at: inc.deadline_at }, set: { status: inc.status === 'draft' ? 'notified' : inc.status, notice_method: method, notice_ref: p.ref || null, notified_at: at.toISOString(), deadline_at: dl.toISOString() } });
  return { ok: true, message: `Notifica registrata: le giustificazioni sono possibili fino al ${dl.toLocaleDateString('it-IT')}.` };
};
// avviso nell'app: NON è la notifica, chiede al dipendente di confermare di aver ricevuto la contestazione con il metodo formale
H.inc_alert = async (me, p) => {
  await needIncMgr(me);
  const inc = await incGet(me, p.id);
  if (!inc.notified_at) fail(400, 'Prima registra la notifica formale (a mano, raccomandata o PEC).');
  await q(db.from('incidents').update({ alert_at: new Date().toISOString() }).eq('id', inc.id));
  await incEvent(inc, me, 'avviso nell\'app', 'Chiesta al dipendente la conferma di ricezione', 0, { prev: { alert_at: inc.alert_at }, set: { alert_at: new Date().toISOString() } });
  const m = (await q(db.from('members').select('*').eq('id', inc.member_id)) as any[])[0];
  await notify(m, ['La direzione ti chiede di confermare di aver ricevuto una comunicazione: apri Comunicazioni della direzione.', 'Management asks you to confirm that you have received a communication: open Messages from management.'], ['Comunicazione della direzione', 'Message from management']);
  return { ok: true, message: 'Avviso inviato: vedrai quando conferma.' };
};
H.inc_close = async (me, p) => {
  await needIncMgr(me);
  const inc = await incGet(me, p.id);
  if (inc.status === 'closed' || inc.status === 'void') fail(409, 'Già chiuso.');
  const outcome = INC_OUT.includes(p.outcome) ? p.outcome : null; if (!outcome) fail(400, 'Scegli l\'esito.');
  if (outcome !== 'archiviato' && outcome !== 'rimprovero verbale') {
    if (!inc.notified_at) fail(409, 'Prima serve la contestazione scritta notificata formalmente.');
    if (inc.deadline_at && Date.now() < +new Date(inc.deadline_at) && inc.status !== 'replied') fail(409, `Il provvedimento si può prendere solo dopo i 5 giorni (dal ${String(inc.deadline_at).slice(0, 10)}) o dopo le giustificazioni.`);
  }
  await q(db.from('incidents').update({ status: 'closed', outcome, outcome_note: String(p.note || '').slice(0, 2000) || null, closed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', inc.id));
  await incEvent(inc, me, 'esito', `${outcome}${p.note ? ' · ' + String(p.note).slice(0, 300) : ''}`, 0, { prev_status: inc.status, prev: { outcome: inc.outcome, outcome_note: inc.outcome_note }, set: { status: 'closed', outcome, outcome_note: p.note || null } });
  return { ok: true };
};
H.inc_reopen = async (me, p) => {
  await needIncMgr(me);
  const inc = await incGet(me, p.id); if (inc.status !== 'closed' && inc.status !== 'void') return { ok: true };
  const why = String(p.reason || '').trim(); if (why.length < 5) fail(400, 'Scrivi perché lo riapri.');
  const back = inc.reply_at ? 'replied' : inc.notified_at ? 'notified' : 'draft';
  await q(db.from('incidents').update({ status: back, updated_at: new Date().toISOString() }).eq('id', inc.id));
  await incEvent(inc, me, 'riaperto', why, inc.status === 'void' ? Number(inc.cost_eur || 0) : 0, { prev_status: inc.status, set: { status: back } });
  return { ok: true };
};
// lato dipendente: solo ciò per cui la direzione ha chiesto la conferma
H.inc_mine = async (me) => {
  needMember(me);
  const items0 = await q(db.from('incidents').select('id,occurred_at,category,title,letter,status,notice_method,notified_at,deadline_at,alert_at,opened_at,ack_at,ack_kind,reply,reply_at,wants_hearing,outcome,closed_at,ask_at,ask_text,ask_seen_at,ask_reply,ask_reasons,ask_reply_at').eq('member_id', me.id).or('alert_at.not.is.null,ask_at.not.is.null').neq('status', 'void')) as any[];
  // una richiesta di chiarimenti da sola non mostra nulla della parte formale (lettera, notifica, esito)
  const items = items0.map((x) => x.alert_at ? x : { id: x.id, occurred_at: x.occurred_at, category: x.category, title: x.title, status: 'ask', ask_at: x.ask_at, ask_text: x.ask_text, ask_seen_at: x.ask_seen_at, ask_reply: x.ask_reply, ask_reasons: x.ask_reasons, ask_reply_at: x.ask_reply_at, closed_at: x.closed_at })
    .sort((a, b) => String(b.alert_at || b.ask_at).localeCompare(String(a.alert_at || a.ask_at)));
  const ids = items.filter((x) => x.alert_at).map((x) => x.id);
  const files = ids.length ? await q(db.from('incident_files').select('id,incident_id,name,mime,size,sha256,uploaded_at').in('incident_id', ids).eq('shared', true).eq('kind', 'prova')) as any[] : [];
  return { items: items.map((x) => ({ ...x, method_label: INC_METHOD[x.notice_method] || '', files: files.filter((f) => f.incident_id === x.id) })) };
};
const incMine = async (me: any, id: string) => { const r = (await q(db.from('incidents').select('*').eq('id', String(id || '')).eq('member_id', me.id).not('alert_at', 'is', null)) as any[])[0]; if (!r) fail(404, 'Comunicazione non trovata.'); return r; };
// richiesta di chiarimenti: informale, prima (o al posto) di una contestazione. Non è una contestazione disciplinare.
const ASK_MEMO = 'Richiesta di chiarimenti informale: NON è una contestazione disciplinare (art. 7 Statuto dei lavoratori), non fa partire i 5 giorni per le difese e non è una sanzione. Serve solo a capire cosa è successo, anche se l\'azienda non ha dato le informazioni giuste. Rispondere è facoltativo.';
const ASK_REASONS = ['Non conoscevo la procedura', 'Nessuno mi aveva avvisato del cambiamento', 'Mi mancavano informazioni o strumenti', 'Troppo lavoro o poco personale in quel momento', 'Le istruzioni erano poco chiare o diverse tra colleghi', 'È andata diversamente da come è scritto'];
H.inc_ask = async (me, p) => {
  await needIncMgr(me);
  const inc = await incGet(me, p.id);
  if (inc.status === 'void' || inc.status === 'closed') fail(409, 'L\'episodio è chiuso.');
  const t = String(p.text || '').trim().slice(0, 2000); if (t.length < 10) fail(400, 'Scrivi in poche righe cosa vuoi capire.');
  const now = new Date().toISOString();
  await q(db.from('incidents').update({ ask_at: now, ask_text: t, ask_seen_at: null, ask_reply: null, ask_reasons: null, ask_reply_at: null, updated_at: now }).eq('id', inc.id));
  await incEvent(inc, me, 'richiesta di chiarimenti', `${t.slice(0, 600)} — ${ASK_MEMO}`, 0, { prev: { ask_at: inc.ask_at, ask_text: inc.ask_text, ask_reply: inc.ask_reply }, set: { ask_at: now, ask_text: t } });
  const m = (await q(db.from('members').select('*').eq('id', inc.member_id)) as any[])[0];
  await notify(m, ['La direzione vorrebbe sentire la tua versione su un episodio. Non è una contestazione: apri Comunicazioni della direzione.', 'Management would like to hear your side of something that happened. It is not a disciplinary notice: open Messages from management.'], ['Comunicazione della direzione', 'Message from management']);
  return { ok: true, message: 'Richiesta inviata: vedrai qui la sua risposta.' };
};
H.inc_ask_seen = async (me, p) => {
  needMember(me); if (me._imp) return { ok: true };
  const r = (await q(db.from('incidents').select('*').eq('id', String(p.id || '')).eq('member_id', me.id).not('ask_at', 'is', null)) as any[])[0]; if (!r) fail(404, 'Non trovata.');
  if (!r.ask_seen_at) { await q(db.from('incidents').update({ ask_seen_at: new Date().toISOString() }).eq('id', r.id)); await incEvent({ ...r, _d: 1 }, me, 'chiarimenti: letta', 'Il dipendente ha aperto la richiesta di chiarimenti'); }
  return { ok: true };
};
H.inc_ask_reply = async (me, p) => {
  needMember(me); if (me._imp) fail(403, 'Solo il dipendente può rispondere.');
  const r = (await q(db.from('incidents').select('*').eq('id', String(p.id || '')).eq('member_id', me.id).not('ask_at', 'is', null)) as any[])[0]; if (!r) fail(404, 'Non trovata.');
  if (r.status === 'void' || r.status === 'closed') fail(409, 'L\'episodio è chiuso.');
  const reasons = (Array.isArray(p.reasons) ? p.reasons : []).map(String).filter((x: string) => ASK_REASONS.includes(x)).slice(0, 6);
  const t = String(p.text || '').trim().slice(0, 8000); if (!t && !reasons.length) fail(400, 'Scegli un motivo o scrivi la tua versione.');
  const now = new Date().toISOString();
  await q(db.from('incidents').update({ ask_reply: t || null, ask_reasons: reasons, ask_reply_at: now, ask_seen_at: r.ask_seen_at || now }).eq('id', r.id));
  await incEvent({ ...r, _d: 1 }, me, 'chiarimenti: risposta', `${reasons.length ? '[' + reasons.join(' · ') + '] ' : ''}${t.slice(0, 1500)}`, 0, { prev: { ask_reply: r.ask_reply, ask_reasons: r.ask_reasons }, set: { ask_reply: t, ask_reasons: reasons } });
  const mgrs = await q(db.from('members').select('*').eq('business_id', me.business_id).eq('role', 'manager').eq('active', true)) as any[];
  const org = reasons.some((x: string) => /avvisato|informazioni|procedura|poco chiare/.test(x));
  for (const mg of mgrs) await notify(mg, `${me.name} ha spiegato la sua versione di un episodio${org ? ' (segnala un problema di informazioni o procedure)' : ''}. Registro provvedimenti.`);
  return { ok: true, message: 'Grazie: la tua versione è arrivata alla direzione.' };
};
H.inc_open = async (me, p) => {
  needMember(me); if (me._imp) return { ok: true };
  const inc = await incMine(me, p.id);
  if (!inc.opened_at) { await q(db.from('incidents').update({ opened_at: new Date().toISOString() }).eq('id', inc.id)); await incEvent(inc, me, 'avviso aperto', 'Il dipendente ha aperto l\'avviso'); }
  return { ok: true };
};
H.inc_ack = async (me, p) => {
  needMember(me); if (me._imp) fail(403, 'Solo il dipendente può confermare.');
  const inc = await incMine(me, p.id);
  if (inc.ack_at) return { ok: true };
  const kind = p.received === false ? 'non ricevuta' : 'ricevuta'; const ua = String(p.ua || '').slice(0, 200);
  await q(db.from('incidents').update({ ack_at: new Date().toISOString(), ack_kind: kind, ack_ua: ua, opened_at: inc.opened_at || new Date().toISOString() }).eq('id', inc.id));
  await incEvent({ ...inc, _d: 1 }, me, kind === 'ricevuta' ? 'ricezione confermata' : 'ricezione negata', `${kind === 'ricevuta' ? `Il dipendente conferma di aver ricevuto la contestazione (${INC_METHOD[inc.notice_method] || ''}, ${String(inc.notified_at || '').slice(0, 10)})` : 'Il dipendente dichiara di NON averla ricevuta'} · ${ua.slice(0, 80)}`);
  if (kind !== 'ricevuta') { const mgrs = await q(db.from('members').select('*').eq('business_id', me.business_id).eq('role', 'manager').eq('active', true)) as any[]; for (const mg of mgrs) await notify(mg, `${me.name} dichiara di non aver ricevuto una contestazione (Registro provvedimenti).`); }
  return { ok: true, message: kind === 'ricevuta' ? 'Conferma inviata.' : 'Segnalato alla direzione.' };
};
H.inc_reply = async (me, p) => {
  needMember(me); if (me._imp) fail(403, 'Solo il dipendente può rispondere.');
  const inc = await incMine(me, p.id);
  if (inc.status === 'closed' || inc.status === 'void') fail(409, 'La comunicazione è chiusa.');
  const t = String(p.text || '').trim().slice(0, 8000); if (!t && !p.wants_hearing) fail(400, 'Scrivi le tue giustificazioni o chiedi di essere ascoltato.');
  const late = inc.deadline_at && Date.now() > +new Date(inc.deadline_at);
  await q(db.from('incidents').update({ reply: t || inc.reply, reply_at: new Date().toISOString(), wants_hearing: !!p.wants_hearing || inc.wants_hearing, status: 'replied' }).eq('id', inc.id));
  await incEvent(inc, me, 'giustificazioni', `${p.wants_hearing ? 'Chiede di essere ascoltato. ' : ''}${t.slice(0, 1500)}${late ? ' (dopo i 5 giorni)' : ''}`, 0, { prev_status: inc.status, prev: { reply: inc.reply, reply_at: inc.reply_at, wants_hearing: inc.wants_hearing }, set: { status: 'replied', reply: t || inc.reply, wants_hearing: !!p.wants_hearing || inc.wants_hearing } });
  const mgrs = await q(db.from('members').select('*').eq('business_id', me.business_id).eq('role', 'manager').eq('active', true)) as any[];
  for (const mg of mgrs) await notify(mg, `${me.name} ha risposto a una contestazione (Registro provvedimenti).`);
  return { ok: true, message: 'Risposta inviata alla direzione.' };
};

/* ===================== Lavoro per chi inizia: annunci, questionari, valutazioni ===================== */
const JOB_KINDS: Record<string, string> = { junior: 'Junior / primo lavoro', apprendista: 'Apprendistato', pcto: 'Alternanza scuola-lavoro (PCTO)', studente: 'Studenti: qualche ora extra', chiamata: 'Contratto a chiamata', esperienza: 'Per farsi un\'esperienza nel settore' };
const RATE_KEYS = ['rispetto', 'formazione', 'orari', 'paga', 'ambiente'];
async function ratingOf(b: string) {
  const r = await q(db.from('workplace_ratings').select('overall,scores').eq('business_id', b)) as any[];
  if (r.length < 3) return { count: r.length, overall: null }; // sotto 3 valutazioni niente media: si capirebbe chi ha votato
  const avg = (k: string) => Math.round((r.reduce((a, x) => a + Number(x.scores?.[k] || 0), 0) / r.length) * 10) / 10;
  return { count: r.length, overall: Math.round((r.reduce((a, x) => a + Number(x.overall), 0) / r.length) * 10) / 10, by: Object.fromEntries(RATE_KEYS.map((k) => [k, avg(k)])) };
}
const FORBIDDEN = /(incint|gravid|matern|figli|bambin|sposat|matrimon|fidanzat|convivent|separat|divorz|religio|chiesa|moschea|preghier|fede\b|politic|partito|vot[io]\b|sindacat|orientament|sessual|omosess|etero|razz|etnia|etnic|colore della pelle|origin[ei] etnic|malatt|disabil|invalid|handicap|salute|farmac|psicolog|depress|peso\b|altezza|aspetto fisico|bell[ao]\b|età\b|quanti anni|anno di nascita|patrimon|debit|precedenti penali|casellario)/i;
const badQuestion = (t: string) => FORBIDDEN.test(t);
const cleanQ = (qs: any) => (Array.isArray(qs) ? qs : []).slice(0, 15).map((x: any) => ({ q: String(x.q || x || '').slice(0, 200), type: ['text', 'yesno', 'choice'].includes(x.type) ? x.type : 'text', options: Array.isArray(x.options) ? x.options.slice(0, 8).map((o: any) => String(o).slice(0, 60)) : undefined })).filter((x: any) => x.q);
// piani senza il portale lavoro (gli hotel senza piano, quelli di prima, lo tengono)
const JOB_LOCKED_PLANS = ['free', 'turni'];
// hotel che oggi hanno il portale: gli annunci degli altri (per esempio passati a Gratis o Turni dopo averli pubblicati)
// non si vedono in pubblico e non ricevono candidature, perché nell'app la pagina degli annunci è chiusa e nessuno le leggerebbe
const jobOpenBiz = async (ids: string[]) => {
  if (!ids.length) return new Set<string>();
  const bs = await q(db.from('businesses').select('id,plan').in('id', ids)) as any[];
  return new Set(bs.filter((b: any) => !JOB_LOCKED_PLANS.includes(b.plan)).map((b: any) => b.id as string));
};
H.job_save = async (me, p) => {
  needManager(me);
  const title = String(p.title || '').trim().slice(0, 120); if (!title) fail(400, 'Scrivi il titolo dell\'annuncio.');
  const kind = JOB_KINDS[p.kind] ? p.kind : 'junior';
  const bad = cleanQ(p.questions).find((x: any) => badQuestion(x.q));
  if (bad) fail(400, `Questa domanda non si può fare a chi si candida (riguarda la vita privata, la salute, la famiglia, l'età, le opinioni o l'origine): "${bad.q}". Toglila o riformulala sul lavoro.`);
  const biz = await q(db.from('businesses').select('name,rules,plan').eq('id', me.business_id).single()) as any;
  // annunci nuovi solo con Completo e Senza limiti; quelli già pubblicati si possono ancora modificare e chiudere
  if (!p.id && JOB_LOCKED_PLANS.includes(biz.plan)) fail(402, 'Cerca personale è disponibile con i piani Completo e Senza limiti.');
  // la città è quella dell'hotel: se manca, la prima che scrive la direzione resta salvata nell'hotel
  if (!biz.rules?.city && String(p.city || '').trim()) { biz.rules = { ...(biz.rules || {}), city: String(p.city).trim().slice(0, 80) }; await q(db.from('businesses').update({ rules: biz.rules }).eq('id', me.business_id)); }
  const row = { title, kind, role: String(p.role || '').slice(0, 80) || null, description: String(p.description || '').slice(0, 3000), hours: String(p.hours || '').slice(0, 120) || null, period: String(p.period || '').slice(0, 120) || null, city: String(biz.rules?.city || p.city || '').slice(0, 80) || null, questions: cleanQ(p.questions), updated_at: new Date().toISOString() };
  if (p.id) { const ok = (await q(db.from('job_posts').select('id').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0]; if (!ok) fail(404, 'Annuncio non trovato.'); await q(db.from('job_posts').update({ ...row, status: p.status === 'closed' ? 'closed' : 'open' }).eq('id', p.id)); return { ok: true, id: p.id }; }
  const r = await q(db.from('job_posts').insert({ ...row, business_id: me.business_id, created_by: me.id }).select('id').single()) as any;
  await log(me.business_id, `${me.name} ha pubblicato l'annuncio "${title}".`);
  return { ok: true, id: r.id };
};
H.job_mine = async (me) => {
  needManager(me);
  const posts = await q(db.from('job_posts').select('*').eq('business_id', me.business_id).order('created_at', { ascending: false })) as any[];
  const apps = posts.length ? await q(db.from('job_applications').select('*').eq('business_id', me.business_id).order('created_at', { ascending: false })) as any[] : [];
  return { posts: posts.map((x) => ({ ...x, apps: apps.filter((a) => a.post_id === x.id) })), rating: await ratingOf(me.business_id), kinds: JOB_KINDS };
};
H.job_app_status = async (me, p) => {
  needManager(me);
  const st = ['new', 'seen', 'contacted', 'accepted', 'rejected', 'hired'].includes(p.status) ? p.status : null; if (!st) fail(400, 'Stato non valido.');
  const upd: any = { status: st, updated_at: new Date().toISOString() };
  if (p.note != null) upd.note = String(p.note).slice(0, 500);
  if (st === 'accepted') { upd.accepted_at = new Date().toISOString(); upd.hotel_message = String(p.message || '').slice(0, 600) || null; }
  await q(db.from('job_applications').update(upd).eq('id', String(p.id || '')).eq('business_id', me.business_id));
  return { ok: true };
};
// pubblico (senza login): elenco annunci aperti con la valutazione di chi ci ha lavorato
H.jobs_list = async (_me, p) => {
  // ANONIMO: chi guarda da fuori vede solo quanti hotel cercano in una città e che cosa, mai quale hotel
  const open = await q(db.from('job_posts').select('id,business_id,kind,role,hours,period,city,questions,created_at').eq('status', 'open').order('created_at', { ascending: false }).limit(300)) as any[];
  const okBiz = await jobOpenBiz([...new Set(open.map((x: any) => x.business_id as string))]);
  const posts = open.filter((x: any) => okBiz.has(x.business_id));
  const byCity: Record<string, any> = {};
  for (const x of posts) { const c = (x.city || 'Altre zone').trim(); const e = byCity[c] ||= { city: c, hotels: new Set(), kinds: {} as Record<string, number> }; e.hotels.add(x.business_id); e.kinds[x.kind] = (e.kinds[x.kind] || 0) + 1; }
  return { kinds: JOB_KINDS, cities: Object.values(byCity).map((e: any) => ({ city: e.city, hotels: e.hotels.size, kinds: e.kinds })).sort((a, b) => b.hotels - a.hotels),
    offers: posts.map((x) => ({ id: x.id, kind: x.kind, role: x.role, hours: x.hours, period: x.period, city: x.city || 'Altre zone', questions: x.questions })) };
};
H.job_apply = async (_me, p) => {
  const post = (await q(db.from('job_posts').select('*').eq('id', String(p.post_id || '')).eq('status', 'open')) as any[])[0];
  if (!post || !(await jobOpenBiz([post.business_id])).has(post.business_id)) fail(404, 'Annuncio non più disponibile.');
  const name = String(p.name || '').trim().slice(0, 80), contact = String(p.contact || '').trim().slice(0, 120);
  if (name.length < 2) fail(400, 'Scrivi il tuo nome.');
  if (!validEmail(cleanEmail(contact))) fail(400, 'Scrivi un’email valida: l’hotel ti risponde lì.');
  if (!p.privacy) fail(400, 'Serve il consenso al trattamento dei dati per la candidatura.');
  const minor = p.age_band === 'meno di 18'; if (minor && !p.guardian_ok) fail(400, 'Se hai meno di 18 anni serve il consenso di un genitore.');
  const qs = post.questions || [];
  const answers = qs.map((x: any, i: number) => ({ q: x.q, a: String((Array.isArray(p.answers) ? p.answers[i] : '') ?? '').slice(0, 1000) }));
  const token = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  await q(db.from('job_applications').insert({ post_id: post.id, business_id: post.business_id, name, contact, age_band: minor ? 'meno di 18' : 'maggiorenne', is_minor: minor, guardian_ok: !!p.guardian_ok, answers, availability: String(p.availability || '').slice(0, 500) || null, token }));
  const mgrs = await q(db.from('members').select('*').eq('business_id', post.business_id).eq('role', 'manager').eq('active', true)) as any[];
  for (const mg of mgrs) await notify(mg, `Nuova candidatura per "${post.title}" (Direzione › Annunci di lavoro).`);
  return { ok: true, token, message: 'Candidatura inviata! Se l\'hotel ti sceglie, con il tuo codice vedrai chi è e come lo valuta chi ci ha lavorato.' };
};
H.job_status = async (_me, p) => {
  const t = String(p.token || '').replace(/[^a-f0-9]/gi, ''); if (t.length < 16) fail(400, 'Codice non valido.');
  const a = (await q(db.from('job_applications').select('*').eq('token', t)) as any[])[0]; if (!a) fail(404, 'Candidatura non trovata.');
  const post = (await q(db.from('job_posts').select('kind,role,hours,period,city').eq('id', a.post_id)) as any[])[0] || {};
  const out: any = { status: a.status, created_at: a.created_at, kind: JOB_KINDS[post.kind] || post.kind, role: post.role, city: post.city, hours: post.hours, period: post.period };
  if (a.status === 'accepted' || a.status === 'hired') {
    const b = await q(db.from('businesses').select('name').eq('id', a.business_id).single()) as any;
    Object.assign(out, { hotel: b.name, message: a.hotel_message, rating: await ratingOf(a.business_id), accepted_at: a.accepted_at });
  }
  return out;
};
// valutazione anonima del posto di lavoro: solo chi ci lavora davvero, una per persona (si può aggiornare)
H.rate_workplace = async (me, p) => {
  needMember(me); if (me._imp) fail(403, 'Solo il dipendente può valutare.');
  const done = await q(db.from('assignments').select('day').eq('member_id', me.id).neq('code', 'R').lte('day', new Date().toISOString().slice(0, 10)).limit(5)) as any[];
  if (done.length < 5) fail(403, 'Potrai valutare dopo almeno 5 turni lavorati.');
  const scores: any = {}; for (const k of RATE_KEYS) { const v = Math.round(Number(p.scores?.[k])); if (!(v >= 1 && v <= 5)) fail(400, 'Dai un voto da 1 a 5 a ogni voce.'); scores[k] = v; }
  const overall = Math.round((RATE_KEYS.reduce((a, k) => a + scores[k], 0) / RATE_KEYS.length) * 100) / 100;
  const ct = (await q(db.from('contracts').select('kind').eq('member_id', me.id)) as any[])[0];
  await q(db.from('workplace_ratings').upsert({ business_id: me.business_id, member_id: me.id, contract_kind: ct?.kind || null, scores, overall, comment: String(p.comment || '').slice(0, 500) || null, updated_at: new Date().toISOString() }, { onConflict: 'business_id,member_id' }));
  return { ok: true, message: 'Grazie! La valutazione è anonima: si vede solo la media quando ce ne sono almeno 3.' };
};
H.my_rating = async (me) => { needMember(me); const r = (await q(db.from('workplace_ratings').select('scores,comment,updated_at').eq('business_id', me.business_id).eq('member_id', me.id)) as any[])[0] || null; return { rating: r }; };

// scala di priorità: cosa sacrificare per primo quando i turni non possono essere perfetti
H.save_priority = async (me, p) => {
  needManager(me);
  const KEYS = ['weekend', 'block', 'sixth', 'isolated', 'nights', 'wefair'];
  const order = Array.isArray(p.priority) ? p.priority.map((x: any) => (Array.isArray(x) ? x.map(String) : String(x))) : null;
  const old = ((await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any).rules) || {};
  if (!order) { const { priority, ...rest } = old; await q(db.from('businesses').update({ rules: rest }).eq('id', me.business_id)); await log(me.business_id, `${me.name} ha tolto la scala di priorità dei turni.`); return { ok: true }; }
  if (!priorityLevels(order)) fail(400, 'Scala non valida.');
  await q(db.from('businesses').update({ rules: { ...old, priority: order } }).eq('id', me.business_id));
  await log(me.business_id, `${me.name} ha cambiato la scala di priorità dei turni.`);
  return { ok: true, message: 'Scala salvata: vale dalla prossima generazione dei turni.' };
};
H.add_department = async (me, p) => {
  needManager(me);
  const name = String(p.name || '').trim(); if (!name) fail(400, 'Nome reparto mancante.');
  if (!me._dev && await freePlan(me.business_id) && (await q(db.from('departments').select('id').eq('business_id', me.business_id)) as any[]).length >= FREE.depts) fail(402, `Il piano Gratis ha al massimo ${FREE.depts} reparti: ${FREE_UP}`);
  await q(db.from('departments').insert({ business_id: me.business_id, name, position: 99 }));
  return { ok: true };
};
H.add_shift = async (me, p) => {
  await needTeamEditor(me, p.department_id);
  const code = String(p.code || '').trim().toUpperCase();
  if (!/^[A-Z]{1,2}$/.test(code) || code === 'R') fail(400, 'Sigla: 1-2 lettere, diversa da R.');
  if (!/^\d\d:\d\d$/.test(p.start_time) || !/^\d\d:\d\d$/.test(p.end_time)) fail(400, 'Orari non validi.');
  // ogni turno ha il suo colore: il primo che nel reparto non c'è ancora, così non se ne confondono due
  const colors = ['#D97706', '#2563EB', '#4C1D95', '#0F9F6E', '#BE123C', '#0E7490', '#A21CAF'];
  const usati = ((await q(db.from('shift_types').select('color').eq('department_id', p.department_id))) || []).map((s: any) => String(s.color || '').toUpperCase());
  const color = colors.find((c) => !usati.includes(c)) || colors[usati.length % colors.length];
  const { error } = await db.from('shift_types').insert({ business_id: me.business_id, department_id: p.department_id, code, break_min: breakCheck({ ...p, start2: /^\d\d:\d\d$/.test(p.start2 || '') && /^\d\d:\d\d$/.test(p.end2 || '') ? p.start2 : null, end2: /^\d\d:\d\d$/.test(p.start2 || '') && /^\d\d:\d\d$/.test(p.end2 || '') ? p.end2 : null }), name: String(p.name || code).trim(), start_time: p.start_time, end_time: p.end_time, start2: /^\d\d:\d\d$/.test(p.start2 || '') && /^\d\d:\d\d$/.test(p.end2 || '') ? p.start2 : null, end2: /^\d\d:\d\d$/.test(p.start2 || '') && /^\d\d:\d\d$/.test(p.end2 || '') ? p.end2 : null, need: Math.max(0, Number(p.need) || 1), color, position: 99 });
  if (error) fail(400, /duplicate/.test(error.message) ? 'Sigla già usata in questo reparto.' : error.message);
  return { ok: true };
};
H.delete_shift = async (me, p) => {
  needMember(me);
  const st = (await q(db.from('shift_types').select('*').eq('id', p.shift_id).eq('business_id', me.business_id)) as any[])[0];
  if (!st) fail(404, 'Turno non trovato.');
  await needTeamEditor(me, st.department_id);
  // un codice ancora usato nei turni da oggi in poi non si cancella: le celle resterebbero senza orario
  const today = new Date().toISOString().slice(0, 10);
  const ids = ((await q(db.from('members').select('id').eq('department_id', st.department_id)) as any[]) || []).map((x: any) => x.id);
  if (ids.length) {
    const used = await q(db.from('assignments').select('day').in('member_id', ids).eq('code', st.code).gte('day', today).limit(1)) as any[];
    if (used.length) fail(409, `Il turno ${st.code} (${st.name}) è ancora nei turni dal ${used[0].day.slice(8, 10)}/${used[0].day.slice(5, 7)} in poi. Cambia prima quelle celle o rigenera il mese, poi eliminalo.`);
  }
  await q(db.from('shift_types').delete().eq('id', p.shift_id).eq('business_id', me.business_id));
  await log(me.business_id, `${me.name} ha eliminato il turno ${st.code} (${st.name}).`);
  return { ok: true };
};

function checkRange(p: any) {
  if (!isDate(p.from) || !isDate(p.to)) fail(400, 'Date non valide.');
  if (monthOf(p.from) !== monthOf(p.to)) fail(400, 'Il periodo deve stare nello stesso mese.');
  if (p.to < p.from) fail(400, 'La data finale è prima di quella iniziale.');
  if (idxOf(p.to) - idxOf(p.from) > 13) fail(400, 'Massimo 14 giorni per richiesta.');
  if (p.from < new Date().toISOString().slice(0, 10)) fail(400, 'Non puoi chiedere giorni già passati.');
}

H.preview_request = async (me, p) => {
  needMember(me); checkRange(p);
  const c = await loadMonth(me.business_id, monthOf(p.from));
  const k = Math.min(10, Math.max(1, Number(p.k) || c.rules.sendTo));
  const ex = rangeIdx(p.from, p.to), dc = deptCtx(c, me.department_id);
  return {
    days: ex.map((d) => {
      const code = c.seqs[me.id][d];
      if (code === 'R') return { day: dateOf(c.month, d), already: true };
      return { day: dateOf(c.month, d), code, offers: findOffers(dc, me.id, d, ex).slice(0, k).map((o) => ({ to: o.to, type: o.type, day2: o.type === 'swap' ? dateOf(c.month, o.d2) : null, s2: o.s2 || null })) };
    }),
  };
};

H.preview_direct = async (me, p) => {
  needMember(me); if (!isDate(p.day)) fail(400, 'Data non valida.');
  const c = await loadMonth(me.business_id, monthOf(p.day));
  const o = await directOffer(c, c.byId.get(me.id), p.to_member, p.day);
  return { ok: true, type: o.type, day2: o.type === 'swap' ? dateOf(c.month, o.d2) : null, s2: o.s2 || null, warns: o.warns };
};
H.create_request = async (me, p) => {
  needMember(me); checkRange(p);
  const c = await loadMonth(me.business_id, monthOf(p.from));
  if (p.to_member) {
    if (p.from !== p.to) fail(400, 'A un collega preciso si chiede un giorno alla volta.');
    const open0 = await q(db.from('request_days').select('day').eq('member_id', me.id).in('status', ['pending', 'claiming', 'awaiting_manager']).eq('day', p.from)) as any[];
    if (open0.length) fail(409, `Hai già una richiesta in corso per ${fmt(p.from)}.`);
    const off = await directOffer(c, c.byId.get(me.id), p.to_member, p.from);
    if (off.warns.length && !p.force) fail(409, 'Conferma prima l\'avviso: ' + off.warns.join('; ') + '.');
    const req1 = await q(db.from('requests').insert({ business_id: me.business_id, member_id: me.id, date_from: p.from, date_to: p.to, note: String(p.note || '').slice(0, 200) || null }).select().single()) as any;
    const day1 = await q(db.from('request_days').insert({ business_id: me.business_id, request_id: req1.id, member_id: me.id, day: p.from, shift_code: c.seqs[me.id][idxOf(p.from)], status: 'pending' }).select().single()) as any;
    await sendOffers(c, req1, day1, [{ ...off, direct: true }]);
    if (off.forced) for (const m of managersFor(c, me.id)) await notify(m, [`${me.name} ha chiesto un cambio a ${c.byId.get(off.to)?.name} per ${fmt(p.from)}, anche se ${off.warn}.`, `${me.name} asked ${c.byId.get(off.to)?.name} for a swap on ${fmtE(p.from)}, even though ${warnEn(off.warn)}.`], ['Turnario: richiesta di cambio da tenere d\'occhio', 'Turnario: a swap request to keep an eye on']);
    await log(me.business_id, `${me.name} ha chiesto un cambio a ${c.byId.get(off.to)?.name} per ${fmt(p.from)}${off.forced ? ' (forzato: ' + off.warn + ')' : ''}.`);
    return { ok: true, sent: 1, forced: off.forced };
  }
  const k = Math.min(10, Math.max(1, Number(p.k) || c.rules.sendTo));
  const open = await q(db.from('request_days').select('day').eq('member_id', me.id).in('status', ['pending', 'claiming', 'awaiting_manager']).gte('day', p.from).lte('day', p.to)) as any[];
  if (open.length) fail(409, `Hai già una richiesta in corso per ${fmt(open[0].day)}.`);
  const req = await q(db.from('requests').insert({ business_id: me.business_id, member_id: me.id, date_from: p.from, date_to: p.to, note: String(p.note || '').slice(0, 200) || null }).select().single()) as any;
  const ex = rangeIdx(p.from, p.to), dc = deptCtx(c, me.department_id);
  let sent = 0;
  for (const d of ex) {
    const code = c.seqs[me.id][d];
    const day = await q(db.from('request_days').insert({ business_id: me.business_id, request_id: req.id, member_id: me.id, day: dateOf(c.month, d), shift_code: code, status: code === 'R' ? 'already' : 'pending' }).select().single()) as any;
    if (code === 'R') continue;
    const offs = findOffers(dc, me.id, d, ex).slice(0, k);
    if (offs.length) { await sendOffers(c, req, day, offs); sent += offs.length; }
    else {
      await q(db.from('request_days').update({ status: 'failed' }).eq('id', day.id));
      for (const m of managersFor(c, me.id)) await notify(m, [`${me.name}: nessun collega compatibile per ${fmt(day.day)}.`, `${me.name}: no suitable colleague for ${fmtE(day.day)}.`], [`Turnario: serve il tuo intervento per ${me.name}`, `Turnario: your help is needed for ${me.name}`]);
    }
  }
  await log(me.business_id, `${me.name} ha chiesto libero ${p.from === p.to ? fmt(p.from) : `dal ${fmt(p.from)} al ${fmt(p.to)}`}.`);
  return { ok: true, sent };
};

H.accept_offer = async (me, p) => {
  needMember(me);
  const o = await q(db.from('offers').select('*').eq('id', p.offer_id).eq('to_member', me.id).single()) as any;
  if (o.status !== 'pending' || o.day < romeDate()) fail(409, 'Questa proposta non è più attiva.');
  // Blocco atomico: solo il primo che arriva cambia lo stato da pending a claiming.
  const claimed = await q(db.from('request_days').update({ status: 'claiming', covered_by: me.id }).eq('id', o.request_day_id).eq('status', 'pending').select()) as any[];
  if (!claimed.length) fail(409, 'Un collega ha già accettato prima di te.');
  const c = await loadMonth(me.business_id, monthOf(o.day));
  try {
    const okNow = o.forced ? (c.seqs[o.from_member][idxOf(o.day)] === o.shift_code && c.seqs[o.to_member][idxOf(o.day)] === 'R' && !c.tocca(o.to_member, idxOf(o.day), o.shift_code)) : offerValid({ ...deptCtx(c, c.byId.get(o.from_member)!.department_id) }, toLogicOffer(o));
    if (!okNow) {
      await q(db.from('offers').update({ status: 'invalid' }).eq('id', o.id));
      await q(db.from('request_days').update({ status: 'pending', covered_by: null }).eq('id', o.request_day_id));
      await afterOfferClosed(c, o.request_day_id);
      return { ok: false, message: 'Nel frattempo i turni sono cambiati: lo scambio non è più valido.' };
    }
    const A = c.byId.get(o.from_member);
    await q(db.from('offers').update({ status: 'accepted' }).eq('id', o.id));
    const others = await q(db.from('offers').update({ status: 'superseded' }).eq('request_day_id', o.request_day_id).eq('status', 'pending').select()) as any[];
    for (const x of others) await notify(c.byId.get(x.to_member), [`La richiesta di ${first(A)} per ${fmt(o.day)} è già stata coperta da ${first(me)}.`, `${first(me)} has already covered ${first(A)}'s request for ${fmtE(o.day)}.`]);
    const rq = await withReason((await q(db.from('requests').select('kind,member_id,date_from,created_at').eq('id', o.request_id)) as any[])[0] || {});
    // modalità dei cambi scelta dall'hotel: "approve" = serve l'ok del capo reparto, "notify" = si applica subito e il capo riceve solo un avviso
    // (senza scelta esplicita: come prima, scambio diretto con ok e copertura secondo managerApproval). Malattia: niente attese
    const mode = c.rules.swapMode || (rq.kind === 'scambio' || c.rules.managerApproval ? 'approve' : 'auto');
    if (rq.kind !== 'malattia' && mode === 'approve') {
      await q(db.from('request_days').update({ status: 'awaiting_manager' }).eq('id', o.request_day_id));
      await notify(A, [`${first(me)} ha accettato per ${fmt(o.day)}. Manca l'approvazione del responsabile.`, `${first(me)} accepted for ${fmtE(o.day)}. It still needs your manager's approval.`], [`Turnario: ${first(me)} ha accettato il cambio`, `Turnario: ${first(me)} accepted the swap`]);
      for (const m of managersFor(c, o.from_member)) await notify(m, [`Da approvare: ${me.name} copre ${A?.name} ${fmt(o.day)}.`, `To approve: ${me.name} covers ${A?.name} on ${fmtE(o.day)}.`], ['Turnario: un cambio turno da approvare', 'Turnario: a shift swap to approve']);
      return { ok: true, message: 'Accettato! Manca l\'approvazione del responsabile.' };
    }
    await applyOffer(c, o);
    await q(db.from('request_days').update({ status: 'approved' }).eq('id', o.request_day_id));
    await notify(A, [`${first(me)} ha accettato: ${fmt(o.day)} sei libero/a. I turni sono aggiornati.`, `${first(me)} accepted: you're off on ${fmtE(o.day)}. The shifts are updated.`], [`Turnario: ${fmt(o.day)} sei libero/a`, `Turnario: you're off on ${fmtE(o.day)}`]);
    // copertura senza scambio: chi copre fa un giorno in più → straordinario o recupero il mese dopo (scelta dell'hotel)
    const extra = o.type !== 'swap' ? (c.rules.swapExtra === 'recupero' ? ` Per ${first(me)} è un giorno in più: il mese prossimo avrà un giorno libero in più (e ${first(A)} uno in meno).` : ' Per chi copre conta come straordinario.') : '';
    const extraE = o.type !== 'swap' ? (c.rules.swapExtra === 'recupero' ? ` For ${first(me)} it's an extra day: next month they'll have one more day off (and ${first(A)} one less).` : ' It counts as overtime for whoever covers.') : '';
    if (o.forced && mode !== 'notify') for (const m of managersFor(c, o.from_member)) await notify(m, [`ℹ️ Cambio forzato fatto: ${me.name} lavora al posto di ${A?.name} ${fmt(o.day)}${o.warn ? ' (' + o.warn + ')' : ''}.`, `ℹ️ Forced swap done: ${me.name} works instead of ${A?.name} on ${fmtE(o.day)}${o.warn ? ' (' + warnEn(o.warn) + ')' : ''}.`], ['Turnario: cambio turno forzato', 'Turnario: forced shift swap']);
    if (mode === 'notify') for (const m of managersFor(c, o.from_member)) await notify(m, [`ℹ️ Cambio fatto (solo avviso): ${me.name} lavora al posto di ${A?.name} ${fmt(o.day)}.${extra}`, `ℹ️ Swap done (for your information): ${me.name} works instead of ${A?.name} on ${fmtE(o.day)}.${extraE}`], ['Turnario: cambio turno fatto', 'Turnario: shift swap done']);
    if (extra) await notify(me, [`Hai preso il turno di ${first(A)} ${fmt(o.day)}.${extra}`, `You took ${first(A)}'s shift on ${fmtE(o.day)}.${extraE}`]);
    return { ok: true, message: 'Fatto! Il tuo turno è stato aggiornato.' };
  } catch (e) {
    await db.from('request_days').update({ status: 'pending', covered_by: null }).eq('id', o.request_day_id).eq('status', 'claiming');
    throw e;
  }
};

H.decline_offer = async (me, p) => {
  needMember(me);
  const o = await q(db.from('offers').select('*').eq('id', p.offer_id).eq('to_member', me.id).single()) as any;
  if (o.status !== 'pending') return { ok: true };
  await q(db.from('offers').update({ status: 'declined' }).eq('id', o.id));
  const c = await loadMonth(me.business_id, monthOf(o.day));
  await notify(c.byId.get(o.from_member), [`${first(me)} non può fare il cambio per ${fmt(o.day)}.`, `${first(me)} can't do the swap on ${fmtE(o.day)}.`]);
  await afterOfferClosed(c, o.request_day_id);
  return { ok: true };
};

H.cancel_request = async (me, p) => {
  needMember(me);
  const req = await q(db.from('requests').select('*').eq('id', p.request_id).eq('member_id', me.id).single()) as any;
  await q(db.from('request_days').update({ status: 'cancelled' }).eq('request_id', req.id).eq('status', 'pending'));
  const offs = await q(db.from('offers').update({ status: 'withdrawn' }).eq('request_id', req.id).eq('status', 'pending').select()) as any[];
  const mem = await q(db.from('members').select('*').in('id', offs.map((o) => o.to_member).concat(['00000000-0000-0000-0000-000000000000']))) as Member[];
  for (const o of offs) await notify(mem.find((m) => m.id === o.to_member), [`${first(me)} ha ritirato la richiesta per ${fmt(o.day)}.`, `${first(me)} withdrew the request for ${fmtE(o.day)}.`]);
  await log(me.business_id, `${me.name} ha annullato una richiesta.`);
  return { ok: true };
};

async function dayForManager(me: Me | null, id: string) {
  needMember(me);
  const day = await q(db.from('request_days').select('*').eq('id', id).eq('business_id', me.business_id).single()) as any;
  const m = (await q(db.from('members').select('department_id').eq('id', day.member_id)) as any[])[0];
  await needTeamEditor(me, m?.department_id || null);
  return day;
}
H.approve_day = async (me, p) => {
  const day = await dayForManager(me, p.request_day_id);
  if (day.status !== 'awaiting_manager') fail(409, 'Già gestita.');
  const o = (await q(db.from('offers').select('*').eq('request_day_id', day.id).eq('status', 'accepted')) as any[])[0];
  // sblocca il giorno prima di validare (altrimenti il lock blocca lo scambio stesso)
  // qui decide il responsabile su un cambio già accettato: se approva tardi vale anche per un giorno passato (open: undefined)
  await q(db.from('request_days').update({ status: 'claiming' }).eq('id', day.id));
  const c = await loadMonth(me.business_id, monthOf(day.day));
  if (o && (o.forced ? (c.seqs[o.from_member][idxOf(o.day)] === o.shift_code && c.seqs[o.to_member][idxOf(o.day)] === 'R' && !c.tocca(o.to_member, idxOf(o.day), o.shift_code)) : offerValid({ ...deptCtx(c, c.byId.get(o.from_member)!.department_id), open: undefined }, toLogicOffer(o)))) {
    await applyOffer(c, o);
    await q(db.from('request_days').update({ status: 'approved' }).eq('id', day.id));
    await notify(c.byId.get(o.from_member), [`Il responsabile ha approvato: ${fmt(o.day)} sei libero/a.`, `Your manager approved: you're off on ${fmtE(o.day)}.`], [`Turnario: ${fmt(o.day)} approvato`, `Turnario: ${fmtE(o.day)} approved`]);
    await notify(c.byId.get(o.to_member), [`Approvato il cambio con ${first(c.byId.get(o.from_member))} per ${fmt(o.day)}.`, `The swap with ${first(c.byId.get(o.from_member))} on ${fmtE(o.day)} is approved.`]);
    return { ok: true, message: 'Approvato, turni aggiornati.' };
  }
  if (o) await q(db.from('offers').update({ status: 'invalid' }).eq('id', o.id));
  await q(db.from('request_days').update({ status: 'pending', covered_by: null }).eq('id', day.id));
  await afterOfferClosed(c, day.id);
  return { ok: false, message: 'Lo scambio non è più valido: ho ricalcolato.' };
};
H.reject_day = async (me, p) => {
  const day = await dayForManager(me, p.request_day_id);
  await q(db.from('request_days').update({ status: 'rejected' }).eq('id', day.id));
  await q(db.from('offers').update({ status: 'withdrawn' }).eq('request_day_id', day.id).eq('status', 'pending'));
  const c = await loadMonth(me.business_id, monthOf(day.day));
  await notify(c.byId.get(day.member_id), [`Il responsabile non ha approvato il libero per ${fmt(day.day)}.`, `Your manager did not approve your day off on ${fmtE(day.day)}.`], [`Turnario: richiesta per ${fmt(day.day)} non approvata`, `Turnario: request for ${fmtE(day.day)} not approved`]);
  if (day.covered_by) await notify(c.byId.get(day.covered_by), [`Il responsabile non ha approvato il cambio per ${fmt(day.day)}.`, `Your manager did not approve the swap on ${fmtE(day.day)}.`]);
  return { ok: true };
};
H.retry_day = async (me, p) => {
  const day = await dayForManager(me, p.request_day_id);
  if (day.status !== 'failed') fail(409, 'Questa richiesta non è senza copertura.');
  const req = await withReason(await q(db.from('requests').select('*').eq('id', day.request_id).single()));
  const c = await loadMonth(me.business_id, monthOf(day.day));
  const A = c.byId.get(day.member_id)!;
  const offs = findOffers(deptCtx(c, A.department_id), A.id, idxOf(day.day), rangeIdx(req.date_from, req.date_to)).slice(0, 6);
  if (!offs.length) return { ok: false, message: 'Ancora nessun collega compatibile: modifica i turni a mano.' };
  await q(db.from('request_days').update({ status: 'pending', asked: [] }).eq('id', day.id));
  day.asked = [];
  await sendOffers(c, req, day, offs);
  return { ok: true, message: `Chiesto a ${offs.length} colleghi.` };
};
H.handled_day = async (me, p) => {
  await dayForManager(me, p.request_day_id);
  await q(db.from('request_days').update({ status: 'handled' }).eq('id', p.request_day_id));
  return { ok: true };
};
/* ---------- Rifacciamo i turni: ognuno segna i giorni da tenere ---------- */
async function openWindow(me: Me, id: string) {
  const w = (await q(db.from('rework_windows').select('*').eq('id', id).eq('business_id', me.business_id)) as any[])[0];
  if (!w) fail(404, 'Raccolta non trovata.');
  return w;
}
const windowOpen = (w: any) => !w.closed_at && !w.applied_at && Date.parse(w.closes_at) > Date.now();
H.open_rework = async (me, p) => {
  if (!isMonth(p.month)) fail(400, 'Mese non valido.');
  const dp = await needTeamEditor(me, p.department_id);
  const today = new Date().toISOString().slice(0, 10), first0 = dateOf(p.month, 0), last0 = dateOf(p.month, daysIn(p.month) - 1);
  let from = isDate(p.from) && p.from >= first0 && p.from <= last0 ? p.from : first0;
  if (from < today) from = today > last0 ? last0 : today;
  const hours = Math.max(1, Math.min(168, Math.round(Number(p.hours) || 48)));
  const max = p.max_per_person === '' || p.max_per_person == null ? null : Math.max(0, Math.min(31, Math.round(Number(p.max_per_person))));
  const open = (await q(db.from('rework_windows').select('*').eq('department_id', dp.id).eq('month', first0).is('applied_at', null)) as any[]).filter(windowOpen);
  if (open.length) fail(409, 'C\'è già una raccolta aperta per questo mese.');
  const closes = new Date(Date.now() + hours * 3600e3).toISOString();
  const w = await q(db.from('rework_windows').insert({ business_id: me.business_id, department_id: dp.id, month: first0, from_day: from, closes_at: closes, max_per_person: max, reason: String(p.reason || '').slice(0, 200) || null, created_by: me.id }).select().single()) as any;
  const [y, mo] = p.month.split('-').map(Number), label = `${MESI[mo - 1]} ${y}`, labelE = `${MESI_EN[mo - 1]} ${y}`;
  const whenIn = (l: string) => new Date(closes).toLocaleString(l, { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), when = whenIn('it-IT'), whenE = whenIn('en-GB');
  const ms = await q(db.from('members').select('*').eq('department_id', dp.id).eq('active', true)) as Member[];
  for (const m of ms) if (m.id !== me.id) await notify(m, [`Si rifanno i turni di ${label} dal ${fmt(from)}${w.reason ? ` (${w.reason})` : ''}. Entro ${when} segna nel tuo mese i giorni che vuoi tenere: tutto il resto potrà cambiare.`, `The ${labelE} shifts are being redone from ${fmtE(from)}${w.reason ? ` (${w.reason})` : ''}. By ${whenE}, mark in My month the days you want to keep: everything else may change.`], [`Turnario: segna i giorni da tenere entro ${when}`, `Turnario: mark the days to keep by ${whenE}`]);
  await log(me.business_id, `${me.name} ha aperto la raccolta dei giorni da tenere per ${dp.name}, ${label} dal ${fmt(from)}.`);
  return { ok: true, id: w.id };
};
H.set_keep = async (me, p) => {
  needMember(me);
  const w = await openWindow(me, p.window_id);
  if (me.department_id !== w.department_id) fail(403, 'Questa raccolta non è per il tuo team.');
  if (!windowOpen(w)) fail(409, 'La raccolta è chiusa.');
  if (!isDate(p.day) || p.day < w.from_day || monthOf(p.day) !== String(w.month).slice(0, 7)) fail(400, 'Giorno fuori dal periodo da rifare.');
  if (p.keep === false) { await q(db.from('keep_days').delete().eq('window_id', w.id).eq('member_id', me.id).eq('day', p.day)); return { ok: true }; }
  if (w.max_per_person != null) {
    const n = (await q(db.from('keep_days').select('id').eq('window_id', w.id).eq('member_id', me.id)) as any[]).length;
    if (n >= w.max_per_person) fail(409, `Puoi tenere al massimo ${w.max_per_person} giorni.`);
  }
  const a = (await q(db.from('assignments').select('code,skill').eq('member_id', me.id).eq('day', p.day)) as any[])[0];
  await q(db.from('keep_days').upsert({ window_id: w.id, business_id: me.business_id, member_id: me.id, day: p.day, code: a?.code || 'R', skill: a?.skill ?? null }, { onConflict: 'window_id,member_id,day' }));
  return { ok: true };
};
H.close_rework = async (me, p) => {
  const w = await openWindow(me, p.window_id);
  await needTeamEditor(me, w.department_id);
  await q(db.from('rework_windows').update(p.cancel ? { closed_at: new Date().toISOString(), applied_at: new Date().toISOString() } : { closed_at: new Date().toISOString() }).eq('id', w.id));
  return { ok: true };
};
// il responsabile sblocca un giorno che impedisce di coprire i turni: la persona viene avvisata
H.unlock_keep = async (me, p) => {
  needMember(me);
  const k = (await q(db.from('keep_days').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0];
  if (!k) fail(404, 'Blocco non trovato.');
  const m = await q(db.from('members').select('*').eq('id', k.member_id).single()) as Member;
  await needTeamEditor(me, m.department_id);
  await q(db.from('keep_days').delete().eq('id', k.id));
  await notify(m, [`Per coprire tutti i turni ${first(me)} ha dovuto sbloccare il tuo ${fmt(k.day)}${p.reason ? `: ${String(p.reason).slice(0, 150)}` : ''}. Ti avviso quando i nuovi turni sono pronti.`, `To cover every shift, ${first(me)} had to unlock your ${fmtE(k.day)}${p.reason ? `: ${String(p.reason).slice(0, 150)}` : ''}. I'll let you know when the new shifts are ready.`], [`Turnario: sbloccato il tuo ${fmt(k.day)}`, `Turnario: your ${fmtE(k.day)} is unlocked`]);
  await log(me.business_id, `${me.name} ha sbloccato il giorno da tenere di ${m.name} (${fmt(k.day)}).`);
  return { ok: true };
};

/* ---------- Presenze: timbrature importate e anomalie, per la direzione ---------- */
const hm = (t: string | null) => { const m = String(t || '').match(/^(\d{1,2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const attCfg = (rules: any) => ({ tolIn: 5, tolOut: 5, grave: 30, extra: 30, retentionMonths: 2, viewers: [] as string[], askEmployee: true, ...(rules?.attendance || {}), ...{ retentionMonths: Math.min(2, Number(rules?.attendance?.retentionMonths ?? 2) || 2) } });
async function needAttendance(me: Me) {
  needMember(me);
  const biz = await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any;
  const cfg = attCfg(biz.rules);
  if (!(me.role === 'manager' || (cfg.viewers || []).includes(me.id))) fail(403, 'Le presenze le vede solo la direzione.');
  return cfg;
}
H.att_settings = async (me, p) => {
  const cfg = await needAttendance(me);
  if (!p.save) return { settings: cfg };
  needManager(me);
  const n = (v: any, lo: number, hi: number, d: number) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
  const ms = await q(db.from('members').select('id').eq('business_id', me.business_id)) as any[], ok = new Set(ms.map((m: any) => m.id));
  const next = { tolIn: n(p.tolIn, 0, 60, 5), tolOut: n(p.tolOut, 0, 60, 5), grave: n(p.grave, 5, 240, 30), extra: n(p.extra, 5, 480, 30), retentionMonths: n(p.retentionMonths, 1, 2, 2),
    viewers: (Array.isArray(p.viewers) ? p.viewers : []).filter((x: string) => ok.has(x)).slice(0, 10), askEmployee: p.askEmployee !== false, template: p.template ?? cfg.template ?? null };
  const biz = await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any;
  await q(db.from('businesses').update({ rules: { ...biz.rules, attendance: next } }).eq('id', me.business_id));
  return { ok: true, settings: next };
};
// importa: righe { k: candidati ridotti (nome + iniziale del cognome, oppure codice/email), h: impronta del nome, day, times[], dirs[] } già lette nel browser.
// Il nome completo del file non arriva qui e non si salva: per gli abbinamenti a mano si conserva solo l'impronta (h).
H.att_import = async (me, p) => {
  await needAttendance(me);
  const b = me.business_id, norm = (x: any) => String(x || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.’']/g, ' ').replace(/\s+/g, ' ').trim();
  const ms = await q(db.from('members').select('id,name,email').eq('business_id', b)) as any[];
  const isH = (x: any) => /^h:[0-9a-f]{64}$/.test(String(x));
  for (const [alias, id] of Object.entries(p.aliases || {}) as any) if (isH(alias) && ms.some((m: any) => m.id === id)) await q(db.from('punch_aliases').upsert({ business_id: b, alias, member_id: id }));
  const al = await q(db.from('punch_aliases').select('alias,member_id').eq('business_id', b)) as any[];
  const byH = new Map<string, string>(al.filter((x: any) => isH(x.alias)).map((x: any) => [x.alias, x.member_id]));
  const byE = new Map<string, string>(); for (const m of ms) if (m.email) byE.set(norm(m.email), m.id);
  // persone come "Mario", "Mario R." o (vecchi) "Mario Rossi": forme [nome, iniziale]; "Anna Maria" vale sia come nome doppio sia come "Anna M."
  const ppl = ms.map((m: any) => { const t = norm(m.name).split(' ').filter(Boolean), n = t.length, l = t[n - 1] || '';
    const f: [string, string][] = n < 2 ? [[t.join(' '), '']] : l.length === 1 ? [[t.slice(0, -1).join(' '), l]] : [[t.join(' '), ''], [t.slice(0, -1).join(' '), l[0]]];
    return { id: m.id, f }; });
  const one = (c: string) => { const t = norm(c).split(' ').filter(Boolean); if (!t.length) return [] as string[];
    if (byE.has(t.join(' '))) return [byE.get(t.join(' '))!];
    const ini = t.length > 1 && t[t.length - 1].length === 1 ? t[t.length - 1] : '', first = ini ? t.slice(0, -1).join(' ') : t.join(' ');
    const ok = ppl.filter((x) => x.f.some(([fn, fi]) => fn === first && (!ini || !fi || fi === ini)));
    const exact = ini ? ok.filter((x) => x.f.some(([fn, fi]) => fn === first && fi === ini)) : [];
    const pick = exact.length ? exact : ok;
    return pick.length === 1 ? [pick[0].id] : pick.length > 1 ? ['?'] : [];
  };
  // abbinamento fatto sul telefono: arriva solo l'id della persona (nessun nome)
  const who = (r: any) => { if (r.m && ms.some((m: any) => m.id === r.m)) return r.m; if (isH(r.h) && byH.has(r.h)) return byH.get(r.h);
    const ids = new Set<string>(); for (const c of (Array.isArray(r.k) ? r.k : [r.k]).slice(0, 8)) for (const id of one(String(c || '').slice(0, 80))) ids.add(id);
    return ids.size === 1 && !ids.has('?') ? [...ids][0] : null; };
  const rows = (Array.isArray(p.rows) ? p.rows : []).slice(0, 20000), miss = new Map<string, number>(), agg = new Map<string, any>();
  for (const r of rows) {
    const id = who(r); if (!id) { const mk = isH(r.h) ? r.h : ''; if (mk) miss.set(mk, (miss.get(mk) || 0) + 1); continue; }
    if (!isDate(r.day)) continue;
    const k = id + '|' + r.day, a = agg.get(k) || { member_id: id, day: r.day, items: [] as [string, string | null][] };
    (r.times || []).forEach((t: string, i: number) => { if (hm(t) != null) a.items.push([String(t).slice(0, 5).padStart(5, '0'), r.dirs?.[i] || null]); });
    agg.set(k, a);
  }
  if (!agg.size) return { ok: true, imported: 0, unmatched: [...miss.entries()].map(([k, n]) => ({ key: k, rows: n })), members: ms.map((m: any) => ({ id: m.id, name: m.name })) };
  const days = [...agg.values()].map((x) => x.day).sort();
  const imp = await q(db.from('attendance_imports').insert({ business_id: b, filename: String(p.filename || '').slice(0, 120), days: agg.size, people: new Set([...agg.values()].map((x) => x.member_id)).size, date_from: days[0], date_to: days[days.length - 1], created_by: me.id }).select('id').single()) as any;
  const out = [...agg.values()].map((x) => { const it = x.items.sort((a: any, c: any) => a[0].localeCompare(c[0])).filter((v: any, i: number, arr: any[]) => i === 0 || v[0] !== arr[i - 1][0]);
    return { business_id: b, member_id: x.member_id, day: x.day, times: it.map((v: any) => v[0]), dirs: it.some((v: any) => v[1]) ? it.map((v: any) => v[1] || '') : null, import_id: imp.id, updated_at: new Date().toISOString() }; });
  for (let i = 0; i < out.length; i += 500) await q(db.from('punches').upsert(out.slice(i, i + 500)));
  await log(b, `${me.name} ha importato le timbrature (${out.length} giornate, ${days[0]} → ${days[days.length - 1]}).`);
  return { ok: true, imported: out.length, from: days[0], to: days[days.length - 1], unmatched: [...miss.entries()].map(([k, n]) => ({ key: k, rows: n })), members: ms.map((m: any) => ({ id: m.id, name: m.name })) };
};
H.att_imports = async (me) => { await needAttendance(me); return { imports: await q(db.from('attendance_imports').select('*').eq('business_id', me.business_id).order('created_at', { ascending: false }).limit(20)) }; };
// chiude il mese: salva il riepilogo (conteggi, senza orari), lo manda alla direzione e cancella le timbrature del mese
H.att_close_month = async (me, p) => {
  await needAttendance(me); if (me.role !== 'manager') fail(403, 'Il mese lo chiude la direzione.');
  const m0 = /^\d{4}-\d\d$/.test(p.month || '') ? p.month : null; if (!m0) fail(400, 'Mese non valido.');
  const from = `${m0}-01`, to = dateOf(m0, daysIn(m0) - 1); if (to >= todayRome()) fail(400, 'Si può chiudere solo un mese già finito.');
  const R0 = await H.att_report(me, { from, to }) as any; if (R0.closed) fail(409, 'Mese già chiuso.');
  const summary = { from, to, rows: R0.rows, anomalies: (R0.anomalies || []).map((a: any) => ({ day: a.day, name: a.name, kind: a.kind, member_id: a.member_id, detail: '', note: a.note ? { status: a.note.status } : null })), depts: R0.depts, covered: [from] };
  await q(db.from('attendance_reports').upsert({ business_id: me.business_id, month: from, summary, sent_by: me.id }));
  await q(db.from('punches').delete().eq('business_id', me.business_id).gte('day', from).lte('day', to));
  await q(db.from('attendance_notes').delete().eq('business_id', me.business_id).gte('day', from).lte('day', to));
  const cfg = attCfg((await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any).rules);
  const to2 = await q(db.from('members').select('*').eq('business_id', me.business_id).eq('active', true).or(`role.eq.manager${cfg.viewers.length ? ',id.in.(' + cfg.viewers.join(',') + ')' : ''}`)) as Member[];
  for (const x of to2) if (x.id !== me.id) await notify(x, [`Presenze di ${MESI[Number(m0.slice(5)) - 1]}: riepilogo pronto in Presenze. Le timbrature del mese sono state cancellate.`, `${MESI_EN[Number(m0.slice(5)) - 1]} attendance: the summary is ready in Attendance. The month's clock-ins have been deleted.`]);
  await log(me.business_id, `${me.name} ha chiuso le presenze di ${m0}: riepilogo salvato, timbrature cancellate.`);
  return { ok: true, message: 'Mese chiuso: il riepilogo resta, le timbrature sono cancellate.' };
};
H.att_undo_import = async (me, p) => { await needAttendance(me); await q(db.from('punches').delete().eq('business_id', me.business_id).eq('import_id', p.id)); await q(db.from('attendance_imports').delete().eq('id', p.id).eq('business_id', me.business_id)); return { ok: true }; };
// confronto timbrature ↔ turni pianificati
H.att_report = async (me, p) => {
  const cfg = await needAttendance(me);
  if (!isDate(p.from) || !isDate(p.to) || p.to < p.from) fail(400, 'Periodo non valido.');
  // mese chiuso: resta solo il riepilogo inviato alla direzione, le timbrature sono già cancellate
  if (p.from.slice(8) === '01' && p.to === dateOf(p.from.slice(0, 7), daysIn(p.from.slice(0, 7)) - 1)) {
    const rep = (await q(db.from('attendance_reports').select('*').eq('business_id', me.business_id).eq('month', p.from)) as any[])[0];
    if (rep) return { ...rep.summary, closed: { at: rep.created_at }, settings: cfg };
  }
  const b = me.business_id, from = p.from, to = p.to, today = new Date().toISOString().slice(0, 10);
  const [ms, shifts, depts] = await Promise.all([
    q(db.from('members').select('id,name,department_id').eq('business_id', b).eq('active', true)),
    q(db.from('shift_types').select('*').eq('business_id', b)),
    q(db.from('departments').select('id,name').eq('business_id', b)),
  ]) as any[];
  const people = ms.filter((m: any) => m.department_id && (!p.department_id || m.department_id === p.department_id));
  const ids = people.map((m: any) => m.id).concat(['00000000-0000-0000-0000-000000000000']);
  const [asg, pun, lv, notes] = await Promise.all([
    q(db.from('assignments').select('member_id,day,code,custom_start,custom_end,custom_start2,custom_end2,custom_break').in('member_id', ids).gte('day', addDays(from, -1)).lte('day', to)),
    q(db.from('punches').select('member_id,day,times,dirs,updated_at').in('member_id', ids).gte('day', from).lte('day', addDays(to, 1))),
    q(db.from('leaves').select('member_id,kind,date_from,date_to').in('member_id', ids).eq('status', 'approved').is('time_from', null).lte('date_from', to).gte('date_to', from)), // con un permesso di poche ore si timbra lo stesso
    q(db.from('attendance_notes').select('*').in('member_id', ids).gte('day', from).lte('day', to)),
  ]) as any[];
  // giorni coperti dal file: solo lì si cercano le anomalie
  const covered = new Set(pun.map((x: any) => x.day));
  const D0 = Date.parse(from + 'T00:00:00Z') / 864e5, dayN = (d: string) => Date.parse(d + 'T00:00:00Z') / 864e5 - D0;
  // un turno si giudica solo se era già finito quando il file è stato caricato: chi è ancora al lavoro, o deve cominciare, non ha dimenticato niente
  const ult = new Date(pun.reduce((t: number, x: any) => Math.max(t, Date.parse(x.updated_at) || 0), 0) || Date.now()), fino = dayN(romeDate(ult)) * 1440 + Math.round(romeHour(ult) * 60);
  const anomalies: any[] = [], stats = new Map<string, any>();
  for (const m of people) {
    const st = { id: m.id, name: m.name, department_id: m.department_id, planned: 0, checked: 0, onTime: 0, late: 0, lateMin: 0, early: 0, earlyMin: 0, missing: 0, incomplete: 0, unplanned: 0, extraMin: 0 };
    stats.set(m.id, st);
    // timeline assoluta delle timbrature (minuti dall'inizio del periodo)
    const pts: { t: number; dir: string | null; used: boolean; day: string }[] = [];
    for (const x of pun.filter((z: any) => z.member_id === m.id)) (x.times || []).forEach((t: string, i: number) => pts.push({ t: dayN(x.day) * 1440 + hm(t)!, dir: x.dirs?.[i] || null, used: false, day: x.day }));
    pts.sort((a, c) => a.t - c.t);
    const onLeave = (d: string) => lv.find((l: any) => l.member_id === m.id && l.date_from <= d && l.date_to >= d);
    const mine = asg.filter((a: any) => a.member_id === m.id && a.day >= from && a.day <= to).sort((a: any, c: any) => a.day.localeCompare(c.day));
    for (const a of mine) {
      if (a.day > today || !covered.has(a.day)) continue;
      const s = shifts.find((x: any) => x.department_id === m.department_id && x.code === a.code); if (!s) continue;
      // le due parti di un turno spezzato non si rubano le timbrature: ognuna guarda fino a metà della pausa
      const parts = pezzi(s, a).map(([x, y]: number[]) => { const S = dayN(a.day) * 1440 + x, E = dayN(a.day) * 1440 + y; return { ps: fmtHM(S), pe: fmtHM(E), S, E, da: S - 180, al: E + 300 }; });
      parts.forEach((x, i) => { const y = parts[i + 1]; if (y && x.al > y.da) x.al = y.da = (x.E + y.S) / 2; });
      const near = (x: any) => pts.filter((y) => !y.used && y.t >= x.da && y.t <= x.al), done = parts.filter((x) => x.E <= fino);
      parts.filter((x) => x.E > fino).forEach((x) => near(x).forEach((y) => (y.used = true)));
      if (!done.length) continue;
      st.planned++;
      if (onLeave(a.day)) continue;
      st.checked++;
      let dayOk = true;
      for (const part of done) {
        const { ps, pe, S, E } = part, win = near(part);
        const ins = win.filter((x) => x.dir !== 'U' && x.t <= (S + E) / 2), outs = win.filter((x) => x.dir !== 'E' && x.t >= (S + E) / 2);
        const inP = ins[0], outP = outs[outs.length - 1];
        win.forEach((x) => (x.used = true));
        const base = { member_id: m.id, name: m.name, department_id: m.department_id, day: a.day, shift: `${s.name} ${ps}–${pe}` };
        if (!inP && !outP) { anomalies.push({ ...base, kind: 'missing', detail: 'Nessuna timbratura' }); st.missing++; dayOk = false; continue; }
        if (!inP || !outP) { anomalies.push({ ...base, kind: 'incomplete', detail: inP ? `Entrata ${fmtHM(inP.t)}, uscita mancante` : `Uscita ${fmtHM(outP!.t)}, entrata mancante` }); st.incomplete++; dayOk = false; }
        if (inP && inP.t - S > cfg.tolIn) { const mn = inP.t - S; anomalies.push({ ...base, kind: 'late', minutes: mn, grave: mn >= cfg.grave, detail: `Entrata ${fmtHM(inP.t)} (+${mn}′)` }); st.late++; st.lateMin += mn; dayOk = false; }
        if (outP && E - outP.t > cfg.tolOut) { const mn = E - outP.t; anomalies.push({ ...base, kind: 'early', minutes: mn, grave: mn >= cfg.grave, detail: `Uscita ${fmtHM(outP.t)} (−${mn}′)` }); st.early++; st.earlyMin += mn; dayOk = false; }
        if (outP && outP.t - E >= cfg.extra) st.extraMin += outP.t - E;
      }
      if (dayOk) st.onTime++;
    }
    // timbrature non legate a nessun turno: lavoro non previsto (o turno cambiato senza aggiornare Turnario)
    const loose = new Map<string, number[]>();
    pts.filter((x) => !x.used && x.day >= from && x.day <= to).forEach((x) => { const arr = loose.get(x.day) || []; arr.push(x.t); loose.set(x.day, arr); });
    for (const [d, ts] of loose) { anomalies.push({ member_id: m.id, name: m.name, department_id: m.department_id, day: d, kind: 'unplanned', detail: `Timbrature ${ts.map(fmtHM).join(', ')} in un giorno senza turno` }); st.unplanned++; }
  }
  // stato delle anomalie (giustificata, chiesta, risposta)
  for (const x of anomalies) { const n = notes.find((z: any) => z.member_id === x.member_id && z.day === x.day && z.kind === x.kind); if (n) x.note = { id: n.id, status: n.status, note: n.note, answer: n.answer }; }
  const rows = [...stats.values()].map((r) => ({ ...r, open: anomalies.filter((x) => x.member_id === r.id && (!x.note || x.note.status === 'asked' || x.note.status === 'answered')).length,
    punctuality: r.checked ? Math.round((r.onTime / r.checked) * 100) : null }));
  return { from, to, covered: [...covered].filter((d) => d >= from && d <= to).sort(), settings: cfg, rows, anomalies: anomalies.sort((a, c) => c.day.localeCompare(a.day) || a.name.localeCompare(c.name)), depts };
};
function fmtHM(t: number) { const x = ((t % 1440) + 1440) % 1440; return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; }
const AK: Record<string, string> = { late: 'ritardo', early: 'uscita anticipata', missing: 'timbratura mancante', unplanned: 'timbratura in un giorno senza turno', incomplete: 'timbratura incompleta' };
const AKE: Record<string, string> = { late: 'late arrival', early: 'early departure', missing: 'missing clock-in', unplanned: 'clock-in on a day without a shift', incomplete: 'incomplete clock-in' };
H.att_note = async (me, p) => {
  const cfg = await needAttendance(me);
  if (!isDate(p.day) || !AK[p.kind]) fail(400, 'Dati non validi.');
  const m = await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member;
  const note = String(p.note || '').trim().slice(0, 500) || null;
  if (p.op === 'reopen') { await q(db.from('attendance_notes').delete().eq('member_id', m.id).eq('day', p.day).eq('kind', p.kind)); return { ok: true }; }
  const status = p.op === 'ask' ? 'asked' : p.op === 'close' ? 'closed' : 'justified';
  if (status === 'asked' && !cfg.askEmployee) fail(400, 'Le richieste di spiegazione sono disattivate.');
  await q(db.from('attendance_notes').upsert({ business_id: me.business_id, member_id: m.id, day: p.day, kind: p.kind, status, note, created_by: me.id }, { onConflict: 'member_id,day,kind' }));
  if (status === 'asked') await notify(m, [`La direzione ti chiede una spiegazione: ${AK[p.kind]} del ${fmt(p.day)}.${note ? ` "${note}"` : ''} Rispondi da Il mio mese.`, `Management asks you for an explanation: ${AKE[p.kind]} on ${fmtE(p.day)}.${note ? ` "${note}"` : ''} Reply from My month.`], [`Turnario: richiesta di spiegazione (${fmt(p.day)})`, `Turnario: explanation requested (${fmtE(p.day)})`]);
  return { ok: true };
};
// la persona vede solo le domande rivolte a lei
H.att_my = async (me) => {
  needMember(me);
  return { items: await q(db.from('attendance_notes').select('id,day,kind,status,note,answer').eq('member_id', me.id).in('status', ['asked', 'answered']).order('day', { ascending: false }).limit(20)) };
};
H.att_answer = async (me, p) => {
  needMember(me);
  const n = (await q(db.from('attendance_notes').select('*').eq('id', p.id).eq('member_id', me.id)) as any[])[0];
  if (!n || !['asked', 'answered'].includes(n.status)) fail(404, 'Richiesta non trovata.');
  const answer = String(p.answer || '').trim().slice(0, 500); if (!answer) fail(400, 'Scrivi la risposta.');
  await q(db.from('attendance_notes').update({ status: 'answered', answer, answered_at: new Date().toISOString() }).eq('id', n.id));
  const biz = await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any, cfg = attCfg(biz.rules);
  const ds = await q(db.from('members').select('*').eq('business_id', me.business_id).eq('active', true)) as Member[];
  for (const d of ds.filter((x: any) => x.role === 'manager' || cfg.viewers.includes(x.id))) await notify(d, [`${me.name} ha risposto sulla ${AK[n.kind]} del ${fmt(n.day)}: "${answer.slice(0, 120)}"`, `${me.name} replied about the ${AKE[n.kind]} on ${fmtE(n.day)}: "${answer.slice(0, 120)}"`]);
  return { ok: true };
};

/* ---------- Report della direzione: le 20 voci del mese ---------- */
const DR_FIELDS = ['Giorni lavorati per team', 'Costo del personale stimato', 'Personale per camera occupata', 'Giorni sopra o sotto organico', 'Turni scoperti e chi li ha coperti', 'Ferie non godute per team', 'Ferie estive', 'Malattie del mese', 'Permessi ROL', 'Notti, weekend e festivi per persona', 'Weekend liberi e riposi garantiti', 'Sesti giorni e giorni isolati', 'Scambi e coperture', 'Richieste rifiutate o scadute', 'Presa visione dei turni', 'Modifiche dopo la pubblicazione', 'Puntualità dei responsabili nel pubblicare', 'Qualità dei piani', 'Eventi e stagioni: previsto contro effettivo', 'Copertura dei responsabili', 'Abitudini sulle richieste (6 mesi)'];
// abitudini sulle richieste, persona per persona (ultimi N mesi). Solo numeri: mai il motivo di un'assenza.
// Base: organizzazione dei turni (legittimo interesse/contratto), dati minimi, visibili solo alla direzione e alla persona stessa.
// legge tutte le righe (il database ne dà al massimo 1000 per volta)
async function qAll(mk: () => any): Promise<any[]> {
  const out: any[] = [];
  for (let i = 0; ; i += 1000) { const part = await q(mk().range(i, i + 999)) as any[]; out.push(...part); if (part.length < 1000) break; }
  return out;
}
async function habitsFor(b: string, months = 6, only?: string) {
  months = Math.min(12, Math.max(1, months)); // conservazione: mai oltre 12 mesi
  const since = new Date(Date.now() - months * 30.5 * 864e5).toISOString().slice(0, 10);
  const own = (x: any, col = 'member_id') => only ? x.eq(col, only) : x;
  const [members, reqs, rds, offs, lvs, av, pubs] = await Promise.all([
    q(db.from('members').select('id,name,department_id,active').eq('business_id', b).eq('active', true)),
    qAll(() => own(db.from('requests').select('id,member_id,kind,date_from,created_at').eq('business_id', b).gte('created_at', since)).order('id')),
    qAll(() => own(db.from('request_days').select('id,request_id,member_id,status').eq('business_id', b).gte('created_at', since)).order('id')),
    qAll(() => own(db.from('offers').select('id,to_member,from_member,status,created_at').eq('business_id', b).gte('created_at', since), 'to_member').order('id')),
    qAll(() => own(db.from('leaves').select('id,member_id,kind,days,hours,status,date_from,date_to,created_at').eq('business_id', b).gte('date_from', since)).order('id')),
    qAll(() => own(db.from('availability').select('member_id,kind,late,ask_answer,day').eq('business_id', b).gte('day', since)).order('day').order('member_id')),
    qAll(() => db.from('publications').select('department_id,month,published_at').eq('business_id', b).order('month').order('department_id')),
  ]) as any[];
  return { months, since, rows: habitsRows({ members, reqs: reqs.map((r: any) => (isSickReq(r, lvs) ? { ...r, kind: 'malattia' } : r)), rds, offs, lvs, av, pubs, only: only || null }) };
}
H.people_habits = async (me, p) => {
  await needDirection(me);
  const r = await habitsFor(me.business_id, Math.min(12, Math.max(1, Number(p.months) || 6)));
  return { ...r, privacy: 'Solo numeri, mai il motivo di un\'assenza. Li vede solo la direzione; ognuno vede i propri. Dati degli ultimi 12 mesi al massimo.' };
};
H.my_habits = async (me) => { needMember(me); const r = await habitsFor(me.business_id, 6, me.id); const x = r.rows[0] || null; if (x) delete (x as any).flags; return { months: 6, me: x }; };
async function needDirection(me: Me) {
  needMember(me);
  const biz = await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any;
  const v = [...(biz.rules?.directorReport?.viewers || []), ...(biz.rules?.attendance?.viewers || [])];
  if (!(me.role === 'manager' || v.includes(me.id))) fail(403, 'Il report è riservato alla direzione.');
  return biz.rules || {};
}
// un solo costo orario di base per Report direzione e Costi (chi ha un costo nel contratto usa il suo)
const baseHourly = (r: any) => Math.max(0, Number(r?.hourlyCost ?? r?.directorReport?.hourlyCost ?? 0) || 0);
H.director_settings = async (me, p) => {
  const rules = await needDirection(me); needManager(me);
  const cur = rules.directorReport || {};
  const ms = await q(db.from('members').select('id').eq('business_id', me.business_id)) as any[], ok = new Set(ms.map((m: any) => m.id));
  const next = { ...cur, fields: (Array.isArray(p.fields) ? p.fields : cur.fields || []).filter((x: string) => DR_FIELDS.includes(x)), notify: p.notify ?? cur.notify ?? true,
    hourlyCost: Math.max(0, Math.min(500, Number(p.hourlyCost ?? baseHourly(rules)) || 0)), viewers: (Array.isArray(p.viewers) ? p.viewers : cur.viewers || []).filter((x: string) => ok.has(x)).slice(0, 10) };
  const biz = await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any;
  await q(db.from('businesses').update({ rules: { ...biz.rules, directorReport: next, hourlyCost: next.hourlyCost } }).eq('id', me.business_id));
  return { ok: true, settings: next };
};
H.director_report = async (me, p) => {
  const rules = await needDirection(me);
  if (!isMonth(p.month)) fail(400, 'Mese non valido.');
  const b = me.business_id, month = p.month, n = daysIn(month), from = dateOf(month, 0), to = dateOf(month, n - 1);
  const [y, mo] = month.split('-').map(Number), prevM = `${mo === 1 ? y - 1 : y}-${pad(mo === 1 ? 12 : mo - 1)}`, lastY = `${y - 1}-${pad(mo)}`;
  const dow = (d: number) => new Date(Date.UTC(y, mo - 1, d + 1)).getUTCDay();
  const today = new Date().toISOString().slice(0, 10);
  const [depts, ms, shifts, needsRows, asg, asgPrev, asgLY, evRows, occRows, seasons, lv, rds, reqs, cl, pubs, snaps, acks] = await Promise.all([
    q(db.from('departments').select('*').eq('business_id', b).order('position')),
    q(db.from('members').select('*').eq('business_id', b).eq('active', true)),
    q(db.from('shift_types').select('*').eq('business_id', b)),
    q(db.from('shift_needs').select('*').eq('business_id', b)),
    q(db.from('assignments').select('member_id,day,code,custom_start,custom_end,custom_start2,custom_end2,custom_break').eq('business_id', b).gte('day', from).lte('day', to)),
    q(db.from('assignments').select('member_id').eq('business_id', b).gte('day', `${prevM}-01`).lte('day', dateOf(prevM, daysIn(prevM) - 1))),
    q(db.from('assignments').select('member_id').eq('business_id', b).gte('day', `${lastY}-01`).lte('day', dateOf(lastY, daysIn(lastY) - 1))),
    q(db.from('events').select('*').eq('business_id', b).lte('date_from', to).gte('date_to', from)),
    q(db.from('occupancy').select('day,rooms').eq('business_id', b).gte('day', from).lte('day', to)),
    q(db.from('seasons').select('*').eq('business_id', b)),
    q(db.from('leaves').select('*').eq('business_id', b).eq('status', 'approved').lte('date_from', `${y}-12-31`).gte('date_to', addDays(from, -95))),
    q(db.from('request_days').select('id,member_id,day,status,covered_by').eq('business_id', b).gte('day', from).lte('day', to)),
    q(db.from('requests').select('id,member_id,kind,created_at').eq('business_id', b).gte('created_at', from)),
    q(db.from('change_log').select('member_id,actor,source,batch,day,created_at').eq('business_id', b).gte('day', from).lte('day', to)),
    q(db.from('publications').select('department_id,published_at').eq('business_id', b).eq('month', from)),
    q(db.from('schedule_snapshots').select('id,department_id,version,created_at').eq('business_id', b).eq('month', from).order('version', { ascending: false })),
    q(db.from('acknowledgements').select('member_id,snapshot_id').eq('business_id', b)),
  ]) as any[];
  const byId = new Map(ms.map((m: any) => [m.id, m])), nm = (id: string) => (byId.get(id) as any)?.name || '—';
  const teamOf = (id: string) => (byId.get(id) as any)?.department_id;
  const dur = (s: any, a?: any) => { const t = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5)); const one = (x: string, z: string) => { let d = t(z) - t(x); if (d <= 0) d += 1440; return d; };
    return netMinutes(s, a) / 60; };
  const shOf = (dep: string, code: string) => shifts.find((x: any) => x.department_id === dep && x.code === code);
  const seq: Record<string, string[]> = {};
  ms.forEach((m: any) => (seq[m.id] = Array(n).fill('R')));
  asg.forEach((a: any) => { if (seq[a.member_id]) seq[a.member_id][idxOf(a.day)] = a.code; });
  const S: any = {}, total = rules.totalRooms || 0, occ = new Map(occRows.map((r: any) => [r.day, r.rooms]));
  const teamRows = depts.map((d: any) => ({ id: d.id, name: d.name }));
  // 0. giorni lavorati per team
  const cnt = (rows: any[], dep: string) => rows.filter((a: any) => teamOf(a.member_id) === dep).length;
  S.worked = teamRows.map((d: any) => ({ team: d.name, days: cnt(asg, d.id), prev: cnt(asgPrev, d.id), lastYear: cnt(asgLY, d.id) }));
  // 1. costo stimato (ore dei turni × costo orario)
  const cost = baseHourly(rules), ctCost = new Map(((await q(db.from('contracts').select('member_id,hourly_cost').eq('business_id', me.business_id))) as any[]).filter((c: any) => c.hourly_cost != null).map((c: any) => [c.member_id, Number(c.hourly_cost)]));
  S.cost = { hourly: cost, teams: teamRows.map((d: any) => { let c = 0; const h = asg.filter((a: any) => teamOf(a.member_id) === d.id).reduce((t: number, a: any) => { const s = shOf(d.id, a.code), hh = s ? dur(s, a) : 0; c += hh * (ctCost.get(a.member_id) ?? cost); return t + hh; }, 0); return { team: d.name, hours: Math.round(h), cost: Math.round(c) }; }) };
  S.cost.total = S.cost.teams.reduce((t: number, x: any) => t + x.cost, 0);
  // 2. personale per camera occupata
  const perDay = [...Array(n).keys()].map((d) => ({ day: dateOf(month, d), staff: asg.filter((a: any) => idxOf(a.day) === d).length, rooms: occ.get(dateOf(month, d)) as number | undefined }));
  const withOcc = perDay.filter((x) => x.rooms);
  S.perRoom = { hasOcc: withOcc.length > 0, totalRooms: total, avg: withOcc.length ? Math.round((withOcc.reduce((t, x) => t + x.staff / (x.rooms || 1), 0) / withOcc.length) * 100) / 100 : null,
    peaks: withOcc.sort((a, c) => c.staff / (c.rooms || 1) - a.staff / (a.rooms || 1)).slice(0, 3).map((x) => ({ day: x.day, staff: x.staff, rooms: x.rooms })) };
  // 3, 4, 18. organico: necessario contro assegnato, giorno per giorno. Il turno di chi è malato, finché nessuno lo prende, è un posto scoperto: l'organico previsto non cambia
  const malato = (id: string, day: string) => lv.some((l: any) => l.kind === 'malattia' && l.member_id === id && l.date_from <= day && l.date_to >= day);
  const seasonOn = (day: string) => { const md = day.slice(5); return seasons.filter((x: any) => x.from_md <= x.to_md ? md >= x.from_md && md <= x.to_md : md >= x.from_md || md <= x.to_md); };
  let under = 0, over = 0, uncovered = 0; const underDays: any[] = [], evStats: any[] = [];
  const holM = new Set(holidaysOfMonth(month, rules?.patron)), pkAll = await q(db.from('dept_peaks').select('*').eq('business_id', b)) as any[];
  for (const d of depts) {
    const sh = shifts.filter((x: any) => x.department_id === d.id); if (!sh.length) continue;
    const needs = needsRows.filter((x: any) => sh.some((s: any) => s.id === x.shift_type_id)).map((x: any) => ({ ...x, shift_code: sh.find((s: any) => s.id === x.shift_type_id).code }));
    for (let i = 0; i < n; i++) {
      const day = dateOf(month, i);
      const ev = evRows.filter((e: any) => e.date_from <= day && e.date_to >= day);
      const adj = ev.flatMap((e: any) => (e.adjustments || []).filter((a: any) => a.department_id === d.id))
        .concat(seasonOn(day).flatMap((x: any) => x.closed ? sh.map((s: any) => ({ shift_code: s.code, delta: -99 })) : (x.adjustments || []).filter((a: any) => a.department_id === d.id)));
      const spc = holM.has(i) ? 7 : holM.has(i + 1) ? 8 : null, slots = applyAdjust(peakAdjust(sh, slotsFor(sh, needs, dow(i), spc), pkAll.filter((x: any) => x.department_id === d.id), dow(i), spc), adj);
      let need = 0, have = 0;
      for (const s of sh) { const nd = slots.filter((x: any) => x.code === s.code).reduce((t: number, x: any) => t + x.need, 0), on = asg.filter((a: any) => a.day === day && a.code === s.code && teamOf(a.member_id) === d.id), here = on.filter((a: any) => !malato(a.member_id, day)).length; need += nd; have += on.length; if (here < nd) uncovered += nd - here; }
      if (have < need) { under++; underDays.push({ day, team: d.name, missing: need - have }); } else if (have > need) over++;
      if (ev.length) evStats.push({ day, team: d.name, event: ev.map((e: any) => e.name).join(', '), need, have });
    }
  }
  S.staffing = { under, over, days: underDays.slice(0, 10) };
  const covers: Record<string, number> = {};
  rds.filter((r: any) => r.status === 'approved' && r.covered_by).forEach((r: any) => (covers[r.covered_by] = (covers[r.covered_by] || 0) + 1));
  S.uncovered = { slots: uncovered, coveredByColleagues: Object.entries(covers).sort((a, c) => c[1] - a[1]).slice(0, 5).map(([id, k]) => ({ name: nm(id), count: k })) };
  S.events = evStats.slice(0, 15);
  // 5, 6, 8. ferie e permessi (dal riepilogo ferie dell'anno)
  const ov = await H.leaves_overview(me, { year: y }) as any;
  const pp = (ov.people || []).filter((x: any) => x.department_id);
  S.leaveLeft = { teams: teamRows.map((d: any) => { const xs = pp.filter((x: any) => x.department_id === d.id); return { team: d.name, left: Math.round(xs.reduce((t: number, x: any) => t + Number(x.left || 0), 0) * 10) / 10 }; }),
    top: pp.sort((a: any, c: any) => Number(c.leftYearEnd) - Number(a.leftYearEnd)).slice(0, 5).map((x: any) => ({ name: x.name, left: x.left, yearEnd: x.leftYearEnd })) };
  const summer = lv.filter((l: any) => l.kind === 'ferie' && l.date_from >= `${y}-06-01` && l.date_from <= `${y}-09-30`);
  const pend = await q(db.from('leaves').select('id,date_from').eq('business_id', b).eq('status', 'pending').eq('kind', 'ferie').gte('date_from', `${y}-06-01`).lte('date_from', `${y}-09-30`)) as any[];
  S.summer = { approved: summer.length, days: summer.reduce((t: number, l: any) => t + Number(l.days || 0), 0), pending: pend.length };
  S.rol = { teams: teamRows.map((d: any) => { const xs = pp.filter((x: any) => x.department_id === d.id); return { team: d.name, left: Math.round(xs.reduce((t: number, x: any) => t + Number(x.rolLeft || 0), 0)) }; }),
    usedMonth: Math.round(lv.filter((l: any) => l.kind === 'permesso' && l.date_from <= to && l.date_to >= from).reduce((t: number, l: any) => t + (l.hours != null ? Number(l.hours) : Number(l.days) * 8), 0) * 10) / 10 };
  // 7. malattie (solo giorni)
  const sickIn = (a: string, z: string) => lv.filter((l: any) => l.kind === 'malattia' && l.date_from <= z && l.date_to >= a).reduce((t: number, l: any) => { const s1 = l.date_from < a ? a : l.date_from, e1 = l.date_to > z ? z : l.date_to; return t + (Date.parse(e1) - Date.parse(s1)) / 864e5 + 1; }, 0);
  S.sick = { days: sickIn(from, to), people: new Set(lv.filter((l: any) => l.kind === 'malattia' && l.date_from <= to && l.date_to >= from).map((l: any) => l.member_id)).size, prev: sickIn(`${prevM}-01`, dateOf(prevM, daysIn(prevM) - 1)) };
  // 9. equità 12 mesi
  const hist = await historyFor(b, month, ms.filter((m: any) => m.department_id), shifts);
  const hs = Object.entries(hist).map(([id, h]: any) => ({ name: nm(id), team: depts.find((d: any) => d.id === teamOf(id))?.name, ...h }));
  const avg = (k: string) => hs.reduce((t, x: any) => t + x[k], 0) / (hs.length || 1);
  S.fairness = { avg: { nights: Math.round(avg('nights')), weekends: Math.round(avg('weekends')), holidays: Math.round(avg('holidays') * 10) / 10 },
    above: hs.filter((x: any) => x.nights > avg('nights') * 1.4 + 2 || x.weekends > avg('weekends') * 1.3 + 2).slice(0, 6) };
  // 10, 11. comodità
  const comfort = ms.filter((m: any) => m.department_id && seq[m.id].some((c) => c !== 'R')).map((m: any) => {
    const sq = seq[m.id], st = comfortStats(sq, dow); let six = 0, run = 0; sq.forEach((c) => { run = c === 'R' ? 0 : run + 1; if (run >= 6) six++; });
    return { name: m.name, freeWeekends: st.freeWeekends, maxRest: st.maxRest, isolated: st.isolated, six, weekendsTot: weekendsOf(n, dow).length };
  });
  S.comfort = { noWeekend: comfort.filter((x: any) => x.freeWeekends < 1 && x.weekendsTot > 0).map((x: any) => x.name), noBlock: comfort.filter((x: any) => x.maxRest < 3).map((x: any) => x.name) };
  S.sixIso = { six: comfort.reduce((t: number, x: any) => t + x.six, 0), isolated: comfort.reduce((t: number, x: any) => t + x.isolated, 0), who: comfort.filter((x: any) => x.six || x.isolated > 1).map((x: any) => ({ name: x.name, six: x.six, isolated: x.isolated })).slice(0, 8) };
  // 12, 13. scambi, coperture, richieste
  const sw = new Map<string, any>(); cl.filter((c: any) => ['scambio', 'copertura'].includes(c.source)).forEach((c: any) => sw.set(c.batch, c));
  const helpers: Record<string, number> = {}; [...sw.values()].forEach((c: any) => { if (c.actor) helpers[c.actor] = (helpers[c.actor] || 0) + 1; });
  const askers: Record<string, number> = {}; reqs.filter((r: any) => r.created_at.slice(0, 7) === month).forEach((r: any) => (askers[r.member_id] = (askers[r.member_id] || 0) + 1));
  S.swaps = { total: sw.size, helpers: Object.entries(helpers).sort((a, c) => c[1] - a[1]).slice(0, 5).map(([id, k]) => ({ name: nm(id), count: k })), askers: Object.entries(askers).sort((a, c) => c[1] - a[1]).slice(0, 5).map(([id, k]) => ({ name: nm(id), count: k })) };
  S.refused = { failed: rds.filter((r: any) => r.status === 'failed').length, rejected: rds.filter((r: any) => r.status === 'rejected').length, approved: rds.filter((r: any) => r.status === 'approved').length };
  // 14, 15, 16. pubblicazione, presa visione, modifiche dopo
  S.ack = teamRows.map((d: any) => { const sn = snaps.find((x: any) => x.department_id === d.id); const team = ms.filter((m: any) => m.department_id === d.id);
    return { team: d.name, version: sn?.version || null, seen: sn ? team.filter((m: any) => acks.some((a: any) => a.member_id === m.id && a.snapshot_id === sn.id)).length : 0, total: team.length,
      missing: sn ? team.filter((m: any) => !acks.some((a: any) => a.member_id === m.id && a.snapshot_id === sn.id)).map((m: any) => m.name).slice(0, 6) : [] }; });
  S.changes = teamRows.map((d: any) => { const pb = pubs.find((x: any) => x.department_id === d.id); const after = pb ? cl.filter((c: any) => teamOf(c.member_id) === d.id && c.created_at > pb.published_at) : [];
    const by: Record<string, number> = {}; after.forEach((c: any) => { const k = c.source === 'manuale' ? nm(c.actor) : c.source; by[k] = (by[k] || 0) + 1; });
    return { team: d.name, published: !!pb, cells: after.length, by }; });
  S.punctual = teamRows.map((d: any) => { const pb = pubs.find((x: any) => x.department_id === d.id); return { team: d.name, scheduler: nm(depts.find((x: any) => x.id === d.id)?.scheduler_id), publishedAt: pb?.published_at || null,
    daysBefore: pb ? Math.round((Date.parse(from) - Date.parse(pb.published_at)) / 864e5) : null }; });
  // 17. qualità per team (stessa formula delle versioni del piano)
  S.quality = teamRows.map((d: any) => { const team = comfort.filter((x: any) => ms.find((m: any) => m.name === x.name)?.department_id === d.id);
    const und = underDays.filter((x: any) => x.team === d.name).reduce((t: number, x: any) => t + x.missing, 0);
    const nights = ms.filter((m: any) => m.department_id === d.id).map((m: any) => seq[m.id].filter((c) => { const s = shOf(d.id, c); return s && Number(s.end_time.slice(0, 2)) * 60 + Number(s.end_time.slice(3)) <= Number(s.start_time.slice(0, 2)) * 60 + Number(s.start_time.slice(3)); }).length);
    const spread = nights.length ? Math.max(...nights) - Math.min(...nights) : 0;
    let qv = 100; const why: string[] = [];
    const pen = (x: number, k: number, t: string) => { if (x > 0) { qv -= x * k; why.push(t); } };
    pen(und, 12, `${und} turni scoperti`); pen(team.filter((x: any) => x.freeWeekends < 1).length, 5, 'persone senza weekend libero'); pen(team.reduce((t: number, x: any) => t + x.isolated, 0), 1.5, 'giorni isolati');
    pen(team.reduce((t: number, x: any) => t + x.six, 0), 2, 'sesti giorni di fila'); pen(Math.max(0, spread - 3), 2, 'notti poco equilibrate');
    return { team: d.name, score: Math.max(0, Math.round(qv)), why: why.slice(0, 3) }; });
  // 19. copertura dei responsabili
  const leaders = new Set<string>(); depts.forEach((d: any) => [d.scheduler_id, d.deputy_id].forEach((x: any) => x && leaders.add(x))); ms.filter((m: any) => m.role === 'manager').forEach((m: any) => leaders.add(m.id));
  const noLeader: string[] = []; for (let i = 0; i < n; i++) if (![...leaders].some((id) => seq[id] && seq[id][i] !== 'R')) noLeader.push(dateOf(month, i));
  const wk = weekendsOf(n, dow);
  S.leaders = { noLeaderDays: noLeader, weekends: [...leaders].filter((id) => seq[id]).map((id) => ({ name: nm(id), weekends: wk.filter(([a, c]) => seq[id][a] !== 'R' || seq[id][c] !== 'R').length })) };
  // 20. abitudini sulle richieste (6 mesi): solo chi ha segnali, senza malattie tra i segnali
  try { const hb = await habitsFor(b, 6); S.habits = { flagged: hb.rows.filter((x: any) => x.flags.length).map((x: any) => ({ name: x.name, flags: x.flags, afterPub: x.afterPub, helpRate: x.helpRate, requests: x.requests })).slice(0, 8), people: hb.rows.length }; } catch (_) { S.habits = { flagged: [], people: 0 }; }
  return { month, generatedAt: new Date().toISOString(), settings: { ...(rules.directorReport || { fields: DR_FIELDS.slice(0, 8), notify: true }), hourlyCost: baseHourly(rules) }, allFields: DR_FIELDS, data: S, generated: asg.length > 0, future: from > today };
};

/* ---------- Sicurezza e qualità ---------- */
const CODE_AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => { const r = crypto.getRandomValues(new Uint8Array(12)); const c = [...r].map((x) => CODE_AB[x % CODE_AB.length]).join(''); return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`; };
const normCode = (c: string) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
async function sha256(t: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
// direzione = direttore e vice (chi firma il contratto): ruolo di direzione o mansione con "diret"/"direzione"
const isDirezione = (m: any) => !!m && (m.role === 'manager' || /diret|direzione/i.test(String(m.job || '')));
H.bug_report = async (me, p) => {
  const text = String(p.text || '').trim().slice(0, 3000); if (text.length < 5) fail(400, 'Scrivi cosa è successo.');
  const reopen = p.reason === 'riapri_turni', priority = reopen || isDirezione(me);
  const br = await q(db.from('bug_reports').insert({ business_id: me?.business_id || null, member_id: me?.id || null, user_id: me?.user_id || null, page: String(p.page || '').slice(0, 80), role: String(p.role || '').slice(0, 40),
    text, ua: String(p.ua || '').slice(0, 300), app_version: String(p.version || '').slice(0, 20), priority, reason: reopen ? 'riapri_turni' : null }).select('id').single()) as any;
  try { await devAlarm(priority ? '⭐ Segnalazione di rilievo' : 'Segnalazione di una persona', `${me?.name ? me.name + ' · ' : ''}${p.page ? 'Pagina ' + String(p.page).slice(0, 40) + ': ' : ''}${text.slice(0, 200)}`, priority, 'alarm', br?.id || null); } catch (_) { /* non blocca */ }
  return { ok: true, id: br?.id || null, priority, message: priority
    ? 'Grazie! Il nostro team ha preso in visione la tua segnalazione con priorità: la sistemiamo al più presto.'
    : 'Grazie! Il nostro team ha preso in visione la segnalazione: la correggeremo al più presto.' };
};
// le mie segnalazioni (per vedere lo stato e votare quelle risolte)
H.my_bugs = async (me) => {
  const rows = await q(db.from('bug_reports').select('id,text,status,dev_note,created_at,rating,kind,fixed_at,confirmed,reopened').eq('member_id', me.id).order('created_at', { ascending: false }).limit(30)) as any[];
  return { items: rows.filter((r: any) => !['auto', 'test'].includes(r.kind || 'user')).map((r: any) => ({ ...r, text: String(r.text || '').slice(0, 300) })) };
};
// "È tutto a posto?": sì chiude il ticket (poi si può votare), no lo riapre con priorità
H.bug_confirm = async (me, p) => {
  const b = await q(db.from('bug_reports').select('id,status,text,reopened,dev_note').eq('id', p.id).eq('member_id', me.id).maybeSingle()) as any;
  if (!b || b.status !== 'fixed') fail(404, 'Segnalazione non trovata o non ancora corretta.');
  if (p.ok) { await q(db.from('bug_reports').update({ confirmed: true, confirmed_at: new Date().toISOString() }).eq('id', b.id)); return { ok: true, closed: true }; }
  const note = String(p.note || '').trim().slice(0, 1000);
  await q(db.from('bug_reports').update({ status: 'new', confirmed: false, confirmed_at: new Date().toISOString(), priority: true, reopened: (b.reopened || 0) + 1,
    text: (b.text + `\n\n— Riaperta (${(b.reopened || 0) + 1}ª volta): il problema si ripete.${note ? ' ' + note : ''}`).slice(0, 4000), dev_note: ('Riaperta da chi l\'ha segnalata. ' + (b.dev_note || '')).slice(0, 300) }).eq('id', b.id));
  try { await devAlarm('⭐ Segnalazione riaperta: il problema si ripete', `${me.name ? me.name + ' · ' : ''}${String(b.text).slice(0, 160)}${note ? ' — ' + note.slice(0, 120) : ''}`, true, 'alarm', b.id); } catch (_) { /* no */ }
  return { ok: true, closed: false, message: 'Grazie: la segnalazione resta aperta e il team la riprende con priorità.' };
};
H.bug_rate = async (me, p) => {
  const n = Math.round(Number(p.rating)); if (!(n >= 1 && n <= 10)) fail(400, 'Scegli un voto da 1 a 10.');
  const r = await q(db.from('bug_reports').update({ rating: n, rating_note: String(p.note || '').trim().slice(0, 500) || null, rated_at: new Date().toISOString() })
    .eq('id', p.id).eq('member_id', me.id).eq('status', 'fixed').eq('confirmed', true).select('id')) as any[];
  if (!r.length) fail(404, 'Prima conferma che il problema è risolto.');
  return { ok: true };
};
// "Aiutaci a migliorarci": una funzione che vorresti
H.idea = async (me, p) => {
  const text = String(p.text || '').trim().slice(0, 2000); if (text.length < 5) fail(400, 'Scrivi quale funzione vorresti.');
  await q(db.from('bug_reports').insert({ business_id: me.business_id, member_id: me.id, user_id: me.user_id, page: 'idea', role: String(p.role || '').slice(0, 30), text, kind: 'idea', status: 'new', app_version: String(p.version || '').slice(0, 20) }));
  try { await devAlarm('💡 Idea per una nuova funzione', text.slice(0, 200), false); } catch (_) { /* no */ }
  return { ok: true, message: 'Grazie! Il team legge tutte le idee: le più richieste entrano nelle prossime versioni.' };
};
// Sentinella: errori dell'app registrati in automatico (raggruppati se si ripetono)
// niente dati personali nei messaggi d'errore: email, numeri lunghi (telefoni, codici) e token diventano segnaposto
const scrubPII = (x: string) => x.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]').replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]').replace(/(^|[^\d:])\+?\d[\d ]{7,}\d/g, '$1[numero]');
H.error_report = async (ctx: any, p) => {
  const msg = scrubPII(String(p.message || '').slice(0, 500).trim()); if (!msg) return { ok: true };
  const stack = scrubPII(String(p.stack || '').slice(0, 2000)), page = String(p.page || '').slice(0, 80), ver = String(p.version || '').slice(0, 20);
  // collaudo: solo il robot (account di prova @turnario.test, accesso con la sua password) può segnalarlo o chiuderlo
  if (p.source === 'collaudo' || p.source === 'collaudo_ok') {
    let okBot = false;
    if (ctx?._uid) { try { const { data } = await db.auth.admin.getUserById(ctx._uid); okBot = /@turnario\.test$/i.test(data.user?.email || ''); } catch (_) { /* no */ } }
    if (!okBot) fail(403, 'Solo il collaudo può farlo.');
  }
  // collaudo di nuovo verde: chiude il problema aperto (il conteggio dei giri falliti riparte da zero)
  if (p.source === 'collaudo_ok') { await db.from('bug_reports').update({ status: 'fixed', dev_note: 'Collaudo di nuovo verde' }).eq('page', 'collaudo').neq('status', 'fixed'); return { ok: true }; }
  // il collaudo ha una sola "scheda" finché non torna verde: così si contano i giri falliti di fila
  const sig = p.source === 'collaudo' ? await sha256('collaudo') : await sha256([p.source || 'js', msg.replace(/\d+/g, '#'), stack.split('\n').slice(0, 2).join('|').replace(/:\d+:\d+/g, ''), page].join('·'));
  const ex = (await q(db.from('bug_reports').select('id,count,status').eq('signature', sig).neq('status', 'fixed').gte('created_at', new Date(Date.now() - 14 * 864e5).toISOString()).limit(1)) as any[])[0];
  if (ex) {
    const c = (ex.count || 1) + 1;
    await db.from('bug_reports').update({ count: c, last_at: new Date().toISOString() }).eq('id', ex.id);
    try {
      if (p.source === 'collaudo' && c === 3) await devAlarm('Il collaudo fallisce da 3 giri (lo segue il Vicedirettore)', `Gli agenti non sono ancora riusciti a sistemarlo: ${msg.slice(0, 160)}`, false, 'report', ex.id); // al titolare no: se ne occupa il Direttore
      else if (p.source !== 'collaudo' && p.source !== 'test' && c === 25) await devAlarm('Un errore si ripete molto', `${page ? 'Pagina ' + page + ': ' : ''}${msg.slice(0, 160)} (25 volte). Gli agenti ci stanno lavorando.`, false, 'alarm', ex.id);
    } catch (_) { /* non blocca */ }
    return { ok: true };
  }
  let m: any = null; if (ctx?._uid) m = (await q(db.from('members').select('id,business_id').eq('user_id', ctx._uid).limit(1)) as any[])[0] || null;
  const nb = await q(db.from('bug_reports').insert({ kind: p.source === 'test' ? 'test' : 'auto', signature: sig, business_id: m?.business_id || null, member_id: m?.id || null, user_id: ctx?._uid || null,
    page, role: String(p.role || '').slice(0, 40), text: `[${String(p.source || 'js')}] ${msg}${stack ? '\n' + stack : ''}`.slice(0, 3000), ua: String(p.ua || '').slice(0, 300), app_version: ver }).select('id').single()) as any;
  // errore nuovo: lo vedono gli agenti (Segreteria → Officina); al titolare non arriva nessuna notifica
  if (p.source !== 'test') { try { await devAlarm(p.source === 'collaudo' ? 'Collaudo: problema nuovo (agli agenti)' : 'Errore nuovo (agli agenti)', `${page ? 'Pagina ' + page + ': ' : ''}${msg.slice(0, 200)}`, false, 'report', nb?.id || null); } catch (_) { /* non blocca */ } }
  return { ok: true };
};
// modelli di esportazione nel formato "vecchio" dell'hotel
H.export_template_save = async (me, p) => {
  needMember(me);
  if (me.role !== 'manager' && !(await myEditTeams(me)).length) fail(403, 'Riservato a direzione e responsabili.');
  const name = String(p.name || '').trim().slice(0, 60); if (!name) fail(400, 'Dai un nome al formato.');
  const data = p.data; if (!data || typeof data !== 'object') fail(400, 'Formato non valido.');
  if (JSON.stringify(data).length > 200000) fail(400, 'Il formato è troppo grande.');
  if (p.id) { await q(db.from('export_templates').update({ name, data }).eq('id', p.id).eq('business_id', me.business_id)); return { ok: true, id: p.id }; }
  const r = await q(db.from('export_templates').insert({ business_id: me.business_id, name, data, created_by: me.id }).select('id').single()) as any;
  return { ok: true, id: r.id, message: `Formato "${name}" salvato.` };
};
H.export_template_delete = async (me, p) => {
  needMember(me);
  const t = (await q(db.from('export_templates').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0]; if (!t) fail(404, 'Non trovato.');
  if (t.created_by !== me.id && me.role !== 'manager') fail(403, 'Può toglierlo chi lo ha creato o la direzione.');
  await q(db.from('export_templates').delete().eq('id', t.id)); return { ok: true };
};
H.ping = async () => ({ ok: true, at: new Date().toISOString() });
H.code_create = async (me, p) => {
  needMember(me);
  const m = (await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).eq('active', true)) as Member[])[0]; if (!m) fail(404, 'Persona non trovata.');
  if (m.id !== me.id) await needMemberEditor(me, m);
  if (m.role === 'manager' && me.id !== m.id) fail(403, 'La direzione accede con la sua password.');
  if (await sharedAccount(m.user_id)) fail(403, 'Questo account è usato anche in un\'altra attività: entra con la sua password.');
  if (!m.user_id) { // account senza email: indirizzo tecnico che non riceve posta
    const u = await createAuthUser(`code-${m.id}@turnario.invalid`, crypto.randomUUID() + 'Aa1!', m.name);
    await q(db.from('members').update({ user_id: u.id }).eq('id', m.id)); }
  const code = newCode();
  await q(db.from('access_codes').upsert({ member_id: m.id, business_id: me.business_id, code_hash: await sha256(normCode(code)), created_by: me.id, created_at: new Date().toISOString(), last_used: null, uses: 0 }));
  await log(me.business_id, `${me.name} ha creato un codice di accesso per ${m.name}.`);
  return { ok: true, code, name: m.name };
};
H.code_revoke = async (me, p) => {
  needMember(me);
  const m = await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member; await needMemberEditor(me, m);
  await q(db.from('access_codes').delete().eq('member_id', m.id)); if (m.user_id) await db.rpc('end_sessions', { uid: m.user_id });
  return { ok: true, message: 'Codice disattivato e sessioni chiuse.' };
};
H.code_status = async (me) => {
  needMember(me);
  const rows = await q(db.from('access_codes').select('member_id,created_at,last_used,uses').eq('business_id', me.business_id)) as any[];
  if (me.role === 'manager') return { items: rows };
  // chi fa i turni di un team vede solo i codici di quel team
  const deps = (await q(db.from('departments').select('id').eq('business_id', me.business_id).or(`scheduler_id.eq.${me.id},deputy_id.eq.${me.id},delegate_id.eq.${me.id}`)) as any[]).map((d: any) => d.id);
  if (!deps.length) return { items: [] };
  const ids = new Set((await q(db.from('members').select('id').eq('business_id', me.business_id).in('department_id', deps)) as any[]).map((x: any) => x.id));
  return { items: rows.filter((r: any) => ids.has(r.member_id)) };
};
H.code_login = async (_me, p) => {
  const c = normCode(p.code); if (c.length !== 12) fail(400, 'Il codice ha 12 caratteri, es. ABCD-EFGH-JKLM.');
  const row = (await q(db.from('access_codes').select('*').eq('code_hash', await sha256(c))) as any[])[0];
  if (!row) { await new Promise((r) => setTimeout(r, 600)); fail(401, 'Codice non valido: chiedi al responsabile un codice nuovo.'); }
  // scadenza: un codice mai usato vale 30 giorni; uno usato scade dopo 180 giorni senza accessi
  const age = (t: string | null) => t ? (Date.now() - new Date(t).getTime()) / 864e5 : Infinity;
  if (row.last_used ? age(row.last_used) > 180 : age(row.created_at) > 30) fail(401, 'Codice scaduto: chiedi al responsabile un codice nuovo.');
  const m = (await q(db.from('members').select('*').eq('id', row.member_id).eq('active', true)) as Member[])[0]; if (!m || !m.user_id) fail(401, 'Account non attivo.');
  const { data: u, error: ue } = await db.auth.admin.getUserById(m.user_id); if (ue || !u.user?.email) fail(400, 'Account non trovato.');
  const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email: u.user.email });
  if (error || !data?.properties?.hashed_token) fail(500, 'Accesso non riuscito, riprova.');
  await db.from('access_codes').update({ last_used: new Date().toISOString(), uses: (row.uses || 0) + 1 }).eq('member_id', m.id);
  return { ok: true, token_hash: data.properties.hashed_token, name: m.name };
};
// sessioni: esci da tutti gli altri dispositivi (anche per conto di un dipendente che ha perso il telefono)
H.end_sessions = async (me, p) => {
  needMember(me);
  if (p.member_id && p.member_id !== me.id) { const m = await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member; await needMemberEditor(me, m);
    if (!m.user_id) return { ok: true, n: 0 }; const { data } = await db.rpc('end_sessions', { uid: m.user_id }); await notify(m, ['Per sicurezza sei stato disconnesso da tutti i dispositivi: accedi di nuovo.', 'For security, you have been signed out of all devices: sign in again.']); return { ok: true, n: data || 0, message: `${m.name} è stato disconnesso da tutti i dispositivi.` }; }
  const { data } = await db.rpc('end_sessions', { uid: me.user_id, keep: p.keep || null });
  return { ok: true, n: data || 0 };
};
// controlli automatici prima della pubblicazione
async function prepublishChecks(me: Me, month: string, dp: any) {
  // cells: celle da evidenziare nella griglia ([id persona o null per tutto il giorno, indice del giorno]), al massimo 60
  const out: any[] = [], add = (level: string, text: string, cells?: [string | null, number][]) => out.push(cells && cells.length ? { level, text, cells: cells.slice(0, 60) } : { level, text });
  const n = daysIn(month), a0 = `${month}-01`, z0 = dateOf(month, n - 1);
  // calendario: ultimo giorno giusto (28, 29, 30 o 31), date tutte valide
  const real = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const lastOk = new Date(`${z0}T12:00:00Z`).getUTCDate() === n && new Date(`${addDays(z0, 1)}T12:00:00Z`).getUTCDate() === 1;
  if (real !== n || !lastOk) add('error', `Calendario del mese sbagliato (${n} giorni invece di ${real})`); else add('ok', `Calendario corretto: ${n} giorni`);
  const [ms, sh, asg, lv, biz] = await Promise.all([
    q(db.from('members').select('id,name,role').eq('department_id', dp.id).eq('active', true)),
    q(db.from('shift_types').select('*').eq('department_id', dp.id)),
    q(db.from('assignments').select('member_id,day,code').eq('business_id', me.business_id).gte('day', a0).lte('day', z0)),
    leaveDays(me.business_id, a0, z0),
    q(db.from('businesses').select('rules').eq('id', me.business_id).single()),
  ]) as any[];
  const ids = new Set(ms.map((m: any) => m.id)), mine = asg.filter((a: any) => ids.has(a.member_id)), codes = new Set(sh.map((s: any) => s.code));
  if (!mine.length) { add('error', 'Non ci sono turni da pubblicare'); return out; }
  const bad = mine.filter((a: any) => !codes.has(a.code)); bad.length ? add('error', `${bad.length} celle con codici che non esistono (${[...new Set(bad.map((a: any) => a.code))].join(', ')})`, bad.map((a: any) => [a.member_id, idxOf(a.day)])) : add('ok', 'Tutti i codici dei turni esistono');
  const onLeave = mine.filter((a: any) => lv.has(`${a.member_id}|${a.day}`)); onLeave.length ? add('warn', `${onLeave.length} turni assegnati a chi è in ferie o malattia`, onLeave.map((a: any) => [a.member_id, idxOf(a.day)])) : add('ok', 'Nessuno in turno durante ferie o malattia');
  const rules = biz.rules || {}, byM: Record<string, string[]> = {};
  for (const m of ms) byM[m.id] = Array(n).fill('R'); for (const a of mine) byM[a.member_id][idxOf(a.day)] = a.code;
  const work = sh.filter((s: any) => !s.is_course);
  let rest = 0, long = 0; const longWho = new Set<string>(), restC: [string, number][] = [], longC: [string, number][] = [];
  for (const [id, seq] of Object.entries(byM)) { let run = 0;
    for (let d = 0; d < n; d++) { if (seq[d] !== 'R') { run++; if (run > (rules.maxConsecEx ?? (rules.maxConsec ?? 5) + 1)) { long++; longC.push([id, d]); longWho.add(ms.find((m: any) => m.id === id)?.name); } } else run = 0;
      if (d > 0 && seq[d] !== 'R' && seq[d - 1] !== 'R') { const s1 = work.find((s: any) => s.code === seq[d - 1]), s2 = work.find((s: any) => s.code === seq[d]);
        if (s1 && s2) { let e = tmin(s1.end2 || s1.end_time); if (e <= tmin(s1.start_time)) e += 1440; if (1440 + tmin(s2.start_time) - e < (rules.minRest ?? 11) * 60) { rest++; restC.push([id, d]); } } } } }
  rest ? add('warn', `${rest} volte meno di ${rules.minRest ?? 11} ore di riposo tra due turni`, restC) : add('ok', 'Riposo minimo tra i turni rispettato');
  long ? add('warn', `Troppi giorni di fila: ${[...longWho].join(', ')}`, longC) : add('ok', 'Nessuno oltre il limite dei giorni di fila');
  // copertura minima giorno per giorno
  let holes = 0; const holeC: [null, number][] = []; for (let d = 0; d < n; d++) for (const s of work) { if (!s.need) continue; const have = Object.values(byM).filter((q2) => q2[d] === s.code).length; if (have < s.need) { holes++; if (!holeC.some((x) => x[1] === d)) holeC.push([null, d]); } }
  holes ? add('warn', `${holes} turni sotto il minimo di persone`, holeC) : add('ok', 'Tutti i turni hanno il minimo di persone');
  const none = ms.filter((m: any) => m.role !== 'manager' && byM[m.id].every((c) => c === 'R') && ![...Array(n).keys()].some((d) => lv.has(`${m.id}|${dateOf(month, d)}`)));
  none.length ? add('warn', `Senza turni nel mese: ${none.map((m: any) => m.name).join(', ')}`) : add('ok', 'Tutti hanno i loro turni');
  return out;
}
H.prepublish_check = async (me, p) => { if (!isMonth(p.month)) fail(400, 'Mese non valido.'); const dp = await needTeamEditor(me, p.department_id); return { checks: await prepublishChecks(me, p.month, dp) }; };
// pagina di stato: messaggio di manutenzione dallo sviluppatore
const setStatus = async (p: any) => {
  await q(db.from('app_status').update({ level: ['ok', 'info', 'maintenance'].includes(p.level) ? p.level : 'ok', message: String(p.message || '').slice(0, 300) || null, updated_at: new Date().toISOString() }).eq('id', 1)); return { ok: true }; };

/* ---------- Comunicazione e integrazioni ---------- */
H.push_key = async () => { const r = (await q(db.from('app_secrets').select('value').eq('name', 'vapid_public')) as any[])[0]; return { key: r?.value || null }; };
H.push_subscribe = async (me, p) => {
  needMember(me);
  const s = p.sub || {}; if (!/^https:\/\//.test(s.endpoint || '') || !s.keys?.p256dh || !s.keys?.auth) fail(400, 'Iscrizione non valida.');
  if (p.off) { await db.from('push_subs').delete().eq('endpoint', s.endpoint).eq('member_id', me.id); return { ok: true }; }
  await q(db.from('push_subs').upsert({ endpoint: s.endpoint, member_id: me.id, business_id: me.business_id, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth }, ua: String(p.ua || '').slice(0, 160) }));
  // quiet: riallineamento automatico all'avvio dell'app, senza mandare la notifica di conferma
  if (!p.quiet) await sendPush(me.id, await say(me, ['Notifiche attive: qui arrivano turni, cambi e richieste.', 'Notifications are on: shifts, swaps and requests arrive here.']), { force: true }).catch((e) => console.warn('push', e?.message));
  return { ok: true };
};
H.push_test = async (me) => { needMember(me); try { await sendPush(me.id, await say(me, ['Prova: le notifiche funzionano 👍', 'Test: notifications work 👍']), { force: true }); } catch (e: any) { fail(500, 'Invio non riuscito: ' + (e?.message || 'errore')); } return { ok: true }; };
// annunci al team con conferma di lettura
H.ann_create = async (me, p) => {
  needMember(me);
  const teams = await myEditTeams(me); if (!teams.length) fail(403, 'Gli annunci li mandano i responsabili.');
  if (p.department_id && !teams.some((d: any) => d.id === p.department_id)) fail(403, 'Non gestisci questo team.');
  if (!p.department_id && me.role !== 'manager') fail(403, 'Solo la direzione scrive a tutta la struttura.');
  const title = String(p.title || '').trim().slice(0, 100); if (!title) fail(400, 'Scrivi il titolo.');
  const row = await q(db.from('announcements').insert({ business_id: me.business_id, department_id: p.department_id || null, title, body: String(p.body || '').trim().slice(0, 2000) || null,
    need_ack: p.need_ack !== false, expires_on: isDate(p.expires_on) ? p.expires_on : null, created_by: me.id }).select('id').single()) as any;
  let mq = db.from('members').select('*').eq('business_id', me.business_id).eq('active', true).neq('id', me.id); if (p.department_id) mq = mq.eq('department_id', p.department_id);
  for (const m of await q(mq) as Member[]) await notify(m, [`📢 ${title}${p.need_ack !== false ? ' — apri Turnario e conferma la lettura.' : ''}`, `📢 ${title}${p.need_ack !== false ? ' — open Turnario and confirm you have read it.' : ''}`]);
  return { ok: true, id: row.id, message: 'Annuncio inviato.' };
};
H.ann_list = async (me) => {
  needMember(me);
  const teams = await myEditTeams(me), tids = teams.map((d: any) => d.id), today = todayRome();
  const rows = await q(db.from('announcements').select('*').eq('business_id', me.business_id).order('created_at', { ascending: false }).limit(60)) as any[];
  const reads = await q(db.from('announcement_reads').select('*').eq('business_id', me.business_id).in('announcement_id', rows.map((r: any) => r.id).concat(['00000000-0000-0000-0000-000000000000']))) as any[];
  const ms = await q(db.from('members').select('id,name,department_id').eq('business_id', me.business_id).eq('active', true)) as any[];
  const mine = rows.filter((a: any) => (!a.department_id || a.department_id === me.department_id) && (!a.expires_on || a.expires_on >= today) && a.created_by !== me.id)
    .map((a: any) => ({ ...a, read: reads.some((r: any) => r.announcement_id === a.id && r.member_id === me.id), author: ms.find((m: any) => m.id === a.created_by)?.name || '' }));
  const sent = rows.filter((a: any) => me.role === 'manager' || a.created_by === me.id || (a.department_id && tids.includes(a.department_id))).map((a: any) => {
    const aud = ms.filter((m: any) => m.id !== a.created_by && (!a.department_id || m.department_id === a.department_id)), rd = new Set(reads.filter((r: any) => r.announcement_id === a.id).map((r: any) => r.member_id));
    return { ...a, total: aud.length, read: aud.filter((m: any) => rd.has(m.id)).length, missing: aud.filter((m: any) => !rd.has(m.id)).map((m: any) => m.name), author: ms.find((m: any) => m.id === a.created_by)?.name || '' }; });
  return { mine, sent: teams.length ? sent : [] };
};
H.ann_read = async (me, p) => {
  needMember(me);
  const a = (await q(db.from('announcements').select('id,department_id').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0]; if (!a) fail(404, 'Annuncio non trovato.');
  await q(db.from('announcement_reads').upsert({ announcement_id: a.id, member_id: me.id, business_id: me.business_id }));
  return { ok: true };
};
H.ann_delete = async (me, p) => {
  needMember(me);
  const a = (await q(db.from('announcements').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0]; if (!a) fail(404, 'Non trovato.');
  if (a.created_by !== me.id && me.role !== 'manager') fail(403, 'Puoi togliere solo i tuoi annunci.');
  await q(db.from('announcements').delete().eq('id', a.id)); return { ok: true };
};
H.ann_remind = async (me, p) => {
  const L = await H.ann_list(me, {}) as any, a = L.sent.find((x: any) => x.id === p.id); if (!a) fail(404, 'Non trovato.');
  const ms = await q(db.from('members').select('*').eq('business_id', me.business_id).in('name', a.missing.length ? a.missing : ['—'])) as Member[];
  for (const m of ms) await notify(m, [`📢 Promemoria: ${a.title} — conferma la lettura in Turnario.`, `📢 Reminder: ${a.title} — confirm in Turnario that you have read it.`]);
  return { ok: true, message: `Promemoria mandato a ${ms.length} persone.` };
};
// a chiamata: la persona conferma ogni turno pubblicato (se non può, il responsabile è avvisato e cerca una copertura)
async function callRows(b: string, ids: string[]) {
  if (!ids.length) return [];
  const from = todayRome(), to = addDays(from, 60);
  const [asg, pubs, cf, ms] = await Promise.all([
    q(db.from('assignments').select('member_id,day,code').eq('business_id', b).in('member_id', ids).gte('day', from).lte('day', to).neq('code', 'R')),
    q(db.from('publications').select('department_id,month').eq('business_id', b)),
    q(db.from('call_confirms').select('*').in('member_id', ids).gte('day', from)),
    q(db.from('members').select('id,name,department_id').in('id', ids)),
  ]) as any[];
  return asg.filter((a: any) => { const m = ms.find((x: any) => x.id === a.member_id); return m && pubs.some((p: any) => p.department_id === m.department_id && String(p.month).slice(0, 7) === a.day.slice(0, 7)); })
    .map((a: any) => { const c = cf.find((x: any) => x.member_id === a.member_id && x.day === a.day), m = ms.find((x: any) => x.id === a.member_id);
      return { member_id: a.member_id, name: m.name, department_id: m.department_id, day: a.day, code: a.code, status: c && c.code === a.code ? c.status : 'pending' }; })
    .sort((x: any, y: any) => x.day < y.day ? -1 : 1);
}
H.my_calls = async (me) => {
  needMember(me); const ct = (await q(db.from('contracts').select('kind').eq('member_id', me.id)) as any[])[0];
  return { call: ct?.kind === 'call', items: ct?.kind === 'call' ? await callRows(me.business_id, [me.id]) : [] };
};
H.call_answer = async (me, p) => {
  needMember(me); if (!isDate(p.day)) fail(400, 'Data non valida.');
  const a = (await q(db.from('assignments').select('code').eq('member_id', me.id).eq('day', p.day)) as any[])[0]; if (!a || a.code === 'R') fail(404, 'Quel giorno non hai turni.');
  await q(db.from('call_confirms').upsert({ member_id: me.id, day: p.day, business_id: me.business_id, code: a.code, status: p.ok ? 'ok' : 'no', answered_at: new Date().toISOString() }));
  for (const x of await approversOf(me)) await notify(x, p.ok ? [`${me.name} conferma il turno a chiamata del ${fmt(p.day)} (${a.code}).`, `${me.name} confirms the on-call shift on ${fmtE(p.day)} (${a.code}).`] : [`${me.name} non può fare il turno a chiamata del ${fmt(p.day)} (${a.code}): serve una copertura.`, `${me.name} can't do the on-call shift on ${fmtE(p.day)} (${a.code}): cover is needed.`]);
  return { ok: true, message: p.ok ? 'Confermato: grazie!' : 'Ok, il responsabile è avvisato e cerca chi ti sostituisce.' };
};
H.team_calls = async (me) => {
  needMember(me); const teams = await myEditTeams(me); if (!teams.length) return { items: [] };
  const ms = await q(db.from('members').select('id').eq('business_id', me.business_id).eq('active', true).in('department_id', teams.map((d: any) => d.id))) as any[];
  const cts = ms.length ? await q(db.from('contracts').select('member_id').eq('kind', 'call').in('member_id', ms.map((m: any) => m.id))) as any[] : [];
  return { items: await callRows(me.business_id, cts.map((c: any) => c.member_id)) };
};
// accordo sul trattamento dei dati (art. 28 GDPR) e condizioni d'uso: il referente privacy spunta ogni paragrafo, uno per uno
const TERMS_V = '2026-12-12';
const TERMS = [
  ['ruoli', 'Chi fa cosa', 'L’attività è titolare dei dati del proprio personale. Turnario li tratta per conto dell’attività, come responsabile del trattamento, solo per gestire turni, ferie, presenze e comunicazioni di lavoro, e non li usa per altri scopi.'],
  ['dati', 'Quali dati', 'Nome, email (facoltativa), reparto e mansione, turni, ferie e assenze (senza il motivo medico), disponibilità e preferenze, timbrature importate e messaggi della chat. Non vanno inseriti dati sanitari, codice fiscale o altri dati che non servono ai turni.'],
  ['timbrature', 'Timbrature', 'Il file del portale presenze viene letto sul telefono o sul computer: al server arrivano solo la persona, il giorno e gli orari, senza nomi. Le timbrature restano al massimo 2 mesi; quando la direzione chiude il mese resta solo il riepilogo.'],
  ['dove', 'Dove sono i dati', 'I dati sono conservati su server nell’Unione Europea. I fornitori tecnici che li ospitano sono indicati nell’informativa privacy.'],
  ['accessi', 'Chi li vede', 'Ognuno vede solo quello che serve al suo ruolo; gli accessi ai dati del personale vengono registrati. La direzione decide chi fa i turni e chi vede le presenze.'],
  ['diritti', 'Diritti delle persone', 'Ogni dipendente può scaricare i propri dati dall’app. La direzione può esportare tutti i dati dell’attività e chiederne la cancellazione alla fine del servizio.'],
  ['violazioni', 'Problemi di sicurezza', 'Se si verifica una violazione dei dati, Turnario avvisa l’attività senza ingiustificato ritardo e la aiuta a gestirla.'],
  ['impegni', 'Impegni dell’attività', 'L’attività informa il proprio personale sull’uso di Turnario, usa l’app solo per il lavoro e tiene aggiornati i dati delle persone (per esempio togliendo chi non lavora più).'],
];
const termsOf = (rules: any) => rules?.privacy || {};
const TERMS_GRACE_DAYS = 3, TERMS_FROM = '2026-12-12T00:00:00Z';
const TERMS_OPEN = new Set(['terms_get', 'terms_accept', 'terms_referente', 'my_data', 'push_subscribe', 'push_key', 'notify_prefs_get', 'my_businesses', 'switch_business']);
const termsDeadline = (createdAt: string) => new Date(Math.max(Date.parse(createdAt || TERMS_FROM), Date.parse(TERMS_FROM)) + TERMS_GRACE_DAYS * 864e5).toISOString();
const termsCache = new Map<string, { t: number; v: boolean }>();
async function termsBlocked(b: string) {
  const c = termsCache.get(b); if (c && Date.now() - c.t < 60e3) return c.v;
  const biz = (await q(db.from('businesses').select('rules,created_at').eq('id', b)) as any[])[0]; const P = termsOf(biz?.rules);
  const v = !!biz && !(P.accepted && P.accepted.version === TERMS_V) && Date.now() > Date.parse(termsDeadline(biz.created_at));
  termsCache.set(b, { t: Date.now(), v }); return v;
}
H.terms_get = async (me) => {
  needMember(me); const biz = (await q(db.from('businesses').select('rules,created_at').eq('id', me.business_id).single()) as any), P = termsOf(biz.rules);
  const ok = P.accepted && P.accepted.version === TERMS_V, mine = P.referente ? P.referente === me.id : me.role === 'manager', deadline = termsDeadline(biz.created_at);
  const ref = P.referente ? ((await q(db.from('members').select('id,name').eq('id', P.referente)) as any[])[0] || null) : null;
  return { version: TERMS_V, items: TERMS.map(([id, title, text]) => ({ id, title, text })), accepted: ok ? P.accepted : null, mustAccept: !ok && mine, referente: ref, deadline: ok ? null : deadline, blocked: !ok && Date.now() > Date.parse(deadline) };
};
H.terms_accept = async (me, p) => {
  needMember(me); const biz = (await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any), r0 = biz.rules || {}, P = termsOf(r0);
  if (P.referente ? P.referente !== me.id : me.role !== 'manager') fail(403, 'Le condizioni le accetta il referente privacy.');
  const it = p.items && typeof p.items === 'object' ? p.items : {};
  const miss = TERMS.filter(([id]) => !it[id] || isNaN(Date.parse(it[id]))); if (miss.length) fail(400, `Spunta ogni paragrafo: manca «${miss[0][1]}».`);
  const accepted = { version: TERMS_V, by: me.id, name: me.name, at: new Date().toISOString(), items: Object.fromEntries(TERMS.map(([id]) => [id, String(it[id]).slice(0, 30)])) };
  await q(db.from('businesses').update({ rules: { ...r0, privacy: { ...P, referente: P.referente || me.id, accepted } } }).eq('id', me.business_id));
  termsCache.delete(me.business_id);
  await log(me.business_id, `${me.name} ha accettato, paragrafo per paragrafo, l'accordo sul trattamento dei dati (versione ${TERMS_V}).`);
  return { ok: true };
};
H.terms_referente = async (me, p) => {
  needManager(me); const m = (await q(db.from('members').select('id,name,role').eq('id', p.member_id).eq('business_id', me.business_id).eq('active', true)) as any[])[0]; if (!m) fail(404, 'Persona non trovata.');
  const biz = (await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any), r0 = biz.rules || {}, P = termsOf(r0);
  await q(db.from('businesses').update({ rules: { ...r0, privacy: { ...P, referente: m.id, accepted: P.referente === m.id ? P.accepted : null } } }).eq('id', me.business_id));
  if (m.id !== me.id) { const x = (await q(db.from('members').select('*').eq('id', m.id)) as Member[])[0]; await notify(x, ['Sei il referente privacy di Turnario: alla prossima apertura leggi e spunta i paragrafi dell’accordo sul trattamento dei dati.', 'You are the privacy contact for Turnario: next time you open it, read and tick the paragraphs of the data processing agreement.']); }
  return { ok: true, message: `Referente privacy: ${m.name}.` };
};
// settimana tipo: per ogni giorno della settimana i turni che la persona può fare (anche solo per un periodo); la approva il responsabile
function cleanGrid(g: any, codes: string[]) { const out: any = {}; for (let i = 0; i < 7; i++) { const v = g?.[String(i)]; if (Array.isArray(v)) { const l = [...new Set(v.map(String))].filter((c) => codes.includes(c)); if (l.length < codes.length) out[String(i)] = l; } } return out; }
H.my_patterns = async (me) => { needMember(me); return { items: await q(db.from('avail_patterns').select('*').eq('member_id', me.id).order('created_at', { ascending: false })) }; };
H.save_pattern = async (me, p) => {
  needMember(me); if (!me.department_id) fail(400, 'Serve un reparto per scegliere i turni.');
  const codes = (await q(db.from('shift_types').select('code,is_course').eq('department_id', me.department_id)) as any[]).filter((x: any) => !x.is_course).map((x: any) => x.code);
  const grid = cleanGrid(p.grid, codes); if (!Object.keys(grid).length) fail(400, 'Così puoi fare tutti i turni ogni giorno: non c\'è niente da salvare.');
  const from = isDate(p.date_from) ? p.date_from : null, to = isDate(p.date_to) ? p.date_to : null; if (from && to && to < from) fail(400, 'La fine del periodo viene prima dell\'inizio.');
  const row = { label: String(p.label || '').trim().slice(0, 60) || null, date_from: from, date_to: to, grid, note: String(p.note || '').trim().slice(0, 300) || null, status: 'pending', decided_by: null };
  if (p.id) { const ex = (await q(db.from('avail_patterns').select('id').eq('id', p.id).eq('member_id', me.id)) as any[])[0]; if (!ex) fail(404, 'Non trovata.'); await q(db.from('avail_patterns').update(row).eq('id', p.id)); }
  else await q(db.from('avail_patterns').insert({ ...row, member_id: me.id, business_id: me.business_id }));
  for (const a of await approversOf(me)) await notify(a, [`${me.name} ha indicato una settimana tipo${row.label ? ' (' + row.label + ')' : ''}: approvala in Note e regole del team.`, `${me.name} set a typical week${row.label ? ' (' + row.label + ')' : ''}: approve it in Team notes and rules.`]);
  return { ok: true, message: 'Inviata al responsabile: finché non la approva vale come preferenza.' };
};
H.delete_pattern = async (me, p) => { needMember(me); await q(db.from('avail_patterns').delete().eq('id', p.id).eq('member_id', me.id)); return { ok: true }; };
H.team_patterns = async (me) => {
  needMember(me); const teams = await myEditTeams(me); if (!teams.length) return { items: [] };
  const ms = await q(db.from('members').select('id,name,department_id').eq('business_id', me.business_id).in('department_id', teams.map((d: any) => d.id))) as any[];
  const rows = ms.length ? await q(db.from('avail_patterns').select('*').in('member_id', ms.map((m: any) => m.id)).order('created_at', { ascending: false })) as any[] : [];
  return { items: rows.map((r: any) => ({ ...r, name: ms.find((m: any) => m.id === r.member_id)?.name || '', department_id: ms.find((m: any) => m.id === r.member_id)?.department_id })) };
};
H.decide_pattern = async (me, p) => {
  needMember(me); const r = (await q(db.from('avail_patterns').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0]; if (!r) fail(404, 'Non trovata.');
  const m = (await q(db.from('members').select('*').eq('id', r.member_id)) as Member[])[0]; await needMemberEditor(me, m);
  await q(db.from('avail_patterns').update({ status: p.approve ? 'ok' : 'rejected', decided_by: me.id }).eq('id', r.id));
  const tipo = r.label ? ' (' + r.label + ')' : '';
  await notify(m, p.approve ? [`La tua settimana tipo${tipo} è approvata: i turni la rispettano.`, `Your typical week${tipo} is approved: your shifts will follow it.`] : [`La tua settimana tipo${tipo} non è stata approvata: parlane con il responsabile.`, `Your typical week${tipo} was not approved: talk to your manager.`]);
  return { ok: true };
};
// meeting (di solito della direzione): chi lo crea sceglie reparto per reparto chi lo vede; chi non è invitato non lo vede
const meetTime = (t: unknown) => typeof t === 'string' && /^\d\d:\d\d$/.test(t) ? t : null;
async function meetCanCreate(me: Me) { return me.role === 'manager' || (await myEditTeams(me)).length > 0; }
H.meet_list = async (me) => {
  needMember(me);
  const b = me.business_id, from = addDays(todayRome(), -30), canNew = await meetCanCreate(me);
  const mine = await q(db.from('meeting_guests').select('meeting_id').eq('member_id', me.id)) as any[];
  let mq = db.from('meetings').select('*').eq('business_id', b).gte('day', from).order('day').order('time_from');
  const all = await q(mq) as any[];
  const ids = new Set(mine.map((g: any) => g.meeting_id));
  const rows = all.filter((m: any) => ids.has(m.id) || m.created_by === me.id || me.role === 'manager');
  const gs = rows.length ? await q(db.from('meeting_guests').select('*').in('meeting_id', rows.map((r: any) => r.id))) as any[] : [];
  const ms = await q(db.from('members').select('id,name,department_id,role,job').eq('business_id', b).eq('active', true).order('name')) as any[];
  const days = [...new Set(rows.map((r: any) => r.day))];
  const [asg, lv] = days.length ? await Promise.all([
    q(db.from('assignments').select('member_id,day,code,custom_start,custom_end').eq('business_id', b).in('day', days)),
    q(db.from('leaves').select('member_id,date_from,date_to').eq('business_id', b).eq('status', 'approved').is('time_from', null).lte('date_from', days[days.length - 1]).gte('date_to', days[0])),
  ]) as any[] : [[], []];
  const out = rows.map((m: any) => {
    const own = m.created_by === me.id || me.role === 'manager', G = gs.filter((g: any) => g.meeting_id === m.id), my = G.find((g: any) => g.member_id === me.id);
    const r: any = { id: m.id, title: m.title, day: m.day, time_from: m.time_from, time_to: m.time_to, place: m.place, notes: m.notes, mine: own,
      author: ms.find((x: any) => x.id === m.created_by)?.name || '', answer: my ? my.answer : null, guest: !!my, count: G.length, yes: G.filter((g: any) => g.answer === 'yes').length };
    if (own) r.guests = G.map((g: any) => { const p = ms.find((x: any) => x.id === g.member_id); if (!p) return null;
      const a = asg.find((x: any) => x.member_id === g.member_id && x.day === m.day), off = lv.some((l: any) => l.member_id === g.member_id && l.date_from <= m.day && l.date_to >= m.day);
      return { id: p.id, name: p.name, department_id: p.department_id, answer: g.answer, shift: off ? 'ASSENTE' : a ? a.code : null }; }).filter(Boolean);
    return r; });
  return { meetings: out, canNew, people: canNew ? ms : [] };
};
H.meet_save = async (me, p) => {
  needMember(me); if (!await meetCanCreate(me)) fail(403, 'I meeting li creano direzione e responsabili.');
  const b = me.business_id, title = String(p.title || '').trim().slice(0, 120); if (!title) fail(400, 'Scrivi il titolo del meeting.');
  if (!isDate(p.day)) fail(400, 'Scegli il giorno.');
  const ms = await q(db.from('members').select('*').eq('business_id', b).eq('active', true)) as Member[];
  const want = new Set<string>((Array.isArray(p.guests) ? p.guests : []).filter((x: any) => ms.some((m) => m.id === x)));
  want.add(me.id);
  if (want.size < 2) fail(400, 'Scegli almeno una persona che vede il meeting.');
  const row = { title, day: p.day, time_from: meetTime(p.time_from), time_to: meetTime(p.time_to), place: String(p.place || '').trim().slice(0, 120) || null, notes: String(p.notes || '').trim().slice(0, 2000) || null };
  let id = p.id, before: any = null, old: string[] = [];
  if (id) {
    before = (await q(db.from('meetings').select('*').eq('id', id).eq('business_id', b)) as any[])[0]; if (!before) fail(404, 'Meeting non trovato.');
    if (before.created_by !== me.id && me.role !== 'manager') fail(403, 'Puoi cambiare solo i tuoi meeting.');
    await q(db.from('meetings').update(row).eq('id', id));
    old = (await q(db.from('meeting_guests').select('member_id').eq('meeting_id', id)) as any[]).map((g: any) => g.member_id);
    const gone = old.filter((x) => !want.has(x)); if (gone.length) await q(db.from('meeting_guests').delete().eq('meeting_id', id).in('member_id', gone));
  } else id = (await q(db.from('meetings').insert({ ...row, business_id: b, created_by: me.id }).select('id').single()) as any).id;
  const add = [...want].filter((x) => !old.includes(x));
  if (add.length) await q(db.from('meeting_guests').insert(add.map((m) => ({ meeting_id: id, member_id: m, business_id: b, answer: m === me.id ? 'yes' : null, answered_at: m === me.id ? new Date().toISOString() : null }))));
  const giorno = (l: string) => new Date(p.day + 'T12:00:00').toLocaleDateString(l, { weekday: 'long', day: 'numeric', month: 'long' });
  const when = `${giorno('it-IT')}${row.time_from ? ' alle ' + row.time_from : ''}`, whenE = `${giorno('en-GB')}${row.time_from ? ' at ' + row.time_from : ''}`;
  const moved = before && (before.day !== row.day || before.time_from !== row.time_from);
  for (const m of ms) {
    if (m.id === me.id || !want.has(m.id)) continue;
    if (add.includes(m.id)) await notify(m, [`🗓️ Meeting: ${title}, ${when}${row.place ? ' · ' + row.place : ''}. Apri Turnario per dire se ci sei.`, `🗓️ Meeting: ${title}, ${whenE}${row.place ? ' · ' + row.place : ''}. Open Turnario to say if you'll be there.`]);
    else if (moved) { await q(db.from('meeting_guests').update({ answer: null, answered_at: null }).eq('meeting_id', id).eq('member_id', m.id)); await notify(m, [`🗓️ Meeting spostato: ${title}, ora ${when}. Conferma di nuovo se ci sei.`, `🗓️ Meeting moved: ${title}, now ${whenE}. Please confirm again if you'll be there.`]); }
  }
  return { ok: true, id, message: before ? 'Meeting aggiornato.' : want.size === 2 ? 'Meeting creato: lo vede 1 persona.' : `Meeting creato: lo vedono ${want.size - 1} persone.` };
};
H.meet_answer = async (me, p) => {
  needMember(me); const ans = ['yes', 'no', 'maybe'].includes(p.answer) ? p.answer : null; if (!ans) fail(400, 'Risposta non valida.');
  const g = (await q(db.from('meeting_guests').select('*').eq('meeting_id', p.id).eq('member_id', me.id)) as any[])[0]; if (!g) fail(404, 'Meeting non trovato.');
  await q(db.from('meeting_guests').update({ answer: ans, answered_at: new Date().toISOString() }).eq('meeting_id', p.id).eq('member_id', me.id));
  if (ans === 'no') { const m = (await q(db.from('meetings').select('title,created_by').eq('id', p.id)) as any[])[0];
    if (m?.created_by && m.created_by !== me.id) { const c = (await q(db.from('members').select('*').eq('id', m.created_by)) as Member[])[0]; await notify(c, [`🗓️ ${me.name} non c'è al meeting "${m.title}".`, `🗓️ ${me.name} can't make it to the meeting "${m.title}".`]); } }
  return { ok: true };
};
H.meet_delete = async (me, p) => {
  needMember(me);
  const m = (await q(db.from('meetings').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0]; if (!m) fail(404, 'Meeting non trovato.');
  if (m.created_by !== me.id && me.role !== 'manager') fail(403, 'Puoi annullare solo i tuoi meeting.');
  const gs = (await q(db.from('meeting_guests').select('member_id').eq('meeting_id', m.id)) as any[]).map((g: any) => g.member_id).filter((x: string) => x !== me.id);
  await q(db.from('meetings').delete().eq('id', m.id));
  if (m.day >= todayRome() && gs.length) for (const x of await q(db.from('members').select('*').in('id', gs)) as Member[]) await notify(x, [`🗓️ Meeting annullato: ${m.title} (${m.day.split('-').reverse().join('/')}).`, `🗓️ Meeting cancelled: ${m.title} (${m.day.split('-').reverse().join('/')}).`]);
  return { ok: true, message: 'Meeting annullato.' };
};
// export per il consulente del lavoro: foglio presenze del mese
H.payroll_export = async (me, p) => {
  const rules = await needDirection(me);
  const month = /^\d{4}-\d\d$/.test(p.month || '') ? p.month : todayRome().slice(0, 7), n = daysIn(month), a0 = `${month}-01`, z0 = dateOf(month, n - 1), b = me.business_id;
  const [ms, ds, asg, sh, lv, cts] = await Promise.all([
    q(db.from('members').select('id,name,department_id,job,payroll_code,active').eq('business_id', b).order('name')),
    q(db.from('departments').select('id,name').eq('business_id', b).order('position')),
    q(db.from('assignments').select('member_id,day,code,custom_start,custom_end,custom_start2,custom_end2,custom_break').eq('business_id', b).gte('day', a0).lte('day', z0)),
    q(db.from('shift_types').select('*').eq('business_id', b)),
    q(db.from('leaves').select('*').eq('business_id', b).eq('status', 'approved').lte('date_from', addDays(z0, 1)).gte('date_to', addDays(a0, -1))),
    q(db.from('contracts').select('member_id,weekly_hours,days_per_week').eq('business_id', b)),
  ]) as any[];
  const one = (x: string, y: string) => { let d = tmin(y) - tmin(x); if (d <= 0) d += 1440; return d / 60; };
  const cells = await courseCells(b, a0, z0);
  // ore notturne (22:00-06:00, lorde: la pausa non si toglie) e giorni festivi (anche il patrono) per il consulente
  const fest = new Set(holidaysOfMonth(month, rules?.patron));
  const nightH = (s: any, a: any) => { const parts = pezzi(s, a);
    const W = [[0, 360], [1320, 1800], [2760, 2880]]; let t = 0;
    for (const [st, e] of parts) for (const [x, y] of W) t += Math.max(0, Math.min(e, y) - Math.max(st, x));
    return Math.round(t / 60 * 100) / 100; };
  const people = ms.filter((m: any) => m.active || asg.some((a: any) => a.member_id === m.id)).map((m: any) => {
    const ct = cts.find((c: any) => c.member_id === m.id) || { weekly_hours: 40, days_per_week: 5 }, hpd = Number(ct.weekly_hours) / Number(ct.days_per_week);
    const days = [...Array(n).keys()].map((i) => { const day = dateOf(month, i);
      const l = lv.find((x: any) => x.member_id === m.id && !x.time_from && x.date_from <= day && x.date_to >= day); // un'assenza di tutto il giorno vale più di un permesso di poche ore
      const poche = l ? 0 : lv.filter((x: any) => x.member_id === m.id && x.time_from).reduce((t: number, x: any) => t + ((oreDi(x) as any)[day] || 0), 0);
      const a = asg.find((x: any) => x.member_id === m.id && x.day === day);
      const s = a && sh.find((x: any) => x.department_id === m.department_id && x.code === a.code);
      const hours = a && s ? netMinutes(s, a) / 60 : 0;
      const co = cells.filter((c: any) => c.member_id === m.id && c.day === day && c.counts_hours && (c.mode === 'extra' || c.mode === 'dayoff')).reduce((t: number, c: any) => t + one(c.start, c.end), 0);
      // ferie solo nei giorni lavorativi (come il saldo): domenica, festivi e sabato per chi lavora 5 giorni restano riposo
      if (l && l.kind !== 'permesso' && l.kind !== 'malattia' && !a && !leaveCount(day, day, Number(ct.days_per_week) || 6)) return { kind: 'riposo', code: '', hours: 0 };
      if (l && l.kind !== 'permesso') return { kind: l.kind === 'malattia' ? 'malattia' : 'ferie', code: '', hours: 0, leaveHours: l.kind === 'malattia' ? 0 : hpd };
      return { kind: a ? (s?.is_course ? 'corso' : 'lavoro') : (co ? 'corso' : 'riposo'), code: a?.code || '', start: a ? (a.custom_start || s?.start_time || '') : '', end: a ? (a.custom_start ? a.custom_end2 || a.custom_end : s?.end2 || s?.end_time || '') : '',
        hours: Math.round((hours + co) * 100) / 100, permesso: l ? Number(l.hours ?? hpd) : Math.round(poche * 100) / 100,
        night: a && s && !s.is_course ? nightH(s, a) : 0, holiday: fest.has(i) }; });
    // straordinario: ore oltre il contratto, settimana per settimana (lunedì-domenica); le settimane a cavallo del mese contano in proporzione ai giorni; ferie e permessi valgono come ore lavorate
    let ot = 0;
    for (let i = 0; i < n;) { const dw = (new Date(dateOf(month, i) + 'T12:00:00Z').getUTCDay() + 6) % 7, len = Math.min(7 - dw, n - i);
      let t = 0; for (let k = i; k < i + len; k++) { const d: any = days[k]; t += (d.hours || 0) + (d.permesso || 0) + (d.leaveHours || 0); }
      ot += Math.max(0, t - (Number(ct.weekly_hours) || 40) * len / 7); i += len; }
    return { id: m.id, name: m.name, code: m.payroll_code || '', team: ds.find((d: any) => d.id === m.department_id)?.name || '', job: m.job || '', days, overtime: Math.round(ot * 100) / 100 };
  });
  return { month, business: (await q(db.from('businesses').select('name').eq('id', b).single()) as any).name, settings: rules.payroll || {}, people };
};
H.payroll_settings = async (me, p) => {
  needManager(me);
  const biz = await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any;
  const s = p.settings || {}, str = (x: any, d: string) => String(x ?? d).slice(0, 12);
  const payroll = { cell: ['code', 'hours', 'sigla', 'times'].includes(s.cell) ? s.cell : 'sigla', work: str(s.work, 'P'), rest: str(s.rest, 'R'), ferie: str(s.ferie, 'FE'), permesso: str(s.permesso, 'PE'), malattia: str(s.malattia, 'MA'), corso: str(s.corso, 'FO'),
    totals: s.totals !== false, codes: !!s.codes, sep: s.sep === ',' ? ',' : '.' };
  await q(db.from('businesses').update({ rules: { ...(biz.rules || {}), payroll } }).eq('id', me.business_id));
  if (Array.isArray(p.codes)) for (const c of p.codes.slice(0, 500)) await db.from('members').update({ payroll_code: String(c.code || '').slice(0, 20) || null }).eq('id', c.id).eq('business_id', me.business_id);
  return { ok: true };
};
// più strutture sotto la stessa direzione
H.my_businesses = async (me) => {
  needMember(me);
  const rows = ((me as any)._all || [me]) as Member[];
  const bs = await q(db.from('businesses').select('id,name').in('id', rows.map((r) => r.business_id))) as any[];
  return { items: rows.map((r) => ({ business_id: r.business_id, name: bs.find((b: any) => b.id === r.business_id)?.name || '—', role: r.role })) };
};
H.group_overview = async (me, p) => {
  needMember(me);
  const rows = (((me as any)._all || [me]) as Member[]).filter((r) => r.role === 'manager');
  if (rows.length < 2) fail(403, 'Serve essere direzione in almeno due strutture.');
  const month = /^\d{4}-\d\d$/.test(p.month || '') ? p.month : todayRome().slice(0, 7), n = daysIn(month), a0 = `${month}-01`, z0 = dateOf(month, n - 1);
  const out = [];
  for (const r of rows) {
    const [biz, ds, ms, pubs, occ] = await Promise.all([
      q(db.from('businesses').select('id,name,rules').eq('id', r.business_id).single()),
      q(db.from('departments').select('id').eq('business_id', r.business_id)),
      q(db.from('members').select('id').eq('business_id', r.business_id).eq('active', true)),
      q(db.from('publications').select('department_id').eq('business_id', r.business_id).eq('month', a0)),
      q(db.from('occupancy').select('rooms').eq('business_id', r.business_id).gte('day', a0).lte('day', z0)),
    ]) as any[];
    let kpi: any = null; try { kpi = await H.staff_kpi({ ...r, _all: rows } as any, { month }); } catch (_) { /* niente */ }
    const pend = await q(db.from('leaves').select('id').eq('business_id', r.business_id).eq('status', 'pending')) as any[];
    out.push({ business_id: r.business_id, name: biz.name, people: ms.length, teams: ds.length, published: pubs.length, rooms: occ.reduce((t: number, o: any) => t + (o.rooms || 0), 0),
      hours: kpi?.total?.hours ?? null, cost: kpi?.total?.cost ?? null, staffPerRoom: kpi?.total?.staffPerRoom ?? null, pendingLeaves: pend.length });
  }
  return { month, items: out };
};

/* ---------- Corsi e formazione ---------- */
const tmin = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
function shiftParts(s: any) { const out: [number, number][] = []; const one = (a: string, z: string) => { let e = tmin(z); const st = tmin(a); if (e <= st) e += 1440; out.push([st, e]); };
  one(s.start_time, s.end_time); if (s.start2 && s.end2) one(s.start2, s.end2); return out; }
// richiesta a orario ("impegnato dalle A alle Z", con o senza 8 ore di riposo prima e dopo): turni possibili quel giorno e nei giorni vicini
export function partRules(shifts: any[], a: any) {
  const pad = a.rest ? 480 : 0, A = tmin(a.busy_from) - pad, Z = (a.busy_to === '24:00' ? 1440 : tmin(a.busy_to)) + pad;
  const ok = (s: any, off: number) => shiftParts(s).every(([st, e]) => !(st + off < Z && e + off > A));
  const all = shifts.map((s: any) => s.code), codes = shifts.filter((s: any) => ok(s, 0)).map((s: any) => s.code);
  const prev = shifts.filter((s: any) => ok(s, -1440)).map((s: any) => s.code), next = shifts.filter((s: any) => ok(s, 1440)).map((s: any) => s.code);
  return { codes, prev: prev.length < all.length ? prev : null, next: next.length < all.length ? next : null };
}
// regole per una persona in un giorno di corso, secondo il modo scelto
function courseRules(shifts: any[], c: any, rules: any) {
  const minRest = (rules?.minRest ?? 11) * 60, tr = c.location_type === 'other_site' ? c.travel_min || 0 : 0;
  const a = tmin(c.start) - tr, z = tmin(c.end) + tr, A = a - 30, Z = z + 30;
  const prevOk = (s: any) => shiftParts(s).every(([, e]) => e - 1440 <= A && (c.mode === 'replace' ? a - (e - 1440) >= minRest : true));
  const nextOk = (s: any) => c.mode !== 'replace' || shiftParts(s).every(([st]) => st + 1440 - z >= minRest);
  // il corso ha la precedenza: si fa comunque, qualunque sia il turno o il riposo, senza vincoli sui giorni vicini
  if (c.priority) return { fixed: 'CO' };
  const prev = shifts.filter(prevOk).map((s: any) => s.code), next = shifts.filter(nextOk).map((s: any) => s.code);
  if (c.mode === 'replace') return { fixed: 'CO', prev, next };
  if (c.mode === 'dayoff') return { fixed: 'R', prev: shifts.filter((s: any) => shiftParts(s).every(([, e]) => e - 1440 <= A)).map((s: any) => s.code) };
  if (c.mode === 'within') { const codes = shifts.filter((s: any) => shiftParts(s).some(([st, e]) => st <= tmin(c.start) && e >= tmin(c.end))).map((s: any) => s.code);
    if (!codes.length) return { fixed: 'CO', prev, next, warn: `Nessun turno contiene l'orario ${c.start}–${c.end}: per ${c.title} il corso prende il posto del turno.` };
    return { codes, prev: shifts.filter((s: any) => shiftParts(s).every(([, e]) => e - 1440 <= tmin(c.start))).map((s: any) => s.code) }; }
  // fuori dal turno: niente sovrapposizioni (viaggio e mezz'ora di margine compresi)
  return { codes: shifts.filter((s: any) => shiftParts(s).every(([st, e]) => e <= A || st >= Z)).map((s: any) => s.code), prev: shifts.filter((s: any) => shiftParts(s).every(([, e]) => e - 1440 <= A)).map((s: any) => s.code) };
}
// chi partecipa a quale corso, giorno per giorno
async function courseCells(b: string, from: string, to: string, memberId?: string) {
  const ss = await q(db.from('course_sessions').select('*').eq('business_id', b)) as any[];
  const inR = ss.filter((x: any) => (x.days || []).some((d: string) => d >= from && d <= to)); if (!inR.length) return [];
  const cs = await q(db.from('courses').select('*').in('id', [...new Set(inR.map((x: any) => x.course_id))]).eq('status', 'active')) as any[];
  let pq = db.from('course_people').select('*').in('session_id', inR.map((x: any) => x.id)); if (memberId) pq = pq.eq('member_id', memberId);
  const ps = await q(pq) as any[], out: any[] = [];
  for (const pp of ps) { const c = cs.find((x: any) => x.id === pp.course_id), s = inR.find((x: any) => x.id === pp.session_id); if (!c || !s) continue;
    if (pp.status === 'declined' || pp.status === 'absent' || (!c.mandatory && pp.status === 'invited')) continue;
    for (const d of s.days) if (d >= from && d <= to) out.push({ member_id: pp.member_id, day: d, start: s.start_time, end: s.end_time, mode: c.mode, priority: !!c.priority, location_type: c.location_type, location: c.location, travel_min: c.travel_min, cover_gap: c.cover_gap, counts_hours: c.counts_hours, course_id: c.id, title: c.title, status: pp.status }); }
  return out;
}
// orario personale (es. tirocinante 08:30-15:15 con 45' di pausa): vale ogni volta che la persona è in turno
const orarioSuo = (m: any, code: string) => { const ph = m?.personal_hours; return ph?.start && (!ph.code || ph.code === code) ? orarioAMano(ph.start, ph.end, ph.break_min) : null; };
// solo = le caselle appena messe ("persona|giorno"), anche se sono bloccate; senza, tutte quelle del periodo che non lo sono
async function syncPersonalHours(b: string, ids: string[], from: string, to: string, solo?: Set<string>) {
  if (!ids.length) return;
  const ms = (await q(db.from('members').select('id,personal_hours').in('id', ids)) as any[]).filter((m: any) => m.personal_hours?.start);
  if (!ms.length) return;
  const cos = new Set((await q(db.from('shift_types').select('code').eq('business_id', b).eq('is_course', true)) as any[]).map((x: any) => x.code));
  const locks = new Set(solo ? [] : (await q(db.from('cell_locks').select('member_id,day').in('member_id', ms.map((m: any) => m.id)).gte('day', from).lte('day', to)) as any[]).map((x: any) => x.member_id + '|' + x.day));
  for (const m of ms) {
    const asg = await q(db.from('assignments').select('day,code').eq('member_id', m.id).gte('day', from).lte('day', to)) as any[];
    for (const a of asg) { const o = orarioSuo(m, a.code), k = m.id + '|' + a.day; if (!o || cos.has(a.code) || (solo ? !solo.has(k) : locks.has(k))) continue;
      await db.from('assignments').update(o).eq('member_id', m.id).eq('day', a.day).eq('code', a.code); } }
}
const permitRows = async (ids: string[], from: string, to: string) => (await q(db.from('leaves').select('*').in('member_id', ids).gte('time_from', '00:00').gte('date_from', addDays(from, -2)).lte('date_from', addDays(to, 2))) as any[]).filter((l) => l.status === 'approved' || l.cut);
// caselle e turni di chi ha un permesso, per i mesi che servono
async function permitCells(rows: any[]) {
  const ids = [...new Set(rows.map((l) => l.member_id))] as string[], gg = rows.map((l) => l.date_from).sort(), z1 = monthOf(gg[gg.length - 1]);
  const a0 = addDays(dateOf(monthOf(gg[0]), 0), -1), z0 = addDays(dateOf(z1, daysIn(z1) - 1), 1);
  const [ms, asg, loans] = await Promise.all([
    q(db.from('members').select('id,department_id').in('id', ids)),
    qAll(() => db.from('assignments').select('member_id,day,code,custom_start,custom_end,custom_start2,custom_end2,custom_break,custom_ref').in('member_id', ids).gte('day', a0).lte('day', z0).order('day').order('member_id')),
    q(db.from('loans').select('member_id,day,department_id,code').in('member_id', ids).gte('day', a0).lte('day', z0)),
  ]) as any[];
  const depOf = (id: string) => ms.find((m: any) => m.id === id)?.department_id, mesi = new Set<string>(asg.map((x: any) => `${x.member_id}|${x.day.slice(0, 7)}`));
  const sh = await q(db.from('shift_types').select('*').in('department_id', [...new Set([...ms, ...loans].map((x: any) => x.department_id).filter(Boolean))])) as any[];
  const turno = (dep: any, c: string) => sh.find((s: any) => s.department_id === dep && s.code === c);
  // chi in quel mese riposa sempre: i turni ci sono lo stesso, se ce li hanno i colleghi
  for (const k of new Set(rows.filter((l) => depOf(l.member_id)).map((l) => `${l.member_id}|${monthOf(l.date_from)}`))) { if (mesi.has(k)) continue; const [id, mm] = k.split('|');
    const col = await q(db.from('members').select('id').eq('department_id', depOf(id)).eq('active', true)) as any[];
    if ((await q(db.from('assignments').select('day').in('member_id', col.map((x) => x.id)).gte('day', dateOf(mm, 0)).lte('day', dateOf(mm, daysIn(mm) - 1)).limit(1)) as any[]).length) mesi.add(k); }
  return new Map(ids.map((id) => {
    const caselle: Record<string, any> = {};
    for (const x of loans) if (x.member_id === id) caselle[x.day] = { code: x.code, prestito: turno(x.department_id, x.code) };
    for (const x of asg) if (x.member_id === id) caselle[x.day] = x;
    return [id, { caselle, turno: (c: string) => turno(depOf(id), c), fatto: (mm: string) => mesi.has(`${id}|${mm}`) }];
  }));
}
// scrive su una casella solo se è ancora quella letta (stesso turno, stesso orario)
const seUguale = (w: any, id: string, x: any) => { w = w.eq('member_id', id).eq('day', x.day).eq('code', x.code); for (const [k, v] of Object.entries(x.letti)) w = v == null ? w.is(k, null) : w.eq(k, v); return w; };
// Permessi di poche ore: dopo ogni cambio di turni gli orari accorciati e le ore scalate tornano a posto (il conto è in permessi.js).
// Due richieste insieme sulla stessa persona non si pestano: si legge prima la memoria e poi le caselle, si scrive nello stesso ordine e
// solo su quello che si è letto; chi trova qualcosa di cambiato ricomincia, e chi ha scritto rilegge finché non c'è più niente da fare.
// Torna le caselle cambiate, per chi deve avvisare
async function syncPermits(b: string, who: string[], from: string, to: string, meta: Meta & { rifatti?: Set<string> } = {}) {
  const cambiate: any[] = [], fatte = new Set<string>(); let ids = [...new Set(who)];
  for (let giro = 1; ids.length; giro++) {
    const ancora = new Set<string>(); let guasto: any = null, scontri = 0;
    try {
      const rows = await permitRows(ids, from, to);
      if (rows.length) await Promise.all([...(await permitCells(rows))].map(async ([id, c]) => { try {
        const permessi = rows.filter((l) => l.member_id === id);
        const r = sistema({ ...c, permessi, da: addDays(from, -1), a: addDays(to, 1), rifatto: (g: string) => !fatte.has(id) && !!meta.rifatti?.has(`${id}|${g}`) }), nuovi = r.permessi.filter((x: any) => x.diverso);
        if (!nuovi.length && !r.cambi.length) return;
        ancora.add(id);
        for (const x of nuovi) { const l = permessi.find((y) => y.id === x.id)!;
          if (!(await q(db.from('leaves').update({ hours: x.hours, cut: x.cut, cut_n: l.cut_n + 1 }).eq('id', l.id).eq('cut_n', l.cut_n).eq('status', l.status).select('id')) as any[]).length) { scontri++; return; } }
        fatte.add(id);
        for (const x of r.cambi) {
          const su = await q(seUguale(x.riposo ? db.from('assignments').delete() : db.from('assignments').update(x.orari), id, x).select('skill')) as any[];
          if (!su.length) { scontri++; return; }
          cambiate.push({ ...x, member_id: id });
          if (x.riposo) await db.from('change_log').insert({ business_id: b, batch: meta.batch || crypto.randomUUID(), member_id: id, day: x.day, old_code: x.code, new_code: 'R', old_skill: su[0].skill ?? null, new_skill: null, actor: meta.actor || null, source: meta.source || 'manuale' });
        }
      } catch (e) { guasto = e; ancora.add(id); } }));
      ids = [...ancora];
    } catch (e) { guasto = e; }
    if (!guasto && !scontri) { if (giro > 4) break; continue; }
    if (giro > 7) { if (guasto) throw guasto; fail(409, 'Il turno nel frattempo è cambiato.'); }
    await new Promise((r) => setTimeout(r, giro * (10 + Math.random() * 40)));
  }
  return cambiate;
}
// una notte accorciata può cominciare dopo mezzanotte: il giorno vero è quello dopo
const giornoVero = (day: string, s: any, a: any) => addDays(day, Math.floor(pezzi(s, a)[0][0] / 1440));
// mesi già pubblicati di un reparto, tra quelli di questi giorni: una bozza non si svela a chi ci lavora
async function mesiPub(dep: string | null | undefined, giorni: string[]) {
  const mm = [...new Set(giorni.map((g) => g.slice(0, 8) + '01'))];
  return new Set<string>(dep && mm.length ? (await q(db.from('publications').select('month').eq('department_id', dep).in('month', mm)) as any[]).map((x) => String(x.month).slice(0, 7)) : []);
}
// l'orario di un giorno, da dire a chi lavora
const dirOre = (day: string, s: any, a: any): Txt => { const dd = giornoVero(day, s, a).split('-').reverse().slice(0, 2).join('/'), ore = testoOre(s, a); return [`🕘 Il tuo orario del ${dd}: ${ore}.`, `🕘 Your hours on ${dd}: ${ore}.`]; };
const oraRiposo = (day: string): Txt => [`Turno cambiato: ${fmt(day)} ora sei di riposo.`, `Shift changed: you're now off on ${fmtE(day)}.`];
// caselle cambiate da un permesso in turni già pubblicati: la persona lo sa subito
async function avvisaOre(m: Member, cambiate: any[]) {
  const xs = [...new Map(cambiate.filter((x) => x.member_id === m.id && x.day >= todayRome()).map((x) => [x.day, x])).values()]; if (!xs.length) return;
  const pub = await mesiPub(m.department_id, xs.map((x) => x.day)), sh = await q(db.from('shift_types').select('*').eq('department_id', m.department_id)) as any[];
  for (const x of xs) if (pub.has(monthOf(x.day))) await notify(m, x.riposo ? oraRiposo(x.day) : dirOre(x.day, sh.find((s) => s.code === x.code), x.orari));
}
// un turno messo quel giorno a quella persona cadrebbe dentro un suo permesso approvato?
async function permitOn(memberId: string, day: string, shift: any, orari: any = null) {
  const ls = shift && !shift.is_course ? await q(db.from('leaves').select('id,date_from,time_from,time_to,back').eq('member_id', memberId).eq('status', 'approved').gte('time_from', '00:00').gte('date_from', addDays(day, -1)).lte('date_from', addDays(day, 1))) as any[] : [];
  const x = ls.length ? effetto(shift, orari, day, ls) : null;
  return x?.tocca ? { vuoto: x.vuoto, l: ls.find((l) => x.minuti[l.id] != null) } : null;
}
// che cosa cambia nei turni se si approva un permesso: con il rientro e, se cade a metà turno, anche senza
async function permitViews(ls: any[]) {
  const out = new Map<string, any>(); if (!ls.length) return out;
  const gg = ls.map((l) => l.date_from).sort(), altri = await permitRows([...new Set(ls.map((l) => l.member_id))] as string[], gg[0], gg[gg.length - 1]), C = await permitCells(ls.concat(altri));
  for (const l of ls) {
    const c = C.get(l.member_id)!, da = addDays(l.date_from, -1), a = addDays(l.date_from, 1);
    const prova = (back: boolean) => { const r = sistema({ ...c, da, a, permessi: altri.filter((x) => x.member_id === l.member_id && x.id !== l.id).concat({ ...l, status: 'approved', mode: 'short', back, cut: null }) });
      return { hours: r.permessi.find((x: any) => x.id === l.id)!.hours, shifts: r.cambi.map((x: any) => riga(x.day, x.code, x.riposo ? null : x.orari)) }; };
    const riga = (day: string, code: string, orari: any) => { const s = c.turno(code); return { day, code, name: s.name, on: orari ? giornoVero(day, s, orari) : day, before: testoOre(s, c.caselle[day]), after: orari ? testoOre(s, orari) : null }; };
    const si = prova(true), no = prova(false), x = c.caselle[l.date_from], suo = x && !x.prestito && c.turno(x.code);
    // giorno libero: via i turni che toccano quelle ore e quello del giorno, anche se il permesso non lo tocca (un corso resta)
    const off = si.shifts.map((y: any) => ({ ...y, on: y.day, after: null }));
    if (suo && !suo.is_course && !off.some((y: any) => y.day === l.date_from)) off.push(riga(l.date_from, x.code, null));
    out.set(l.id, { made: c.fatto(monthOf(l.date_from)), ...si, off, noBack: JSON.stringify(si.shifts) === JSON.stringify(no.shifts) ? null : no });
  }
  return out;
}
async function syncCourseTimes(b: string, ids: string[], from: string, to: string) {
  const cells = (await courseCells(b, from, to)).filter((c: any) => ids.includes(c.member_id)); if (!cells.length) return;
  const cos = new Set((await q(db.from('shift_types').select('code').eq('business_id', b).eq('is_course', true)) as any[]).map((x: any) => x.code));
  const asg = await q(db.from('assignments').select('member_id,day,code').eq('business_id', b).in('member_id', [...new Set(cells.map((c: any) => c.member_id))]).gte('day', from).lte('day', to)) as any[];
  for (const a of asg) { if (!cos.has(a.code)) continue; const c = cells.find((x: any) => x.member_id === a.member_id && x.day === a.day); if (c) await db.from('assignments').update({ custom_start: c.start, custom_end: c.end }).eq('member_id', a.member_id).eq('day', a.day); }
}
async function ensureCourseShift(me: Me, depId: string, s0: any) {
  const sh = await q(db.from('shift_types').select('code,is_course').eq('department_id', depId)) as any[];
  if (sh.some((x: any) => x.is_course)) return;
  const code = ['CO', 'FO', 'CR', 'KK'].find((c) => !sh.some((x: any) => x.code === c)) || 'CX';
  await q(db.from('shift_types').insert({ business_id: me.business_id, department_id: depId, code, name: 'Corso', start_time: s0.start_time, end_time: s0.end_time, need: 0, color: '#5E5CE6', position: 99, is_course: true }));
}
const CAT = ['formazione', 'sicurezza', 'haccp', 'lingue', 'riunione', 'visita', 'altro'];
H.course_save = async (me, p) => {
  needMember(me);
  const title = String(p.title || '').trim().slice(0, 80); if (!title) fail(400, 'Dai un nome al corso.');
  const t = /^\d\d:\d\d$/;
  const sessions = (Array.isArray(p.sessions) ? p.sessions : []).map((x: any) => ({ id: x.id || null, days: [...new Set((x.days || []).filter(isDate))].sort() as string[], start_time: x.start_time, end_time: x.end_time, capacity: Number(x.capacity) > 0 ? Math.round(Number(x.capacity)) : null }))
    .filter((x: any) => x.days.length && t.test(x.start_time) && t.test(x.end_time));
  if (!sessions.length) fail(400, 'Aggiungi almeno un\'edizione con giorni e orario.');
  if (sessions.some((x: any) => x.days.length > 31)) fail(400, 'Un\'edizione può avere al massimo 31 giorni.');
  const ids = [...new Set((p.people || []).map((x: any) => x.member_id))] as string[];
  if (!ids.length) fail(400, 'Scegli chi partecipa.');
  const ms = await q(db.from('members').select('*').eq('business_id', me.business_id).in('id', ids).eq('active', true)) as Member[];
  for (const m of ms) await needMemberEditor(me, m);
  const row = { business_id: me.business_id, title, category: CAT.includes(p.category) ? p.category : 'formazione',
    location_type: ['onsite', 'other_site', 'online'].includes(p.location_type) ? p.location_type : 'onsite', location: String(p.location || '').trim().slice(0, 160) || null,
    travel_min: p.location_type === 'other_site' ? Math.max(0, Math.min(600, Math.round(Number(p.travel_min) || 0))) : 0,
    mode: ['replace', 'within', 'extra', 'dayoff'].includes(p.mode) ? p.mode : 'replace', priority: !!p.priority, counts_hours: p.counts_hours !== false, mandatory: p.mandatory !== false, cover_gap: !!p.cover_gap,
    valid_months: Number(p.valid_months) > 0 ? Math.min(120, Math.round(Number(p.valid_months))) : null, notes: String(p.notes || '').trim().slice(0, 600) || null };
  let id = p.id, old: any[] = [];
  if (id) { const ex = (await q(db.from('courses').select('*').eq('id', id).eq('business_id', me.business_id)) as any[])[0]; if (!ex) fail(404, 'Corso non trovato.');
    old = await q(db.from('course_people').select('*').eq('course_id', id)) as any[];
    for (const o of old) { const m = await q(db.from('members').select('*').eq('id', o.member_id).single()) as Member; await needMemberEditor(me, m); }
    await q(db.from('courses').update(row).eq('id', id)); await q(db.from('course_sessions').delete().eq('course_id', id)); }
  else id = (await q(db.from('courses').insert({ ...row, created_by: me.id }).select('id').single()) as any).id;
  const sess = await q(db.from('course_sessions').insert(sessions.map((x: any) => ({ course_id: id, business_id: me.business_id, days: x.days, start_time: x.start_time, end_time: x.end_time, capacity: x.capacity }))).select('*')) as any[];
  const ordered = sessions.map((x: any) => sess.find((y: any) => y.days.join() === x.days.join() && y.start_time === x.start_time && y.end_time === x.end_time && !(y as any)._u && ((y as any)._u = 1)));
  // partecipanti: edizione scelta, oppure distribuiti per non svuotare un team nello stesso giorno
  const load = ordered.map(() => 0), perTeam: Record<string, number[]> = {}, people: any[] = [];
  const list = ms.toSorted((a: any, z: any) => String(a.department_id).localeCompare(String(z.department_id)) || a.name.localeCompare(z.name));
  for (const m of list) { const want = (p.people || []).find((x: any) => x.member_id === m.id) || {};
    let si = Number.isInteger(want.session) && want.session >= 0 && want.session < ordered.length ? want.session : -1;
    if (si < 0 && p.distribute && ordered.length > 1) { const pt = (perTeam[m.department_id || '-'] ||= ordered.map(() => 0));
      const cand = ordered.map((s: any, i: number) => i).filter((i: number) => !ordered[i].capacity || load[i] < ordered[i].capacity);
      si = (cand.length ? cand : ordered.map((_: any, i: number) => i)).sort((x: number, y: number) => pt[x] - pt[y] || load[x] - load[y])[0]; pt[si]++; }
    if (si < 0) { si = ordered.findIndex((s: any, i: number) => !s.capacity || load[i] < s.capacity); if (si < 0) si = 0; }
    load[si]++;
    const prev = old.find((o: any) => o.member_id === m.id);
    people.push({ course_id: id, session_id: ordered[si].id, member_id: m.id, business_id: me.business_id, status: prev && prev.status !== 'invited' ? prev.status : (row.mandatory ? 'confirmed' : 'invited') }); }
  const full = ordered.map((s: any, i: number) => s.capacity && load[i] > s.capacity ? i + 1 : 0).filter(Boolean);
  await q(db.from('course_people').delete().eq('course_id', id));
  await q(db.from('course_people').insert(people));
  for (const dep of [...new Set(ms.map((m: any) => m.department_id).filter(Boolean))]) await ensureCourseShift(me, dep as string, ordered[0]);
  const where = row.location_type === 'onsite' ? `in sede${row.location ? ' (' + row.location + ')' : ''}` : row.location_type === 'online' ? 'online' : `${row.location || 'altra sede'}`;
  const whereE = row.location_type === 'onsite' ? `on site${row.location ? ' (' + row.location + ')' : ''}` : row.location_type === 'online' ? 'online' : `${row.location || 'another location'}`;
  for (const pp of people) { const s = ordered.find((x: any) => x.id === pp.session_id), m = ms.find((x: any) => x.id === pp.member_id);
    await notify(m, [`${p.id ? 'Corso aggiornato' : 'Nuovo corso'}: ${title} · ${s.days.map(fmt).join(', ')} ${s.start_time}–${s.end_time} · ${where}.${row.mandatory ? '' : ' Conferma la partecipazione da Il mio planning.'}`,
      `${p.id ? 'Course updated' : 'New course'}: ${title} · ${s.days.map(fmtE).join(', ')} ${s.start_time}–${s.end_time} · ${whereE}.${row.mandatory ? '' : ' Confirm from My schedule that you will attend.'}`]); }
  await log(me.business_id, `${me.name} ha ${p.id ? 'modificato' : 'creato'} il corso "${title}" (${people.length} persone).`);
  return { ok: true, id, message: `Corso salvato: ${people.length} partecipanti${full.length ? ` · attenzione, edizione ${full.join(', ')} oltre i posti` : ''}.` };
};
H.courses = async (me, p) => {
  needMember(me);
  const teams = await myEditTeams(me); if (!teams.length && me.role !== 'manager') fail(403, 'Riservato a chi fa i turni.');
  const [cs, ss, ps, ms] = await Promise.all([
    q(db.from('courses').select('*').eq('business_id', me.business_id).order('created_at', { ascending: false }).limit(300)),
    q(db.from('course_sessions').select('*').eq('business_id', me.business_id)),
    q(db.from('course_people').select('*').eq('business_id', me.business_id)),
    q(db.from('members').select('id,name,department_id,active').eq('business_id', me.business_id)),
  ]) as any[];
  const tids = new Set(teams.map((d: any) => d.id)), mine = (m: any) => me.role === 'manager' || (m && tids.has(m.department_id));
  const mOf = new Map(ms.map((m: any) => [m.id, m]));
  const items = cs.map((c: any) => { const sess = ss.filter((s: any) => s.course_id === c.id).sort((a: any, z: any) => a.days[0] < z.days[0] ? -1 : 1);
    const people = ps.filter((x: any) => x.course_id === c.id).map((x: any) => ({ ...x, name: (mOf.get(x.member_id) as any)?.name || '—', department_id: (mOf.get(x.member_id) as any)?.department_id || null, session: sess.findIndex((s: any) => s.id === x.session_id) }));
    return { ...c, sessions: sess, people, first: sess[0]?.days[0] || null, last: sess.reduce((z: string, s: any) => s.days[s.days.length - 1] > z ? s.days[s.days.length - 1] : z, '') }; })
    .filter((c: any) => c.people.some((x: any) => mine(mOf.get(x.member_id))) || c.created_by === me.id);
  // scadenze della formazione obbligatoria (HACCP, sicurezza…): ultima presenza + validità
  const exp: Record<string, any> = {};
  for (const c of items) if (c.valid_months && c.status === 'active') for (const x of c.people) if (x.status === 'attended') { const s = c.sessions[x.session]; if (!s) continue;
    const done = s.days[s.days.length - 1], dt = new Date(done + 'T12:00:00Z'); dt.setUTCMonth(dt.getUTCMonth() + c.valid_months); const until = dt.toISOString().slice(0, 10);
    const k = `${x.member_id}|${c.title.toLowerCase()}`; if (!exp[k] || exp[k].until < until) exp[k] = { member_id: x.member_id, name: x.name, title: c.title, done, until }; }
  const lim = addDays(todayRome(), 60);
  return { items, expiring: Object.values(exp).filter((e: any) => e.until <= lim && (mine(mOf.get(e.member_id)))).sort((a: any, z: any) => a.until < z.until ? -1 : 1) };
};
// conflitti con i turni attuali e giorni da rifare, team per team
H.course_check = async (me, p) => {
  needMember(me);
  const c = (await q(db.from('courses').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0]; if (!c) fail(404, 'Corso non trovato.');
  const ss = await q(db.from('course_sessions').select('*').eq('course_id', c.id)) as any[], ps = await q(db.from('course_people').select('*').eq('course_id', c.id)) as any[];
  const ms = await q(db.from('members').select('id,name,department_id').in('id', ps.map((x: any) => x.member_id).concat(['00000000-0000-0000-0000-000000000000']))) as any[];
  const days = [...new Set(ss.flatMap((s: any) => s.days))].sort() as string[]; if (!days.length) return { conflicts: [], teams: [] };
  const [asg, shifts, biz, ds] = await Promise.all([
    q(db.from('assignments').select('member_id,day,code').eq('business_id', me.business_id).gte('day', addDays(days[0], -1)).lte('day', addDays(days[days.length - 1], 1))),
    q(db.from('shift_types').select('*').eq('business_id', me.business_id)),
    q(db.from('businesses').select('rules').eq('id', me.business_id).single()),
    q(db.from('departments').select('id,name').eq('business_id', me.business_id)),
  ]) as any[];
  const codeOf = (id: string, d: string) => (asg.find((a: any) => a.member_id === id && a.day === d) || {}).code || 'R';
  const out: any[] = [], teamDays: Record<string, Set<string>> = {};
  for (const pp of ps) { if (pp.status === 'declined' || (!c.mandatory && pp.status === 'invited')) continue; const m = ms.find((x: any) => x.id === pp.member_id); if (!m) continue; const s = ss.find((x: any) => x.id === pp.session_id); if (!s) continue;
    const sh = shifts.filter((x: any) => x.department_id === m.department_id && !x.is_course), coC = shifts.find((x: any) => x.department_id === m.department_id && x.is_course)?.code;
    for (const d of s.days) { const rr = courseRules(sh, { ...c, start: s.start_time, end: s.end_time, title: c.title }, biz.rules), now = codeOf(m.id, d), pv = codeOf(m.id, addDays(d, -1)), nx = codeOf(m.id, addDays(d, 1));
      const why: string[] = [];
      if (rr.fixed === 'CO' && now !== coC) why.push(now === 'R' ? 'il corso non è segnato nei turni' : `ha il turno ${now}`);
      if (rr.fixed === 'R' && now !== 'R') why.push(`ha il turno ${now} nel giorno libero del corso`);
      if (rr.codes && now !== 'R' && !rr.codes.includes(now)) why.push(`il turno ${now} non è compatibile con l'orario`);
      if (rr.prev && pv !== 'R' && sh.some((x: any) => x.code === pv) && !rr.prev.includes(pv)) why.push(`il giorno prima fa ${pv}: riposo troppo corto`);
      if (rr.next && nx !== 'R' && sh.some((x: any) => x.code === nx) && !rr.next.includes(nx)) why.push(`il giorno dopo fa ${nx}: riposo troppo corto`);
      if (rr.warn) why.push(rr.warn);
      if (why.length) { out.push({ member_id: m.id, name: m.name, department_id: m.department_id, day: d, now, why }); (teamDays[m.department_id] ||= new Set()).add(d); }
      else (teamDays[m.department_id] ||= new Set()); } }
  const tids = new Set((await myEditTeams(me)).map((d: any) => d.id));
  return { conflicts: out, days, teams: Object.entries(teamDays).map(([id, s]) => ({ id, name: ds.find((d: any) => d.id === id)?.name || '—', conflictDays: [...s].sort(), canEdit: me.role === 'manager' || tids.has(id),
    months: [...new Set(days.map((d) => d.slice(0, 7)))] })) };
};
H.course_respond = async (me, p) => {
  needMember(me);
  const st = p.status === 'declined' ? 'declined' : 'confirmed';
  const r = await q(db.from('course_people').update({ status: st, note: String(p.note || '').slice(0, 200) || null }).eq('course_id', p.course_id).eq('member_id', me.id).select()) as any[];
  if (!r.length) fail(404, 'Non sei tra i partecipanti.');
  const c = await q(db.from('courses').select('*').eq('id', p.course_id).single()) as any;
  if (st === 'declined' && c.mandatory) fail(400, 'Il corso è obbligatorio: se non puoi, parlane con il tuo responsabile.');
  if (c.created_by) { const cr = (await q(db.from('members').select('*').eq('id', c.created_by)) as any[])[0]; await notify(cr, [`${me.name} ${st === 'confirmed' ? 'partecipa' : 'non partecipa'} a "${c.title}".`, `${me.name} ${st === 'confirmed' ? 'is attending' : 'is not attending'} "${c.title}".`]); }
  return { ok: true };
};
H.course_attendance = async (me, p) => {
  needMember(me);
  const m = await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member; await needMemberEditor(me, m);
  await q(db.from('course_people').update({ status: p.status === 'absent' ? 'absent' : 'attended' }).eq('course_id', p.course_id).eq('member_id', m.id));
  return { ok: true };
};
H.course_cancel = async (me, p) => {
  needMember(me);
  const c = (await q(db.from('courses').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0]; if (!c) fail(404, 'Corso non trovato.');
  const ps = await q(db.from('course_people').select('*').eq('course_id', c.id)) as any[], ss = await q(db.from('course_sessions').select('*').eq('course_id', c.id)) as any[];
  for (const pp of ps) { const m = await q(db.from('members').select('*').eq('id', pp.member_id).single()) as Member; await needMemberEditor(me, m); }
  await q(db.from('courses').update({ status: 'cancelled' }).eq('id', c.id));
  const cos = new Set((await q(db.from('shift_types').select('code').eq('business_id', me.business_id).eq('is_course', true)) as any[]).map((x: any) => x.code));
  let freed = 0;
  for (const pp of ps) { const s = ss.find((x: any) => x.id === pp.session_id); if (!s) continue;
    const a = await q(db.from('assignments').select('day,code').eq('member_id', pp.member_id).in('day', s.days)) as any[];
    const rm = a.filter((x: any) => cos.has(x.code)).map((x: any) => x.day); if (rm.length) { await q(db.from('assignments').delete().eq('member_id', pp.member_id).in('day', rm)); freed += rm.length;
      const gg = rm.toSorted(); await syncPermits(me.business_id, [pp.member_id], gg[0], gg[gg.length - 1], { actor: me.id }); }
    const m = await q(db.from('members').select('*').eq('id', pp.member_id).single()) as Member; if (pp.status !== 'declined') await notify(m, [`Il corso "${c.title}" è stato annullato.`, `The course "${c.title}" has been cancelled.`]); }
  return { ok: true, message: freed ? `Corso annullato: ${freed} giorni di corso tolti dai turni, rigenera quei giorni per coprirli.` : 'Corso annullato.' };
};
H.course_my = async (me) => {
  needMember(me);
  const cells = await courseCells(me.business_id, addDays(todayRome(), -1), addDays(todayRome(), 180), me.id);
  const pp = await q(db.from('course_people').select('*').eq('member_id', me.id)) as any[];
  const cs = pp.length ? await q(db.from('courses').select('*').in('id', pp.map((x: any) => x.course_id)).eq('status', 'active')) as any[] : [];
  const ss = cs.length ? await q(db.from('course_sessions').select('*').in('course_id', cs.map((c: any) => c.id))) as any[] : [];
  const items = pp.map((x: any) => { const c = cs.find((y: any) => y.id === x.course_id), s = ss.find((y: any) => y.id === x.session_id); if (!c || !s) return null;
    if (s.days[s.days.length - 1] < addDays(todayRome(), -1)) return null; return { course_id: c.id, title: c.title, category: c.category, mode: c.mode, mandatory: c.mandatory, location_type: c.location_type, location: c.location, travel_min: c.travel_min, notes: c.notes, days: s.days, start: s.start_time, end: s.end_time, status: x.status }; }).filter(Boolean);
  return { items: items.sort((a: any, z: any) => a.days[0] < z.days[0] ? -1 : 1), cells: cells.length };
};

/* ---------- Responsabili e direzione: settimana, costi, avvisi, modelli, delega, commenti ---------- */
async function myEditTeams(me: Me) {
  const ds = await q(db.from('departments').select('*').eq('business_id', me.business_id).order('position')) as any[];
  return me.role === 'manager' ? ds : ds.filter((d: any) => schedulesDept(me, d));
}
H.week_view = async (me, p) => {
  needMember(me);
  const from = isDate(p.from) ? p.from : todayRome(), to = addDays(from, 6);
  let teams = await myEditTeams(me);
  if (!teams.length) { const ds = await q(db.from('departments').select('*').eq('id', me.department_id || '00000000-0000-0000-0000-000000000000')) as any[]; teams = ds; }
  if (!teams.length) fail(403, 'Nessun team da mostrare.');
  const tids = teams.map((d: any) => d.id);
  const [ms, asg, lv, pubs, occ, cm] = await Promise.all([
    q(db.from('members').select('id,name,department_id,job').eq('business_id', me.business_id).eq('active', true).in('department_id', tids).order('name')),
    q(db.from('assignments').select('member_id,day,code,custom_start,custom_end,custom_start2,custom_end2,custom_break').eq('business_id', me.business_id).gte('day', from).lte('day', to)),
    q(db.from('leaves').select('member_id,date_from,date_to,kind').eq('business_id', me.business_id).eq('status', 'approved').is('time_from', null).lte('date_from', to).gte('date_to', from)),
    q(db.from('publications').select('department_id,month').in('department_id', tids)),
    q(db.from('occupancy').select('day,rooms').eq('business_id', me.business_id).gte('day', from).lte('day', to)),
    me.role === 'manager' || teams.some((d: any) => schedulesDept(me, d)) ? q(db.from('day_comments').select('*').eq('business_id', me.business_id).gte('day', from).lte('day', to).order('created_at')) : Promise.resolve([]),
  ]) as any[];
  const days = [...Array(7).keys()].map((i) => addDays(from, i));
  const editable = new Set((await myEditTeams(me)).map((d: any) => d.id));
  const isPub = (dep: string, day: string) => pubs.some((x: any) => x.department_id === dep && x.month === `${day.slice(0, 7)}-01`);
  const names = new Map(ms.map((m: any) => [m.id, m.name]));
  return { from, days, occupancy: Object.fromEntries(occ.map((o: any) => [o.day, o.rooms])),
    comments: cm.filter((c: any) => !c.department_id || tids.includes(c.department_id)).map((c: any) => ({ ...c, author_name: names.get(c.author) || '' })),
    teams: teams.map((d: any) => ({ id: d.id, name: d.name, members: ms.filter((m: any) => m.department_id === d.id).map((m: any) => ({ id: m.id, name: m.name, job: m.job,
      cells: days.map((day) => { if (!editable.has(d.id) && !isPub(d.id, day)) return { code: '' };
        const l = lv.find((x: any) => x.member_id === m.id && x.date_from <= day && x.date_to >= day); if (l) return { code: !editable.has(d.id) && m.id !== me.id ? 'AS' : l.kind === 'permesso' ? 'PE' : 'FE' };
        const a = asg.find((x: any) => x.member_id === m.id && x.day === day); return a ? { code: a.code, t: a.custom_start ? `${a.custom_start}-${a.custom_end}${a.custom_start2 ? ` ${a.custom_start2}-${a.custom_end2}` : ''}` : null } : { code: 'R' }; }) })) })) };
};
H.day_comment = async (me, p) => {
  needMember(me);
  const teams = await myEditTeams(me);
  if (!teams.length) fail(403, 'I commenti sono riservati ai responsabili.');
  if (p.delete) { const c = (await q(db.from('day_comments').select('*').eq('id', p.delete).eq('business_id', me.business_id)) as any[])[0]; if (!c) fail(404, 'Non trovato.');
    if (c.author !== me.id && me.role !== 'manager') fail(403, 'Puoi cancellare solo i tuoi commenti.'); await q(db.from('day_comments').delete().eq('id', c.id)); return { ok: true }; }
  if (!isDate(p.day)) fail(400, 'Data non valida.');
  const text = String(p.text || '').trim().slice(0, 600); if (!text) fail(400, 'Scrivi il commento.');
  if (p.department_id && !teams.some((d: any) => d.id === p.department_id)) fail(403, 'Non gestisci questo team.');
  await q(db.from('day_comments').insert({ business_id: me.business_id, department_id: p.department_id || null, day: p.day, text, author: me.id }));
  return { ok: true };
};
// costo del personale e personale per camera occupata
H.staff_kpi = async (me, p) => {
  const rules = await needDirection(me);
  const month = /^\d{4}-\d\d$/.test(p.month || '') ? p.month : todayRome().slice(0, 7), a0 = `${month}-01`, z0 = dateOf(month, daysIn(month) - 1), b = me.business_id;
  const [ds, ms, asg, sh, cts, occ] = await Promise.all([
    q(db.from('departments').select('id,name').eq('business_id', b).order('position')),
    q(db.from('members').select('id,name,department_id').eq('business_id', b)),
    q(db.from('assignments').select('member_id,day,code,custom_start,custom_end,custom_start2,custom_end2,custom_break').eq('business_id', b).gte('day', a0).lte('day', z0)),
    q(db.from('shift_types').select('*').eq('business_id', b)),
    q(db.from('contracts').select('member_id,hourly_cost').eq('business_id', b)),
    q(db.from('occupancy').select('day,rooms').eq('business_id', b).gte('day', a0).lte('day', z0)),
  ]) as any[];
  const t = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5)), one = (a: string, z: string) => { let d = t(z) - t(a); if (d <= 0) d += 1440; return d / 60; };
  const defCost = baseHourly(rules), mOf = new Map(ms.map((m: any) => [m.id, m])), cOf = new Map(cts.map((c: any) => [c.member_id, c.hourly_cost]));
  const roomNights = occ.reduce((x: number, o: any) => x + (o.rooms || 0), 0), occDays = occ.filter((o: any) => o.rooms > 0).length;
  const teams = ds.map((d: any) => ({ id: d.id, name: d.name, hours: 0, shifts: 0, cost: 0, missingCost: 0 }));
  for (const a of asg) { const m: any = mOf.get(a.member_id); if (!m) continue; const tm = teams.find((x: any) => x.id === m.department_id); if (!tm) continue;
    const s = sh.find((x: any) => x.department_id === m.department_id && x.code === a.code); if (!s) continue;
    const hrs = netMinutes(s, a) / 60;
    const c = cOf.get(a.member_id) != null ? Number(cOf.get(a.member_id)) : defCost; tm.hours += hrs; tm.shifts++; tm.cost += hrs * c; if (!c) tm.missingCost += hrs; }
  const r1 = (x: number) => Math.round(x * 10) / 10, r2 = (x: number) => Math.round(x * 100) / 100;
  const out = teams.filter((x: any) => x.shifts).map((x: any) => ({ ...x, hours: r1(x.hours), cost: Math.round(x.cost), missingCost: r1(x.missingCost),
    hoursPerRoom: roomNights ? r2(x.hours / roomNights) : null, staffPerRoom: roomNights ? r2(x.shifts / roomNights) : null, costPerRoom: roomNights && x.cost ? r2(x.cost / roomNights) : null }));
  const tot = out.reduce((a: any, x: any) => ({ hours: a.hours + x.hours, shifts: a.shifts + x.shifts, cost: a.cost + x.cost, missingCost: a.missingCost + x.missingCost }), { hours: 0, shifts: 0, cost: 0, missingCost: 0 });
  return { month, defaultCost: defCost, roomNights, occDays, totalRooms: rules.totalRooms || null, teams: out,
    total: { ...tot, hours: r1(tot.hours), hoursPerRoom: roomNights ? r2(tot.hours / roomNights) : null, staffPerRoom: roomNights ? r2(tot.shifts / roomNights) : null, costPerRoom: roomNights && tot.cost ? r2(tot.cost / roomNights) : null } };
};
H.set_default_cost = async (me, p) => {
  needManager(me);
  const biz = await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any;
  const v = Math.min(500, Math.max(0, Number(p.cost) || 0));
  await q(db.from('businesses').update({ rules: { ...(biz.rules || {}), hourlyCost: v, ...(biz.rules?.directorReport ? { directorReport: { ...biz.rules.directorReport, hourlyCost: v } } : {}) } }).eq('id', me.business_id));
  return { ok: true };
};
// avvisi intelligenti: solo per chi fa i turni
H.alerts = async (me, p) => {
  needMember(me);
  const teams = await myEditTeams(me); if (!teams.length) return { items: [] };
  if (p.refresh) await db.rpc('run_smart_alerts');
  const rows = await q(db.from('alert_log').select('*').eq('business_id', me.business_id).in('department_id', teams.map((d: any) => d.id)).gte('created_at', new Date(Date.now() - 14 * 864e5).toISOString()).order('created_at', { ascending: false }).limit(30)) as any[];
  return { items: rows.map((r: any) => ({ kind: r.kind, text: r.text, team: teams.find((d: any) => d.id === r.department_id)?.name, at: r.created_at })) };
};
// modelli di mese
H.templates = async (me, p) => {
  needMember(me);
  const teams = await myEditTeams(me); if (!teams.length) return { items: [] };
  const rows = await q(db.from('month_templates').select('id,name,department_id,source_month,created_at').eq('business_id', me.business_id).in('department_id', teams.map((d: any) => d.id)).order('created_at', { ascending: false })) as any[];
  return { items: rows };
};
H.save_template = async (me, p) => {
  const dp = await needTeamEditor(me, p.department_id);
  if (!/^\d{4}-\d\d$/.test(p.month || '')) fail(400, 'Mese non valido.');
  const name = String(p.name || '').trim().slice(0, 60); if (!name) fail(400, 'Dai un nome al modello.');
  const n = daysIn(p.month), ms = await q(db.from('members').select('id').eq('department_id', dp.id).eq('active', true)) as any[];
  const asg = await q(db.from('assignments').select('member_id,day,code').in('member_id', ms.map((m: any) => m.id).concat(['00000000-0000-0000-0000-000000000000'])).gte('day', `${p.month}-01`).lte('day', dateOf(p.month, n - 1))) as any[];
  if (!asg.length) fail(400, 'In quel mese non ci sono turni da salvare.');
  const members: Record<string, string[]> = {};
  for (const m of ms) { members[m.id] = Array(n).fill('R'); }
  for (const a of asg) if (members[a.member_id]) members[a.member_id][idxOf(a.day)] = a.code;
  await q(db.from('month_templates').insert({ business_id: me.business_id, department_id: dp.id, name, source_month: `${p.month}-01`, data: { members }, created_by: me.id }));
  return { ok: true, message: `Modello "${name}" salvato.` };
};
H.delete_template = async (me, p) => {
  const t = (await q(db.from('month_templates').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0]; if (!t) fail(404, 'Non trovato.');
  await needTeamEditor(me, t.department_id); await q(db.from('month_templates').delete().eq('id', t.id)); return { ok: true };
};
// delega temporanea dei turni di un team
H.set_delegate = async (me, p) => {
  const dp = await needTeamEditor(me, p.department_id);
  if (!(me.role === 'manager' || dp.scheduler_id === me.id || dp.deputy_id === me.id)) fail(403, 'Solo il responsabile o la direzione possono delegare.');
  if (!p.member_id) { await q(db.from('departments').update({ delegate_id: null, delegate_from: null, delegate_to: null }).eq('id', dp.id)); return { ok: true, message: 'Delega tolta.' }; }
  if (!isDate(p.from) || !isDate(p.to) || p.to < p.from) fail(400, 'Indica le date della delega.');
  const m = (await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).eq('active', true)) as any[])[0];
  if (!m || !m.user_id) fail(400, 'La persona deve avere un account attivo.');
  await q(db.from('departments').update({ delegate_id: m.id, delegate_from: p.from, delegate_to: p.to }).eq('id', dp.id));
  await notify(m, [`${me.name} ti ha delegato i turni di ${dp.name} dal ${fmt(p.from)} al ${fmt(p.to)}. Li trovi in Planning turni.`, `${me.name} has put you in charge of the ${dp.name} shifts from ${fmtE(p.from)} to ${fmtE(p.to)}. You'll find them in Shift planning.`], [`Turnario: delega turni ${dp.name}`, `Turnario: you're in charge of the ${dp.name} shifts`]);
  await log(me.business_id, `${me.name} ha delegato i turni di ${dp.name} a ${m.name} dal ${fmt(p.from)} al ${fmt(p.to)}.`);
  return { ok: true, message: `Delega a ${m.name} attiva dal ${fmt(p.from)} al ${fmt(p.to)}.` };
};

/* ---------- Dipendenti: disponibilità, bacheca, saldo ore, promemoria, festivi, lingua ---------- */
// limite settimanale dei "non posso" in base al contratto (a chiamata: nessun limite)
function weeklyNoLimit(rules: any, ct: any) {
  if (ct?.kind === 'call') return null;
  const W = { full: 3, partV: 4, partO: 3, ...(rules?.availabilityWeekly || {}) };
  if (ct?.kind === 'part') return (ct.part_days && ct.part_days.length) || Number(ct.days_per_week) < 5 ? W.partV : W.partO;
  return W.full;
}
// la direzione (ruolo direzione o team "Direzione") non ha limiti sui "non posso", se l'hotel lo prevede (di base sì)
async function isDirFree(me: Member, R: any) {
  if (R?.dirNoLimit === false) return false;
  if (me.role === 'manager') return true;
  if (!me.department_id) return false;
  const d = (await q(db.from('departments').select('name').eq('id', me.department_id)) as any[])[0];
  return /direzion/i.test(d?.name || '');
}
// limiti dei "non posso" per il dipendente (per i contatori del telefono)
H.availability_limits = async (me) => {
  needMember(me);
  const biz = await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any, R = biz.rules || {};
  if (await isDirFree(me, R)) return { month: null, week: null, dir: true };
  const ct = (await q(db.from('contracts').select('*').eq('member_id', me.id)) as any[])[0];
  return { month: ct?.kind === 'call' ? null : Number(R.availabilityMaxNo ?? 4), week: weeklyNoLimit(R, ct), call: ct?.kind === 'call' ? { offer_only: !!ct.offer_only, only_if_needed: !!ct.only_if_needed, min_week: ct.min_week, max_week: ct.max_week, notice_days: ct.notice_days } : null };
};
H.set_availability = async (me, p) => {
  needMember(me);
  if (!isDate(p.day)) fail(400, 'Data non valida.');
  const biz = await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any, R = biz.rules || {};
  const dl = Number(R.availabilityDeadline ?? 20), maxNo = Number(R.availabilityMaxNo ?? 4), lateMode = R.availabilityLate || 'pref';
  const now = new Date(Date.now() + 3600e3), cur = `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}`, next = monthOf(addDays(`${cur}-01`, 40));
  const m = monthOf(p.day);
  if (m <= cur) fail(400, 'Le disponibilità si danno per i mesi che devono ancora arrivare.');
  if (me.department_id && (await q(db.from('publications').select('month').eq('department_id', me.department_id).eq('month', `${m}-01`)) as any[]).length) fail(409, 'I turni di quel mese sono già pubblicati: chiedi un cambio.');
  const late = m === next && now.getUTCDate() > dl;
  if (late && lateMode === 'no') fail(400, `Per ${m} la raccolta si è chiusa il ${dl} del mese.`);
  if (!p.kind) { await q(db.from('availability').delete().eq('member_id', me.id).eq('day', p.day)); return { ok: true }; }
  let kind = p.kind === 'no' ? 'no' : p.kind === 'part' ? 'part' : p.kind === 'yes' ? 'yes' : 'pref';
  if (kind === 'yes') { const c0 = (await q(db.from('contracts').select('kind').eq('member_id', me.id)) as any[])[0]; if (c0?.kind !== 'call') fail(400, '"Ci sono" si usa solo con il contratto a chiamata.');
    await q(db.from('availability').upsert({ business_id: me.business_id, member_id: me.id, day: p.day, kind: 'yes', late, status: 'ok', busy_from: null, busy_to: null, rest: false, codes: null, ask: null, note: null })); return { ok: true, kind }; }
  let part: any = { busy_from: null, busy_to: null, rest: false, codes: null };
  if (kind === 'part' && Array.isArray(p.codes)) {
    // turni possibili scelti uno per uno
    const sh = me.department_id ? (await q(db.from('shift_types').select('code,is_course').eq('department_id', me.department_id)) as any[]).filter((x: any) => !x.is_course).map((x: any) => x.code) : [];
    const codes = [...new Set(p.codes.map(String))].filter((c: string) => sh.includes(c));
    if (sh.length && codes.length === sh.length) { await q(db.from('availability').delete().eq('member_id', me.id).eq('day', p.day)); return { ok: true, message: 'Puoi fare tutti i turni: quel giorno non serve segnare niente.' }; }
    if (!codes.length) kind = 'no'; else part = { busy_from: null, busy_to: null, rest: false, codes };
  } else if (kind === 'part') { const hm = /^([01]\d|2[0-3]):[0-5]\d$/; const f = String(p.from || ''), t = String(p.to || '');
    if (!hm.test(f) || !(hm.test(t) || t === '24:00') || tmin(t === '24:00' ? '24:00' : t) <= tmin(f)) fail(400, 'Orario non valido: scegli "dalle" e "alle" nello stesso giorno.');
    part = { busy_from: f, busy_to: t, rest: !!p.rest };
    // se l'orario non lascia nessun turno possibile quel giorno, è un "non posso" intero (e conta nel limite)
    if (me.department_id) { const sh = (await q(db.from('shift_types').select('code,start_time,end_time,start2,end2,is_course').eq('department_id', me.department_id)) as any[]).filter((x: any) => !x.is_course);
      if (sh.length && !partRules(sh, part).codes.length) { kind = 'no'; part = { busy_from: null, busy_to: null, rest: false }; } }
    part.codes = null; }
  const wasPart = p.kind === 'part' && kind === 'no';
  const ct = (await q(db.from('contracts').select('kind,part_days,days_per_week').eq('member_id', me.id)) as any[])[0];
  const toLeave = async (why: string) => { const r = await H.request_leave(me, { kind: 'ferie', from: p.day, to: p.day, note: `Dalle disponibilità (${why})` }); return { ok: true, leave: true, message: r.message }; };
  const dirFree = await isDirFree(me, R);
  if (kind === 'no' && ct?.kind !== 'call' && !dirFree) {
    // limite del mese
    const inMonth = await q(db.from('availability').select('day').eq('member_id', me.id).eq('kind', 'no').neq('status', 'rejected').gte('day', `${m}-01`).lte('day', dateOf(m, daysIn(m) - 1)).neq('day', p.day)) as any[];
    if (inMonth.length >= maxNo) {
      if (p.as_leave) return toLeave('oltre il limite del mese');
      if (R.availabilityOverflow === 'leave') return { ok: false, need_leave: true, scope: 'month', limit: maxNo, message: `Hai già ${maxNo} giorni "non posso" in questo mese.` };
      fail(409, maxNo ? `Massimo ${maxNo} giorni "non posso" al mese: per periodi più lunghi chiedi le ferie.` : 'In questa struttura si indicano solo le preferenze: per un giorno che non puoi chiedi le ferie o un permesso.');
    }
    // limite della settimana (lunedì-domenica) secondo il contratto
    const lim = weeklyNoLimit(R, ct);
    if (lim != null) {
      const dw = (new Date(p.day + 'T12:00:00Z').getUTCDay() + 6) % 7, mon = addDays(p.day, -dw), sun = addDays(mon, 6);
      const inWeek = await q(db.from('availability').select('day').eq('member_id', me.id).eq('kind', 'no').neq('status', 'rejected').gte('day', mon).lte('day', sun).neq('day', p.day)) as any[];
      if (inWeek.length >= lim) {
        if (p.as_leave) return toLeave('oltre il limite della settimana');
        return { ok: false, need_leave: true, scope: 'week', limit: lim, message: `Per il tuo contratto puoi segnare al massimo ${lim} giorni "non posso" a settimana.` };
      }
    }
  }
  // richieste in ritardo: valgono come preferenza, oppure aspettano l'ok del responsabile
  let status = 'ok', msg: string | undefined;
  if (late && (kind === 'no' || kind === 'part')) { if (lateMode === 'approve') { status = 'pending'; msg = 'Richiesta in ritardo: la vede il responsabile, che decide se accettarla.'; } else if (kind === 'part') { msg = 'Richiesta in ritardo: il responsabile cercherà di rispettarla, ma non è garantita.'; } else { kind = 'pref'; msg = 'Richiesta in ritardo: segnata come "preferirei libero".'; } }
  if (wasPart && !msg) msg = Array.isArray(p.codes) ? 'Nessun turno scelto: vale come un "non posso" intero.' : 'Con questo orario quel giorno non resta nessun turno: vale come un "non posso" intero.';
  if (kind === 'pref' || kind === 'no') part = { busy_from: null, busy_to: null, rest: false, codes: null };
  await q(db.from('availability').upsert({ business_id: me.business_id, member_id: me.id, day: p.day, kind, late, status, ...part, ask: null, note: String(p.note || '').slice(0, 200) || null }));
  if (status === 'pending') for (const a of await approversOf(me)) await notify(a, [`${me.name} chiede in ritardo di non lavorare il ${fmt(p.day)}: decidi in Planning turni › Dai dipendenti.`, `${me.name} sent a late request not to work on ${fmtE(p.day)}: decide in Shift planning › From the staff.`]);
  // direzione: più giorni "non posso" di fila diventano ferie (proposta automatica)
  let leave_hint: any;
  if (dirFree && kind === 'no') {
    const near = new Set((await q(db.from('availability').select('day').eq('member_id', me.id).eq('kind', 'no').neq('status', 'rejected').gte('day', addDays(p.day, -31)).lte('day', addDays(p.day, 31))) as any[]).map((x: any) => x.day));
    let from = p.day, to = p.day;
    while (near.has(addDays(from, -1))) from = addDays(from, -1);
    while (near.has(addDays(to, 1))) to = addDays(to, 1);
    const n = Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;
    if (n >= 3) leave_hint = { from, to, days: n };
  }
  return { ok: true, kind, status, late, message: msg, leave_hint };
};
// la direzione trasforma i "non posso" di fila in una richiesta di ferie
H.availability_to_leave = async (me, p) => {
  needMember(me);
  if (!isDate(p.from) || !isDate(p.to) || p.to < p.from) fail(400, 'Date non valide.');
  const r = await H.request_leave(me, { kind: 'ferie', from: p.from, to: p.to, note: 'Dalle disponibilità (più giorni di fila)' });
  await q(db.from('availability').delete().eq('member_id', me.id).eq('kind', 'no').gte('day', p.from).lte('day', p.to));
  return { ok: true, message: r.message };
};
H.decide_availability = async (me, p) => {
  needMember(me);
  const a = (await q(db.from('availability').select('*').eq('member_id', p.member_id).eq('day', p.day).eq('business_id', me.business_id)) as any[])[0]; if (!a) fail(404, 'Richiesta non trovata.');
  const m = await q(db.from('members').select('*').eq('id', a.member_id).single()) as Member; await needMemberEditor(me, m);
  await q(db.from('availability').update(p.approve ? { status: 'ok' } : a.kind === 'part' ? { status: 'rejected' } : { status: 'rejected', kind: 'pref' }).eq('member_id', a.member_id).eq('day', a.day));
  const pt = a.kind === 'part' ? ` dalle ${a.busy_from} alle ${a.busy_to}` : '', ptE = a.kind === 'part' ? ` from ${a.busy_from} to ${a.busy_to}` : '';
  await notify(m, p.approve ? [`Ok: il ${fmt(a.day)}${pt} non lavori.`, `OK: you're not working on ${fmtE(a.day)}${ptE}.`] : a.kind === 'part' ? [`Il ${fmt(a.day)} potrebbe servire anche${pt}: il responsabile cercherà di tenerne conto.`, `On ${fmtE(a.day)} you may be needed${ptE} too: your manager will try to take it into account.`]
    : [`Il ${fmt(a.day)} potrebbe servire: lo segno come "preferirei libero".`, `You may be needed on ${fmtE(a.day)}: I've marked it as "I'd rather be off".`]);
  return { ok: true };
};
// il responsabile chiede di accorciare una richiesta (es. "puoi fare la notte che inizia alle 23?"): decide il dipendente
H.availability_ask = async (me, p) => {
  needMember(me); if (!isDate(p.day)) fail(400, 'Data non valida.');
  const a = (await q(db.from('availability').select('*').eq('member_id', p.member_id).eq('day', p.day).eq('business_id', me.business_id)) as any[])[0]; if (!a) fail(404, 'Richiesta non trovata.');
  const m = await q(db.from('members').select('*').eq('id', a.member_id).single()) as Member; await needMemberEditor(me, m);
  const hm = /^([01]\d|2[0-3]):[0-5]\d$/, f = String(p.from || ''), t = String(p.to || '');
  if (!hm.test(f) || !(hm.test(t) || t === '24:00') || tmin(t) <= tmin(f)) fail(400, 'Orario non valido.');
  const ask = { from: f, to: t, rest: !!p.rest, msg: String(p.msg || '').slice(0, 300) || null, by: me.name, at: new Date().toISOString() };
  await q(db.from('availability').update({ ask, ask_answer: null }).eq('member_id', a.member_id).eq('day', a.day));
  await notify(m, [`${me.name} ti chiede se il ${fmt(p.day)} puoi lavorare almeno in parte (sei impegnato solo dalle ${f} alle ${t}). Rispondi in Il mio mese › Disponibilità.`, `${me.name} is asking if you can work at least part of ${fmtE(p.day)} (busy only from ${f} to ${t}). Reply in My month › Availability.`]);
  return { ok: true, message: 'Richiesta inviata: decide la persona.' };
};
H.availability_reply = async (me, p) => {
  needMember(me); if (!isDate(p.day)) fail(400, 'Data non valida.');
  const a = (await q(db.from('availability').select('*').eq('member_id', me.id).eq('day', p.day)) as any[])[0]; if (!a || !a.ask) fail(404, 'Nessuna domanda per quel giorno.');
  if (p.accept) await q(db.from('availability').update({ kind: 'part', busy_from: a.ask.from, busy_to: a.ask.to, rest: !!a.ask.rest, status: 'ok', ask: null, ask_answer: 'yes' }).eq('member_id', me.id).eq('day', a.day));
  else await q(db.from('availability').update({ ask: null, ask_answer: 'no' }).eq('member_id', me.id).eq('day', a.day));
  for (const x of await approversOf(me)) await notify(x, p.accept ? [`${me.name}: il ${fmt(a.day)} va bene, è impegnato solo dalle ${a.ask.from} alle ${a.ask.to}.`, `${me.name}: ${fmtE(a.day)} is fine, busy only from ${a.ask.from} to ${a.ask.to}.`] : [`${me.name}: il ${fmt(a.day)} gli serve tutto il giorno.`, `${me.name}: needs the whole day off on ${fmtE(a.day)}.`]);
  return { ok: true };
};
// bozza visibile al team prima della pubblicazione
H.share_draft = async (me, p) => {
  const dp = await needTeamEditor(me, p.department_id);
  if (!/^\d{4}-\d\d$/.test(p.month || '')) fail(400, 'Mese non valido.');
  if (!p.on) { await q(db.from('draft_shares').delete().eq('department_id', dp.id).eq('month', `${p.month}-01`)); return { ok: true, message: 'Bozza nascosta al team.' }; }
  await q(db.from('draft_shares').upsert({ business_id: me.business_id, department_id: dp.id, month: `${p.month}-01`, shared_by: me.id, shared_at: new Date().toISOString() }));
  const team = await q(db.from('members').select('*').eq('department_id', dp.id).eq('active', true).neq('id', me.id)) as Member[];
  const [yy, mm] = p.month.split('-').map(Number);
  for (const t of team) await notify(t, [`${dp.name}: la bozza dei turni di ${MESI[mm - 1]} ${yy} è visibile in "I miei turni". Non è ancora pubblicata: può cambiare.`, `${dp.name}: you can see the draft of the ${MESI_EN[mm - 1]} ${yy} shifts in "My shifts". It isn't published yet and may change.`]);
  return { ok: true, message: 'Bozza visibile al team.' };
};
H.board_post = async (me, p) => {
  needMember(me);
  if (!isDate(p.day) || p.day < new Date().toISOString().slice(0, 10)) fail(400, 'Data non valida.');
  const a = (await q(db.from('assignments').select('code').eq('member_id', me.id).eq('day', p.day)) as any[])[0];
  if (!a) fail(400, 'In quel giorno non hai un turno.');
  const ex = await q(db.from('board_posts').select('id').eq('member_id', me.id).eq('day', p.day).in('status', ['open', 'pending'])) as any[];
  if (ex.length) fail(409, 'Quel turno è già in bacheca.');
  await q(db.from('board_posts').insert({ business_id: me.business_id, department_id: me.department_id, member_id: me.id, day: p.day, code: a.code, note: String(p.note || '').slice(0, 200) || null }));
  const team = await q(db.from('members').select('*').eq('department_id', me.department_id).eq('active', true).neq('id', me.id)) as Member[];
  const busy = new Set((await q(db.from('assignments').select('member_id').eq('day', p.day).in('member_id', team.map((x) => x.id).concat(['00000000-0000-0000-0000-000000000000']))) as any[]).map((x) => x.member_id));
  for (const t of team) if (!busy.has(t.id)) await notify(t, [`In bacheca: ${me.name} lascia il turno del ${fmt(p.day)} (${a.code}). Se ti va, prendilo da Il mio mese.`, `On the shift board: ${me.name} is giving up the shift on ${fmtE(p.day)} (${a.code}). If you'd like it, take it from My month.`]);
  return { ok: true, message: 'Turno messo in bacheca: i colleghi liberi sono stati avvisati.' };
};
async function boardApply(me: Me, post: any, takerId: string) {
  if (post.day < romeDate()) fail(409, 'Il turno non è più disponibile.');
  const c = await loadMonth(me.business_id, monthOf(post.day));
  const o = { from: post.member_id, to: takerId, d: idxOf(post.day), shift: post.code, type: 'cover' };
  if (c.seqs[post.member_id]?.[o.d] !== post.code) fail(409, 'Il turno nel frattempo è cambiato.');
  if (!offerValid(deptCtx(c, post.department_id), o)) fail(409, 'Prenderlo romperebbe le regole dei turni (riposi o giorni di fila).');
  const mt = { actor: takerId, source: 'bacheca', batch: crypto.randomUUID() };
  const skill = c.skillSeqs[post.member_id]?.[o.d] ?? null;
  await setCode(me.business_id, post.member_id, post.day, 'R', null, mt);
  await setCode(me.business_id, takerId, post.day, post.code, skill, mt);
}
H.board_take = async (me, p) => {
  needMember(me);
  const post = (await q(db.from('board_posts').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0];
  if (!post || post.status !== 'open' || post.day < romeDate()) fail(409, 'Il turno non è più disponibile.');
  if (post.member_id === me.id || post.department_id !== me.department_id) fail(403, 'Non puoi prendere questo turno.');
  const biz = await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any;
  const owner = await q(db.from('members').select('*').eq('id', post.member_id).single()) as Member;
  const claim = await q(db.from('board_posts').update({ status: biz.rules?.managerApproval ? 'pending' : 'taken', taken_by: me.id, closed_at: new Date().toISOString() }).eq('id', post.id).eq('status', 'open').select()) as any[];
  if (!claim.length) fail(409, 'Un collega l\'ha preso prima di te.');
  if (biz.rules?.managerApproval) {
    for (const a of await approversOf(owner)) await notify(a, [`Bacheca: ${me.name} vuole prendere il turno del ${fmt(post.day)} di ${owner.name}. Serve il tuo ok.`, `Shift board: ${me.name} wants to take ${owner.name}'s shift on ${fmtE(post.day)}. It needs your OK.`]);
    return { ok: true, message: 'Richiesta inviata: serve l\'ok del responsabile.' };
  }
  try { await boardApply(me, post, me.id); } catch (e) { await db.from('board_posts').update({ status: 'open', taken_by: null, closed_at: null }).eq('id', post.id); throw e; }
  await notify(owner, [`${me.name} ha preso il tuo turno del ${fmt(post.day)}: sei libero/a.`, `${me.name} took your shift on ${fmtE(post.day)}: you're off.`], [`Turnario: turno del ${fmt(post.day)} preso`, `Turnario: your shift on ${fmtE(post.day)} is taken`]);
  return { ok: true, message: 'Turno preso, i turni sono aggiornati.' };
};
H.board_cancel = async (me, p) => {
  needMember(me);
  const r = await q(db.from('board_posts').update({ status: 'cancelled', closed_at: new Date().toISOString() }).eq('id', p.id).eq('member_id', me.id).eq('status', 'open').select()) as any[];
  if (!r.length) fail(409, 'Non si può più ritirare.');
  return { ok: true };
};
H.board_decide = async (me, p) => {
  needMember(me);
  const post = (await q(db.from('board_posts').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0];
  if (!post || post.status !== 'pending') fail(409, 'Già gestito.');
  await needTeamEditor(me, post.department_id);
  const owner = await q(db.from('members').select('*').eq('id', post.member_id).single()) as Member, taker = await q(db.from('members').select('*').eq('id', post.taken_by).single()) as Member;
  if (!p.approve) { await q(db.from('board_posts').update({ status: 'open', taken_by: null, closed_at: null }).eq('id', post.id)); await notify(taker, [`Il responsabile non ha approvato: il turno del ${fmt(post.day)} resta di ${owner.name}.`, `Your manager did not approve: the shift on ${fmtE(post.day)} stays with ${owner.name}.`]); return { ok: true }; }
  await boardApply(me, post, taker.id);
  await q(db.from('board_posts').update({ status: 'taken' }).eq('id', post.id));
  await notify(owner, [`Approvato: ${taker.name} fa il tuo turno del ${fmt(post.day)}.`, `Approved: ${taker.name} works your shift on ${fmtE(post.day)}.`]); await notify(taker, [`Approvato: il ${fmt(post.day)} lavori tu.`, `Approved: you work on ${fmtE(post.day)}.`]);
  return { ok: true };
};
// saldo ore: ore dei turni pianificati contro ore da contratto (al netto di ferie, permessi e malattia)
H.hours_balance = async (me, p) => {
  needMember(me);
  const today = todayRome(), thisY = Number(today.slice(0, 4)), year = Number(p.year) || thisY, b = me.business_id;
  let ms: any[];
  if (p.team) { const all = await editableMemberIds(me); ms = all; } else ms = [{ id: me.id, name: me.name, department_id: me.department_id }];
  const ids = ms.map((m: any) => m.id).concat(['00000000-0000-0000-0000-000000000000']);
  const dids = [...new Set(ms.map((m: any) => m.department_id).filter(Boolean))].concat(['00000000-0000-0000-0000-000000000000']);
  const [asg, shifts, cts, lv, pubs] = await Promise.all([
    q(db.from('assignments').select('member_id,day,code,custom_start,custom_end,custom_start2,custom_end2,custom_break').in('member_id', ids).gte('day', `${year}-01-01`).lte('day', `${year}-12-31`)),
    q(db.from('shift_types').select('*').eq('business_id', b)),
    q(db.from('contracts').select('*').in('member_id', ids)),
    q(db.from('leaves').select('*').in('member_id', ids).eq('status', 'approved').lte('date_from', `${year + 1}-01-01`).gte('date_to', `${year - 1}-12-31`)),
    q(db.from('publications').select('department_id,month').in('department_id', dids).gte('month', `${year}-01-01`).lte('month', `${year}-12-01`)),
  ]) as any[];
  // mese senza turni della persona: conta (saldo negativo) solo se il suo team quel mese ha pubblicato i turni; altrimenti (hotel chiuso, app non ancora usata) resta fuori
  const pubOf = new Set(pubs.map((x: any) => `${x.department_id}|${String(x.month).slice(0, 7)}`));
  const t = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5)), one = (a: string, z: string) => { let d = t(z) - t(a); if (d <= 0) d += 1440; return d; };
  const courseH = (await courseCells(b, `${year}-01-01`, `${year}-12-31`)).filter((x: any) => x.counts_hours && (x.mode === 'extra' || x.mode === 'dayoff') && ids.includes(x.member_id));
  const curM = thisY === year ? Number(today.slice(5, 7)) : year < thisY ? 12 : 0;
  const out = ms.map((m: any) => {
    const c = cts.find((x: any) => x.member_id === m.id) || { weekly_hours: 40, days_per_week: 5 }, hpd = Number(c.weekly_hours) / Number(c.days_per_week);
    const months = [...Array(12).keys()].map((i) => {
      const mo = `${year}-${pad(i + 1)}`, n = daysIn(mo), a0 = `${mo}-01`, z0 = dateOf(mo, n - 1);
      const planned = asg.filter((a: any) => a.member_id === m.id && a.day.startsWith(mo)).reduce((tt: number, a: any) => { const s = shifts.find((x: any) => x.department_id === m.department_id && x.code === a.code); if (!s) return tt;
        return tt + netMinutes(s, a) / 60; }, 0);
      const poche = lv.filter((l: any) => l.member_id === m.id && l.time_from).flatMap((l: any) => Object.entries(oreDi(l))).filter(([g]: any) => g.startsWith(mo)).reduce((tt: number, [, h]: any) => tt + h, 0);
      const off = lv.filter((l: any) => l.member_id === m.id && !l.time_from && l.date_from <= z0 && l.date_to >= a0).reduce((tt: number, l: any) => { const s1 = l.date_from < a0 ? a0 : l.date_from, e1 = l.date_to > z0 ? z0 : l.date_to;
        return tt + (l.kind === 'permesso' && l.hours != null ? Number(l.hours) : leaveCount(s1, e1, Number(c.days_per_week) || 6) * hpd); }, poche);
      const extra = courseH.filter((x: any) => x.member_id === m.id && x.day.startsWith(mo)).reduce((tt: number, x: any) => tt + one(x.start, x.end) / 60, 0);
      const planned2 = planned + extra;
      const expected = (Number(c.weekly_hours) * n) / 7 - off;
      return { month: mo, planned: Math.round(planned2 * 10) / 10, expected: Math.round(expected * 10) / 10, balance: planned2 || (expected > 0 && pubOf.has(`${m.department_id}|${mo}`)) ? Math.round((planned2 - expected) * 10) / 10 : null, course: Math.round(extra * 10) / 10 };
    });
    const tot = months.slice(0, Math.max(curM, 0)).filter((x) => x.balance != null).reduce((tt, x) => tt + (x.balance || 0), 0);
    return { id: m.id, name: m.name, months, total: Math.round(tot * 10) / 10 };
  });
  return { year, people: out };
};
H.set_reminder = async (me, p) => {
  needMember(me);
  const r = ['none', '1h', 'evening'].includes(p.reminder) ? p.reminder : '1h';
  await q(db.from('calendar_tokens').update({ reminder: r }).eq('member_id', me.id));
  return { ok: true };
};
H.set_lang = async (me, p) => { needMember(me); await q(db.from('members').update({ lang: linguaDi({ lang: String(p.lang || '') }) }).eq('id', me.id)); return { ok: true }; };
// votazione per un festivo: chi vuole lavorare, chi preferisce libero; poi sorteggio equo
// i titoli li scrive la pagina ("Chi si propone per lavorare a Natale (25 dicembre)?"): chi usa l'inglese legge la stessa domanda con la data
const pollE = (t: string, day: string) => /^Chi (si propone per lavorare|lavora) (a|il) .+\?$/.test(t) ? `Who volunteers to work on ${fmtE(day)}?` : t;
H.poll_create = async (me, p) => {
  const dp = await needTeamEditor(me, p.department_id);
  if (!isDate(p.day)) fail(400, 'Data non valida.');
  const hours = Math.max(1, Math.min(336, Number(p.hours) || 72)), need = Math.max(0, Math.min(50, Math.round(Number(p.need) || 1)));
  const title = String(p.title || '').trim().slice(0, 80) || `Chi lavora il ${fmt(p.day)}?`, titleE = pollE(title, p.day);
  await q(db.from('holiday_polls').insert({ business_id: me.business_id, department_id: dp.id, day: p.day, title, need, closes_at: new Date(Date.now() + hours * 3600e3).toISOString(), created_by: me.id }));
  const team = await q(db.from('members').select('*').eq('department_id', dp.id).eq('active', true)) as Member[];
  for (const t of team) if (t.id !== me.id) await notify(t, [`✋ ${title} ${need === 1 ? 'Serve' : 'Servono'} ${need} ${need === 1 ? 'persona' : 'persone'}: se vuoi lavorare tocca "Mi propongo" in Il mio mese.`, `✋ ${titleE} ${need} ${need === 1 ? 'person' : 'people'} needed: if you want to work, tap "I volunteer" in My month.`], [`Turnario: ${title}`, `Turnario: ${titleE}`]);
  return { ok: true };
};
H.poll_vote = async (me, p) => {
  needMember(me);
  const pl = (await q(db.from('holiday_polls').select('*').eq('id', p.poll_id).eq('business_id', me.business_id)) as any[])[0];
  if (!pl || pl.status !== 'open' || Date.parse(pl.closes_at) < Date.now()) fail(409, 'La votazione è chiusa.');
  if (pl.department_id !== me.department_id) fail(403, 'Non è per il tuo team.');
  await q(db.from('holiday_votes').upsert({ poll_id: pl.id, member_id: me.id, business_id: me.business_id, vote: ['work', 'off', 'any'].includes(p.vote) ? p.vote : 'any' }));
  return { ok: true };
};
H.poll_draw = async (me, p) => {
  needMember(me);
  const pl = (await q(db.from('holiday_polls').select('*').eq('id', p.poll_id).eq('business_id', me.business_id)) as any[])[0];
  if (!pl || pl.status !== 'open') fail(409, 'Già sorteggiata.');
  await needTeamEditor(me, pl.department_id);
  const team = await q(db.from('members').select('*').eq('department_id', pl.department_id).eq('active', true)) as any[];
  const votes = await q(db.from('holiday_votes').select('*').eq('poll_id', pl.id)) as any[];
  const shifts = await q(db.from('shift_types').select('*').eq('department_id', pl.department_id)) as any[];
  const hist = await historyFor(me.business_id, monthOf(pl.day), team, shifts);
  const lvd = await leaveDays(me.business_id, pl.day, pl.day);
  const vOf = (id: string) => votes.find((v: any) => v.member_id === id)?.vote || 'none';
  const pool = team.filter((m: any) => !lvd.has(`${m.id}|${pl.day}`));
  // ordine: chi vuole lavorare, poi indifferenti, poi chi non ha risposto, poi chi preferisce libero; a parità, chi ha fatto meno festivi; poi sorteggio
  const rank: Record<string, number> = { work: 0, any: 1, none: 2, off: 3 };
  const rnd = new Map(pool.map((m: any) => [m.id, Math.random()]));
  const order = pool.toSorted((a: any, c: any) => rank[vOf(a.id)] - rank[vOf(c.id)] || (hist[a.id]?.holidays || 0) - (hist[c.id]?.holidays || 0) || (rnd.get(a.id)! - rnd.get(c.id)!));
  const workers = order.slice(0, pl.need).map((m: any) => m.id), free = order.slice(pl.need).map((m: any) => m.id);
  // chi non lavora: riposo fisso quel giorno (le disponibilità le rispetta il generatore)
  for (const id of free) await db.from('availability').upsert({ business_id: me.business_id, member_id: id, day: pl.day, kind: 'no', note: 'Sorteggio festivo' });
  await q(db.from('holiday_polls').update({ status: 'drawn', result: { workers, free } }).eq('id', pl.id));
  const titleE = pollE(pl.title, pl.day);
  for (const m of team) await notify(m, workers.includes(m.id) ? [`${pl.title} Lavori tu (sorteggio).`, `${titleE} You work (draw).`] : [`${pl.title} Sei libero/a (sorteggio).`, `${titleE} You're off (draw).`]);
  await log(me.business_id, `${me.name} ha sorteggiato "${pl.title}": lavorano ${workers.map((id: string) => team.find((x: any) => x.id === id)?.name).join(', ')}.`);
  return { ok: true, workers, free, message: 'Sorteggio fatto: rigenera i turni di quel giorno per applicarlo.' };
};

/* ---------- Squadra: coppie, nuovi assunti, lingue ---------- */
H.team_setup = async (me, p) => {
  const dp = await needTeamEditor(me, p.department_id);
  const ms = await q(db.from('members').select('id,name,trainee_until,languages,personal_hours').eq('department_id', dp.id).eq('active', true)) as any[];
  const ids = ms.map((m: any) => m.id).concat(['00000000-0000-0000-0000-000000000000']);
  const pr = await q(db.from('member_rules').select('id,member_id,other_member,kind,shift_code').in('kind', ['not_with', 'with']).in('member_id', ids)) as any[];
  return { members: ms, pairs: pr, lang_rules: dp.lang_rules || [] };
};
H.save_team_setup = async (me, p) => {
  const dp = await needTeamEditor(me, p.department_id);
  const ms = await q(db.from('members').select('id').eq('department_id', dp.id)) as any[], ok = new Set(ms.map((m: any) => m.id));
  for (const [id, v] of Object.entries(p.members || {}) as any) {
    if (!ok.has(id)) continue;
    const T = (x: any) => /^\d\d:\d\d$/.test(String(x || '')) ? x : null, ph = v.personal_hours;
    const personal = ph && T(ph.start) && T(ph.end) ? { start: ph.start, end: ph.end, break_min: Math.max(0, Math.min(180, Math.round(Number(ph.break_min) || 0))), code: ph.code ? String(ph.code).slice(0, 2) : null } : null;
    await q(db.from('members').update({ trainee_until: isDate(v.trainee_until) ? v.trainee_until : null, personal_hours: personal,
      languages: (Array.isArray(v.languages) ? v.languages : []).map((x: any) => String(x).trim().toLowerCase().slice(0, 12)).filter(Boolean).slice(0, 8) }).eq('id', id));
  }
  await syncPersonalHours(me.business_id, [...ok] as string[], todayRome(), addDays(todayRome(), 120));
  await syncPermits(me.business_id, [...ok] as string[], todayRome(), addDays(todayRome(), 120), { actor: me.id });
  const lr = (Array.isArray(p.lang_rules) ? p.lang_rules : []).slice(0, 8).map((r: any) => ({ code: String(r.code || '').slice(0, 2), lang: String(r.lang || '').trim().toLowerCase().slice(0, 12), min: Math.max(1, Math.min(5, Number(r.min) || 1)) })).filter((r: any) => r.code && r.lang);
  await q(db.from('departments').update({ lang_rules: lr }).eq('id', dp.id));
  if (Array.isArray(p.pairs)) {
    const ids = [...ok].concat(['00000000-0000-0000-0000-000000000000']);
    await q(db.from('member_rules').delete().in('kind', ['not_with', 'with']).in('member_id', ids));
    const rows = p.pairs.filter((x: any) => ok.has(x.a) && ok.has(x.b) && x.a !== x.b).slice(0, 40)
      .map((x: any) => ({ business_id: me.business_id, member_id: x.a, other_member: x.b, kind: x.kind === 'with' ? 'with' : 'not_with', shift_code: x.code || null, source: 'note', weight: 3, label: x.kind === 'with' ? 'Insieme a un collega' : 'Mai insieme a un collega', created_by: me.id }));
    if (rows.length) await q(db.from('member_rules').insert(rows));
  }
  await log(me.business_id, `${me.name} ha aggiornato la squadra di ${dp.name}.`);
  return { ok: true };
};
H.save_season = async (me, p) => {
  needManager(me);
  const md = (x: any) => /^\d\d-\d\d$/.test(String(x || ''));
  if (!md(p.from_md) || !md(p.to_md)) fail(400, 'Date non valide (MM-GG).');
  const row: any = { business_id: me.business_id, name: String(p.name || 'Stagione').trim().slice(0, 60), from_md: p.from_md, to_md: p.to_md, closed: !!p.closed,
    adjustments: (Array.isArray(p.adjustments) ? p.adjustments : []).slice(0, 40).map((a: any) => ({ department_id: a.department_id, shift_code: String(a.shift_code || ''), skill: a.skill || null, delta: Math.max(-10, Math.min(10, Math.round(Number(a.delta) || 0))) })).filter((a: any) => a.delta) };
  if (p.id) await q(db.from('seasons').update(row).eq('id', p.id).eq('business_id', me.business_id));
  else await q(db.from('seasons').insert(row));
  return { ok: true };
};
H.delete_season = async (me, p) => { needManager(me); await q(db.from('seasons').delete().eq('id', p.id).eq('business_id', me.business_id)); return { ok: true }; };
// orario su misura per una cella (es. 9–13): resta il turno, cambiano solo le ore
H.set_cell_hours = async (me, p) => {
  needMember(me);
  const m = await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member;
  await needTeamEditor(me, m.department_id);
  const t = (x: any) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(x || '')) ? x : null;
  const a = (await q(db.from('assignments').select('code').eq('member_id', m.id).eq('day', p.day)) as any[])[0];
  if (!a) fail(400, 'In quel giorno non c\'è un turno.');
  const br = p.break == null || p.break === '' ? null : Math.max(0, Math.min(180, Math.round(Number(p.break) || 0)));
  const orari = t(p.start) && t(p.end) ? orarioAMano(t(p.start), t(p.end), br) : SENZA_ORARI, st = (await q(db.from('shift_types').select('*').eq('department_id', m.department_id).eq('code', a.code)) as any[])[0] || {};
  const pr = await permitOn(m.id, p.day, st, orari);
  if (pr?.vuoto) fail(400, `${first(m)} quel giorno ha un permesso dalle ${pr.l.time_from} alle ${pr.l.time_to}: di questo turno non resterebbe niente.`);
  await q(db.from('assignments').update(orari).eq('member_id', m.id).eq('day', p.day));
  await db.from('cell_locks').upsert({ business_id: me.business_id, member_id: m.id, day: p.day });
  await syncPermits(me.business_id, [m.id], p.day, p.day, { actor: me.id }); // con un permesso quel giorno l'orario si accorcia
  // turni pubblicati: chi lavora riceve subito l'orario (serve per i turni "centrali" comunicati il giorno prima)
  try {
    const pub = (await q(db.from('publications').select('department_id').eq('month', String(p.day).slice(0, 7) + '-01').eq('department_id', m.department_id)) as any[]).length;
    if (pub && String(p.day) >= todayRome()) {
      const dd = String(p.day).split('-').reverse().slice(0, 2).join('/');
      const cella = (await q(db.from('assignments').select('*').eq('member_id', m.id).eq('day', p.day)) as any[])[0];
      await notify(m, cella?.custom_start ? dirOre(p.day, st, cella) : [`🕘 Il ${dd} torni all'orario normale del turno.`, `🕘 On ${dd} you're back to the shift's normal hours.`]);
    }
  } catch (_) { /* l'avviso non blocca il salvataggio */ }
  return { ok: true };
};

/* ---------- Presa visione dei turni ---------- */
H.ack = async (me, p) => {
  needMember(me);
  const sn = (await q(db.from('schedule_snapshots').select('id,department_id,business_id').eq('id', p.snapshot_id).eq('business_id', me.business_id)) as any[])[0];
  if (!sn) fail(404, 'Versione non trovata.');
  if (sn.department_id !== me.department_id) fail(403, 'Non è il tuo team.');
  await q(db.from('acknowledgements').upsert({ member_id: me.id, snapshot_id: sn.id, business_id: me.business_id }));
  return { ok: true };
};
// salvataggio manuale di una versione (es. prima di una riunione)
H.save_snapshot = async (me, p) => {
  if (!isMonth(p.month)) fail(400, 'Mese non valido.');
  const dp = await needTeamEditor(me, p.department_id);
  if (!(await q(db.from('publications').select('department_id').eq('department_id', dp.id).eq('month', dateOf(p.month, 0))) as any[]).length) fail(400, 'Si salvano solo i mesi pubblicati.');
  const { data, error } = await db.rpc('take_snapshot', { dep: dp.id, mon: dateOf(p.month, 0), actor: me.id, why: String(p.reason || 'Salvataggio manuale').slice(0, 120) });
  if (error) fail(500, error.message);
  return { ok: true, id: data };
};

/* ---------- Occupazione prevista (importata dal PMS o scritta a mano) ---------- */
H.save_occupancy = async (me, p) => {
  needMember(me);
  const ds = await q(db.from('departments').select('*').eq('business_id', me.business_id)) as any[];
  if (!(me.role === 'manager' || ds.some((d: any) => schedulesDept(me, d)))) fail(403, 'Solo chi fa i turni può farlo.');
  if (p.total_rooms != null) {
    const t = Math.round(Number(p.total_rooms)); if (!(t >= 0 && t <= 5000)) fail(400, 'Numero di camere non valido.');
    const biz = await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any;
    await q(db.from('businesses').update({ rules: { ...biz.rules, totalRooms: t } }).eq('id', me.business_id));
  }
  const rows = (Array.isArray(p.rows) ? p.rows : []).slice(0, 400).filter((r: any) => isDate(r.day) && Number.isFinite(Number(r.rooms)))
    .map((r: any) => { const o: any = { business_id: me.business_id, day: r.day, rooms: Math.max(0, Math.min(5000, Math.round(Number(r.rooms)))) };
      for (const k of ['arrivals', 'departures']) if (r[k] !== undefined && r[k] !== null && r[k] !== '' && Number.isFinite(Number(r[k]))) o[k] = Math.max(0, Math.min(5000, Math.round(Number(r[k])))); return o; });
  if (rows.length) await q(db.from('occupancy').upsert(rows));
  const del = (Array.isArray(p.clear) ? p.clear : []).filter(isDate);
  if (del.length) await q(db.from('occupancy').delete().eq('business_id', me.business_id).in('day', del));
  return { ok: true, saved: rows.length };
};
// personale in base al lavoro del giorno: arrivi e partenze (ricevimento) o camere da pulire (pulizie)
function cleanFlow(f: any) {
  const T = (x: any) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(x || '')) ? String(x) : null, n = (x: any, lo: number, hi: number, d: number) => { const v = Number(x); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  if (!f || !f.on) return f && f.on === false ? { on: false } : null;
  return { on: true, kind: f.kind === 'hk' ? 'hk' : 'front', checkout: T(f.checkout) || '11:00', checkin: T(f.checkin) || '15:00', bkFrom: T(f.bkFrom) || '07:00', bkTo: T(f.bkTo) || '10:30',
    outFrom: T(f.outFrom), outTo: T(f.outTo), inFrom: T(f.inFrom), inTo: T(f.inTo), hkFrom: T(f.hkFrom) || '09:00', hkTo: T(f.hkTo) || '13:00',
    perOut: n(f.perOut, 5, 200, 35), perIn: n(f.perIn, 5, 200, 25), perRoom: n(f.perRoom, 4, 40, 14), stay: n(f.stay, 0, 1, 0.5), partShifts: !!f.partShifts };
}
// turni corti per le punte (per i part time): si creano una volta, con fabbisogno base 0
async function flowShifts(b: string, depId: string, f: any) {
  if (!f || !f.on || f.kind === 'hk' || !f.partShifts) return;
  const W = flowWindows(f), have = await q(db.from('shift_types').select('code,name').eq('department_id', depId)) as any[];
  const add = async (code: string, name: string, a: string, z: string, color: string) => { if (have.some((x: any) => x.name === name)) return; let c = code; for (let i = 2; have.some((x: any) => x.code === c); i++) c = code[0] + i;
    await q(db.from('shift_types').insert({ business_id: b, department_id: depId, code: c, name, start_time: a, end_time: z, need: 0, break_min: 0, color, position: 50 })); have.push({ code: c, name }); };
  await add('PA', 'Partenze', W.out.from, W.out.to, '#0E7490'); await add('AR', 'Arrivi', W.in.from, W.in.to, '#B45309');
}
H.save_flow = async (me, p) => {
  const dp = await needTeamEditor(me, p.department_id); const f = cleanFlow(p.flow);
  await q(db.from('departments').update({ flow: f }).eq('id', dp.id)); await flowShifts(me.business_id, dp.id, f);
  return { ok: true, flow: f, windows: f && f.on ? flowWindows(f) : null };
};
H.save_occ_rules = async (me, p) => {
  const dp = await needTeamEditor(me, p.department_id);
  const sh = await q(db.from('shift_types').select('code').eq('department_id', dp.id)) as any[];
  const rules = (Array.isArray(p.rules) ? p.rules : []).slice(0, 8).map((r: any) => ({
    min: r.min === '' || r.min == null ? null : Math.max(0, Math.min(100, Number(r.min))),
    max: r.max === '' || r.max == null ? null : Math.max(0, Math.min(100, Number(r.max))),
    shift_code: String(r.shift_code || ''), skill: r.skill ? String(r.skill).slice(0, 30) : null, delta: Math.max(-5, Math.min(5, Math.round(Number(r.delta) || 0))),
  })).filter((r: any) => (r.min != null || r.max != null) && r.delta && sh.some((x: any) => x.code === r.shift_code));
  await q(db.from('departments').update({ occ_rules: rules }).eq('id', dp.id));
  return { ok: true };
};

/* ---------- Passaggio di consegne (come i Traces di OPERA) ---------- */
H.add_shift_note = async (me, p) => {
  needMember(me);
  if (!isDate(p.day)) fail(400, 'Data non valida.');
  const text = String(p.text || '').trim().slice(0, 1000); if (!text) fail(400, 'Scrivi la consegna.');
  const dp = await deptRow(me, p.department_id); if (!dp) fail(400, 'Team non valido.');
  if (!(me.department_id === dp.id || schedulesDept(me, dp) || me.role === 'manager')) fail(403, 'Non fai parte di questo team.');
  await q(db.from('shift_notes').insert({ business_id: me.business_id, department_id: dp.id, day: p.day, shift_code: p.shift_code ? String(p.shift_code).slice(0, 2) : null, text, author: me.id }));
  return { ok: true };
};
H.done_shift_note = async (me, p) => {
  needMember(me);
  const n = (await q(db.from('shift_notes').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0];
  if (!n) fail(404, 'Consegna non trovata.');
  const dp = await deptRow(me, n.department_id);
  if (!(me.department_id === n.department_id || schedulesDept(me, dp) || me.role === 'manager')) fail(403, 'Non fai parte di questo team.');
  if (p.delete) { if (n.author !== me.id && !(schedulesDept(me, dp) || me.role === 'manager')) fail(403, 'Può cancellarla solo chi l\'ha scritta.'); await q(db.from('shift_notes').delete().eq('id', n.id)); return { ok: true }; }
  const done = p.done !== false;
  await q(db.from('shift_notes').update({ done, done_by: done ? me.id : null, done_at: done ? new Date().toISOString() : null }).eq('id', n.id));
  return { ok: true };
};

/* ---------- Esportazione dei dati (backup) ---------- */
H.export_data = async (me) => {
  needManager(me);
  const b = me.business_id, all = async (t: string, sel = '*') => {
    const out: any[] = [];
    for (let i = 0; ; i += 1000) { const part = await q(db.from(t).select(sel).eq('business_id', b).range(i, i + 999)) as any[]; out.push(...part); if (part.length < 1000) break; }
    return out;
  };
  const [business] = await q(db.from('businesses').select('*').eq('id', b)) as any[];
  const data: any = { exported_at: new Date().toISOString(), format: 'turnario-backup-1', business };
  for (const t of ['departments', 'shift_types', 'shift_needs', 'events', 'occupancy', 'assignments', 'cell_locks', 'publications', 'leaves', 'leave_balances', 'requests', 'request_days', 'offers', 'preferences', 'member_rules', 'pref_profiles', 'pref_control', 'meetings', 'meeting_guests', 'avail_patterns', 'call_confirms', 'loans', 'member_teams', 'dept_peaks', 'shift_notes', 'change_log', 'audit_log'])
    data[t] = await all(t);
  data.members = (await all('members')).map((m: any) => ({ ...m, user_id: m.user_id ? 'collegato' : null }));
  await accessLog(me, 'export_data', null);
  await log(b, `${me.name} ha esportato tutti i dati.`);
  return data;
};

// art. 15 GDPR: ogni persona scarica i propri dati (solo righe con il suo member_id; niente segreti, niente dati di colleghi)
H.my_data = async (me) => {
  needMember(me); if ((me as any)._imp) fail(403, 'Solo la persona interessata può scaricare i propri dati.');
  const data: any = { exported_at: new Date().toISOString(), format: 'turnario-miei-dati-1' };
  const [m] = await q(db.from('members').select('*').eq('id', me.id)) as any[];
  data.profilo = m ? { ...m, user_id: m.user_id ? 'collegato' : null } : null;
  for (const t of ['contracts', 'assignments', 'leaves', 'leave_balances', 'availability', 'avail_patterns', 'call_confirms', 'loans', 'preferences', 'member_rules', 'keep_days', 'punches', 'attendance_notes', 'course_people', 'notifications', 'notify_prefs', 'payslip_readings', 'workplace_ratings']) {
    const out: any[] = [];
    for (let i = 0; i < 20000; i += 1000) { const { data: part, error } = await db.from(t).select('*').eq('member_id', me.id).eq('business_id', me.business_id).range(i, i + 999); if (error || !part) break; out.push(...part); if (part.length < 1000) break; }
    data[t] = out;
  }
  data.pref_profiles = await q(db.from('pref_profiles').select('mix,off_block,single_off,rhythm,updated_at').eq('member_id', me.id).eq('side', 'emp'));
  data.meetings = await q(db.from('meeting_guests').select('answer,answered_at,meetings(title,day,time_from,time_to,place)').eq('member_id', me.id));
  await accessLog(me, 'my_data', me.id);
  return data;
};

/* ---------- Scambio diretto tra colleghi ---------- */
H.swap_options = async (me, p) => {
  needMember(me);
  if (!isDate(p.day)) fail(400, 'Data non valida.');
  const c = await loadMonth(me.business_id, monthOf(p.day));
  const opts = swapOptions(deptCtx(c, me.department_id), me.id, idxOf(p.day));
  return { options: opts.map((o) => ({ to: o.to, name: c.byId.get(o.to)?.name, day2: dateOf(c.month, o.d2), s2: o.s2 })) };
};
H.propose_swap = async (me, p) => {
  needMember(me);
  if (!isDate(p.day) || !isDate(p.day2) || monthOf(p.day) !== monthOf(p.day2)) fail(400, 'Le due date devono essere nello stesso mese.');
  if (p.day < new Date().toISOString().slice(0, 10)) fail(400, 'Non puoi scambiare giorni già passati.');
  const c = await loadMonth(me.business_id, monthOf(p.day));
  const B = c.byId.get(p.to_member);
  if (!B || !B.active || B.department_id !== me.department_id) fail(400, 'Collega non valido.');
  const d = idxOf(p.day), d2 = idxOf(p.day2), code = c.seqs[me.id][d], s2 = c.seqs[B.id][d2];
  const o = { from: me.id, to: B.id, d, shift: code, type: 'swap', d2, s2 };
  if (!offerValid(deptCtx(c, me.department_id), o)) fail(409, 'Questo scambio non rispetta le regole dei turni.');
  const open = await q(db.from('request_days').select('day').eq('member_id', me.id).eq('day', p.day).in('status', ['pending', 'claiming', 'awaiting_manager'])) as any[];
  if (open.length) fail(409, `Hai già una richiesta in corso per ${fmt(p.day)}.`);
  const req = await q(db.from('requests').insert({ business_id: me.business_id, member_id: me.id, date_from: p.day, date_to: p.day, kind: 'scambio', note: String(p.note || '').slice(0, 200) || null }).select().single()) as any;
  const day = await q(db.from('request_days').insert({ business_id: me.business_id, request_id: req.id, member_id: me.id, day: p.day, shift_code: code, status: 'pending' }).select().single()) as any;
  await sendOffers(c, req, day, [{ to: B.id, type: 'swap', d2, s2, score: 0 }]);
  await log(me.business_id, `${me.name} propone a ${B.name} uno scambio: ${fmt(p.day)} ↔ ${fmt(p.day2)}.`);
  return { ok: true, message: `Proposta inviata a ${first(B)}.` };
};
// il responsabile assegna direttamente una delle opzioni pronte (dopo una scadenza o un rifiuto)
H.force_offer = async (me, p) => {
  needMember(me);
  const o = (await q(db.from('offers').select('*').eq('id', p.offer_id).eq('business_id', me.business_id)) as any[])[0];
  if (!o) fail(404, 'Opzione non trovata.');
  const day = await dayForManager(me, o.request_day_id);
  if (!['failed', 'pending'].includes(day.status)) fail(409, 'Richiesta già gestita.');
  const c = await loadMonth(me.business_id, monthOf(o.day));
  if (!offerValid(deptCtx(c, c.byId.get(o.from_member)!.department_id), toLogicOffer(o))) fail(409, 'Questa opzione non è più valida con i turni attuali.');
  await applyOffer(c, o);
  await q(db.from('offers').update({ status: 'accepted' }).eq('id', o.id));
  await q(db.from('offers').update({ status: 'superseded' }).eq('request_day_id', o.request_day_id).eq('status', 'pending'));
  await q(db.from('request_days').update({ status: 'approved', covered_by: o.to_member }).eq('id', day.id));
  await notify(c.byId.get(o.from_member), [`Il responsabile ha sistemato ${fmt(o.day)}: sei libero/a.`, `Your manager sorted out ${fmtE(o.day)}: you're off.`], [`Turnario: ${fmt(o.day)} sistemato`, `Turnario: ${fmtE(o.day)} sorted out`]);
  const sn = shiftName(c, c.byId.get(o.from_member)!.department_id, o.shift_code);
  await notify(c.byId.get(o.to_member), [`Il responsabile ti ha assegnato ${fmt(o.day)} (${sn})${o.type === 'swap' ? ` e sei libero/a ${fmt(o.day2)}` : ''}.`, `Your manager assigned you ${fmtE(o.day)} (${shE(sn)})${o.type === 'swap' ? ` and you're off on ${fmtE(o.day2)}` : ''}.`], [`Turnario: turno assegnato ${fmt(o.day)}`, `Turnario: shift assigned on ${fmtE(o.day)}`]);
  return { ok: true, message: 'Assegnato, turni aggiornati.' };
};

/* ---------- Ferie, permessi e malattia ---------- */
async function approversOf(me: Member) {
  const dp = me.department_id ? (await q(db.from('departments').select('*').eq('id', me.department_id)) as any[])[0] : null;
  const ids = [dp?.scheduler_id, dp?.deputy_id, dp && delegActive(dp) ? dp.delegate_id : null].filter((x) => x && x !== me.id);
  const list = ids.length ? await q(db.from('members').select('*').in('id', ids).eq('active', true)) as Member[] : [];
  return list.length ? list : await q(db.from('members').select('*').eq('business_id', me.business_id).eq('role', 'manager').eq('active', true).neq('id', me.id)) as Member[];
}
const LK: Record<string, string> = { ferie: 'ferie', permesso: 'permesso', malattia: 'malattia' };
const LKE: Record<string, string> = { ferie: 'holiday', permesso: 'time off', malattia: 'sick leave' };
// permesso di poche ore: un giorno, da che ora a che ora. Va solo a chi prepara i turni del reparto (alla direzione se il reparto non ha un capo)
const adesso = () => { const k = Math.floor(romeHour() * 60 + 1e-6); return `${romeDate()} ${pad(Math.floor(k / 60))}:${pad(k % 60)}`; };
const permFine = (l: any) => `${l.time_to > l.time_from ? l.date_from : addDays(l.date_from, 1)} ${l.time_to}`;
const permQuando = (l: any) => `${fmt(l.date_from)} dalle ${l.time_from} alle ${l.time_to}`, permQuandoE = (l: any) => `${fmtE(l.date_from)} from ${l.time_from} to ${l.time_to}`;
function permitAsk(p: any) {
  const T = /^([01]\d|2[0-3]):[0-5]\d$/, l = { date_from: p.from, date_to: p.from, time_from: String(p.time_from || ''), time_to: String(p.time_to || '') };
  if (!isDate(p.from) || (p.to && p.to !== p.from)) fail(400, 'Un permesso di poche ore vale per un giorno solo.');
  if (!T.test(l.time_from) || !T.test(l.time_to) || l.time_from === l.time_to) fail(400, 'Scrivi da che ora a che ora.');
  const min = durata(l.time_from, l.time_to);
  if (min < 15) fail(400, 'Il permesso più corto è di 15 minuti.');
  if (min > 720) fail(400, 'Per più di 12 ore chiedi il giorno intero.');
  if (permFine(l) <= adesso()) fail(400, 'Non puoi chiedere ore già passate.');
  return { ...l, hours: Math.round((min / 60) * 100) / 100 };
}
// chi chiede vede l'effetto solo sui turni pubblicati: una bozza non si svela
async function permitForMe(me: Member, l: any) {
  const v = (await permitViews([{ id: 'nuovo', member_id: me.id, ...l }])).get('nuovo');
  const gg = [l.date_from, ...v.shifts.map((x: any) => x.day)], pub = v.made ? await mesiPub(me.department_id, gg) : new Set<string>();
  return gg.every((g) => pub.has(monthOf(g))) ? v : null;
}
async function requestPermit(me: Member, p: any) {
  const l = permitAsk(p);
  const clash = await q(db.from('leaves').select('id,time_from').eq('member_id', me.id).in('status', ['pending', 'approved']).lte('date_from', l.date_from).gte('date_to', l.date_from)) as any[];
  if (clash.length) fail(409, clash.some((x) => !x.time_from) ? 'Quel giorno hai già ferie, un permesso o un\'assenza di tutto il giorno.' : 'Quel giorno hai già un permesso: annullalo per chiederne un altro.');
  const v = await permitForMe(me, l);
  if (v && !v.shifts.length && !v.hours) fail(400, 'In quelle ore non sei in turno: il permesso non serve.');
  const { error } = await db.from('leaves').insert({ business_id: me.business_id, member_id: me.id, kind: 'permesso', days: 0, ...l, hours: v ? v.hours : l.hours, back: p.back !== false, note: String(p.note || '').slice(0, 300) || null });
  if (error) fail(error.code === '23505' ? 409 : 500, error.code === '23505' ? 'Quel giorno hai già un permesso: annullalo per chiederne un altro.' : error.message);
  const chi = await approversOf(me);
  for (const a of chi) await notify(a, [`${me.name} chiede un permesso ${permQuando(l)}.`, `${me.name} is asking for time off on ${permQuandoE(l)}.`], [`Turnario: richiesta di permesso da ${first(me)}`, `Turnario: time off request from ${first(me)}`], { urgent: false });
  await log(me.business_id, `${me.name} ha chiesto un permesso ${permQuando(l)}.`);
  return { ok: true, message: chi.length ? `Richiesta inviata a ${chi.map(first).join(', ')}.` : 'Richiesta inviata.' };
}
// che cosa cambia per la persona dopo una decisione, una frase per volta: "Quel giorno sei di riposo.", "Il tuo orario: ven 15 gen 01:30–07:30."
function permitTell(l: any, xs: any[]): Txt[] {
  const ore = xs.filter((x) => x.after), t: Txt[] = xs.filter((x) => !x.after).map((x) => (x.day === l.date_from ? ['Quel giorno sei di riposo.', "You're off that day."] : oraRiposo(x.day)));
  if (ore.length) t.push([`Il tuo orario: ${ore.map((x) => `${fmt(x.on)} ${x.after}`).join(', ')}.`, `Your hours: ${ore.map((x) => `${fmtE(x.on)} ${x.after}`).join(', ')}.`]);
  return t;
}
async function decidePermit(me: Member, m: Member, l: any, p: any) {
  const ok = !!p.approve, v = (await permitViews([l])).get(l.id), libero = p.mode === 'off';
  if (ok && !['short', 'off'].includes(p.mode)) fail(400, 'Scegli: turno più corto o giorno libero.');
  if (ok && !libero && v.noBack && typeof p.back !== 'boolean') fail(400, `Il permesso cade a metà turno: scegli se ${first(m)} poi rientra.`);
  const back = typeof p.back === 'boolean' ? p.back : l.back !== false, dopo: any[] = !ok ? [] : libero ? v.off : (!back && v.noBack ? v.noBack : v).shifts, buchi = dopo.filter((x) => !x.after).map((x) => x.day);
  // se due responsabili decidono insieme vale la prima risposta
  const fatto = await q(db.from('leaves').update({ status: ok ? 'approved' : 'rejected', decided_by: me.id, decided_at: new Date().toISOString(), ...(ok ? { mode: libero ? 'off' : 'short', back } : {}) }).eq('id', l.id).eq('status', 'pending').select('id')) as any[];
  if (!fatto.length) fail(409, 'Richiesta già gestita.');
  if (ok) {
    const batch = crypto.randomUUID();
    if (libero) for (const x of dopo) await setCode(me.business_id, m.id, x.day, 'R', null, { actor: me.id, source: 'manuale', batch, hoursLater: true });
    await syncPermits(me.business_id, [m.id], l.date_from, l.date_from, { actor: me.id, source: 'manuale', batch });
  }
  const pub = await mesiPub(m.department_id, dopo.map((x) => x.day)), msg: Txt = ok ? [`Permesso approvato: ${permQuando(l)}.`, `Time off approved: ${permQuandoE(l)}.`] : [`Permesso non approvato: ${permQuando(l)}.`, `Time off not approved: ${permQuandoE(l)}.`];
  const frasi = [await say(m, msg)]; for (const x of permitTell(l, dopo.filter((y) => pub.has(monthOf(y.day))))) frasi.push(await say(m, x));
  await notify(m, frasi.length > 1 ? frasi.join(' ') : msg, [`Turnario: permesso ${ok ? 'approvato' : 'non approvato'}`, `Turnario: time off ${ok ? 'approved' : 'not approved'}`]);
  for (const a of await approversOf(m)) if (a.id !== me.id) await notify(a, [`${me.name} ha ${ok ? 'approvato' : 'rifiutato'} il permesso di ${m.name} (${permQuando(l)}).`, `${me.name} ${ok ? 'approved' : 'declined'} ${m.name}'s time off (${permQuandoE(l)}).`], undefined, { urgent: false });
  await log(me.business_id, `${me.name} ha ${ok ? 'approvato' : 'rifiutato'} il permesso di ${m.name} (${permQuando(l)}).`);
  return { ok: true, holes: buchi.length, from: buchi[0] || l.date_from, message: !ok ? 'Rifiutato.' : !buchi.length ? 'Approvato.' : buchi.length === 1 && buchi[0] === l.date_from ? 'Approvato. Il turno di quel giorno ora è scoperto.' : `Approvato. Da coprire: ${buchi.map(fmt).join(', ')}.` };
}
// la persona ritira il permesso, oppure chi prepara i turni ne annulla uno già approvato: l'orario del turno torna quello di prima
async function cancelPermit(me: Member, l: any) {
  const mio = l.member_id === me.id, m = mio ? me : await q(db.from('members').select('*').eq('id', l.member_id).single()) as Member;
  if (!mio) await needMemberEditor(me, m);
  else if (l.status === 'approved' && `${l.date_from} ${l.time_from}` <= adesso()) fail(400, 'Il permesso è già cominciato: chiedi al responsabile.');
  const giorni = Object.entries(l.cut || {}) as [string, any][], tolto = l.status === 'approved' && (l.mode === 'off' || giorni.some(([, x]) => x.v)), pub = await mesiPub(m.department_id, giorni.map(([g]) => g).concat(l.date_from));
  const fatto = await q(db.from('leaves').update({ status: 'cancelled' }).eq('id', l.id).eq('status', l.status).select('id')) as any[];
  if (!fatto.length) fail(409, 'Richiesta già gestita.');
  if (l.status === 'approved') await syncPermits(me.business_id, [m.id], l.date_from, l.date_from, { actor: me.id });
  if (mio) for (const a of await approversOf(me)) await notify(a, l.status !== 'approved' ? [`${me.name} ha ritirato la richiesta di permesso ${permQuando(l)}.`, `${me.name} withdrew the time off request for ${permQuandoE(l)}.`]
    : tolto ? [`${me.name} ha annullato il permesso ${permQuando(l)}. Quel giorno ora riposa: se serve, rimetti il turno.`, `${me.name} cancelled the time off on ${permQuandoE(l)}. It's now a day off: put the shift back if needed.`]
    : [`${me.name} ha annullato il permesso ${permQuando(l)}: il turno torna intero.`, `${me.name} cancelled the time off on ${permQuandoE(l)}: the shift is back to full length.`], undefined, { urgent: false });
  else await notify(m, giorni.some(([g, x]) => x.b && pub.has(monthOf(g))) ? [`Il permesso ${permQuando(l)} è annullato: il tuo turno torna all'orario normale.`, `Your time off on ${permQuandoE(l)} is cancelled: your shift is back to its normal hours.`]
    : [`Il permesso ${permQuando(l)} è annullato.`, `Your time off on ${permQuandoE(l)} is cancelled.`]);
  await log(me.business_id, `${me.name} ha annullato il permesso di ${m.name} (${permQuando(l)}).`);
  return { ok: true, message: tolto && (!mio || l.mode === 'off' || pub.has(monthOf(l.date_from))) ? 'Permesso annullato. Quel giorno resta di riposo finché non viene rimesso un turno.' : 'Permesso annullato.' };
}
// prima di calcolare i turni: per un permesso già approvato si sceglie ancora tra turno più corto e giorno libero
H.permit_mode = async (me, p) => {
  needMember(me);
  const l = (await q(db.from('leaves').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0];
  if (!l || !l.time_from || l.status !== 'approved') fail(404, 'Permesso non trovato.');
  const m = await q(db.from('members').select('*').eq('id', l.member_id).single()) as Member;
  await needMemberEditor(me, m);
  if (m.id === me.id && me.role !== 'manager') fail(403, 'Le tue ferie le approva la direzione.');
  if (p.mode && !['short', 'off'].includes(p.mode)) fail(400, 'Scegli: turno più corto o giorno libero.');
  await q(db.from('leaves').update({ ...(p.mode ? { mode: p.mode } : {}), ...(typeof p.back === 'boolean' ? { back: p.back } : {}) }).eq('id', l.id));
  const cambiate = await syncPermits(me.business_id, [m.id], l.date_from, l.date_from, { actor: me.id });
  if (m.id !== me.id) await avvisaOre(m, cambiate);
  return { ok: true };
};
H.request_leave = async (me, p) => {
  needMember(me);
  if (p.time_from || p.time_to) return requestPermit(me, p);
  const kind = p.kind === 'permesso' ? 'permesso' : 'ferie';
  // pagine aperte prima della v160: "3 ore" senza orario varrebbero un giorno intero
  if (kind === 'permesso' && Number(p.hours) > 0) fail(400, 'Per un permesso di poche ore scrivi da che ora a che ora. Se non vedi questi campi, chiudi e riapri l\'app.');
  if (!isDate(p.from) || !isDate(p.to) || p.to < p.from) fail(400, 'Date non valide.');
  if (p.from < new Date().toISOString().slice(0, 10)) fail(400, 'Non puoi chiedere giorni già passati.');
  if ((Date.parse(p.to) - Date.parse(p.from)) / 864e5 > 31) fail(400, 'Massimo 31 giorni per richiesta.');
  const clash = await q(db.from('leaves').select('id,date_from,time_from').eq('member_id', me.id).in('status', ['pending', 'approved']).lte('date_from', p.to).gte('date_to', p.from)) as any[];
  const poche = clash.find((l) => l.time_from); if (poche) fail(409, `Hai già un permesso di poche ore ${fmt(poche.date_from)}: annullalo e poi chiedi i giorni interi.`);
  if (clash.length) fail(409, 'Hai già ferie o una richiesta in quei giorni.');
  const days = leaveCount(p.from, p.to);
  await q(db.from('leaves').insert({ business_id: me.business_id, member_id: me.id, kind, date_from: p.from, date_to: p.to, days, note: String(p.note || '').slice(0, 300) || null }));
  for (const a of await leaveWatchers(me)) await notify(a, [`${me.name} chiede ${LK[kind]} dal ${fmt(p.from)} al ${fmt(p.to)} (${days} gg).`, `${me.name} is asking for ${LKE[kind]} from ${fmtE(p.from)} to ${fmtE(p.to)} (${days} ${days === 1 ? 'day' : 'days'}).`], [`Turnario: richiesta di ${LK[kind]} da ${first(me)}`, `Turnario: ${LKE[kind]} request from ${first(me)}`], { urgent: false });
  await log(me.business_id, `${me.name} ha chiesto ${LK[kind]} dal ${fmt(p.from)} al ${fmt(p.to)}.`);
  return { ok: true, message: `Richiesta inviata (${days} giorni).` };
};
H.cancel_leave = async (me, p) => {
  needMember(me);
  const l = (await q(db.from('leaves').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0];
  if (!l || !['pending', 'approved'].includes(l.status) || (l.member_id !== me.id && !l.time_from)) fail(404, 'Richiesta non trovata.');
  if (l.time_from) return cancelPermit(me, l);
  if (l.status === 'approved' && l.date_from <= new Date().toISOString().slice(0, 10)) fail(400, 'Le ferie sono già iniziate: chiedi al responsabile.');
  await q(db.from('leaves').update({ status: 'cancelled' }).eq('id', l.id));
  for (const a of await leaveWatchers(me)) await notify(a, l.status === 'approved' ? [`${me.name} ha annullato ${LK[l.kind]} dal ${fmt(l.date_from)} al ${fmt(l.date_to)}: puoi rigenerare quei giorni.`, `${me.name} cancelled ${LKE[l.kind]} from ${fmtE(l.date_from)} to ${fmtE(l.date_to)}: you can recalculate those days.`]
    : [`${me.name} ha ritirato la richiesta di ${LK[l.kind]} dal ${fmt(l.date_from)} al ${fmt(l.date_to)}.`, `${me.name} withdrew the ${LKE[l.kind]} request from ${fmtE(l.date_from)} to ${fmtE(l.date_to)}.`], undefined, { urgent: false });
  return { ok: true };
};
H.decide_leave = async (me, p) => {
  needMember(me);
  const l = (await q(db.from('leaves').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0];
  if (!l || l.status !== 'pending') fail(409, 'Richiesta già gestita.');
  const m = await q(db.from('members').select('*').eq('id', l.member_id).single()) as Member;
  await needMemberEditor(me, m);
  if (m.id === me.id && me.role !== 'manager') fail(403, 'Le tue ferie le approva la direzione.');
  if (l.time_from) return decidePermit(me, m, l, p);
  const ok = !!p.approve;
  await q(db.from('leaves').update({ status: ok ? 'approved' : 'rejected', decided_by: me.id, decided_at: new Date().toISOString() }).eq('id', l.id));
  let holes = 0;
  if (ok) {
    // i turni già messi in quei giorni diventano riposo: restano da coprire
    const asg = await q(db.from('assignments').select('day,code').eq('member_id', m.id).gte('day', l.date_from).lte('day', l.date_to)) as any[];
    const batch = crypto.randomUUID();
    for (const a of asg) { await setCode(me.business_id, m.id, a.day, 'R', null, { actor: me.id, source: 'ferie', batch }); holes++; }
  }
  await notify(m, ok ? [`Approvate: ${LK[l.kind]} dal ${fmt(l.date_from)} al ${fmt(l.date_to)}.`, `Approved: ${LKE[l.kind]} from ${fmtE(l.date_from)} to ${fmtE(l.date_to)}.`] : [`Non approvate: ${LK[l.kind]} dal ${fmt(l.date_from)} al ${fmt(l.date_to)}.`, `Not approved: ${LKE[l.kind]} from ${fmtE(l.date_from)} to ${fmtE(l.date_to)}.`],
    [`Turnario: ${LK[l.kind]} ${ok ? 'approvate' : 'non approvate'}`, `Turnario: ${LKE[l.kind]} ${ok ? 'approved' : 'not approved'}`]);
  for (const a of await leaveWatchers(m)) if (a.id !== me.id) await notify(a, [`${me.name} ha ${ok ? 'approvato' : 'rifiutato'} ${LK[l.kind]} di ${m.name} (${fmt(l.date_from)} → ${fmt(l.date_to)}).`, `${me.name} ${ok ? 'approved' : 'declined'} ${m.name}'s ${LKE[l.kind]} (${fmtE(l.date_from)} → ${fmtE(l.date_to)}).`], undefined, { urgent: false });
  await log(me.business_id, `${me.name} ha ${ok ? 'approvato' : 'rifiutato'} ${LK[l.kind]} di ${m.name} (${fmt(l.date_from)} → ${fmt(l.date_to)}).`);
  return { ok: true, holes, from: l.date_from, message: ok ? (holes ? `Approvate. ${holes} turni ora scoperti: rigenera dal ${fmt(l.date_from)}.` : 'Approvate.') : 'Rifiutate.' };
};
// Contratto: tipo, ore, giorni, ferie e ROL annui (CCNL Turismo come base)
H.set_contract = async (me, p) => {
  needMember(me);
  const m = await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member;
  await needMemberEditor(me, m);
  const n = (v: any, lo: number, hi: number, d: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.round(x * 2) / 2)) : d; };
  const kind = ['part', 'call'].includes(p.kind) ? p.kind : 'full';
  const parts = Array.isArray(p.part_days) ? [...new Set(p.part_days.map(Number).filter((x: number) => x >= 0 && x <= 6))] : null;
  const row = { member_id: m.id, business_id: me.business_id, ccnl: 'turismo', kind,
    weekly_hours: n(p.weekly_hours, 1, 48, 40), days_per_week: n(p.days_per_week, 1, 6, 5),
    part_days: kind === 'part' && parts && parts.length ? parts : null,
    leave_days_year: n(p.leave_days_year, 0, 60, 26), rol_hours_year: n(p.rol_hours_year, 0, 300, 104),
    start_date: isDate(p.start_date) ? p.start_date : null, updated_at: new Date().toISOString(),
    hourly_cost: p.hourly_cost === '' || p.hourly_cost == null || !Number.isFinite(Number(p.hourly_cost)) ? null : Math.min(500, Math.max(0, Number(p.hourly_cost))) } as any;
  // a chiamata: turni minimi e massimi a settimana, preavviso, solo se serve, solo nei giorni offerti
  const opt = (v: any, lo: number, hi: number) => v === '' || v == null || !Number.isFinite(Number(v)) ? null : Math.min(hi, Math.max(lo, Math.round(Number(v))));
  Object.assign(row, kind === 'call' ? { min_week: opt(p.min_week, 0, 7), max_week: opt(p.max_week, 0, 7), notice_days: opt(p.notice_days, 0, 14), only_if_needed: !!p.only_if_needed, offer_only: !!p.offer_only }
    : { min_week: null, max_week: null, notice_days: null, only_if_needed: false, offer_only: false });
  if (row.min_week != null && row.max_week != null && row.min_week > row.max_week) fail(400, 'Il minimo di turni a settimana supera il massimo.');
  await q(db.from('contracts').upsert(row));
  await log(me.business_id, `${me.name} ha aggiornato il contratto di ${m.name}.`);
  return { ok: true };
};
// Residui letti dalla busta paga (dalla foto, confermati a mano): diventano il punto di partenza del saldo
H.save_payslip = async (me, p) => {
  needMember(me);
  const m = await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member;
  await needMemberEditor(me, m);
  if (!isMonth(p.period)) fail(400, 'Mese della busta paga non valido.');
  const num = (v: any) => v === '' || v == null ? null : (Number.isFinite(Number(v)) ? Math.round(Number(v) * 100) / 100 : null);
  const ll = num(p.leave_left), rl = num(p.rol_left_hours);
  if (ll == null && rl == null) fail(400, 'Inserisci almeno un residuo.');
  await q(db.from('payslip_readings').upsert({ business_id: me.business_id, member_id: m.id, period: `${p.period}-01`, leave_left: ll, rol_left_hours: rl, created_by: me.id }, { onConflict: 'member_id,period' }));
  await log(me.business_id, `${me.name} ha registrato i residui della busta paga di ${p.period} per ${m.name}.`);
  return { ok: true };
};
H.set_balance = async (me, p) => {
  needMember(me);
  const m = await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member;
  await needMemberEditor(me, m);
  const year = Math.round(Number(p.year)), num = (v: any, d: number) => { const x = Number(v); return Number.isFinite(x) ? Math.min(99, Math.max(0, Math.round(x * 2) / 2)) : d; };
  if (!(year >= 2020 && year <= 2100)) fail(400, 'Anno non valido.');
  // il residuo può essere sotto zero (ferie anticipate) e avere i centesimi, come quello calcolato
  const carried = Math.min(99, Math.max(-99, Math.round((Number(p.carried) || 0) * 100) / 100));
  // una riga scritta ferma il riporto automatico: chi l'ha cambiato a mano manda `hand`. Le pagine aperte prima della v153 non lo
  // mandano e rispediscono sempre il valore che mostrano (0 o quello calcolato): se la riga non c'è, quello non si scrive.
  if (!p.hand) {
    const F = await ferieData([m.id], year), b = balance(year, F.of(m.id), F.today);
    if (b.carriedAuto && (carried === 0 || Math.abs(carried - b.carried) < 0.01)) return { ok: true };
  } else if (String(p.carried ?? '').trim() === '') { // campo svuotato: si torna al riporto automatico
    await q(db.from('leave_balances').delete().eq('member_id', m.id).eq('year', year));
    return { ok: true };
  }
  await q(db.from('leave_balances').upsert({ member_id: m.id, business_id: me.business_id, year, entitled: num(p.entitled, 26), carried }));
  return { ok: true };
};
// dati per il saldo ferie (ferie.js) di alcune persone: anno `year` e quelli prima, da quando la prima di loro è in Turnario (per
// il riporto). Più anni insieme possono superare le 1000 righe che il database dà per volta: si legge a pezzi (qAll)
async function ferieData(ids: string[], year: number) {
  const since: Record<string, string> = {};
  (await q(db.from('members').select('id,created_at').in('id', ids)) as any[]).forEach((x: any) => (since[x.id] = String(x.created_at).slice(0, 7)));
  const fromY = Math.min(year, ...Object.values(since).map((x) => Number(x.slice(0, 4)))) - 1; // anche l'anno prima dell'ingresso: può esserci la sua busta paga
  const [rows, lv, cts, slips] = await Promise.all([
    qAll(() => db.from('leave_balances').select('*').in('member_id', ids).gte('year', fromY).lte('year', year).order('member_id').order('year')),
    qAll(() => db.from('leaves').select('*').in('member_id', ids).lte('date_from', `${year}-12-31`).gte('date_to', `${fromY}-01-01`).order('created_at').order('id')),
    qAll(() => db.from('contracts').select('*').in('member_id', ids).order('member_id')),
    qAll(() => db.from('payslip_readings').select('*').in('member_id', ids).gte('period', `${fromY}-01-01`).lte('period', `${year}-12-01`).order('id')),
  ]);
  const now = new Date(), today = { y: now.getFullYear(), m: now.getMonth() + 1 };
  const of = (id: string) => ({ contract: cts.find((x: any) => x.member_id === id) || null, rows: rows.filter((x: any) => x.member_id === id),
    leaves: lv.filter((x: any) => x.member_id === id), slips: slips.filter((x: any) => x.member_id === id), since: since[id] });
  return { lv, of, today };
}
// Panoramica ferie: saldo per persona e richieste in coda ordinate per priorità (estate: chi ne ha avute meno l'anno prima)
H.leaves_overview = async (me, p) => {
  needMember(me);
  const year = Math.round(Number(p.year)) || new Date().getFullYear();
  if (!(year >= 2020 && year <= 2100)) fail(400, 'Anno non valido.'); // il riporto risale anno per anno fino all'ingresso in Turnario
  const ds = await q(db.from('departments').select('*').eq('business_id', me.business_id)) as any[];
  const mine = ds.filter((d: any) => me.role === 'manager' || schedulesDept(me, d)).map((d: any) => d.id);
  const ms = (await q(db.from('members').select('id,name,department_id').eq('business_id', me.business_id).eq('active', true)) as any[])
    .filter((m: any) => m.id === me.id || mine.includes(m.department_id));
  const ids = ms.map((m: any) => m.id);
  const [F, lvPrev] = await Promise.all([
    ferieData(ids, year),
    q(db.from('leaves').select('member_id,date_from,date_to,kind').in('member_id', ids).eq('status', 'approved').eq('kind', 'ferie').gte('date_from', `${year - 1}-06-01`).lte('date_from', `${year - 1}-09-30`)),
  ]) as any[];
  const lv = F.lv.filter((l: any) => l.date_from <= `${year}-12-31` && l.date_to >= `${year}-01-01`);
  const bal: Record<string, any> = {}, ct: Record<string, any> = {};
  for (const m of ms) { const d = F.of(m.id); ct[m.id] = d.contract || DEFAULT_CONTRACT; bal[m.id] = balance(year, d, F.today); }
  const summerPrev: Record<string, number> = {};
  lvPrev.forEach((l: any) => (summerPrev[l.member_id] = (summerPrev[l.member_id] || 0) + leaveCount(l.date_from, l.date_to)));
  const people = ms.map((m: any) => {
    const b = bal[m.id], sl = b.payslip;
    return { id: m.id, name: m.name, department_id: m.department_id, contract: ct[m.id], entitled: b.annual, carried: b.carried, carriedAuto: b.carriedAuto, carriedSince: b.carriedSince,
      accrued: b.accrued, used: b.used, pending: b.pending, left: b.left, leftYearEnd: b.leftYearEnd, rolLeft: b.rolLeft, rolYearEnd: b.rolYearEnd, rolAnnual: b.rolAnnual,
      payslip: sl ? { period: sl.period, leave_left: sl.leave_left, rol_left_hours: sl.rol_left_hours } : null, summerPrev: summerPrev[m.id] || 0 };
  });
  const isSummer = (l: any) => Number(l.date_from.slice(5, 7)) >= 6 && Number(l.date_from.slice(5, 7)) <= 9;
  const pending = lv.filter((l: any) => l.status === 'pending' && l.member_id !== me.id || (l.status === 'pending' && me.role === 'manager'))
    .map((l: any) => {
      const pm = people.find((x: any) => x.id === l.member_id)!;
      // quante persone dello stesso team sono già via (o lo chiedono) negli stessi giorni
      let overlap = 0;
      for (let d = l.date_from; d <= l.date_to; d = addDays(d, 1)) {
        const k = lv.filter((x: any) => x.id !== l.id && !x.time_from && ['approved', 'pending'].includes(x.status) && x.date_from <= d && x.date_to >= d && people.find((y: any) => y.id === x.member_id)?.department_id === pm.department_id).length;
        overlap = Math.max(overlap, k);
      }
      return { ...l, name: pm.name, overlap, summer: isSummer(l), summerPrev: pm.summerPrev, left: pm.left };
    })
    .sort((a: any, b: any) => (a.summer && b.summer ? a.summerPrev - b.summerPrev : 0) || a.created_at.localeCompare(b.created_at));
  pending.forEach((l: any, i: number) => (l.priority = i + 1));
  // avviso per chi approva: saldo a fine anno se si approva anche questa (cumulativo per persona, nell'ordine della coda)
  queueAfterYearEnd(pending, (id: string) => bal[id]);
  // permessi di poche ore: come cambia il turno se si approva
  const views = await permitViews(pending.filter((l: any) => l.time_from));
  for (const l of pending) if (views.has(l.id)) l.permit = views.get(l.id);
  return { year, people, pending, mine: lv.filter((l: any) => l.member_id === me.id), canDecide: mine.length > 0 };
};
// Avviso per chi chiede, prima di inviare: saldo a fine anno se la richiesta fosse approvata.
// Sola lettura: stesso conto dei giorni di request_leave e stesso saldo di leaves_overview.
H.leave_preview = async (me, p) => {
  needMember(me);
  if (!isDate(p.from) || !isDate(p.to) || p.to < p.from || (Date.parse(p.to) - Date.parse(p.from)) / 864e5 > 31) return { ok: false };
  const kind = p.kind === 'permesso' ? 'permesso' : 'ferie', year = Number(p.from.slice(0, 4));
  if (!(year >= 2020 && year <= 2100)) return { ok: false };
  const F = await ferieData([me.id], year), b = balance(year, F.of(me.id), F.today);
  if (p.time_from || p.time_to) {
    const l = permitAsk(p), v = await permitForMe(me, l), hours = v ? v.hours : l.hours;
    return { ok: true, year, unit: 'ore', hours, permit: v, afterYearEnd: previewAfterYearEnd(b, { kind: 'permesso', ...l, days: 0, hours }) };
  }
  const hours = kind === 'permesso' && Number(p.hours) > 0 ? Math.min(24, Math.round(Number(p.hours) * 2) / 2) : null;
  return { ok: true, year, unit: kind === 'permesso' ? 'ore' : 'giorni', afterYearEnd: previewAfterYearEnd(b, { kind, date_from: p.from, date_to: p.to, days: leaveCount(p.from, p.to), hours }) };
};
// Malattia improvvisa: segna l'assenza e chiede subito ai colleghi che possono davvero coprire
H.report_absence = async (me, p) => {
  needMember(me);
  const target = p.member_id && p.member_id !== me.id ? await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id).single()) as Member : me;
  if (target.id !== me.id) await needTeamEditor(me, target.department_id);
  const today = new Date().toISOString().slice(0, 10);
  const from = isDate(p.from) ? p.from : today, to = isDate(p.to) && p.to >= from ? p.to : from;
  if (from < addDays(today, -1)) fail(400, 'Si può segnalare da ieri in poi.');
  if ((Date.parse(to) - Date.parse(from)) / 864e5 > 13) fail(400, 'Massimo 14 giorni: poi usa le ferie o rigenera.');
  const lvs = await q(db.from('leaves').select('id,status,time_from').eq('member_id', target.id).in('status', ['approved', 'pending']).lte('date_from', to).gte('date_to', from)) as any[], poche = lvs.filter((l) => l.time_from).map((l) => l.id);
  if (lvs.some((l) => l.status === 'approved' && !l.time_from)) fail(409, 'In quei giorni risulta già un\'assenza.');
  // chi sta a casa malato non usa il permesso di poche ore: si annulla da solo
  if (poche.length) { await q(db.from('leaves').update({ status: 'cancelled' }).in('id', poche)); await syncPermits(me.business_id, [target.id], from, to, { actor: me.id }); }
  await q(db.from('leaves').insert({ business_id: me.business_id, member_id: target.id, kind: 'malattia', date_from: from, date_to: to, days: 0, status: 'approved', decided_by: me.id, decided_at: new Date().toISOString(), note: String(p.note || '').slice(0, 300) || null }));
  let sent = 0, uncovered = 0;
  // per ogni mese toccato: una richiesta urgente con le proposte ai colleghi
  for (let m0 = monthOf(from); m0 <= monthOf(to); m0 = monthOf(addDays(dateOf(m0, daysIn(m0) - 1), 1))) {
    const c = await loadMonth(me.business_id, m0);
    const a = from > dateOf(m0, 0) ? from : dateOf(m0, 0), z = to < dateOf(m0, daysIn(m0) - 1) ? to : dateOf(m0, daysIn(m0) - 1);
    const ex = rangeIdx(a, z), work = ex.filter((d) => c.seqs[target.id][d] !== 'R' && dateOf(m0, d) >= today);
    if (!work.length) continue;
    const req = await q(db.from('requests').insert({ business_id: me.business_id, member_id: target.id, date_from: a, date_to: z }).select().single()) as any; // senza motivo: la leggono anche i colleghi
    // la persona malata non va bloccata sui suoi stessi giorni da coprire
    const dc = { ...deptCtx(c, target.department_id), locked: (id: string, d: number) => (id === target.id && ex.includes(d) ? false : c.locked(id, d)) };
    for (const d of work) {
      const day = await q(db.from('request_days').insert({ business_id: me.business_id, request_id: req.id, member_id: target.id, day: dateOf(m0, d), shift_code: c.seqs[target.id][d], status: 'pending' }).select().single()) as any;
      const offs = findOffers(dc, target.id, d, ex).slice(0, Math.max(4, c.rules.sendTo * 2));
      if (offs.length) { await sendOffers(c, { ...req, kind: 'malattia' }, day, offs); sent += offs.length; }
      else { uncovered++; await q(db.from('request_days').update({ status: 'failed' }).eq('id', day.id)); }
    }
  }
  for (const a of await approversOf(target)) if (a.id !== me.id) await notify(a, [`${target.name} è assente per malattia dal ${fmt(from)}${to !== from ? ` al ${fmt(to)}` : ''}.${uncovered ? ` ${uncovered} turni senza colleghi disponibili: servono interventi.` : ''}`, `${target.name} is off sick from ${fmtE(from)}${to !== from ? ` to ${fmtE(to)}` : ''}.${uncovered ? ` ${uncovered} ${uncovered === 1 ? 'shift' : 'shifts'} with no colleague available: your help is needed.` : ''}`], [`Turnario: assenza di ${first(target)}`, `Turnario: ${first(target)} is absent`]);
  await log(me.business_id, `Assenza per malattia: ${target.name} dal ${fmt(from)}${to !== from ? ` al ${fmt(to)}` : ''}.`);
  return { ok: true, sent, uncovered, message: (sent ? `Assenza registrata: chiesto a ${sent} colleghi.` : uncovered ? 'Assenza registrata: nessun collega disponibile, avvisato il responsabile.' : 'Assenza registrata.') + (poche.length ? ' Permesso annullato.' : '') };
};

H.calendar_link = async (me, p) => {
  needMember(me);
  if (p.reset) await q(db.from('calendar_tokens').delete().eq('member_id', me.id));
  let row = (await q(db.from('calendar_tokens').select('token,reminder').eq('member_id', me.id)) as any[])[0];
  if (!row) row = await q(db.from('calendar_tokens').insert({ member_id: me.id }).select('token,reminder').single());
  const https = `${URL_}/functions/v1/calendar?t=${row.token}`;
  return { ok: true, https, webcal: https.replace(/^https:/, 'webcal:'), reminder: row.reminder || '1h' };
};
// come le email: p.id = una sola notifica (p.unread = rimettila "da leggere"); senza id = tutte lette
H.mark_read = async (me, p = {}) => {
  needMember(me);
  if (p.id) { await q(db.from('notifications').update({ read: !p.unread }).eq('member_id', me.id).eq('id', p.id)); return { ok: true }; }
  await q(db.from('notifications').update({ read: true }).eq('member_id', me.id).eq('read', false));
  return { ok: true };
};


/* ---------- organigramma, mansioni, fabbisogni ---------- */
const cleanSkills = (v: any) => (Array.isArray(v) ? v : String(v || '').split(','))
  .map((x: any) => String(x).trim().toLowerCase()).filter((x: string) => /^[a-zà-ù &]{2,24}$/.test(x)).slice(0, 6);
const demoEmail = (name: string) => `${name.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.')}.${crypto.randomUUID().slice(0, 4)}@demo.turnario`;

H.update_member = async (me, p) => {
  needManager(me);
  const m = (await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', me.business_id)) as Member[])[0];
  if (!m) fail(404, 'Persona non trovata.');
  const upd: any = {};
  if (p.name !== undefined) upd.name = String(p.name).trim().slice(0, 80) || m.name;
  if (p.job !== undefined) upd.job = String(p.job).trim().slice(0, 60) || null;
  if (p.skills !== undefined) upd.skills = cleanSkills(p.skills);
  if (p.department_id !== undefined) {
    if (p.department_id && !(await deptRow(me, p.department_id))) fail(400, 'Team non valido.');
    upd.department_id = p.department_id || null;
    if ((upd.department_id || null) !== (m.department_id || null) && m.active && !me._dev) await planRoom(me.business_id, upd.department_id, 1, true);
  }
  if (p.role !== undefined && m.id !== me.id) upd.role = p.role === 'manager' ? 'manager' : 'employee';
  await q(db.from('members').update(upd).eq('id', m.id));
  await log(me.business_id, `${me.name} ha aggiornato ${upd.name || m.name}.`);
  return { ok: true };
};
H.set_team_roles = async (me, p) => {
  needManager(me);
  const dp = await deptRow(me, p.department_id); if (!dp) fail(400, 'Team non valido.');
  const check = async (id: string | null) => { if (id && !(await q(db.from('members').select('id').eq('id', id).eq('business_id', me.business_id)) as any[]).length) fail(400, 'Persona non valida.'); return id || null; };
  await q(db.from('departments').update({ scheduler_id: await check(p.scheduler_id), deputy_id: await check(p.deputy_id), ...(p.name ? { name: String(p.name).trim().slice(0, 40) } : {}) }).eq('id', dp.id));
  await log(me.business_id, `${me.name} ha aggiornato i responsabili di ${dp.name}.`);
  return { ok: true };
};
H.save_needs = async (me, p) => {
  needMember(me);
  const st = (await q(db.from('shift_types').select('*').eq('id', p.shift_type_id).eq('business_id', me.business_id)) as any[])[0];
  if (!st) fail(404, 'Turno non trovato.');
  await needTeamEditor(me, st.department_id);
  const rows = (Array.isArray(p.rows) ? p.rows : []).slice(0, 40).map((r: any) => ({
    business_id: me.business_id, shift_type_id: st.id,
    skill: r.skill ? cleanSkills([r.skill])[0] || null : null,
    weekday: r.weekday === null || r.weekday === undefined || r.weekday === '' ? null : Math.min(8, Math.max(0, Math.round(Number(r.weekday)))),
    need: Math.min(50, Math.max(0, Math.round(Number(r.need) || 0))),
  }));
  await q(db.from('shift_needs').delete().eq('shift_type_id', st.id));
  if (rows.length) await q(db.from('shift_needs').insert(rows));
  return { ok: true };
};

// il dipendente vede quanto i turni pubblicati hanno rispettato le sue preferenze (solo le sue, mai quelle dei colleghi)
H.my_pref_report = async (me, p) => {
  needMember(me); if (!me.department_id) return { ok: false };
  const month = /^\d{4}-\d\d$/.test(p.month || '') ? p.month : todayRome().slice(0, 7), n = daysIn(month), a0 = dateOf(month, 0), z0 = dateOf(month, n - 1);
  if (!(await q(db.from('publications').select('month').eq('department_id', me.department_id).eq('month', a0)) as any[]).length) return { ok: false, reason: 'not_published' };
  const [asg, prof, av, sh, lv] = await Promise.all([
    q(db.from('assignments').select('day,code').eq('member_id', me.id).gte('day', a0).lte('day', z0)),
    q(db.from('pref_profiles').select('mix,off_block,single_off').eq('member_id', me.id).eq('side', 'emp')),
    q(db.from('availability').select('day,kind,status,codes').eq('member_id', me.id).gte('day', a0).lte('day', z0)),
    q(db.from('shift_types').select('code,name,color').eq('department_id', me.department_id)),
    leaveDays(me.business_id, a0, z0),
  ]) as any[];
  const seq = Array(n).fill('R'); for (const a of asg) seq[idxOf(a.day)] = a.code;
  const pf = prof[0] || null, out: any = { ok: true, month };
  if (pf && pf.mix && Object.keys(pf.mix).length) { const t = mixShares(pf.mix), W = seq.filter((c) => c !== 'R').length;
    out.mix = { met: mixMet(pf.mix, seq), rows: sh.filter((s: any) => (t && t[s.code]) || seq.includes(s.code)).map((s: any) => ({ code: s.code, name: s.name, color: s.color, want: Math.round(((t || {})[s.code] || 0) * 100), got: W ? Math.round((seq.filter((c) => c === s.code).length / W) * 100) : 0 })) }; }
  const free = (d: number) => seq[d] === 'R' && !lv.has(`${me.id}|${dateOf(month, d)}`);
  const prefDays = av.filter((a: any) => a.kind === 'pref'), okPref = prefDays.filter((a: any) => seq[idxOf(a.day)] === 'R').length;
  if (prefDays.length) out.prefDays = { asked: prefDays.length, ok: okPref };
  const noDays = av.filter((a: any) => a.kind === 'no' && a.status !== 'rejected'); if (noDays.length) out.noDays = { asked: noDays.length, ok: noDays.filter((a: any) => seq[idxOf(a.day)] === 'R').length };
  const partDays = av.filter((a: any) => a.kind === 'part' && a.codes); if (partDays.length) out.partDays = { asked: partDays.length, ok: partDays.filter((a: any) => seq[idxOf(a.day)] === 'R' || a.codes.includes(seq[idxOf(a.day)])).length };
  const runs = restRuns(seq), singles = [...Array(n).keys()].filter((d) => free(d) && d > 0 && d < n - 1 && seq[d - 1] !== 'R' && seq[d + 1] !== 'R').length;
  if (pf && (pf.single_off || pf.off_block)) out.rest = { single_off: pf.single_off, singles, off_block: pf.off_block, longest: runs.length ? Math.max(...runs) : 0 };
  return out;
};

// prestito per un giorno: una persona di un altro reparto copre un turno qui
H.loans_list = async (me, p) => {
  needMember(me); const m0 = /^\d{4}-\d\d$/.test(p.month || '') ? p.month : todayRome().slice(0, 7);
  const [items, teams] = await Promise.all([q(db.from('loans').select('*').eq('business_id', me.business_id).gte('day', dateOf(m0, 0)).lte('day', dateOf(m0, daysIn(m0) - 1))), q(db.from('member_teams').select('member_id,department_id').eq('business_id', me.business_id))]) as any[];
  return { items, teams };
};
H.loan_save = async (me, p) => {
  needMember(me); if (!isDate(p.day)) fail(400, 'Data non valida.');
  const b = me.business_id, dp = (await q(db.from('departments').select('*').eq('id', p.department_id).eq('business_id', b)) as any[])[0]; if (!dp) fail(404, 'Reparto non trovato.');
  await needTeamEditor(me, dp.id);
  const sh = (await q(db.from('shift_types').select('code,is_course').eq('department_id', dp.id).eq('code', p.code)) as any[])[0]; if (!sh) fail(400, 'Turno non valido.');
  const m = (await q(db.from('members').select('*').eq('id', p.member_id).eq('business_id', b).eq('active', true)) as any[])[0] as Member; if (!m) fail(404, 'Persona non trovata.');
  if (m.department_id === dp.id) fail(400, 'Fa già parte di questo reparto: mettila in turno dalla griglia.');
  if ((await leaveDays(b, p.day, p.day)).has(`${m.id}|${p.day}`)) fail(409, `${m.name} quel giorno è in ferie o assente.`);
  { const pr = await permitOn(m.id, p.day, (await q(db.from('shift_types').select('*').eq('department_id', dp.id).eq('code', p.code)) as any[])[0]);
    if (pr) fail(409, `${m.name} quel giorno non c'è dalle ${pr.l.time_from} alle ${pr.l.time_to}: scegli un altro turno o un'altra persona.`); }
  const own = (await q(db.from('assignments').select('code').eq('member_id', m.id).eq('day', p.day)) as any[])[0];
  if (own && own.code !== 'R') {
    // è in turno nel suo reparto: lo può spostare solo chi fa anche quei turni (o la direzione)
    const src = m.department_id ? (await q(db.from('departments').select('*').eq('id', m.department_id)) as any[])[0] : null;
    if (!(me.role === 'manager' || (src && schedulesDept(me, src)))) fail(403, `${m.name} quel giorno è in turno (${own.code}) nel suo reparto: chiedi a chi fa quei turni.`);
    await q(db.from('assignments').delete().eq('member_id', m.id).eq('day', p.day));
    await db.from('change_log').insert({ business_id: b, batch: crypto.randomUUID(), member_id: m.id, day: p.day, old_code: own.code, new_code: 'R', actor: me.id, source: 'prestito' });
  }
  await q(db.from('loans').upsert({ member_id: m.id, day: p.day, business_id: b, department_id: dp.id, code: p.code, created_by: me.id }));
  await syncPermits(b, [m.id], p.day, p.day, { actor: me.id });
  if (p.often) await q(db.from('member_teams').upsert({ member_id: m.id, department_id: dp.id, business_id: b }));
  await notify(m, [`Il ${fmt(p.day)} lavori in ${dp.name} (turno ${p.code}).`, `On ${fmtE(p.day)} you work in ${dp.name} (shift ${p.code}).`]);
  if (m.department_id) { const src = (await q(db.from('departments').select('*').eq('id', m.department_id)) as any[])[0];
    for (const id of [src?.scheduler_id, src?.deputy_id].filter((x) => x && x !== me.id)) { const x = (await q(db.from('members').select('*').eq('id', id)) as Member[])[0]; await notify(x, [`${m.name} il ${fmt(p.day)} è in prestito a ${dp.name}${own && own.code !== 'R' ? ' al posto del suo turno ' + own.code : ''}.`, `${m.name} is on loan to ${dp.name} on ${fmtE(p.day)}${own && own.code !== 'R' ? ' instead of shift ' + own.code : ''}.`]); } }
  await log(b, `${me.name}: ${m.name} in prestito a ${dp.name} il ${fmt(p.day)} (${p.code}).`);
  return { ok: true, message: own && own.code !== 'R' ? `Prestito salvato: il suo turno ${own.code} nel reparto di origine è tolto.` : 'Prestito salvato.' };
};
H.loan_delete = async (me, p) => {
  needMember(me); const l = (await q(db.from('loans').select('*').eq('member_id', p.member_id).eq('day', p.day).eq('business_id', me.business_id)) as any[])[0]; if (!l) fail(404, 'Prestito non trovato.');
  await needTeamEditor(me, l.department_id); await q(db.from('loans').delete().eq('member_id', l.member_id).eq('day', l.day));
  await syncPermits(me.business_id, [l.member_id], l.day, l.day, { actor: me.id });
  const m = (await q(db.from('members').select('*').eq('id', l.member_id)) as Member[])[0]; await notify(m, [`Il prestito del ${fmt(l.day)} è annullato: quel giorno sei di riposo, salvo turni nel tuo reparto.`, `The loan on ${fmtE(l.day)} is cancelled: you're off that day, unless you have a shift in your own team.`]);
  return { ok: true };
};
H.my_loans = async (me) => { needMember(me); return { items: await q(db.from('loans').select('day,department_id,code').eq('member_id', me.id).gte('day', addDays(todayRome(), -31)).order('day')) }; };

// picchi per fascia oraria: "dalle 8 alle 10 servono almeno 3 persone"
H.peaks_list = async (me) => { needMember(me); return { items: await q(db.from('dept_peaks').select('*').eq('business_id', me.business_id).order('time_from')) }; };
H.save_peaks = async (me, p) => {
  needMember(me); const dp = (await q(db.from('departments').select('id').eq('id', p.department_id).eq('business_id', me.business_id)) as any[])[0]; if (!dp) fail(404, 'Reparto non trovato.');
  await needTeamEditor(me, dp.id); const hm = /^([01]\d|2[0-3]):[0-5]\d$/;
  const rows = (Array.isArray(p.rows) ? p.rows : []).slice(0, 20).map((r: any) => {
    if (!hm.test(r.time_from || '') || !hm.test(r.time_to || '') || r.time_from === r.time_to) fail(400, 'Orario del picco non valido.');
    const mn = Math.round(Number(r.min_people)); if (!(mn >= 1 && mn <= 50)) fail(400, 'Numero di persone non valido.');
    const wd = r.weekday === null || r.weekday === undefined || r.weekday === '' ? null : Math.min(8, Math.max(0, Math.round(Number(r.weekday))));
    return { business_id: me.business_id, department_id: dp.id, time_from: r.time_from, time_to: r.time_to, min_people: mn, weekday: wd }; });
  await q(db.from('dept_peaks').delete().eq('department_id', dp.id)); if (rows.length) await q(db.from('dept_peaks').insert(rows));
  return { ok: true };
};

/* ---------- eventi (fiere, settimane della moda, giorni tranquilli) ---------- */
H.save_event = async (me, p) => {
  needMember(me);
  const depts = await q(db.from('departments').select('*').eq('business_id', me.business_id)) as any[];
  const editable = depts.filter((d) => me.role === 'manager' || schedulesDept(me, d));
  if (!editable.length) fail(403, 'Solo chi fa i turni può gestire gli eventi.');
  const name = String(p.name || '').trim().slice(0, 80); if (!name) fail(400, 'Dai un nome all\'evento.');
  if (!isDate(p.date_from) || !isDate(p.date_to) || p.date_to < p.date_from) fail(400, 'Date non valide.');
  const impact = ['busy', 'quiet', 'info'].includes(p.impact) ? p.impact : 'busy';
  const shifts = await q(db.from('shift_types').select('department_id,code').eq('business_id', me.business_id)) as any[];
  const adjustments = (Array.isArray(p.adjustments) ? p.adjustments : []).slice(0, 20).map((a: any) => {
    if (!editable.some((d) => d.id === a.department_id)) fail(403, 'Puoi modificare solo i fabbisogni dei tuoi team.');
    if (!shifts.some((s) => s.department_id === a.department_id && s.code === a.shift_code)) fail(400, 'Turno non valido.');
    const delta = Math.max(-10, Math.min(10, Math.round(Number(a.delta) || 0)));
    return { department_id: a.department_id, shift_code: a.shift_code, skill: a.skill ? cleanSkills([a.skill])[0] || null : null, delta };
  }).filter((a: any) => a.delta !== 0);
  const row = { business_id: me.business_id, name, date_from: p.date_from, date_to: p.date_to, impact, adjustments, note: String(p.note || '').slice(0, 300) || null };
  if (p.id) {
    const ev = (await q(db.from('events').select('*').eq('id', p.id).eq('business_id', me.business_id)) as any[])[0];
    if (!ev) fail(404, 'Evento non trovato.');
    if (ev.created_by !== me.id && me.role !== 'manager') fail(403, 'Può modificarlo solo chi l\'ha creato o la direzione.');
    await q(db.from('events').update(row).eq('id', ev.id));
  } else await q(db.from('events').insert({ ...row, created_by: me.id }));
  await log(me.business_id, `${me.name} ha ${p.id ? 'modificato' : 'aggiunto'} l'evento "${name}" (${fmt(p.date_from)} – ${fmt(p.date_to)}).`);
  return { ok: true };
};
H.delete_event = async (me, p) => {
  needMember(me);
  const ev = (await q(db.from('events').select('*').eq('id', p.event_id).eq('business_id', me.business_id)) as any[])[0];
  if (!ev) fail(404, 'Evento non trovato.');
  if (ev.created_by !== me.id && me.role !== 'manager') fail(403, 'Può eliminarlo solo chi l\'ha creato o la direzione.');
  await q(db.from('events').delete().eq('id', ev.id));
  await log(me.business_id, `${me.name} ha eliminato l'evento "${ev.name}".`);
  return { ok: true };
};

/* ---------- personalizzazione: note riservate, preferenze, regole ---------- */
H.team_personal = async (me, p) => {
  needMember(me);
  let ms: string[];
  if (p.leaders) {
    // la direzione: note e regole su chi fa i turni dei team che non gestisce lei
    needManager(me);
    if (me._imp && !(await devReadsNotes())) fail(403, 'Accesso dello sviluppatore alle note disattivato.');
    const ds = await q(db.from('departments').select('*').eq('business_id', me.business_id)) as any[];
    const mine = new Set(ds.filter((d: any) => schedulesDept(me, d)).map((d: any) => d.id));
    const ids = new Set(ds.flatMap((d: any) => [d.scheduler_id, d.deputy_id]).filter((x: any) => x && x !== me.id));
    const act = await q(db.from('members').select('id,department_id').eq('business_id', me.business_id).eq('active', true)) as any[];
    ms = act.filter((m: any) => ids.has(m.id) && !mine.has(m.department_id)).map((m: any) => m.id);
  } else {
    const dp = await deptRow(me, p.department_id); if (!dp) fail(400, 'Team non valido.');
    await needNotesFor(me, dp);
    ms = (await q(db.from('members').select('id').eq('department_id', dp.id).eq('active', true)) as any[]).map((x) => x.id);
  }
  ms = ms.concat(['00000000-0000-0000-0000-000000000000']);
  const [notes, rules, prefs, profiles, controls, bz] = await Promise.all([
    q(db.from('manager_notes').select('*').in('member_id', ms).order('created_at', { ascending: false })),
    q(db.from('member_rules').select('*').in('member_id', ms).order('created_at')),
    q(db.from('preferences').select('*').in('member_id', ms).order('created_at', { ascending: false })),
    q(db.from('pref_profiles').select('*').in('member_id', ms)),
    q(db.from('pref_control').select('*').in('member_id', ms)),
    q(db.from('businesses').select('rules').eq('id', me.business_id).single()),
  ]) as any[];
  await accessLog(me, p.leaders ? 'read_leader_notes' : 'read_team_notes', p.leaders ? null : p.department_id);
  return { notes, rules, prefs, profiles, controls, prefDef: empPrefDef(bz?.rules) };
};
H.add_note = async (me, p) => {
  const { m } = await needNotesAccess(me, p.member_id);
  const text = String(p.text || '').trim().slice(0, 2000);
  const rows = await cleanRules(me!, m, p.rules || [], 'note');
  if (!text && !rows.length) fail(400, 'Scrivi una nota.');
  if (text) await q(db.from('manager_notes').insert({ business_id: me!.business_id, member_id: m.id, author_id: me!.id, text }));
  if (rows.length) await q(db.from('member_rules').insert(rows));
  await accessLog(me!, 'add_note', m.id);
  return { ok: true, rules: rows.length };
};
H.delete_note = async (me, p) => {
  needMember(me);
  const n = (await q(db.from('manager_notes').select('*').eq('id', p.note_id).eq('business_id', me.business_id)) as any[])[0];
  if (!n) fail(404, 'Nota non trovata.');
  await needNotesAccess(me, n.member_id);
  await q(db.from('manager_notes').delete().eq('id', n.id));
  return { ok: true };
};
H.delete_rule = async (me, p) => {
  needMember(me);
  const r = (await q(db.from('member_rules').select('*').eq('id', p.rule_id).eq('business_id', me.business_id)) as any[])[0];
  if (!r) fail(404, 'Regola non trovata.');
  if (!(r.source === 'pref' && r.member_id === me.id)) await needNotesAccess(me, r.member_id);
  await q(db.from('member_rules').delete().eq('id', r.id));
  return { ok: true };
};
H.my_prefs = async (me) => {
  needMember(me);
  const [prefs, rules, prof, ctl, bz] = await Promise.all([
    q(db.from('preferences').select('*').eq('member_id', me.id).order('created_at', { ascending: false })),
    q(db.from('member_rules').select('*').eq('member_id', me.id).eq('source', 'pref').order('created_at')),
    q(db.from('pref_profiles').select('mix,off_block,single_off,rhythm,updated_at').eq('member_id', me.id).eq('side', 'emp')),
    q(db.from('pref_control').select('enabled,weight').eq('member_id', me.id)),
    q(db.from('businesses').select('rules').eq('id', me.business_id).single()),
  ]) as any[];
  // al dipendente si dice solo se le preferenze sono attive, non quanto pesano né le indicazioni del responsabile
  const e = prefEff(empPrefDef(bz?.rules), ctl[0]);
  return { prefs, rules, profile: prof[0] || null, active: e.on && e.weight > 0 };
};
H.save_my_profile = async (me, p) => {
  needMember(me);
  if (!me.department_id) fail(400, 'Non sei in un team.');
  const row = await cleanProfile(me, p);
  await q(db.from('pref_profiles').upsert({ member_id: me.id, side: 'emp', business_id: me.business_id, ...row, updated_by: me.id, updated_at: new Date().toISOString() }));
  return { ok: true, profile: row };
};
// il responsabile: le sue indicazioni su una persona (vincono sempre) e quanto conta la persona
H.save_mgr_profile = async (me, p) => {
  const { m } = await needNotesAccess(me, p.member_id);
  const row = await cleanProfile(m, p), st = Math.round(Number(p.strength));
  const empty = !Object.keys(row.mix).length && !row.off_block && !row.single_off && !row.rhythm;
  if (empty) await q(db.from('pref_profiles').delete().eq('member_id', m.id).eq('side', 'mgr'));
  else await q(db.from('pref_profiles').upsert({ member_id: m.id, side: 'mgr', business_id: m.business_id, ...row, strength: Number.isFinite(st) ? Math.min(100, Math.max(0, st)) : 60, updated_by: me!.id, updated_at: new Date().toISOString() }));
  await accessLog(me!, 'mgr_profile', m.id);
  return { ok: true };
};
H.save_pref_control = async (me, p) => {
  const ids: string[] = Array.isArray(p.member_ids) ? p.member_ids.slice(0, 200) : [p.member_id];
  const en = p.enabled === true || p.enabled === false ? p.enabled : null, w = p.weight == null || p.weight === '' ? null : Math.min(100, Math.max(0, Math.round(Number(p.weight)) || 0));
  for (const id of ids) {
    const { m } = await needNotesAccess(me, id);
    if (en == null && w == null) await q(db.from('pref_control').delete().eq('member_id', m.id));
    else await q(db.from('pref_control').upsert({ member_id: m.id, business_id: m.business_id, enabled: en, weight: w, updated_by: me!.id, updated_at: new Date().toISOString() }));
  }
  return { ok: true };
};
H.add_preference = async (me, p) => {
  needMember(me);
  if (!me.department_id) fail(400, 'Non sei in un team.');
  const text = String(p.text || '').trim().slice(0, 1000);
  if (!text) fail(400, 'Scrivi la tua preferenza.');
  const rows = await cleanRules(me, me, p.rules || [], 'pref');
  const pr = await q(db.from('preferences').insert({ business_id: me.business_id, member_id: me.id, text }).select().single());
  if (rows.length) await q(db.from('member_rules').insert(rows));
  return { ok: true, preference: pr };
};
H.delete_preference = async (me, p) => {
  needMember(me);
  await q(db.from('preferences').delete().eq('id', p.preference_id).eq('member_id', me.id));
  return { ok: true };
};

/* ---------- sviluppatore ---------- */
const TEMPLATE_FULL = [
  { key: 'dir', name: 'Direzione', shifts: [
    { code: 'G', name: 'Giornata', start_time: '09:00', end_time: '17:30', break_min: 30, need: 0, color: '#0E7490', needs: [
      { skill: null, weekday: null, need: 1 }, ...[1, 2, 3, 4, 5].map((w) => ({ skill: null, weekday: w, need: 2 }))] },
    { code: 'S', name: 'Sera', start_time: '14:00', end_time: '22:30', break_min: 30, need: 0, color: '#6D28D9', needs: [
      { skill: null, weekday: null, need: 0 }, ...[1, 2, 3, 4, 5].map((w) => ({ skill: null, weekday: w, need: 1 }))] }] },
  { key: 'fo', name: 'Front Office', shifts: [
    { code: 'M', name: 'Mattina', start_time: '07:00', end_time: '15:30', break_min: 30, need: 2, color: '#D97706' },
    { code: 'P', name: 'Pomeriggio', start_time: '15:00', end_time: '23:30', break_min: 30, need: 1, color: '#2563EB' },
    { code: 'N', name: 'Notte', start_time: '23:00', end_time: '07:30', break_min: 30, need: 1, color: '#4C1D95' }] },
  { key: 'fb', name: 'Ristorante', shifts: [
    { code: 'C', name: 'Mattina', start_time: '06:00', end_time: '14:30', break_min: 30, need: 0, color: '#0F9F6E', needs: [
      { skill: 'cameriere', weekday: null, need: 2 }, { skill: 'cameriere', weekday: 6, need: 3 }, { skill: 'cameriere', weekday: 0, need: 3 },
      ...[1, 2, 3, 4, 5].map((w) => ({ skill: 'manager', weekday: w, need: 1 }))] },
    { code: 'S', name: 'Sera', start_time: '15:00', end_time: '23:30', break_min: 30, need: 0, color: '#BE123C', needs: [
      { skill: 'chef', weekday: null, need: 1 }, { skill: 'cameriere', weekday: null, need: 1 }] }] },
];
const DEMO_STAFF: [string, string, string, string[], string?][] = [
  // nome, team, ruolo, mansioni, responsabilità
  ['Giorgio Bellini', 'dir', 'Direttore', [], 'admin'],
  ['Federica Neri', 'dir', 'Vice Direttore', []],
  ['Alessandro Riva', 'dir', 'Front Office Manager', [], 'fo-scheduler'],
  ['Silvia Gatti', 'dir', 'Reservation Manager', []],
  ['Lorenzo Fabbri', 'dir', 'Assistant FO Manager', [], 'fo-deputy'],
  ['Marco Rinaldi', 'fo', 'Receptionist', []], ['Giovanni Testa', 'fo', 'Night Auditor', []], ['Martina Sala', 'fo', 'Receptionist', []],
  ['Chiara Villa', 'fo', 'Receptionist', []], ['Davide Monti', 'fo', 'Receptionist', []], ['Elisa Pace', 'fo', 'Receptionist', []], ['Nicola Serra', 'fo', 'Receptionist', []],
  ['Roberto Galli', 'fb', 'F&B Manager', ['manager', 'cameriere'], 'fb-scheduler'],
  ['Paolo Greco', 'fb', 'Chef', ['chef']], ['Anna Ferri', 'fb', 'Chef', ['chef']],
  ['Luca Moretti', 'fb', 'Cameriere', ['cameriere']], ['Sara Conti', 'fb', 'Cameriera', ['cameriere']], ['Matteo Costa', 'fb', 'Cameriere', ['cameriere']],
  ['Giulia Marini', 'fb', 'Cameriera', ['cameriere']], ['Andrea Leone', 'fb', 'Cameriere', ['cameriere']], ['Elena Bassi', 'fb', 'Cameriera', ['cameriere']],
];
async function needDev(user: any) {
  const r = await q(db.from('platform_admins').select('user_id').eq('user_id', user?.id || '00000000-0000-0000-0000-000000000000')) as any[];
  if (!r.length) fail(403, 'Riservato allo sviluppatore.');
}
const D: Record<string, (user: any, p: any) => Promise<any>> = {};
D.dev_set_status = async (user, p) => { await needDev(user); return setStatus(p); };
D.dev_set_plan = async (user, p) => { await needDev(user); const plan = ['free', 'turni', 'completo', 'illimitato'].includes(p.plan) ? p.plan : null; await q(db.from('businesses').update({ plan }).eq('id', p.business_id)); return { ok: true, plan }; };
// richieste di preventivo dal sito e dalla demo (dichiarata qui: D esiste solo da questo punto)
D.dev_leads = async (user) => { await needDev(user); return { items: await q(db.from('leads').select('*').order('created_at', { ascending: false }).limit(100)) }; };
// segnalazioni: anche dallo sviluppatore o da chi non ha ancora un'attività
D.bug_report = async (user, p) => {
  if (!user) fail(401, 'Accedi per segnalare un problema.');
  await limit('bug:' + user.id, 20, 3600);
  const rows = await q(db.from('members').select('*').eq('user_id', user.id).eq('active', true)) as Member[];
  const me = (p.business_id && rows.find((r) => r.business_id === p.business_id)) || rows[0] || null;
  const r = await H.bug_report(me, p) as any; if (r?.id) await db.from('bug_reports').update({ user_id: user.id }).eq('id', r.id);
  return r; };
// Allegati: link firmato per caricare un file nella cartella privata "allegati"
// segnalazioni: solo foto e video (niente PDF), max 4 · planning: qualsiasi file, solo lo sviluppatore alla creazione dell'hotel
D.upload_url = async (user, p) => {
  if (!user) fail(401, 'Accedi di nuovo.');
  await limit('upl:' + user.id, 40, 3600);
  const kind = p.kind === 'planning' ? 'planning' : p.kind === 'chat' ? 'chat' : 'bug', mime = String(p.type || '').toLowerCase().slice(0, 100), size = Number(p.size) || 0;
  const name = String(p.name || 'file').replace(/[^\w.\- ]+/g, '_').slice(-80);
  if (!isUuid(p.ref)) fail(400, 'Riferimento non valido.');
  let biz: string | null = null;
  const isVid = /^video\//.test(mime) || /\.(mov|mp4|m4v|3gp|webm|avi|mkv)$/i.test(name), isImg = /^image\//.test(mime) || /\.(jpe?g|jfif|png|gif|webp|heic|heif|avif|bmp|tiff?|dng)$/i.test(name);
  if (kind === 'chat') {
    // allegati della chat: fino a 30 foto, oppure 1 video (max 45 s, controllato sul telefono), oppure documenti; solo l'autore del messaggio, entro 15 minuti
    if (/\.(exe|bat|cmd|com|scr|msi|apk|js|vbs|ps1|sh|jar|dll)$/i.test(name)) fail(400, 'Questo tipo di file non si può inviare.');
    if (size > (isVid ? 50 : isImg ? 20 : 25) * 1024 * 1024) fail(400, isVid ? 'Il video supera 50 MB: registrane uno più corto (massimo 45 secondi) o in qualità più bassa.' : 'Il file è troppo grande (massimo ' + (isImg ? 20 : 25) + ' MB).');
    const cm = (await q(db.from('chat_messages').select('id,member_id,business_id,created_at').eq('id', p.ref)) as any[])[0];
    const mm = cm ? (await q(db.from('members').select('id').eq('id', cm.member_id).eq('user_id', user.id)) as any[])[0] : null;
    if (!cm || !mm || Date.now() - Date.parse(cm.created_at) > 15 * 60e3) fail(403, 'Messaggio non trovato.');
    const prev = await q(db.from('uploads').select('mime,name').eq('ref_id', p.ref)) as any[];
    const vidPrev = prev.some((x: any) => /^video\//.test(x.mime || '') || /\.(mov|mp4|m4v|3gp|webm|avi|mkv)$/i.test(x.name || ''));
    if (isVid && prev.length) fail(400, 'Un video va inviato da solo.');
    if (vidPrev) fail(400, 'Con un video non si possono allegare altri file.');
    biz = cm.business_id;
  } else if (kind === 'bug') {
    const media = /^(image|video)\//.test(mime) || /\.(jpe?g|jfif|png|gif|webp|heic|heif|avif|bmp|tiff?|dng|mov|mp4|m4v|3gp|webm|avi|mkv)$/i.test(name);
    if (!media || /pdf/.test(mime) || /\.pdf$/i.test(name)) fail(400, 'Si possono allegare solo foto (qualsiasi formato) e video, niente PDF.');
    if (size > 50 * 1024 * 1024) fail(400, 'Il file supera 50 MB: registra un video più corto.');
    const br = (await q(db.from('bug_reports').select('id,user_id,business_id,created_at').eq('id', p.ref)) as any[])[0];
    if (!br || br.user_id !== user.id || Date.now() - Date.parse(br.created_at) > 3600e3) fail(403, 'Segnalazione non trovata.');
    biz = br.business_id;
  } else {
    // planning: lo sviluppatore per qualsiasi hotel, il responsabile per la propria attività (es. subito dopo la registrazione)
    const dev = (await q(db.from('platform_admins').select('user_id').eq('user_id', user.id)) as any[]).length > 0;
    if (!dev && !(await q(db.from('members').select('id').eq('business_id', p.ref).eq('user_id', user.id).eq('role', 'manager').eq('active', true)) as any[]).length) fail(403, 'Solo la direzione dell\'attività può caricare il planning.');
    if (size > 20 * 1024 * 1024) fail(400, 'Il file supera 20 MB.');
    if (!(await q(db.from('businesses').select('id').eq('id', p.ref)) as any[]).length) fail(404, 'Hotel non trovato.');
    biz = p.ref;
  }
  const n = (await q(db.from('uploads').select('id').eq('ref_id', p.ref)) as any[]).length;
  if (n >= (kind === 'bug' ? 4 : kind === 'chat' ? 30 : 6)) fail(400, kind === 'chat' ? 'Massimo 30 file per messaggio.' : 'Hai già allegato il numero massimo di file.');
  const ext = (name.match(/\.([a-z0-9]{1,6})$/i)?.[1] || mime.split('/')[1] || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${kind}/${p.ref}/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await db.storage.from('allegati').createSignedUploadUrl(path);
  if (error || !data) fail(500, 'Caricamento non disponibile ora: riprova.');
  await q(db.from('uploads').insert({ kind, ref_id: p.ref, business_id: biz, path, name, mime, size }));
  return { ok: true, path, token: data!.token };
};
D.upload_done = async (user, p) => {
  if (!user) fail(401, 'Accedi di nuovo.');
  const u = (await q(db.from('uploads').select('id,path,kind,ref_id,business_id').eq('path', String(p.path || ''))) as any[])[0]; if (!u) fail(404, 'File non trovato.');
  const dev = (await q(db.from('platform_admins').select('user_id').eq('user_id', user.id)) as any[]).length > 0;
  const mine = u.kind === 'chat'
    ? await (async () => { const cm = (await q(db.from('chat_messages').select('member_id').eq('id', u.ref_id)) as any[])[0];
        return !!cm && (await q(db.from('members').select('id').eq('id', cm.member_id).eq('user_id', user.id)) as any[]).length > 0; })()
    : u.kind === 'bug'
    ? (await q(db.from('bug_reports').select('id').eq('id', u.ref_id).eq('user_id', user.id)) as any[]).length > 0
    : (await q(db.from('members').select('id').eq('business_id', u.business_id).eq('user_id', user.id).eq('role', 'manager').eq('active', true)) as any[]).length > 0;
  if (!dev && !mine) fail(403, 'File non tuo.');
  await q(db.from('uploads').update({ uploaded: true, ...(u.kind === 'chat' ? { processed_at: new Date().toISOString(), note: 'chat' } : {}) }).eq('id', u.id));
  return { ok: true };
};
D.dev_push_subscribe = async (user, p) => {
  await needDev(user);
  const s = p.sub; if (!s?.endpoint || !s?.keys?.p256dh || !s?.keys?.auth) fail(400, 'Iscrizione non valida.');
  if (p.off) { await db.from('dev_push').delete().eq('endpoint', s.endpoint); return { ok: true }; }
  await q(db.from('dev_push').upsert({ endpoint: s.endpoint, user_id: user.id, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth }, ua: String(p.ua || '').slice(0, 160) }));
  return { ok: true };
};
D.dev_push_key = async (user) => { await needDev(user); const r = (await q(db.from('app_secrets').select('value').eq('name', 'vapid_public')) as any[])[0]; return { key: r?.value || null }; };
// decisioni del titolare: risponde toccando un'opzione (o scrivendo), gli agenti leggono la risposta
D.dev_answer = async (user, p) => {
  await needDev(user);
  const r = (await q(db.from('dev_reports').select('id,kind,options,answered_at').eq('id', Number(p.id))) as any[])[0];
  if (!r || r.kind !== 'decision') fail(404, 'Domanda non trovata.');
  const a = String(p.answer || '').trim().slice(0, 500); if (!a) fail(400, 'Scegli una risposta.');
  await q(db.from('dev_reports').update({ answer: a, answered_at: new Date().toISOString(), read_at: new Date().toISOString() }).eq('id', r.id));
  return { ok: true, message: 'Risposta inviata al Direttore.' };
};
D.dev_push_test = async (user) => { await needDev(user); const n = await devPush('Turnario · prova', 'Le notifiche del Direttore arrivano su questo dispositivo.'); return { ok: true, sent: n }; };
// collaudo: quando è tornato verde l'ultima volta (ramo collaudo, last.json)
let _cg: { at: number; v: string | null } = { at: 0, v: null };
async function collaudoGreenAt() {
  if (Date.now() - _cg.at < 5 * 60e3) return _cg.v;
  try { const r = await fetch('https://raw.githubusercontent.com/nicolomilan/turnario/collaudo/last.json', { signal: AbortSignal.timeout(4000) }); const j = await r.json(); _cg = { at: Date.now(), v: j && j.ko === 0 ? j.at : null }; } catch (_) { _cg = { at: Date.now(), v: null }; }
  return _cg.v;
}
D.dev_reports = async (user, p) => {
  await needDev(user);
  // il "letto" lo decide il titolare (tasto ⋯), non basta aprire la pagina
  const items = await q(db.from('dev_reports').select('*').order('created_at', { ascending: false }).limit(60)) as any[];
  const bugs = await q(db.from('bug_reports').select('id,page,text,status,dev_note,count,last_at,created_at,app_version').gte('created_at', new Date(Date.now() - 60 * 864e5).toISOString()).order('created_at', { ascending: false }).limit(300)) as any[];
  const green = await collaudoGreenAt(), version = String(p.v || '');
  const subs = await q(db.from('dev_push').select('endpoint').eq('user_id', user.id)) as any[];
  return { items: items.map((r: any) => { const bug = matchBug(r, bugs); const s = reportState(r, { bug, version, collaudoGreenAt: green }); return { ...r, state: s.state, state_note: s.note, state_auto: s.auto, bug_count: bug?.count || null }; }), push: subs.length, push_eps: subs.map((x: any) => x.endpoint), collaudoGreenAt: green };
};
// letto / da leggere, fatto / riapri (dal menu ⋯); "tutto letto"
D.dev_mark = async (user, p) => {
  await needDev(user);
  const now = new Date().toISOString();
  if (p.all_read) { await q(db.from('dev_reports').update({ read_at: now }).is('read_at', null)); return { ok: true }; }
  const id = Number(p.id); if (!id) fail(400, 'Voce mancante.');
  const up: any = {};
  if (p.read === true) up.read_at = now; else if (p.read === false) up.read_at = null;
  if ('status' in p) { const st = p.status == null ? null : String(p.status); if (st && !['todo', 'doing', 'done'].includes(st)) fail(400, 'Stato non valido.'); up.status = st; up.status_at = st ? now : null; up.status_note = st ? (String(p.note || '').slice(0, 300) || (st === 'done' ? 'Segnato come fatto da Nicolò' : st === 'todo' ? 'Riaperto da Nicolò' : 'In corso')) : null; if (st === 'done') up.read_at = now; }
  if (!Object.keys(up).length) fail(400, 'Niente da cambiare.');
  await q(db.from('dev_reports').update(up).eq('id', id));
  return { ok: true };
};
D.dev_bugs = async (user, p) => { await needDev(user);
  if (p.id && p.status) { const st = ['new', 'seen', 'fixed'].includes(p.status) ? p.status : 'seen';
    // "presa in carico" non riapre mai una segnalazione già risolta
    let qq = db.from('bug_reports').update({ status: st, ...(st === 'fixed' && p.note ? { dev_note: String(p.note).slice(0, 300) } : {}) }).eq('id', p.id); if (st === 'seen') qq = qq.eq('status', 'new');
    await q(qq); return { ok: true }; }
  const rows = await q(db.from('bug_reports').select('*').order('created_at', { ascending: false }).limit(100)) as any[];
  // chiude da sola le segnalazioni dei robot già risolte (collaudo tornato verde, errore non più ripetuto dopo una versione nuova)
  const green = await collaudoGreenAt();
  for (const b of rows) { const f = bugAutoFix(b, { version: String(p.v || ''), collaudoGreenAt: green }); if (f) { await q(db.from('bug_reports').update({ status: 'fixed', dev_note: f.note }).eq('id', b.id)); b.status = 'fixed'; b.dev_note = f.note; b.auto_fixed = true; } }
  const bs = await q(db.from('businesses').select('id,name')) as any[], ms = rows.length ? await q(db.from('members').select('id,name').in('id', rows.map((r: any) => r.member_id).filter(Boolean).concat(['00000000-0000-0000-0000-000000000000']))) as any[] : [];
  return { items: rows.map((r: any) => ({ ...r, business: bs.find((b: any) => b.id === r.business_id)?.name || '', member: ms.find((m: any) => m.id === r.member_id)?.name || '' })) }; };
D.dev_bootstrap = async (_u, p) => {
  if (Deno.env.get('ALLOW_DEV_BOOTSTRAP') !== '1') fail(403, 'Non disponibile.');
  const n = await q(db.from('platform_admins').select('user_id')) as any[];
  if (n.length) fail(403, 'Lo sviluppatore esiste già.');
  const email = cleanEmail(p.email);
  if (!validEmail(email) || String(p.password || '').length < 10) fail(400, 'Email valida e password di almeno 10 caratteri.');
  const user = await createAuthUser(email, p.password, String(p.name || 'Sviluppatore'));
  await q(db.from('platform_admins').insert({ user_id: user.id }));
  return { ok: true };
};
D.dev_status = async (u) => { await needDev(u); return { ok: true, dev: true, dev_reads_notes: await devReadsNotes() }; };
D.dev_settings = async (u, p) => {
  await needDev(u);
  await q(db.from('platform_settings').upsert({ key: 'dev_reads_notes', value: !!p.dev_reads_notes }));
  return { ok: true };
};
D.dev_create_hotel = async (u, p) => {
  await needDev(u);
  const name = String(p.name || '').trim().slice(0, 80); if (!name) fail(400, 'Nome mancante.');
  const lat = Number(p.lat), lng = Number(p.lng);
  const biz = await q(db.from('businesses').insert({ name, kind: 'hotel', lat: Number.isFinite(lat) ? lat : null, lng: Number.isFinite(lng) ? lng : null, address: String(p.address || '').slice(0, 200) || null, rules: { dirNoLimit: p.dirNoLimit !== false, ...(p.demo ? { demo: true } : {}) } }).select().single()) as any;
  const dep: Record<string, any> = {};
  let i = 0;
  for (const t of TEMPLATE_FULL) {
    dep[t.key] = await q(db.from('departments').insert({ business_id: biz.id, name: t.name, position: i++ }).select().single());
    for (const [k, sdef] of t.shifts.entries()) {
      const { needs, ...row } = sdef as any;
      const st = await q(db.from('shift_types').insert({ ...row, business_id: biz.id, department_id: dep[t.key].id, position: k }).select().single()) as any;
      if (needs) await q(db.from('shift_needs').insert(needs.map((n: any) => ({ ...n, business_id: biz.id, shift_type_id: st.id }))));
    }
  }
  if (p.demo) {
    const roles: Record<string, string> = {};
    for (const [nm, team, job, skills, resp] of DEMO_STAFF) {
      const m = await q(db.from('members').insert({ business_id: biz.id, department_id: team ? dep[team].id : null, name: nm, email: demoEmail(nm), role: resp === 'admin' ? 'manager' : 'employee', job, skills }).select().single()) as any;
      if (resp) roles[resp] = m.id;
      roles['name:' + nm] = m.id;
    }
    // regole di esempio della direzione: direttore mai nel weekend, vice al massimo un weekend, FO manager e assistente il meno possibile
    const R = (nm: string, kind: string, extra: any, label: string) => ({ business_id: biz.id, member_id: roles['name:' + nm], source: 'note', kind, weight: 3, label, ...extra });
    await q(db.from('member_rules').insert([
      R('Giorgio Bellini', 'unavailable_weekday', { weekday: 6 }, 'Mai di sabato'), R('Giorgio Bellini', 'unavailable_weekday', { weekday: 0 }, 'Mai di domenica'),
      R('Federica Neri', 'max_weekends_per_month', { value: 1 }, 'Max 1 weekend al mese'),
      R('Alessandro Riva', 'avoid_weekday', { weekday: 6 }, 'Evitare il sabato'), R('Alessandro Riva', 'avoid_weekday', { weekday: 0 }, 'Evitare la domenica'),
      R('Lorenzo Fabbri', 'avoid_weekday', { weekday: 6 }, 'Evitare il sabato'), R('Lorenzo Fabbri', 'avoid_weekday', { weekday: 0 }, 'Evitare la domenica'),
    ]));
    await q(db.from('departments').update({ scheduler_id: roles['admin'] }).eq('id', dep.dir.id));
    await q(db.from('departments').update({ scheduler_id: roles['fo-scheduler'], deputy_id: roles['fo-deputy'] }).eq('id', dep.fo.id));
    await q(db.from('departments').update({ scheduler_id: roles['fb-scheduler'] }).eq('id', dep.fb.id));
  }
  await log(biz.id, `Hotel creato dallo sviluppatore${p.demo ? ' con personale di prova' : ''}.`);
  let shifts: any = null;
  if (p.demoShifts) { try { shifts = await fillDemo(biz.id); } catch (e) { shifts = { error: String((e as any)?.message || e).slice(0, 200) }; } }
  return { ok: true, business_id: biz.id, shifts };
};
// Installazione guidata: dalle risposte del questionario crea struttura, reparti, turni, persone, organigramma e impostazioni
D.dev_setup_apply = async (u, p) => { await needDev(u); return await applySetup(p.config || {}, null); };
// questionario rapido del piano Gratis: lo compila chi si è appena iscritto, nella propria attività ancora vuota
H.setup_quick = async (me, p) => {
  needManager(me);
  const biz0 = (await q(db.from('businesses').select('*').eq('id', me.business_id).single()) as any);
  if (!biz0.rules?.setup?.pending) fail(409, 'L\'attività è già configurata.');
  if ((await q(db.from('departments').select('id').eq('business_id', me.business_id)) as any[]).length) fail(409, 'L\'attività ha già dei reparti.');
  const c = p.config || {}, depts = Array.isArray(c.departments) ? c.departments : [], ppl = Array.isArray(c.people) ? c.people : [];
  if (biz0.plan === 'free') {
    if (depts.length > FREE.depts) fail(402, `Il piano Gratis ha al massimo ${FREE.depts} reparti.`);
    if (ppl.length + 1 > FREE.total) fail(402, `Il piano Gratis arriva a ${FREE.total} persone in tutto, tu compreso.`);
    if (ppl.filter((x: any) => !x.dept).length + 1 > FREE.noDept) fail(402, `Il piano Gratis ha al massimo ${FREE.noDept} persone in direzione, tu compreso.`);
    for (const d of depts) if (ppl.filter((x: any) => x.dept === d.key).length > FREE.perDept) fail(402, `Il piano Gratis arriva a ${FREE.perDept} persone per reparto: ${String(d.name || '')}.`);
  }
  if (CAP15[biz0.plan] && ppl.length + 1 > CAP15_N) fail(402, pieno15(CAP15[biz0.plan]));
  return await applySetup(c, { b: me.business_id, me, biz: biz0 });
};
async function applySetup(c: any, into: { b: string; me: Me; biz: any } | null) {
  const str = (x: any, n = 80) => String(x ?? '').trim().slice(0, n);
  const T = (x: any) => /^\d\d:\d\d$/.test(String(x || '')) ? x : null;
  const num = (x: any, lo: number, hi: number, d: number) => { const v = Number(x); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  const name = str(c.name); if (!name) fail(400, 'Manca il nome della struttura.');
  const dup = into ? [] : await q(db.from('businesses').select('id').eq('name', name).gte('created_at', new Date(Date.now() - 120e3).toISOString())) as any[];
  if (dup.length) fail(409, `"${name}" è stata appena installata: la trovi nella lista dei tuoi hotel.`);
  const depts = (Array.isArray(c.departments) ? c.departments : []).slice(0, 12);
  if (!depts.length) fail(400, 'Serve almeno un reparto.');
  const r = c.rules || {};
  const rules = {
    minRest: num(r.minRest, 0, 24, 11), maxConsec: num(r.maxConsec, 1, 14, 5), maxConsecEx: num(r.maxConsecEx, 1, 14, 6), restPerWeek: 2, restAfterNight: num(r.restAfterNight, 0, 4, 2),
    restBlock: r.restBlock === false ? 0 : 3, freeWeekends: r.freeWeekends === false ? 0 : 1, noSingleDays: r.noSingleDays !== false,
    flex: Object.fromEntries(['minRest', 'maxConsec', 'restAfterNight', 'weekend', 'block', 'isolated'].filter((k) => r.flex && Number.isFinite(Number(r.flex[k]))).map((k) => [k, num(r.flex[k], 0, 100, 100)])),
    minRestFloor: num(r.minRestFloor, 6, 11, 8), maxConsecMax: num(r.maxConsecMax, 6, 12, 8), staffing: r.staffing === 'lean' ? 'lean' : 'full', restAfterNightMin: num(r.restAfterNightMin, 0, 3, 1),
    managerApproval: !!r.managerApproval, offerExpiryH: num(r.offerExpiryH, 1, 168, 12), offerExpiryMode: r.offerExpiryMode === 'auto' ? 'auto' : 'fixed', directionEvents: !!(c.direction || {}).events, sendTo: 3, dirNoLimit: c.dirNoLimit !== false,
    availabilityDeadline: num(r.availabilityDeadline, 1, 28, 20), availabilityMaxNo: num(r.availabilityMaxNo, 0, 15, 4), availabilityOverflow: r.availabilityOverflow === 'leave' ? 'leave' : 'block',
    availabilityLate: ['no', 'pref', 'approve'].includes(r.availabilityLate) ? r.availabilityLate : 'pref', publishBy: num(r.publishBy, 1, 28, 25), draftShare: r.draftShare === 'auto' ? 'auto' : 'manual', availabilityWeekly: { full: 3, partV: 4, partO: 3 }, totalRooms: num(c.totalRooms, 0, 5000, 0),
    attendance: c.attendance ? { tolIn: num(c.attendance.tolIn, 0, 60, 5), tolOut: num(c.attendance.tolOut, 0, 60, 5), grave: 30, extra: 30, retentionMonths: 2, viewers: [], askEmployee: true, portal: str(c.attendance.portal, 40) } : undefined,
    directorReport: c.directorReport ? { fields: (c.directorReport.fields || []).slice(0, 30).map((x: any) => str(x, 40)), notify: !!c.directorReport.notify } : undefined,
    pms: str(c.pms, 40) || undefined,
    leaveSwap: r.leaveSwap !== false, empPrefs: empPrefDef(r), rhythm: ['strict', 'soft', 'off'].includes(r.rhythm) ? r.rhythm : 'strict', rhythmW: num(r.rhythmW, 0, 100, 50),
    customTimes: ['often', 'rare'].includes(r.customTimes) ? r.customTimes : undefined, wantCentrale: r.wantCentrale === true || undefined,
    setup: { by: 'wizard', at: new Date().toISOString(), kind: str(c.kind, 60), notes: (Array.isArray(c.notes) ? c.notes : []).slice(0, 40).map((x: any) => str(x, 300)) },
  };
  if (into) { await q(db.from('businesses').update({ name, address: str(c.address, 200) || null, rules: { ...(into.biz.rules || {}), ...rules, setup: { ...rules.setup, by: 'quick', pending: false } } }).eq('id', into.b)); }
  const biz = into ? { id: into.b } : await q(db.from('businesses').insert({ name, kind: 'hotel', lat: Number.isFinite(Number(c.lat)) ? Number(c.lat) : null, lng: Number.isFinite(Number(c.lng)) ? Number(c.lng) : null, address: str(c.address, 200) || null, rules }).select().single()) as any;
  const b = biz.id, depId: Record<string, string> = {};
  const colors = ['#D97706', '#2563EB', '#4C1D95', '#0F9F6E', '#BE123C', '#0E7490', '#6D28D9', '#B45309'];
  for (const [i, d] of depts.entries()) {
    const dp = await q(db.from('departments').insert({ business_id: b, name: str(d.name, 60) || `Reparto ${i + 1}`, position: i }).select().single()) as any;
    depId[d.key] = dp.id;
    const used = new Set<string>();
    for (const [k, sh] of (Array.isArray(d.shifts) ? d.shifts : []).slice(0, 8).entries()) {
      let code = str(sh.code, 2).toUpperCase().replace(/[^A-Z]/g, '') || 'T';
      if (code === 'R' || used.has(code)) code = String.fromCharCode(65 + k) + (code === 'R' ? 'X' : ''); used.add(code);
      const st = T(sh.start_time), en = T(sh.end_time); if (!st || !en) continue;
      const row = await q(db.from('shift_types').insert({ business_id: b, department_id: dp.id, code: code.slice(0, 2), name: str(sh.name, 40) || code, start_time: st, end_time: en,
        start2: T(sh.start2) && T(sh.end2) ? sh.start2 : null, end2: T(sh.start2) && T(sh.end2) ? sh.end2 : null, break_min: num(sh.break_min, 0, 180, 0), need: num(sh.need, 0, 50, 1), color: colors[(i * 3 + k) % colors.length], position: k }).select().single()) as any;
      // persone diverse nel weekend (es. direzione ridotta)
      // ruoli nello stesso turno (es. sala e cucina): persone per ruolo
      const roles = (Array.isArray(sh.roles) ? sh.roles : []).filter((x: any) => str(x.skill, 30));
      if (roles.length) {
        const rows = [0, 1, 2, 3, 4, 5, 6].flatMap((wd) => roles.map((ro: any) => ({ business_id: b, shift_type_id: row.id, weekday: wd, skill: str(ro.skill, 30), need: wd === 0 || wd === 6 ? num(ro.needWeekend ?? ro.need, 0, 50, 1) : num(ro.need, 0, 50, 1) })));
        await db.from('shift_needs').insert(rows);
      } else if (sh.needWeekend != null && Number(sh.needWeekend) !== Number(sh.need)) {
        const rows = [0, 1, 2, 3, 4, 5, 6].map((wd) => ({ business_id: b, shift_type_id: row.id, weekday: wd, skill: null, need: wd === 0 || wd === 6 ? num(sh.needWeekend, 0, 50, 1) : num(sh.need, 0, 50, 1) }));
        await db.from('shift_needs').insert(rows);
      }
    }
  }
  // personale in base ad arrivi, partenze e camere da pulire (installazione a pagamento)
  for (const d of depts) { const f = cleanFlow(d.flow); if (f && f.on && depId[d.key]) { await q(db.from('departments').update({ flow: f }).eq('id', depId[d.key])); await flowShifts(b, depId[d.key], f); } }
  // persone (con o senza account), contratti, organigramma
  const ppl = (Array.isArray(c.people) ? c.people : []).slice(0, 300), mid: Record<string, string> = into ? { me: into.me.id } : {}, creds: any[] = [];
  if (into) await db.from('contracts').upsert({ member_id: into.me.id, business_id: b, kind: 'full', weekly_hours: num((c.contract || {}).weekly_hours, 1, 48, 40), days_per_week: num((c.contract || {}).days_per_week, 1, 6, 5), leave_days_year: num((c.contract || {}).leave_days_year, 0, 60, 26), rol_hours_year: num((c.contract || {}).rol_hours_year, 0, 300, 104) });
  const cd = c.contract || {};
  for (const x of ppl) {
    const nm = str(x.name, 80); if (!nm) continue;
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(x.email || '')) ? String(x.email).trim().toLowerCase() : null;
    let user_id = null;
    if (email && c.createAccounts) {
      try { const pw = 'Turni-' + Math.random().toString(36).slice(2, 10); const usr = await createAuthUser(email, pw, nm, true); user_id = usr.id; creds.push({ name: nm, email, password: pw }); }
      catch (e: any) { creds.push({ name: nm, email, error: e.message || 'Account non creato' }); }
    }
    const m = await q(db.from('members').insert({ business_id: b, user_id, name: nm, email: email || `${nm.toLowerCase().replace(/[^a-z]+/g, '.')}.${b.slice(0, 6)}@demo.turnario`, role: x.manager ? 'manager' : 'employee',
      job: str(x.job, 60) || null, department_id: x.dept && depId[x.dept] ? depId[x.dept] : null, skills: (Array.isArray(x.skills) ? x.skills : []).slice(0, 6).map((k: any) => str(k, 30)).filter(Boolean), languages: (x.languages || []).slice(0, 6) }).select().single()) as any;
    mid[x.key] = m.id;
    await db.from('contracts').insert({ member_id: m.id, business_id: b, kind: x.part ? 'part' : 'full', weekly_hours: num(x.weekly_hours ?? cd.weekly_hours, 1, 48, 40), days_per_week: num(x.days_per_week ?? cd.days_per_week, 1, 6, 5),
      leave_days_year: num(cd.leave_days_year, 0, 60, 26), rol_hours_year: num(cd.rol_hours_year, 0, 300, 104) });
  }
  for (const d of depts) {
    const sch = d.scheduler && mid[d.scheduler], dep = d.deputy && mid[d.deputy];
    if (sch || dep) await q(db.from('departments').update({ scheduler_id: sch || null, deputy_id: dep || null }).eq('id', depId[d.key]));
  }
  // referente privacy scelto nell'installazione: alla prima apertura spunta uno per uno i paragrafi dell'accordo
  if (c.privacy && mid[c.privacy]) { const r0 = (await q(db.from('businesses').select('rules').eq('id', b).single()) as any).rules || {}; await q(db.from('businesses').update({ rules: { ...r0, privacy: { referente: mid[c.privacy] } } }).eq('id', b)); }
  // regole della direzione nel weekend
  const R: any[] = [], dr = c.direction || {};
  const lab = (k: string, extra: any, label: string, who: string) => mid[who] && R.push({ business_id: b, member_id: mid[who], source: 'note', kind: k, weight: 3, label, ...extra });
  if (dr.director && dr.directorNoWeekend) { lab('unavailable_weekday', { weekday: 6 }, 'Mai di sabato', dr.director); lab('unavailable_weekday', { weekday: 0 }, 'Mai di domenica', dr.director); }
  if (dr.vice && dr.viceMaxWeekends != null) lab('max_weekends_per_month', { value: num(dr.viceMaxWeekends, 0, 5, 1) }, `Max ${num(dr.viceMaxWeekends, 0, 5, 1)} weekend al mese`, dr.vice);
  if (R.length) await db.from('member_rules').insert(R);
  if (c.attendance && Array.isArray(c.attendance.viewers)) {
    const v = c.attendance.viewers.map((k: string) => mid[k]).filter(Boolean);
    if (v.length) await q(db.from('businesses').update({ rules: { ...rules, attendance: { ...rules.attendance, viewers: v } } }).eq('id', b));
  }
  for (const se of (Array.isArray(c.seasons) ? c.seasons : []).slice(0, 10)) {
    if (!/^\d\d-\d\d$/.test(se.from_md || '') || !/^\d\d-\d\d$/.test(se.to_md || '')) continue;
    const adj = se.closed ? [] : depts.flatMap((d: any) => (d.shifts || []).map((sh: any) => ({ department_id: depId[d.key], shift_code: String(sh.code || '').toUpperCase().slice(0, 2), skill: null, delta: Number(se.delta) || 0 }))).filter((a: any) => a.delta);
    await db.from('seasons').insert({ business_id: b, name: str(se.name, 60) || 'Stagione', from_md: se.from_md, to_md: se.to_md, closed: !!se.closed, adjustments: adj });
  }
  await log(b, into ? `${into.me.name} ha configurato l'attività con il questionario rapido (${depts.length} reparti, ${ppl.length + 1} persone).` : `Struttura installata dallo sviluppatore con l'installazione guidata (${depts.length} reparti, ${ppl.length} persone).`);
  let shifts: any = null;
  if (c.demoShifts) { try { shifts = await fillDemo(b); } catch (e) { shifts = { error: String((e as any)?.message || e).slice(0, 200) }; } }
  return { ok: true, business_id: b, credentials: creds, shifts };
}
// Risposte aperte interpretate dall'IA di Claude (si attiva con la chiave ANTHROPIC_API_KEY nelle impostazioni delle funzioni)
D.dev_setup_ai = async (u, p) => {
  await needDev(u);
  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return { configured: false };
  const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 1200, system: 'Sei l\'assistente di installazione di Turnario (turni per hotel). Interpreta la risposta in italiano e restituisci SOLO JSON valido secondo lo schema richiesto, senza testo extra.',
      messages: [{ role: 'user', content: `Domanda: ${String(p.question || '').slice(0, 500)}\nSchema JSON atteso: ${String(p.schema || '').slice(0, 1500)}\nRisposta della struttura: ${String(p.answer || '').slice(0, 3000)}` }] }) });
  if (!res.ok) return { configured: true, error: `IA non disponibile (${res.status})` };
  const j = await res.json(), t = (j.content || []).map((x: any) => x.text || '').join('');
  try { return { configured: true, data: JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)) }; } catch { return { configured: true, error: 'Risposta non leggibile' }; }
};
D.dev_update_hotel = async (u, p) => {
  await needDev(u);
  const upd: any = {};
  if (p.name) upd.name = String(p.name).trim().slice(0, 80);
  if (p.lat !== undefined) upd.lat = Number(p.lat); if (p.lng !== undefined) upd.lng = Number(p.lng);
  if (p.address !== undefined) upd.address = String(p.address).slice(0, 200);
  await q(db.from('businesses').update(upd).eq('id', p.business_id));
  return { ok: true };
};
D.dev_delete_hotel = async (u, p) => {
  await needDev(u);
  const biz = (await q(db.from('businesses').select('id,name').eq('id', p.business_id)) as any[])[0]; if (!biz) fail(404, 'Hotel non trovato.');
  // più conferme: serve il nome dell'hotel scritto uguale
  const norm = (x: any) => String(x || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!p.confirm_name || norm(p.confirm_name) !== norm(biz.name)) fail(400, 'Per eliminare scrivi il nome dell\'hotel esattamente com\'è.');
  const ms = await q(db.from('members').select('user_id,email').eq('business_id', p.business_id)) as any[];
  if (ms.some((m: any) => /@turnario\.test$/i.test(m.email || ''))) fail(409, 'Questo hotel contiene gli account del collaudo automatico: non si può eliminare.');
  const admins = new Set((await q(db.from('platform_admins').select('user_id')) as any[]).map((x: any) => x.user_id));
  await q(db.from('businesses').delete().eq('id', p.business_id));
  for (const m of ms) if (m.user_id && !admins.has(m.user_id) && !(await q(db.from('members').select('id').eq('user_id', m.user_id)) as any[]).length) await db.auth.admin.deleteUser(m.user_id);
  // registro: chi e quando (senza nomi), solo nello storico degli agenti
  try { await devAlarm('Hotel eliminato', `Hotel ${String(p.business_id).slice(0, 8)}… eliminato dalla pagina Sviluppatore (${ms.length} persone, account chiusi).`, false, 'report'); } catch (_) { /* non blocca */ }
  return { ok: true };
};
D.dev_add_admin_member = async (u, p) => {
  // collega il tuo account sviluppatore come persona di un hotel (es. come receptionist)
  await needDev(u);
  const exists = await q(db.from('members').select('id').eq('user_id', u.id)) as any[];
  if (exists.length) fail(409, 'Il tuo account è già collegato a una persona.');
  const m = (await q(db.from('members').select('*').eq('id', p.member_id)) as any[])[0];
  if (!m || m.user_id) fail(400, 'Persona non valida o già collegata.');
  await q(db.from('members').update({ user_id: u.id, email: u.email }).eq('id', m.id));
  return { ok: true };
};

/* ===== Notifiche: "Non disturbare" (ore di silenzio) e chi riceve le richieste di ferie =====
   Tabelle: notify_prefs (una riga per persona), departments.leave_notify (null = scelta predefinita),
   businesses.rules.leaveNotifyOk (la direzione ha confermato la scelta). Migrazione: 20261208120000_notifiche.sql */
type PushOpts = { force?: boolean; urgent?: boolean };
const romeDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const qHM = (t: unknown, d: number) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? Math.min(23, +m[1]) + Math.min(59, +m[2]) / 60 : d; };
// urgente = cambio turno che riguarda oggi o domani (il testo nomina uno dei due giorni)
function urgentText(text: string) { const t = romeDate(); return [t, addDays(t, 1)].some((d) => text.includes(fmt(d))); }
const QDEF = { quiet_on: false, quiet_from: '22:00', quiet_to: '07:00', quiet_days: [] as number[], urgent_ok: true };
// è in silenzio adesso? (ora e giorno di Roma)
function inQuiet(pr: any, now = new Date()) {
  if (!pr) return false;
  const dow = new Date(romeDate(now) + 'T12:00:00Z').getUTCDay();
  if ((pr.quiet_days || []).includes(dow)) return true;
  if (!pr.quiet_on) return false;
  const h = romeHour(now), f = qHM(pr.quiet_from, 22), t = qHM(pr.quiet_to, 7);
  if (f === t) return false;
  return f < t ? h >= f && h < t : h >= f || h < t;
}
// true = non mandare la notifica push adesso (si conta per il riepilogo del mattino)
async function quietHold(memberId: string, urgent: boolean) {
  const { data, error } = await db.from('notify_prefs').select('*').eq('member_id', memberId).maybeSingle();
  if (error || !data || !inQuiet(data)) return false;
  if (urgent && data.urgent_ok !== false) return false;
  await db.from('notify_prefs').update({ held: (data.held || 0) + 1, held_since: data.held_since || new Date().toISOString() }).eq('member_id', memberId);
  return true;
}
H.notify_prefs_get = async (me) => {
  needMember(me);
  const r = (await q(db.from('notify_prefs').select('*').eq('member_id', me.id)) as any[])[0];
  return { prefs: r ? { quiet_on: !!r.quiet_on, quiet_from: String(r.quiet_from || '22:00').slice(0, 5), quiet_to: String(r.quiet_to || '07:00').slice(0, 5), quiet_days: r.quiet_days || [], urgent_ok: r.urgent_ok !== false } : QDEF, now: inQuiet(r) };
};
H.notify_prefs_save = async (me, p) => {
  needMember(me);
  const t = (v: unknown, d: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? String(v) : d);
  const days = [...new Set((Array.isArray(p.quiet_days) ? p.quiet_days : []).map(Number).filter((x: number) => Number.isInteger(x) && x >= 0 && x <= 6))];
  const row = { member_id: me.id, business_id: me.business_id, quiet_on: !!p.quiet_on, quiet_from: t(p.quiet_from, '22:00'), quiet_to: t(p.quiet_to, '07:00'), quiet_days: days, urgent_ok: p.urgent_ok !== false, updated_at: new Date().toISOString() };
  await q(db.from('notify_prefs').upsert(row));
  return { ok: true, message: row.quiet_on || days.length ? `Non disturbare attivo${row.quiet_on ? ` dalle ${row.quiet_from} alle ${row.quiet_to}` : ''}.` : 'Non disturbare spento: le notifiche arrivano sempre.' };
};
// riepilogo alla fine del silenzio: lo chiama pg_cron ogni 15 minuti (con la chiave degli agenti)
// assistente automatico (Claude, compito pianificato): segnalazioni delle persone e planning da leggere, con link temporanei agli allegati
H.agent_inbox = async (_me, p) => {
  const k = (await q(db.from('app_secrets').select('value').eq('name', 'agent_key')) as any[])[0]?.value;
  if (!k || p.key !== k) fail(403, 'No.');
  if (p.cleanup) p = { ...p, done: null };
  if (p.done) { await q(db.from('uploads').update({ processed_at: new Date().toISOString(), note: String(p.note || '').slice(0, 500) || null }).eq('ref_id', p.done).is('processed_at', null)); return { ok: true }; }
  // conservazione: allegati cancellati 15 giorni dopo la chiusura (al massimo 90 giorni), segnalazioni delle persone chiuse da 15 giorni cancellate
  const d15 = new Date(Date.now() - 15 * 864e5).toISOString();
  const old = await q(db.from('uploads').select('id,path').neq('kind', 'chat').or(`created_at.lt.${new Date(Date.now() - 90 * 864e5).toISOString()},processed_at.lt.${d15}`).limit(100)) as any[];
  await db.from('bug_reports').delete().eq('status', 'fixed').lt('closed_at', d15).not('kind', 'in', '(auto,test)');
  if (old.length) { await db.storage.from('allegati').remove(old.map((x: any) => x.path)); await db.from('uploads').delete().in('id', old.map((x: any) => x.id)); }
  const ups = await q(db.from('uploads').select('*').eq('uploaded', true).is('processed_at', null).neq('kind', 'chat').order('created_at').limit(30)) as any[];
  const files = [];
  for (const u of ups) { const { data } = await db.storage.from('allegati').createSignedUrl(u.path, 3600); files.push({ kind: u.kind, ref: u.ref_id, business_id: u.business_id, name: u.name, mime: u.mime, size: u.size, url: data?.signedUrl || null }); }
  return { ok: true, files };
};
// solo hotel di prova: genera e applica i turni (bozza, non pubblicata) del mese in corso e del prossimo
H.demo_fill = async (_me, p) => {
  const k = (await q(db.from('app_secrets').select('value').eq('name', 'agent_key')) as any[])[0]?.value;
  if (!k || p.key !== k) fail(403, 'No.');
  return { ok: true, out: await fillDemo(null, p.months) };
};
async function fillDemo(only: string | null, months?: string[]) {
  const out: any[] = [];
  for (const b of await q(db.from('businesses').select('id,name,rules')) as any[]) {
    if (only ? b.id !== only : !b.rules?.demo) continue;
    const me = (await q(db.from('members').select('*').eq('business_id', b.id).eq('role', 'manager').eq('active', true).order('name').limit(1)) as any[])[0] as Member;
    if (!me) continue;
    const now = new Date(Date.now() + 3600e3), cur = `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}`;
    for (const month of (months || [cur, monthOf(addDays(`${cur}-01`, 40))])) {
      if (!isMonth(month)) continue;
      const g = await H.generate(me, { month, notify: false }) as any;
      if (!g.draft_id || g.published || g.partial) { if (g.draft_id) await db.from('plan_drafts').delete().eq('id', g.draft_id); out.push({ month, skip: true }); continue; }
      await H.apply_plan(me, { draft_id: g.draft_id, key: g.variants[0].key });
      out.push({ month, ok: true, variant: g.variants[0].key });
    }
  }
  return out;
}
H.quiet_digest = async (_me, p) => {
  const k = (await q(db.from('app_secrets').select('value').eq('name', 'agent_key')) as any[])[0]?.value;
  if (!k || p.key !== k) fail(403, 'No.');
  const rows = await q(db.from('notify_prefs').select('*').gt('held', 0).limit(500)) as any[];
  const chi = rows.length ? await q(db.from('members').select('id,business_id,lang').in('id', rows.map((r) => r.member_id))) as any[] : [];
  let sent = 0;
  for (const r of rows) {
    if (inQuiet(r)) continue;
    await db.from('notify_prefs').update({ held: 0, held_since: null }).eq('member_id', r.member_id);
    await sendPush(r.member_id, await say(chi.find((x) => x.id === r.member_id) || {}, [`Durante il silenzio: ${r.held} ${r.held === 1 ? 'avviso' : 'avvisi'}. ${r.held === 1 ? 'Aprilo' : 'Aprili'} in Turnario.`, `While Do not disturb was on: ${r.held} ${r.held === 1 ? 'notification' : 'notifications'}. Open Turnario to read ${r.held === 1 ? 'it' : 'them'}.`]), { force: true }).catch((e) => console.warn('push', e?.message));
    sent++;
  }
  return { ok: true, sent };
};
// chi riceve le notifiche delle ferie di un team: scelta della direzione, altrimenti responsabile e vice
// (per il team Direzione, o se il team non ha responsabili: la direzione)
const isDirTeam = (dp: any) => /direzion/i.test(dp?.name || '');
function leaveDefault(dp: any, members: Member[]) {
  const act = members.filter((m) => m.active);
  const ids = isDirTeam(dp) ? [] : [dp?.scheduler_id, dp?.deputy_id].filter(Boolean);
  const list = act.filter((m) => ids.includes(m.id));
  return (list.length ? list : act.filter((m) => m.role === 'manager')).map((m) => m.id);
}
async function leaveWatchers(m: Member) {
  const dp = m.department_id ? (await q(db.from('departments').select('*').eq('id', m.department_id)) as any[])[0] : null;
  if (!dp) return approversOf(m);
  const ms = await q(db.from('members').select('*').eq('business_id', m.business_id).eq('active', true)) as Member[];
  const ids: string[] = Array.isArray(dp.leave_notify) ? dp.leave_notify : leaveDefault(dp, ms);
  const list = ms.filter((x) => ids.includes(x.id) && x.id !== m.id);
  return list.length ? list : approversOf(m); // nessuno scelto (o solo chi chiede): come prima
}
H.leave_notify_get = async (me) => {
  needManager(me);
  const [biz, ds, ms] = await Promise.all([
    q(db.from('businesses').select('rules').eq('id', me.business_id).single()),
    q(db.from('departments').select('*').eq('business_id', me.business_id).order('position')),
    q(db.from('members').select('*').eq('business_id', me.business_id).eq('active', true).order('name')),
  ]) as any[];
  return {
    confirmed: !!biz?.rules?.leaveNotifyOk,
    teams: ds.map((d: any) => ({ id: d.id, name: d.name, def: leaveDefault(d, ms), chosen: Array.isArray(d.leave_notify) ? d.leave_notify : null })),
    people: ms.map((m: any) => ({ id: m.id, name: m.name, job: m.job, role: m.role, department_id: m.department_id })),
  };
};
// p.teams = { idTeam: [id persone] | null (= predefinito) }; p.confirm = segna la scelta come fatta
H.leave_notify_save = async (me, p) => {
  needManager(me);
  const [ds, ms, biz] = await Promise.all([
    q(db.from('departments').select('id').eq('business_id', me.business_id)),
    q(db.from('members').select('id').eq('business_id', me.business_id).eq('active', true)),
    q(db.from('businesses').select('rules').eq('id', me.business_id).single()),
  ]) as any[];
  const okD = new Set(ds.map((d: any) => d.id)), okM = new Set(ms.map((m: any) => m.id));
  let n = 0;
  for (const [id, v] of Object.entries(p.teams || {})) {
    if (!okD.has(id)) continue;
    const val = v === null ? null : [...new Set((Array.isArray(v) ? v : []).filter((x: any) => okM.has(x)))].slice(0, 30);
    await q(db.from('departments').update({ leave_notify: val }).eq('id', id).eq('business_id', me.business_id)); n++;
  }
  if (p.confirm !== false) await q(db.from('businesses').update({ rules: { ...(biz?.rules || {}), leaveNotifyOk: true } }).eq('id', me.business_id));
  await log(me.business_id, `${me.name} ha scelto chi riceve le richieste di ferie.`);
  return { ok: true, message: n ? 'Salvato: le prossime richieste di ferie arrivano alle persone scelte.' : 'Confermato: le richieste arrivano al responsabile di ogni team e al suo vice.' };
};
/* ---------- chat aziendale: messaggi brevi tra colleghi ----------
   Conversazioni: una per team (membri attivi + responsabile/vice/delegato), "Tutto l'hotel", diretti 1 a 1.
   Privacy: ognuno legge solo le conversazioni di cui fa parte (la direzione NON legge i messaggi diretti altrui),
   niente ricerca né esportazione dei messaggi altrui, "letto" solo per il proprio contatore, solo testo (max 1000),
   in "Vedi come" la chat è chiusa. Messaggi oltre i giorni scelti dall'hotel (30/90/180, default 90) non si restituiscono. */
const CHAT_MAX = 1000;
const chatDaysOf = (rules: any) => ([30, 90, 180].includes(Number(rules?.chatDays)) ? Number(rules.chatDays) : 90);
const isDemoBiz = async (b: string) => !!((await q(db.from('businesses').select('rules').eq('id', b).single()) as any)?.rules?.demo);
async function chatCtx(me: Me) {
  const [biz, depts] = await Promise.all([
    q(db.from('businesses').select('rules').eq('id', me.business_id).single()),
    q(db.from('departments').select('id,name,scheduler_id,deputy_id,delegate_id,delegate_from,delegate_to').eq('business_id', me.business_id)),
  ]) as any[];
  if (me._imp && !biz?.rules?.demo) fail(403, 'In "Vedi come" la chat non si apre: i messaggi sono privati (solo negli hotel di prova sì).');
  const days = chatDaysOf(biz?.rules);
  return { days, cutoff: new Date(Date.now() - days * 864e5).toISOString(), depts: depts as any[] };
}
const chatInTeam = (me: Me, dp: any) => !!dp && (me.department_id === dp.id || schedulesDept(me, dp));
// la conversazione esiste e chi chiede ne fa parte? (dm: a/b; team: membro o responsabile/vice/delegato; hotel: stesso hotel)
async function chatThread(me: Me, id: unknown, cx: any) {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) fail(400, 'Conversazione non valida.');
  const t = (await q(db.from('chat_threads').select('*').eq('id', id as string).eq('business_id', me.business_id)) as any[])[0];
  if (!t) fail(404, 'Conversazione non trovata.');
  const ok = t.kind === 'hotel' || (t.kind === 'dm' && (t.a_member === me.id || t.b_member === me.id))
    || (t.kind === 'team' && chatInTeam(me, cx.depts.find((d: any) => d.id === t.department_id)));
  if (!ok) fail(403, 'Non fai parte di questa conversazione.');
  return t;
}
// trova o crea (senza doppioni: indici unici; se due la creano insieme si rilegge)
async function chatEnsure(row: any, match: (x: any) => any) {
  const find = async () => (await q(match(db.from('chat_threads').select('*').eq('business_id', row.business_id).eq('kind', row.kind))) as any[])[0];
  const t = await find(); if (t) return t;
  const { data } = await db.from('chat_threads').insert(row).select().single();
  return data || (await find()) || fail(500, 'Conversazione non disponibile.');
}
// destinatari delle push (attivi, non chi scrive, non chi ha silenziato)
async function chatRecipients(me: Me, t: any, cx: any) {
  let ids: string[] = [];
  if (t.kind === 'dm') ids = [t.a_member === me.id ? t.b_member : t.a_member];
  else {
    const all = await q(db.from('members').select('id,department_id').eq('business_id', me.business_id).eq('active', true)) as any[];
    if (t.kind === 'hotel') ids = all.map((m) => m.id);
    else {
      const dp = cx.depts.find((d: any) => d.id === t.department_id);
      const leads = [dp?.scheduler_id, dp?.deputy_id, dp && delegActive(dp) ? dp.delegate_id : null].filter(Boolean);
      ids = all.filter((m) => m.department_id === t.department_id || leads.includes(m.id)).map((m) => m.id);
    }
    const muted = (await q(db.from('chat_reads').select('member_id').eq('thread_id', t.id).eq('muted', true)) as any[]).map((r) => r.member_id);
    ids = ids.filter((id) => !muted.includes(id));
  }
  if (t.kind === 'dm') ids = (await q(db.from('members').select('id').in('id', ids).eq('business_id', me.business_id).eq('active', true)) as any[]).map((m) => m.id);
  return [...new Set(ids)].filter((id) => id !== me.id);
}
const chatOut = (m: any, me: Me) => ({ id: m.id, member_id: m.member_id, mine: m.member_id === me.id, created_at: m.created_at, deleted: !!m.deleted_at, text: m.deleted_at ? '' : m.text });
// allegati: link temporanei (1 ora) solo per chi può leggere la conversazione
async function chatFiles(rows: any[]) {
  const ids = rows.filter((m) => !m.deleted_at).map((m) => m.id); if (!ids.length) return {} as Record<string, any[]>;
  const ups = await q(db.from('uploads').select('ref_id,path,name,mime,size').eq('kind', 'chat').eq('uploaded', true).in('ref_id', ids).order('created_at')) as any[];
  if (!ups.length) return {} as Record<string, any[]>;
  const { data } = await db.storage.from('allegati').createSignedUrls(ups.map((u: any) => u.path), 3600);
  const out: Record<string, any[]> = {};
  ups.forEach((u: any, i: number) => (out[u.ref_id] ||= []).push({ name: u.name, mime: u.mime, size: u.size, url: data?.[i]?.signedUrl || null }));
  return out;
}

H.chat_list = async (me) => {
  needMember(me);
  const cx = await chatCtx(me);
  const hotel = await chatEnsure({ business_id: me.business_id, kind: 'hotel' }, (x) => x);
  const teams = await Promise.all(cx.depts.filter((d) => chatInTeam(me, d)).map((d) => chatEnsure({ business_id: me.business_id, kind: 'team', department_id: d.id }, (x) => x.eq('department_id', d.id))));
  const dms = await q(db.from('chat_threads').select('*').eq('business_id', me.business_id).eq('kind', 'dm').or(`a_member.eq.${me.id},b_member.eq.${me.id}`).gte('last_at', cx.cutoff).order('last_at', { ascending: false }).limit(50)) as any[];
  const all = [hotel, ...teams, ...dms];
  const [reads, pref] = await Promise.all([
    q(db.from('chat_reads').select('thread_id,last_read_at,muted').eq('member_id', me.id).in('thread_id', all.map((t) => t.id))) as Promise<any[]>,
    q(db.from('chat_prefs').select('info_ack_at').eq('member_id', me.id)) as Promise<any[]>,
  ]);
  const threads = await Promise.all(all.map(async (t) => {
    const r = reads.find((x) => x.thread_id === t.id), since = r?.last_read_at && r.last_read_at > cx.cutoff ? r.last_read_at : cx.cutoff;
    const [last, cnt] = await Promise.all([
      q(db.from('chat_messages').select('member_id,text,created_at,deleted_at').eq('thread_id', t.id).gte('created_at', cx.cutoff).order('created_at', { ascending: false }).limit(1)) as Promise<any[]>,
      db.from('chat_messages').select('id', { count: 'exact', head: true }).eq('thread_id', t.id).neq('member_id', me.id).is('deleted_at', null).gt('created_at', since),
    ]);
    const l = last[0];
    return { id: t.id, kind: t.kind, department_id: t.department_id, title: t.kind === 'hotel' ? "Tutto l'hotel" : t.kind === 'team' ? (cx.depts.find((d) => d.id === t.department_id)?.name || 'Team') : null,
      other_id: t.kind === 'dm' ? (t.a_member === me.id ? t.b_member : t.a_member) : null, muted: !!r?.muted, unread: cnt.count || 0,
      last: l ? { member_id: l.member_id, at: l.created_at, text: l.deleted_at ? '' : String(l.text).slice(0, 80), deleted: !!l.deleted_at } : null };
  }));
  return { days: cx.days, info_ack: !!pref[0]?.info_ack_at, threads };
};
H.chat_messages = async (me, p) => {
  needMember(me);
  const cx = await chatCtx(me), t = await chatThread(me, p.thread_id, cx);
  const rows = (await q(db.from('chat_messages').select('*').eq('thread_id', t.id).gte('created_at', cx.cutoff).order('created_at', { ascending: false }).limit(100)) as any[]).reverse();
  const r = (await q(db.from('chat_reads').select('last_read_at,muted').eq('member_id', me.id).eq('thread_id', t.id)) as any[])[0];
  const newest = rows.length ? rows[rows.length - 1].created_at : null;
  if (newest && (!r?.last_read_at || r.last_read_at < newest)) await db.from('chat_reads').upsert({ member_id: me.id, thread_id: t.id, last_read_at: newest, muted: !!r?.muted });
  const files = await chatFiles(rows);
  // pulizia: gli allegati dei messaggi scaduti si cancellano
  try { const old = await q(db.from('uploads').select('id,path').eq('kind', 'chat').eq('business_id', me.business_id).lt('created_at', cx.cutoff).limit(50)) as any[];
    if (old.length) { await db.storage.from('allegati').remove(old.map((x: any) => x.path)); await db.from('uploads').delete().in('id', old.map((x: any) => x.id)); } } catch (_) { /* no */ }
  return { thread_id: t.id, kind: t.kind, muted: !!r?.muted, days: cx.days, messages: rows.map((m) => ({ ...chatOut(m, me), files: files[m.id] || [] })) };
};
H.chat_send = async (me, p) => {
  needMember(me);
  const cx = await chatCtx(me), t = await chatThread(me, p.thread_id, cx);
  const text = String(p.text ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();
  const nf = Math.max(0, Math.min(30, Math.round(Number(p.files) || 0)));
  if (!text && !nf) fail(400, 'Scrivi un messaggio.');
  if (text.length > CHAT_MAX) fail(400, `Messaggio troppo lungo: massimo ${CHAT_MAX} caratteri.`);
  if (t.kind === 'dm') {
    const other = t.a_member === me.id ? t.b_member : t.a_member;
    if (!((await q(db.from('members').select('id').eq('id', other).eq('business_id', me.business_id).eq('active', true)) as any[]).length)) fail(409, 'Questa persona non fa più parte dell\'hotel.');
  }
  await limit('chat:' + me.id, 20, 60); await limit('chatday:' + me.id, 400, 86400); await limit('chatbiz:' + me.business_id, 3000, 86400);
  const m = await q(db.from('chat_messages').insert({ thread_id: t.id, business_id: me.business_id, member_id: me.id, text: text || (p.voice && nf === 1 ? '🎤' : '📎') }).select().single()) as any;
  await Promise.all([db.from('chat_threads').update({ last_at: m.created_at }).eq('id', t.id),
    db.from('chat_reads').upsert({ member_id: me.id, thread_id: t.id, last_read_at: m.created_at }, { onConflict: 'member_id,thread_id', ignoreDuplicates: false })]);
  // push breve "Nome: messaggio" (passa da sendPush, che rispetta le ore di silenzio); nessuna riga in notifications
  const corto = (x: string) => { const f = x.replace(/\s+/g, ' '); return `${first(me)}: ${f.length > 90 ? f.slice(0, 89) + '…' : f}`; };
  // senza testo si nomina l'allegato, nella lingua di chi riceve
  const push: Txt = text ? corto(text) : p.voice && nf === 1 ? [corto('🎤 Messaggio vocale'), corto('🎤 Voice message')] : nf === 1 ? [corto('📎 1 allegato'), corto('📎 1 attachment')] : [corto(`📎 ${nf} allegati`), corto(`📎 ${nf} attachments`)];
  const to = await chatRecipients(me, t, cx);
  const chi = text || !to.length ? [] : await q(db.from('members').select('id,business_id,lang').in('id', to)) as any[];
  await Promise.all(to.map(async (id) => sendPush(id, await say(chi.find((x) => x.id === id) || {}, push)).catch((e) => console.warn('chat push', e?.message))));
  return { ok: true, item: chatOut(m, me) };
};
H.chat_delete = async (me, p) => {
  needMember(me); if (me._imp && !(await isDemoBiz(me.business_id))) fail(403, 'In "Vedi come" la chat non si apre.');
  const m = (await q(db.from('chat_messages').select('id,member_id,deleted_at').eq('id', String(p.message_id || '')).eq('business_id', me.business_id)) as any[])[0];
  if (!m) fail(404, 'Messaggio non trovato.');
  if (m.member_id !== me.id) fail(403, 'Puoi cancellare solo i tuoi messaggi.');
  // decisione del titolare: il testo cancellato da chi l'ha scritto non resta nel database
  if (!m.deleted_at) await q(db.from('chat_messages').update({ deleted_at: new Date().toISOString(), text: '-' }).eq('id', m.id));
  return { ok: true };
};
H.chat_report = async (me, p) => {
  needMember(me);
  const cx = await chatCtx(me);
  const m = (await q(db.from('chat_messages').select('*').eq('id', String(p.message_id || '')).eq('business_id', me.business_id).gte('created_at', cx.cutoff)) as any[])[0];
  if (!m || m.deleted_at) fail(404, 'Messaggio non trovato.');
  await chatThread(me, m.thread_id, cx);
  if (m.member_id === me.id) fail(400, 'Non puoi segnalare un tuo messaggio: puoi cancellarlo.');
  await limit('chatrep:' + me.id, 10, 3600);
  const { error } = await db.from('chat_reports').insert({ business_id: me.business_id, message_id: m.id, reporter_id: me.id, author_id: m.member_id, message_text: m.text, message_at: m.created_at, reason: String(p.reason || '').trim().slice(0, 300) || null });
  if (error) { if (/duplicate|unique/i.test(error.message)) return { ok: true, message: 'Avevi già segnalato questo messaggio.' }; fail(500, 'Segnalazione non riuscita: riprova.'); }
  // alla direzione arriva solo l'avviso (senza testo né nomi, che compaiono sulla schermata bloccata)
  const mgrs = await q(db.from('members').select('*').eq('business_id', me.business_id).eq('active', true).eq('role', 'manager')) as Member[];
  await Promise.all(mgrs.filter((x) => x.id !== m.member_id).map((x) => notify(x, 'Nuova segnalazione dalla chat: aprila in Chat › Segnalazioni.').catch(() => {})));
  return { ok: true, message: 'Segnalato alla direzione. Vedrà solo questo messaggio.' };
};
H.chat_mute = async (me, p) => {
  needMember(me);
  const cx = await chatCtx(me), t = await chatThread(me, p.thread_id, cx);
  if (t.kind === 'dm') fail(400, 'I messaggi diretti non si silenziano.');
  const r = (await q(db.from('chat_reads').select('last_read_at').eq('member_id', me.id).eq('thread_id', t.id)) as any[])[0];
  await q(db.from('chat_reads').upsert({ member_id: me.id, thread_id: t.id, last_read_at: r?.last_read_at || null, muted: !!p.muted }));
  return { ok: true, muted: !!p.muted };
};
H.chat_open_dm = async (me, p) => {
  needMember(me);
  await chatCtx(me);
  const other = (await q(db.from('members').select('id').eq('id', String(p.member_id || '')).eq('business_id', me.business_id).eq('active', true)) as any[])[0];
  if (!other || other.id === me.id) fail(400, 'Scegli un collega dell\'hotel.');
  const [a, b] = [me.id, other.id].sort();
  const t = await chatEnsure({ business_id: me.business_id, kind: 'dm', a_member: a, b_member: b }, (x) => x.eq('a_member', a).eq('b_member', b));
  return { ok: true, thread_id: t.id };
};
H.chat_info_ack = async (me) => {
  needMember(me); if (me._imp) return { ok: true };
  await q(db.from('chat_prefs').upsert({ member_id: me.id, business_id: me.business_id, info_ack_at: new Date().toISOString() }));
  return { ok: true };
};
// direzione: per quanti giorni si vedono i messaggi (30 / 90 / 180)
H.chat_settings = async (me, p) => {
  needManager(me);
  const days = Number(p.days); if (![30, 90, 180].includes(days)) fail(400, 'Scegli 30, 90 o 180 giorni.');
  const old = ((await q(db.from('businesses').select('rules').eq('id', me.business_id).single()) as any).rules) || {};
  await q(db.from('businesses').update({ rules: { ...old, chatDays: days } }).eq('id', me.business_id));
  await log(me.business_id, `${me.name} ha impostato la conservazione dei messaggi della chat a ${days} giorni.`);
  return { ok: true, days, message: `I messaggi restano visibili per ${days} giorni.` };
};
// direzione: solo i messaggi segnalati (nessun accesso alle conversazioni)
H.chat_reports = async (me) => {
  needManager(me); if (me._imp && !(await isDemoBiz(me.business_id))) fail(403, 'In "Vedi come" le segnalazioni della chat non si aprono.');
  const items = await q(db.from('chat_reports').select('id,reporter_id,author_id,message_text,message_at,reason,status,created_at,closed_at').eq('business_id', me.business_id).order('created_at', { ascending: false }).limit(100)) as any[];
  return { items };
};
H.chat_report_close = async (me, p) => {
  needManager(me); if (me._imp && !(await isDemoBiz(me.business_id))) fail(403, 'Non disponibile in "Vedi come".');
  await q(db.from('chat_reports').update({ status: 'closed', closed_at: new Date().toISOString(), closed_by: me.id }).eq('id', String(p.id || '')).eq('business_id', me.business_id));
  return { ok: true };
};

/* ---------- server ---------- */
Deno.serve(async (req) => {
  const CORS = corsFor(req.headers.get('origin') || '');
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
  try {
    if (req.method !== 'POST') fail(405, 'Usa POST.');
    const raw = await req.text();
    if (raw.length > 64000) fail(413, 'Richiesta troppo grande.');
    let body: any = {}; try { body = JSON.parse(raw || '{}'); } catch { fail(400, 'Richiesta non valida.'); }
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'ip?';
    const fn = H[body.action], dfn = D[body.action];
    if (!fn && !dfn && body.action !== 'dev_notify') fail(400, 'Azione sconosciuta.');
    if (body.action === 'signup_business') { await limit('signup:ip:' + ip, 5, 3600, true); await limit('signup:all', 50, 86400, true); return json(await fn(null, body)); }
    if (body.action === 'error_report') { await limit('err:ip:' + ip, 60, 3600); await limit('err:all', 3000, 86400);
      let uid: string | null = null; const tk = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      if (tk && tk.split('.').length === 3) { try { const { data } = await db.auth.getUser(tk); uid = data.user?.id || null; } catch (_) { /* anonimo */ } }
      return json(await fn({ _uid: uid } as any, body)); }
    if (body.action === 'code_login') { await limit('code:ip:' + ip, 10, 600, true); await limit('code:all', 300, 3600, true); return json(await fn(null, body)); }
    if (body.action === 'ping') return json({ ok: true, at: new Date().toISOString() });
    if (body.action === 'jobs_list') { await limit('jobs:ip:' + ip, 120, 3600); return json(await fn(null, body)); }
    if (body.action === 'job_status') { await limit('jobst:ip:' + ip, 60, 3600, true); return json(await fn(null, body)); }
    if (body.action === 'lead') { await limit('lead:ip:' + ip, 5, 3600, true); await limit('lead:all', 200, 86400, true); return json(await fn(null, body)); }
    if (body.action === 'job_apply') { await limit('apply:ip:' + ip, 8, 3600, true); await limit('apply:all', 400, 86400, true); return json(await fn(null, body)); }
    if (body.action === 'dev_notify') {
      await limit('devnotify', 120, 3600);
      const k = (await q(db.from('app_secrets').select('value').eq('name', 'agent_key')) as any[])[0]?.value;
      if (!k || body.key !== k) fail(403, 'No.');
      // al titolare arriva solo ciò che ha scritto o esaminato il Direttore (filtro): il resto aspetta il suo giro
      const todo = await q(db.from('dev_reports').select('*').eq('notify', true).is('sent_at', null).or('author.eq.direttore,reviewed_at.not.is.null').order('created_at').limit(20)) as any[];
      if (!todo.length) return json({ ok: true, sent: 0 });
      const since = new Date(Date.now() - 20 * 3600e3).toISOString();
      const sentToday = (await q(db.from('dev_reports').select('id').eq('notify', true).gte('sent_at', since)) as any[]).length;
      const now = new Date().toISOString();
      await db.from('dev_reports').update({ sent_at: now }).in('id', todo.map((r: any) => r.id));
      if (sentToday >= 5 && !todo.some((r: any) => r.kind === 'decision' || /persona/.test(r.title))) return json({ ok: true, capped: true });
      const icon = (r: any) => (r.kind === 'decision' ? '🟡 ' : r.kind === 'alarm' ? '⚠️ ' : '');
      if (todo.length === 1) await devPush(icon(todo[0]) + todo[0].title, todo[0].body.split('\n')[0]);
      else await devPush(`Turnario · ${todo.length} avvisi`, todo.map((r: any) => icon(r) + r.title).join(' · '));
      return json({ ok: true, sent: todo.length });
    }
    if (body.action === 'agent_inbox') { await limit('ainbox', 60, 3600, true); return json(await fn(null, body)); }
    if (body.action === 'demo_fill') { await limit('dfill', 10, 3600, true); return json(await fn(null, body)); }
    if (body.action === 'quiet_digest') { await limit('qdigest', 30, 3600, true); return json(await fn(null, body)); }
    if (body.action === 'dev_bootstrap') { await limit('boot:ip:' + ip, 5, 3600, true); return json(await dfn(null, body)); }
    await limit('ip:' + ip, 600, 60);
    const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) fail(401, 'Sessione scaduta: accedi di nuovo.');
    const user = data.user!;
    await limit('user:' + user.id, 120, 60);
    if (['generate', 'apply_plan', 'preview_request', 'create_request', 'dev_create_hotel', 'add_member', 'reset_password'].includes(body.action)) await limit('heavy:' + user.id, 30, 600);
    if (dfn) return json(await dfn(user, body));
    let me: Me | null = null;
    if (body.as_member) {
      // "Vedi come": solo lo sviluppatore può agire al posto di un'altra persona
      await needDev(user);
      me = (await q(db.from('members').select('*').eq('id', body.as_member).eq('active', true)) as Member[])[0] || null;
      if (!me) fail(404, 'Persona non trovata.');
      me._dev = true; me._imp = true;
      if (['reset_password', 'code_create', 'remove_member', 'end_sessions'].includes(body.action) && !(await isDemoBiz(me.business_id))) fail(403, 'In "Vedi come" password, codici e accessi delle persone non si toccano (solo negli hotel di prova).');
    } else {
      const rows = await q(db.from('members').select('*').eq('user_id', user.id).eq('active', true)) as Member[];
      if (!rows.length) fail(403, 'Il tuo account non è collegato a nessuna attività.');
      // più strutture: si lavora su quella scelta nell'app
      me = (body.business_id && rows.find((r) => r.business_id === body.business_id)) || rows[0];
      (me as any)._all = rows;
      const isDev = (await q(db.from('platform_admins').select('user_id').eq('user_id', user.id)) as any[]).length > 0;
      if (isDev) me._dev = true;
    }
    // privacy: dopo 3 giorni d'uso senza l'accordo accettato l'app si ferma per tutti (tranne le azioni per accettarlo)
    if (me && !me._dev && !TERMS_OPEN.has(body.action) && await termsBlocked(me.business_id)) fail(423, 'Turnario è in pausa finché il referente privacy non accetta l\'accordo sul trattamento dei dati.');
    return json(await fn(me, body));
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Errore imprevisto. Riprova.' }, 500);
  }
});
