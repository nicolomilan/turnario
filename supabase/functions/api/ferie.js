// Ferie e permessi (ROL): conto dei giorni e saldo per anno, con il riporto automatico dall'anno prima.
// Modulo puro, senza database: lo usano main.ts (server) e i test in Node (tests/ui/t77.mjs).
// Regole decise da Nicolò il 19/12/2026: le ferie passano sempre dal responsabile, con un avviso se a fine anno
// il saldo va sotto zero (mai un blocco); le ferie non godute passano da sole all'anno dopo, ma una riga scritta
// a mano o una busta paga letta vale di più; i permessi (ROL) non passano all'anno dopo.
import { italianHolidays } from './logic.js';

const addDays = (date, k) => { const t = new Date(date + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
const daysIn = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo, 0)).getUTCDate(); };
const pad = (n) => String(n).padStart(2, '0');
const monthNo = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)); // mesi in fila: per sapere quanti ne passano fra due date
const r2 = (x) => Math.round(x * 100) / 100;
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const holCache = {};

// Giorni di ferie che si scalano dal saldo: mai domeniche e festivi. Il sabato conta per tutti, anche per chi lavora 5 giorni:
// il CCNL Turismo dà 26 giorni su settimane di 6, comunque sia diviso l'orario. Con dpw fino a 5 il sabato resta fuori: serve ai
// conti in ore del server (foglio presenze, saldo ore), non al saldo ferie.
export function leaveCount(from, to, dpw = 6) {
  let k = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const wd = new Date(d + 'T12:00:00Z').getUTCDay(), y = Number(d.slice(0, 4));
    if (wd !== 0 && !(dpw <= 5 && wd === 6) && !(holCache[y] ||= italianHolidays(y))[d.slice(5)]) k++;
  }
  return k;
}

// Contratto usato quando la persona non ne ha uno (CCNL Turismo come base).
export const DEFAULT_CONTRACT = { kind: 'full', weekly_hours: 40, days_per_week: 5, leave_days_year: 26, rol_hours_year: 104, start_date: null, part_days: null };

// Quanto toglie una richiesta dal saldo fra due date (comprese): giorni di ferie oppure ore di permesso. Se cade in parte fuori
// (Capodanno, fine del mese di una busta paga) conta solo la sua parte, in proporzione ai giorni di ferie: niente si scala due volte.
function weightIn(l, from, to, hpd) {
  const amount = l.kind === 'permesso' ? (l.hours != null ? Number(l.hours) : Number(l.days) * hpd) : Number(l.days);
  if (l.date_from >= from && l.date_to <= to) return amount;
  const all = leaveCount(l.date_from, l.date_to);
  if (!all) return l.date_from >= from && l.date_from <= to ? amount : 0;
  return amount * leaveCount(l.date_from < from ? from : l.date_from, l.date_to > to ? to : l.date_to) / all;
}
const yearWeight = (l, year, hpd) => weightIn(l, `${year}-01-01`, `${year}-12-31`, hpd);

// Saldo di una persona per l'anno `year`.
// d = { contract, rows: sue righe di leave_balances (scritte a mano, una per anno), leaves: sue ferie e permessi di tutti gli
//       anni che servono, slips: sue buste paga lette, since: mese in cui è entrata in Turnario ('2026-11') };
// today = { y, m } (anno e mese di oggi).
// Riporto dell'anno: la riga scritta a mano se c'è; altrimenti il residuo a fine anno prima, con la stessa formula (0 se l'anno
// prima è prima dell'assunzione, o dell'ingresso in Turnario senza una busta paga recente). Anche un residuo negativo (ferie
// anticipate) passa.
export function balance(year, d, today) {
  const c = d.contract || DEFAULT_CONTRACT;
  const annual = Number(c.leave_days_year), rolAnnual = Number(c.rol_hours_year), hpd = Number(c.weekly_hours) / Number(c.days_per_week);
  const startY = c.start_date ? Number(c.start_date.slice(0, 4)) : null;
  const startM = startY === year ? Number(c.start_date.slice(5, 7)) : 1;
  const notYet = startY != null && year < startY; // anno prima dell'assunzione: niente maturato
  const { y: curY, m: curM } = today;
  const monthsTo = notYet ? 0 : Math.max(0, (year < curY ? 12 : year > curY ? 0 : curM) - startM + 1);
  const monthsLeft = notYet ? 0 : Math.max(0, year === curY ? 12 - Math.max(curM, startM - 1) : year > curY ? 12 - startM + 1 : 0);
  const y0 = `${year}-01-01`, y1 = `${year}-12-31`;
  const lv = (d.leaves || []).filter((l) => l.date_from <= y1 && l.date_to >= y0);
  const fer = lv.filter((l) => l.kind === 'ferie'), per = lv.filter((l) => l.kind === 'permesso');
  const w = (l) => yearWeight(l, year, hpd);
  const used = r2(sum(fer.filter((l) => l.status === 'approved'), w)), pending = r2(sum(fer.filter((l) => l.status === 'pending'), w));
  const rolUsed = r2(sum(per.filter((l) => l.status === 'approved'), w)), rolPending = r2(sum(per.filter((l) => l.status === 'pending'), w));
  const accrued = r2((annual / 12) * monthsTo), rolAccrued = r2((rolAnnual / 12) * monthsTo);
  // riporto dall'anno prima
  const row = (d.rows || []).find((r) => Number(r.year) === year);
  const since = d.since || `${year}-01`, sinceY = Number(since.slice(0, 4));
  let carried, carriedAuto = false, carriedSince = null;
  if (row) carried = Number(row.carried);
  else {
    carriedAuto = true;
    // di un anno prima dell'ingresso si sa qualcosa solo con una busta paga recente (al massimo tre mesi prima): chi comincia a
    // gennaio legge quella di dicembre. Con una più vecchia non si sa quante ferie ha fatto nel frattempo: si parte da 0.
    const prev = year - 1, known = prev >= sinceY || (d.slips || []).some((s) => s.leave_left != null && s.period.slice(0, 4) === String(prev) && monthNo(since) - monthNo(s.period) <= 3);
    const p = !known || (startY != null && prev < startY) ? null : balance(prev, d, today);
    carried = p ? p.carryOut : 0;
    carriedSince = p ? p.carrySince : null;
  }
  // buste paga lette nell'anno (fino a oggi): ferie e permessi ripartono dalla più recente che ne riporta il residuo
  const curKey = `${curY}-${pad(curM)}`;
  const slips = (d.slips || []).filter((s) => s.period.slice(0, 4) === String(year) && s.period.slice(0, 7) <= curKey)
    .sort((a, b) => b.period.localeCompare(a.period));
  const fromSlip = (key, perMonth, list) => {
    const s = slips.find((x) => x[key] != null);
    if (!s) return null;
    const pm = s.period.slice(0, 7), end = `${pm}-${pad(daysIn(pm))}`, after = Math.max(0, (year < curY ? 12 : curM) - Number(pm.slice(5)));
    return r2(Number(s[key]) + perMonth * after - sum(list.filter((l) => l.status === 'approved' && l.date_to > end), (l) => weightIn(l, addDays(end, 1), y1, hpd)));
  };
  const slipLeft = fromSlip('leave_left', annual / 12, fer), slipRol = fromSlip('rol_left_hours', rolAnnual / 12, per);
  const left = slipLeft ?? r2(carried + accrued - used), rolLeft = slipRol ?? r2(rolAccrued - rolUsed);
  const leftYearEnd = r2(left + (annual / 12) * monthsLeft);
  // Quanto passa all'anno dopo. Nell'anno in cui la persona è entrata in Turnario l'app non conosce tutte le ferie fatte prima:
  // senza una busta paga, quelle maturate prima e non registrate si danno per fatte (carrySince: da quando conta) e il residuo
  // non va sotto zero; se ne aveva altre da fare, il responsabile lo scrive a mano.
  // Una busta paga di più di tre mesi prima dell'ingresso non dice quante ferie ha fatto nel frattempo (stessa regola dell'anno
  // prima): il saldo di quest'anno parte da lì, ma per il riporto si fa il conto come se non ci fosse.
  const last = slips.find((x) => x.leave_left != null), old = !!last && sinceY === year && monthNo(since) - monthNo(last.period) > 3;
  const before = (slipLeft == null || old) && sinceY === year ? Math.max(0, Number(since.slice(5, 7)) - startM) : 0;
  const gone = before ? Math.max(0, (annual / 12) * before - sum(fer.filter((l) => l.status === 'approved'), (l) => weightIn(l, y0, addDays(`${since}-01`, -1), hpd))) : 0;
  const yearEnd = old ? r2(carried + (annual / 12) * (monthsTo + monthsLeft) - used) : leftYearEnd;
  const carryOut = before ? Math.max(0, r2(yearEnd - gone)) : yearEnd;
  return { year, annual, rolAnnual, hpd, carried: r2(carried), carriedAuto, carriedSince, accrued, used, pending, left,
    leftYearEnd, carryOut, carrySince: gone ? since : null, rolAccrued, rolUsed, rolPending, rolLeft,
    rolYearEnd: r2(rolLeft + (rolAnnual / 12) * monthsLeft), payslip: slips[0] || null };
}

// Avviso per chi approva: quanto resterebbe a fine anno approvando, nell'ordine della coda, anche le richieste
// precedenti della stessa persona (così "Approva tutte" non nasconde niente). Aggiunge afterYearEnd e unit a ogni voce.
export function queueAfterYearEnd(queue, balanceOf) {
  const taken = {};
  for (const l of queue) {
    if (l.kind !== 'ferie' && l.kind !== 'permesso') continue;
    const b = balanceOf(l.member_id);
    if (!b) continue;
    const rol = l.kind === 'permesso', k = l.member_id + (rol ? '|rol' : '|ferie');
    taken[k] = (taken[k] || 0) + yearWeight(l, b.year, b.hpd);
    l.afterYearEnd = r2((rol ? b.rolYearEnd : b.leftYearEnd) - taken[k]);
    l.unit = rol ? 'ore' : 'giorni';
  }
  return queue;
}

// Avviso per chi chiede, prima di inviare: quanto resterebbe a fine anno se fossero approvate le richieste già in
// attesa e questa. b = balance() dell'anno in cui la richiesta comincia.
export function previewAfterYearEnd(b, l) {
  const w = yearWeight(l, b.year, b.hpd);
  return l.kind === 'permesso' ? r2(b.rolYearEnd - b.rolPending - w) : r2(b.leftYearEnd - b.pending - w);
}
