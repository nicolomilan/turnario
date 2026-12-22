// Ferie e permessi (ROL): conto dei giorni e saldo per anno, con il riporto automatico dall'anno prima.
// Modulo puro, senza database: lo usano main.ts (server) e i test in Node (tests/ui/t77.mjs).
// Regole decise da Nicolò il 19/12/2026: le ferie passano sempre dal responsabile, con un avviso se a fine anno
// il saldo va sotto zero (mai un blocco); le ferie non godute passano da sole all'anno dopo, ma una riga scritta
// a mano o una busta paga letta vale di più; i permessi (ROL) non passano all'anno dopo.
import { italianHolidays } from './logic.js';

const addDays = (date, k) => { const t = new Date(date + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
const daysIn = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(Date.UTC(y, mo, 0)).getUTCDate(); };
const pad = (n) => String(n).padStart(2, '0');
const r2 = (x) => Math.round(x * 100) / 100;
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const holCache = {};

// Giorni di ferie che si scalano dal saldo: mai domeniche e festivi; il sabato solo per chi lavora 6 giorni a settimana.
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

// Saldo di una persona per l'anno `year`.
// d = { contract, rows: sue righe di leave_balances (scritte a mano, una per anno), leaves: sue ferie e permessi di tutti gli
//       anni che servono, slips: sue buste paga lette, firstYear: primo anno dell'hotel }; today = { y, m } (anno e mese di oggi).
// Riporto dell'anno: la riga scritta a mano se c'è; altrimenti il residuo a fine anno prima, con la stessa formula
// (0 se l'anno prima è prima dell'assunzione o del primo anno dell'hotel). Anche un residuo negativo (ferie anticipate) passa.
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
  // Una richiesta a cavallo di Capodanno conta in ogni anno solo per la sua parte, in proporzione ai giorni lavorativi
  // (stesso conto della richiesta: sabato escluso per chi lavora 5 giorni o meno): con il riporto automatico non si scala due volte.
  const dpw = Number(d.contract?.days_per_week) || 6;
  const share = (l) => {
    if (l.date_from >= y0 && l.date_to <= y1) return 1;
    const all = leaveCount(l.date_from, l.date_to, dpw);
    if (!all) return l.date_from.slice(0, 4) === String(year) ? 1 : 0;
    return leaveCount(l.date_from < y0 ? y0 : l.date_from, l.date_to > y1 ? y1 : l.date_to, dpw) / all;
  };
  const days = (l) => Number(l.days) * share(l), hrs = (l) => (l.hours != null ? Number(l.hours) : Number(l.days) * hpd) * share(l);
  const used = r2(sum(fer.filter((l) => l.status === 'approved'), days)), pending = r2(sum(fer.filter((l) => l.status === 'pending'), days));
  const rolUsed = r2(sum(per.filter((l) => l.status === 'approved'), hrs)), rolPending = r2(sum(per.filter((l) => l.status === 'pending'), hrs));
  const accrued = r2((annual / 12) * monthsTo), rolAccrued = r2((rolAnnual / 12) * monthsTo);
  // riporto dall'anno prima
  const row = (d.rows || []).find((r) => Number(r.year) === year);
  let carried, carriedAuto = false;
  if (row) carried = Number(row.carried);
  else {
    carriedAuto = true;
    const prev = year - 1;
    carried = prev < (d.firstYear ?? year) || (startY != null && prev < startY) ? 0 : balance(prev, d, today).leftYearEnd;
  }
  // busta paga letta nell'anno (fino a oggi): i suoi residui sono il punto di partenza
  const curKey = `${curY}-${pad(curM)}`;
  const sl = (d.slips || []).filter((s) => s.period.slice(0, 4) === String(year) && s.period.slice(0, 7) <= curKey)
    .sort((a, b) => b.period.localeCompare(a.period))[0] || null;
  let left, rolLeft;
  if (sl) {
    const pm = Number(sl.period.slice(5, 7)), after = Math.max(0, (year < curY ? 12 : curM) - pm);
    const pEnd = `${sl.period.slice(0, 7)}-${pad(daysIn(sl.period.slice(0, 7)))}`;
    const usedAfter = sum(fer.filter((l) => l.status === 'approved' && l.date_from > pEnd), days);
    const rolAfter = sum(per.filter((l) => l.status === 'approved' && l.date_from > pEnd), hrs);
    left = r2(Number(sl.leave_left ?? 0) + (annual / 12) * after - usedAfter);
    rolLeft = r2(Number(sl.rol_left_hours ?? 0) + (rolAnnual / 12) * after - rolAfter);
  } else {
    left = r2(carried + accrued - used);
    rolLeft = r2(rolAccrued - rolUsed);
  }
  return { year, annual, rolAnnual, hpd, carried: r2(carried), carriedAuto, accrued, used, pending, left,
    leftYearEnd: r2(left + (annual / 12) * monthsLeft), rolAccrued, rolUsed, rolPending, rolLeft,
    rolYearEnd: r2(rolLeft + (rolAnnual / 12) * monthsLeft), payslip: sl };
}

// Avviso per chi approva: quanto resterebbe a fine anno approvando, nell'ordine della coda, anche le richieste
// precedenti della stessa persona (così "Approva tutte" non nasconde niente). Aggiunge afterYearEnd e unit a ogni voce.
export function queueAfterYearEnd(queue, balanceOf) {
  const taken = {};
  for (const l of queue) {
    if (l.kind !== 'ferie' && l.kind !== 'permesso') continue;
    const b = balanceOf(l.member_id);
    if (!b) continue;
    const rol = l.kind === 'permesso', amount = rol ? (l.hours != null ? Number(l.hours) : Number(l.days) * b.hpd) : Number(l.days);
    const k = l.member_id + (rol ? '|rol' : '|ferie');
    taken[k] = (taken[k] || 0) + amount;
    l.afterYearEnd = r2((rol ? b.rolYearEnd : b.leftYearEnd) - taken[k]);
    l.unit = rol ? 'ore' : 'giorni';
  }
  return queue;
}

// Avviso per chi chiede, prima di inviare: quanto resterebbe a fine anno se fossero approvate le richieste già in
// attesa e questa. b = balance() dell'anno della richiesta.
export function previewAfterYearEnd(b, kind, amount) {
  return kind === 'permesso' ? r2(b.rolYearEnd - b.rolPending - amount) : r2(b.leftYearEnd - b.pending - amount);
}
