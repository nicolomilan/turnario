// Logica pura dei turni: nessun accesso al database, testabile da sola.
// seq = array di codici turno per giorno del mese ('R' = riposo).

const MINUTI = new Map(); // orari già letti: il calcolo li chiede decine di migliaia di volte
export const toMin = (t) => { let m = MINUTI.get(t); if (m === undefined) { const [a, b] = t.split(':').map(Number); m = a * 60 + b; if (MINUTI.size < 2000) MINUTI.set(t, m); } return m; };

export function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const targetDays = (n, rules) => n - Math.round((n * rules.restPerWeek) / 7);

export function gapOk(shifts, a, b, rules) {
  const s1 = shifts.find((s) => s.code === a), s2 = shifts.find((s) => s.code === b);
  if (!s1 || !s2) return true;
  let end = toMin(s1.end2 || s1.end_time); // turno spezzato: conta la fine della seconda parte
  if (end <= toMin(s1.start_time)) end += 1440;
  return 1440 + toMin(s2.start_time) - end >= rules.minRest * 60;
}

// Ritmo sonno-veglia: tra due giorni di lavoro di fila il turno resta uguale o inizia più tardi
// (mattina → centrale → pomeriggio → notte), mai prima; alla notte si arriva solo da un turno che inizia
// dalle 12 in poi o dopo un riposo. rules.rhythm: 'strict' (di base, regola), 'soft' (solo preferenza), 'off'.
export const rhythmMode = (rules = {}) => (rules.rhythm === false || rules.rhythm === 'off' ? 'off' : rules.rhythm === 'soft' ? 'soft' : 'strict');
export function rhythmJump(shifts, a, b) {
  if (!a || !b || a === 'R' || b === 'R' || a === b) return false;
  const s1 = shifts.find((s) => s.code === a), s2 = shifts.find((s) => s.code === b); if (!s1 || !s2) return false;
  const t1 = toMin(s1.start_time), t2 = toMin(s2.start_time);
  return (isNight(s2) && !isNight(s1) && t1 < 720) || t2 < t1;
}
// quanto pesa il ritmo per ogni persona: preferenza della direzione, poi del dipendente ('low' | 'normal' | 'high')
export const rhythmWeight = (pf) => { const v = (pf && pf.mgr && pf.mgr.rhythm) || (pf && pf.emp && pf.emp.w > 0 && pf.emp.rhythm) || 'normal'; return v === 'low' ? 0.5 : v === 'high' ? 2 : 1; };
// punteggio del ritmo di una sequenza: salti all'indietro o giorno → notte, cambi dentro una serie, mattine e notti mescolate nel mese
export function rhythmCost(seq, shifts) {
  const by = Object.fromEntries(shifts.map((s) => [s.code, s])), nights = nightCodes(shifts);
  let jumps = 0, changes = 0, nN = 0, nM = 0;
  for (let d = 0; d < seq.length; d++) { const c = seq[d]; if (c === 'R' || !by[c]) continue;
    if (nights.has(c)) nN++; else if (toMin(by[c].start_time) < 720) nM++;
    if (d > 0 && seq[d - 1] !== 'R') { if (rhythmJump(shifts, seq[d - 1], c)) jumps++; else if (seq[d - 1] !== c) changes++; } }
  return { jumps, changes, mix: Math.min(nN, nM), cost: jumps * 6 + changes + Math.min(nN, nM) * 0.8 };
}
export function rhythmOk(shifts, a, b, rules = {}) {
  if (rhythmMode(rules) !== 'strict' || !a || !b || a === 'R' || b === 'R' || a === b) return true;
  const s1 = shifts.find((s) => s.code === a), s2 = shifts.find((s) => s.code === b); if (!s1 || !s2) return true;
  const t1 = toMin(s1.start_time), t2 = toMin(s2.start_time);
  if (isNight(s2) && !isNight(s1) && t1 < 720) return false;
  return t2 >= t1;
}
// Turno notturno = turno che finisce il giorno dopo, al mattino (es. 23:00–07:00).
// Un turno serale che chiude poco dopo mezzanotte (es. bar 18:00–00:30) non è una notte.
export const isNight = (s) => !!s && toMin(s.end_time) <= toMin(s.start_time) && toMin(s.end_time) >= 240;
export const nightCodes = (shifts) => new Set(shifts.filter(isNight).map((s) => s.code));
export const restAfterNight = (rules) => (rules.restAfterNight ?? 2);
// Giorni di fila: `maxConsec` è il limite normale (5); `maxConsecEx` (6) è ammesso solo
// in casi eccezionali: scambi, ferie, corsi o quando altrimenti un turno resterebbe scoperto.
export const exCap = (rules) => Math.max(rules.maxConsec, rules.maxConsecEx ?? rules.maxConsec + 1);
// Regole flessibili: per ogni regola quanto la si vuole rispettare (100 = sempre, 0 = si può ignorare)
export const FLEX_KEYS = ['minRest', 'maxConsec', 'restAfterNight', 'weekend', 'block', 'isolated'];
export function flexOf(rules = {}) {
  const f = rules.flex || {}, o = {};
  FLEX_KEYS.forEach((k) => { const v = Number(f[k]); o[k] = Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 100; });
  return o;
}
// limiti "di emergenza" quando una regola è flessibile: li sceglie la struttura
// (di base almeno 8 ore tra due turni e al massimo 8 giorni di fila; scendendo fino a 6 ore e salendo fino a 12 giorni)
export const minRestFloor = (rules) => Math.min(rules.minRest, Math.max(6, rules.minRestFloor ?? 8));
export const consecMax = (rules) => Math.min(12, Math.max(exCap(rules), rules.maxConsecMax ?? exCap(rules) + 2));
// personale: 'full' (di base) = ognuno lavora i giorni e le ore del suo contratto e chi ne ha in avanzo rinforza i turni più carichi;
// 'lean' = all'osso, solo le persone che servono
export const staffingOf = (rules = {}) => (rules.staffing === 'lean' ? 'lean' : 'full');
// regole da far rispettare sempre (scambi, modifiche a mano): con le regole flessibili valgono i limiti di emergenza
export const hardRules = (rules) => {
  const F = flexOf(rules);
  return { ...rules, maxConsec: F.maxConsec < 100 ? consecMax(rules) : exCap(rules), minRest: F.minRest < 100 ? minRestFloor(rules) : rules.minRest,
    restAfterNight: F.restAfterNight < 100 ? Math.min(restAfterNight(rules), rules.restAfterNightMin ?? 1) : restAfterNight(rules) };
};
// Giorni oltre il limite normale ma entro quello eccezionale (da segnalare, non vietati).
export function softFlags(seq, rules) {
  const f = Array(seq.length).fill(false); let run = 0;
  for (let d = 0; d < seq.length; d++) { run = seq[d] === 'R' ? 0 : run + 1; if (run > rules.maxConsec && run <= exCap(rules)) f[d] = true; }
  return f;
}

// Dopo l'ultima notte di una serie servono `restAfterNight` giorni di riposo.
// Ritorna false se il turno `code` al giorno d viola la regola guardando i giorni precedenti.
export function nightRestOk(seq, d, code, nights, k) {
  for (let j = 1; j <= k && d - j >= 0; j++) {
    if (nights.has(seq[d - j])) return j === 1 && nights.has(code); // solo continuare la serie
    if (seq[d - j] !== 'R') return true;
  }
  return true;
}

export function violFlags(seq, shifts, rules) {
  const f = Array(seq.length).fill(false);
  const nights = nightCodes(shifts), k = restAfterNight(rules);
  let run = 0;
  for (let d = 0; d < seq.length; d++) {
    if (seq[d] === 'R') { run = 0; continue; }
    run++;
    if (run > rules.maxConsec) f[d] = true;
    if (d > 0 && seq[d - 1] !== 'R' && !gapOk(shifts, seq[d - 1], seq[d], rules)) f[d] = true;
    if (d > 0 && seq[d - 1] !== 'R' && !rhythmOk(shifts, seq[d - 1], seq[d], rules)) f[d] = true;
    if (k > 0 && !nightRestOk(seq, d, seq[d], nights, k)) f[d] = true;
  }
  return f;
}
export const violations = (seq, shifts, rules) => violFlags(seq, shifts, rules).filter(Boolean).length;

// Collegamento tra mesi: `pre` = ultimi giorni del mese prima, `post` = primi giorni del mese dopo.
export const CTX_DAYS = 7;
export const joinCtx = (seq, pre = [], post = []) => [...pre, ...seq, ...post];
// Violazioni del mese considerando i giorni a cavallo.
export const violationsCtx = (seq, shifts, rules, pre = [], post = []) => violations(joinCtx(seq, pre, post), shifts, rules);
export function violFlagsCtx(seq, shifts, rules, pre = [], post = []) {
  return violFlags(joinCtx(seq, pre, post), shifts, rules).slice(pre.length, pre.length + seq.length);
}

// ---------- Regole personali (preferenze del dipendente e note del responsabile) ----------
// Regola: { kind, shift_code, shift_codes, weekday, value, weight(1-3), source('pref'|'note') }
// Vincoli rigidi: only_shifts, max_per_month, unavailable_weekday. Gli altri pesano sul punteggio.
export function ruleViolations(seq, mrules = [], dow = () => -1) {
  if (!mrules.length) return 0;
  let v = 0; const cnt = {};
  const only = mrules.find((r) => r.kind === 'only_shifts');
  const maxes = mrules.filter((r) => r.kind === 'max_per_month');
  seq.forEach((c, d) => {
    if (c === 'R') return;
    cnt[c] = (cnt[c] || 0) + 1;
    if (mrules.some((r) => r.kind === 'unavailable_weekday' && r.weekday === dow(d) && !(r.except || []).includes(d))) v++;
    const dc = mrules.find((r) => r.kind === 'day_codes' && r.day === d); if (dc && !dc.codes.includes(c)) v++;
    if (only && !(only.shift_codes || []).includes(c) && !maxes.some((r) => r.shift_code === c)) v++;
  });
  maxes.forEach((r) => { if ((cnt[r.shift_code] || 0) > r.value) v += cnt[r.shift_code] - r.value; });
  const mw = mrules.find((r) => r.kind === 'max_weekends_per_month');
  if (mw && dow(0) >= 0) { const worked = weekendsOf(seq.length, dow).filter(([x, y]) => seq[x] !== 'R' || seq[y] !== 'R').length; if (worked > mw.value) v += worked - mw.value; }
  return v;
}
// costo "morbido": quanto il turno va contro preferenze e note (più basso = meglio)
export function softCost(code, d, mrules = [], dow = () => -1) {
  let s = 0;
  for (const r of mrules) {
    const k = r.source === 'note' ? 1 : 0.9 * (r.pw ?? 0.5); // le note del responsabile pesano più delle preferenze (quanto, lo decide lui)
    if (r.kind === 'avoid_shift' && r.shift_code === code) s += 5 * r.weight * k;
    if (r.kind === 'prefer_shift' && r.shift_code === code) s -= 4 * r.weight * k;
    if (r.kind === 'avoid_weekday' && r.weekday === dow(d)) s += 4 * r.weight * k;
    if (r.kind === 'avoid_codes' && r.day === d && r.codes.includes(code)) s += 6 * r.weight; // richiesta a orario arrivata tardi: si prova a rispettarla
    if (r.kind === 'avoid_day' && r.day === d) s += 6 * r.weight; // "preferirei libero" indicato nelle disponibilità
    if (r.kind === 'only_if_short' && r.shift_code === code) s += 40; // solo se manca personale: ultima scelta
  }
  return s;
}
// ---------- Preferenze a sezioni ----------
// pf = { mgr: { mix: {codice: peso}, block, single, s }, emp: { mix, block, single, w } }
// mix: quanto fare di ogni turno (pesi relativi, es. {M:60, P:40}); block: giorni liberi di fila preferiti (1-4);
// single: un giorno libero da solo tra due di lavoro ('ok' | 'avoid' | 'no'); s / w: quanto contano (0-1).
// Le indicazioni del responsabile vincono sempre: pesano di più e, se ci sono, dimezzano quelle del dipendente.
export function mixShares(mix = {}) {
  const tot = Object.values(mix).reduce((a, x) => a + Math.max(0, +x || 0), 0);
  return tot ? Object.fromEntries(Object.entries(mix).map(([k, x]) => [k, Math.max(0, +x || 0) / tot])) : null;
}
// quanto il turno allontana la persona dalla miscela voluta (0 = il turno migliore per lei, fino a 2)
export function mixDelta(mix, code, cntE = {}, W = 0) {
  const t = mixShares(mix); if (!t) return 0;
  const all = new Set([...Object.keys(t), code]);
  const dist = (add) => { let a = 0; for (const k of all) a += Math.abs((cntE[k] || 0) + (k === add ? 1 : 0) - (t[k] || 0) * (W + 1)); return a; };
  let best = Infinity; for (const k of Object.keys(t)) if (t[k] > 0) best = Math.min(best, dist(k));
  return best === Infinity ? 0 : Math.max(0, dist(code) - best);
}
export function prefCost(pf, code, cntE, W, seqE, d) {
  if (!pf) return 0;
  let s = 0; const M = pf.mgr && mixShares(pf.mgr.mix) ? pf.mgr : null, E = pf.emp && pf.emp.w > 0 && mixShares(pf.emp.mix) ? pf.emp : null;
  if (M) s += 12 * M.s * mixDelta(M.mix, code, cntE, W);
  if (E) s += 8 * E.w * (M ? 0.5 : 1) * mixDelta(E.mix, code, cntE, W);
  // giorni liberi: chi è a riposo da r giorni e oggi tornerebbe a lavorare
  let r = 0; for (let j = d - 1; j >= 0 && seqE[j] === 'R' && r < 9; j--) r++;
  if (r > 0 && r < 9) {
    const pick = (k) => (pf.mgr && pf.mgr[k] ? [pf.mgr[k], pf.mgr.s] : pf.emp && pf.emp[k] && pf.emp.w > 0 ? [pf.emp[k], pf.emp.w] : null);
    const sg = pick('single'); if (sg && r === 1) s += (sg[0] === 'no' ? 30 : sg[0] === 'avoid' ? 8 : 0) * sg[1];
    const bl = pick('block'); if (bl && r < bl[0]) s += (bl[0] - r) * 9 * bl[1];
  }
  return s;
}
// costo di un mese intero rispetto alle preferenze (per scegliere tra più tentativi)
export function prefSeqCost(pf, seq) {
  let s = 0; const M = pf.mgr && mixShares(pf.mgr.mix) ? pf.mgr : null, E = pf.emp && pf.emp.w > 0 && mixShares(pf.emp.mix) ? pf.emp : null;
  if (M) s += (100 - (mixMet(M.mix, seq) ?? 100)) * 0.8 * M.s;
  if (E) s += (100 - (mixMet(E.mix, seq) ?? 100)) * 0.5 * E.w * (M ? 0.5 : 1);
  const pick = (k) => (pf.mgr && pf.mgr[k] ? [pf.mgr[k], pf.mgr.s] : pf.emp && pf.emp[k] && pf.emp.w > 0 ? [pf.emp[k], pf.emp.w] : null);
  const sg = pick('single'), bl = pick('block');
  if (sg || bl) for (const len of restRuns(seq)) {
    if (sg && len === 1) s += (sg[0] === 'no' ? 30 : sg[0] === 'avoid' ? 8 : 0) * sg[1];
    if (bl && len < bl[0]) s += (bl[0] - len) * 14 * bl[1];
  }
  return s;
}
// riposi interni al mese (tra due giorni di lavoro): lunghezze
export function restRuns(seq) {
  const out = []; let r = 0, started = false;
  for (const c of seq) { if (c === 'R') { if (started) r++; } else { if (r) out.push(r); r = 0; started = true; } }
  return out;
}
// quanto una sequenza rispetta la miscela (100 = perfetta)
export function mixMet(mix, seq) {
  const t = mixShares(mix); if (!t) return null;
  const c = {}; let W = 0; seq.forEach((x) => { if (x !== 'R') { c[x] = (c[x] || 0) + 1; W++; } });
  if (!W) return null;
  const all = new Set([...Object.keys(t), ...Object.keys(c)]); let d = 0;
  for (const k of all) d += Math.abs((c[k] || 0) / W - (t[k] || 0));
  return Math.round(100 - d * 50);
}
const seqSoft = (seq, mrules, dow) => seq.reduce((a, c, d) => a + (c === 'R' ? 0 : softCost(c, d, mrules, dow)), 0);

// Posti da coprire in un giorno: per turno e mansione (es. Mattina·cameriere 3 il sabato).
// special: 7 = festivo, 8 = prefestivo (vincono sul giorno della settimana)
export function slotsFor(shifts, needs, weekday, special = null) {
  const out = [];
  for (const sh of shifts) {
    const rows = needs.filter((x) => x.shift_code === sh.code);
    if (!rows.length) { if (sh.need > 0) out.push({ code: sh.code, skill: null, need: sh.need }); continue; }
    const bySkill = {};
    rows.forEach((r) => { const k = r.skill || ''; if (r.weekday === null || r.weekday === undefined) { if (!(k in bySkill)) bySkill[k] = r.need; } });
    rows.forEach((r) => { if (r.weekday === weekday) bySkill[r.skill || ''] = r.need; });
    if (special != null) rows.forEach((r) => { if (r.weekday === special) bySkill[r.skill || ''] = r.need; });
    Object.entries(bySkill).forEach(([k, need]) => { if (need > 0) out.push({ code: sh.code, skill: k || null, need }); });
  }
  return out;
}

// Picchi per fascia oraria ("dalle 8 alle 10 almeno 3 persone"): se i turni del giorno non bastano,
// si aggiunge chi serve al turno più corto che copre tutta la fascia
const pMin = (x) => +String(x).slice(0, 2) * 60 + +String(x).slice(3, 5);
export function shiftCovers(s, from, to) {
  const F = pMin(from), T = pMin(to) <= F ? pMin(to) + 1440 : pMin(to);
  const parts = [[s.start_time, s.end_time], [s.start2, s.end2]].filter(([a, b]) => a && b).map(([a, b]) => { const A = pMin(a); let B = pMin(b); if (B <= A) B += 1440; return [A, B]; });
  return parts.some(([A, B]) => (A <= F && B >= T) || (A + 1440 <= F && B + 1440 >= T));
}
export function peakAdjust(shifts, slots, peaks = [], weekday = -1, special = null) {
  const out = slots.map((x) => ({ ...x })), notes = [];
  for (const p of peaks) {
    if (p.weekday != null && p.weekday !== weekday && p.weekday !== special) continue;
    const cov = shifts.filter((s) => shiftCovers(s, p.time_from, p.time_to)); if (!cov.length) { notes.push({ peak: p, missing: p.min_people }); continue; }
    const have = out.filter((x) => cov.some((s) => s.code === x.code)).reduce((a, x) => a + x.need, 0), miss = p.min_people - have; if (miss <= 0) continue;
    const best = cov.toSorted((a, b) => netMinutes(a) - netMinutes(b))[0], sl = out.find((x) => x.code === best.code && !x.skill);
    if (sl) sl.need += miss; else out.push({ code: best.code, skill: null, need: miss });
    notes.push({ peak: p, added: miss, code: best.code });
  }
  out.notes = notes; return out;
}

// Eventi (fiere, settimane della moda…): aggiustano il fabbisogno di un giorno, es. Mattina·cameriere +1
export function applyAdjust(slots, adj = []) {
  const out = slots.map((x) => ({ ...x }));
  for (const a of adj) {
    const sl = out.find((x) => x.code === a.shift_code && (x.skill || null) === (a.skill || null))
      || (!a.skill ? out.find((x) => x.code === a.shift_code) : null);
    if (sl) sl.need = Math.max(0, sl.need + a.delta);
    else if (a.delta > 0) out.push({ code: a.shift_code, skill: a.skill || null, need: a.delta });
  }
  return out.filter((x) => x.need > 0);
}

// Genera i turni di un reparto per un mese. Ritorna { seq, skillSeq, score, uncovered, exceptions }
// ---------- Comodità dei turni ----------
// weekend del mese: coppie [sabato, domenica] tutte dentro il mese
export function weekendsOf(n, dow) {
  const out = [];
  for (let d = 0; d < n - 1; d++) if (dow(d) === 6 && dow(d + 1) === 0) out.push([d, d + 1]);
  return out;
}
// quanti giorni lavorati "isolati" (un giorno solo tra due riposi), riposo più lungo, weekend liberi
export function comfortStats(seq, dow, pre = []) {
  const all = [...pre, ...seq], off = pre.length;
  let isolated = 0, maxRest = 0, run = 0;
  for (let i = 0; i < all.length; i++) {
    if (all[i] === 'R') { run++; if (i >= off) maxRest = Math.max(maxRest, run); }
    else { run = 0; if (i >= off && (i === 0 || all[i - 1] === 'R') && (i === all.length - 1 || all[i + 1] === 'R')) isolated++; }
  }
  // un riposo che inizia nel mese prima conta per intero
  const wk = weekendsOf(seq.length, dow);
  const freeWeekends = wk.filter(([a, b]) => seq[a] === 'R' && seq[b] === 'R').length;
  const weekendsWorked = wk.filter(([a, b]) => seq[a] !== 'R' || seq[b] !== 'R').length;
  return { isolated, maxRest, freeWeekends, weekendsWorked };
}
// scala di priorità scelta dal responsabile: cosa sacrificare per primo quando i turni non possono essere perfetti
export const PRIORITY_KEYS = ['weekend', 'block', 'sixth', 'isolated', 'nights', 'wefair'];
export function priorityWeights(rules = {}) {
  // la scala è una lista di livelli: ["weekend", ["sixth","isolated"], ...] = sixth e isolated contano uguale
  const levels = priorityLevels(rules.priority);
  if (!levels) return null; // nessuna scala: pesi di sempre
  const COST = [110, 75, 50, 32, 20, 12], FAIR = [3, 2.2, 1.6, 1, 0.7, 0.45];
  const w = {}; levels.forEach((lv, i) => lv.forEach((k) => { w[k] = ['nights', 'wefair'].includes(k) ? FAIR[i] : COST[i]; }));
  return w;
}
export function priorityLevels(pr) {
  if (!Array.isArray(pr) || !pr.length) return null;
  const levels = pr.map((x) => (Array.isArray(x) ? x : [x]).map(String)).filter((l) => l.length);
  const flat = levels.flat();
  if (flat.length !== PRIORITY_KEYS.length || new Set(flat).size !== flat.length || flat.some((k) => !PRIORITY_KEYS.includes(k))) return null;
  return levels;
}
// violazioni delle regole di comodità (usate anche per non accettare scambi che le rompono)
export function comfortViolations(seq, rules, dow, pre = []) {
  if (!dow || dow(0) < 0) return 0;
  const st = comfortStats(seq, dow, pre); let v = 0; const F = flexOf(rules);
  if (F.block > 0 && (rules.restBlock || 0) > 1 && st.maxRest < rules.restBlock) v++;
  if (F.weekend > 0 && (rules.freeWeekends || 0) > 0 && weekendsOf(seq.length, dow).length >= rules.freeWeekends && st.freeWeekends < rules.freeWeekends) v++;
  return v;
}
export function comfortSplit(seq, rules, dow, pre = []) {
  if (!dow || dow(0) < 0) return { weekend: 0, block: 0 };
  const st = comfortStats(seq, dow, pre);
  return { block: (rules.restBlock || 0) > 1 && st.maxRest < rules.restBlock ? 1 : 0,
    weekend: (rules.freeWeekends || 0) > 0 && weekendsOf(seq.length, dow).length >= rules.freeWeekends && st.freeWeekends < rules.freeWeekends ? 1 : 0 };
}

// ---------- Riposi di almeno due giorni di fila ----------
// Rifinisce un mese già pronto (decisione del titolare, 23/12/2026): i giorni liberi escono a coppie ogni volta che legge, copertura e
// giorni del contratto lo permettono; se ne serve uno da solo, dopo si lavora poco (vedi DOPO). L'ordine non cambia mai: prima la legge e i limiti di ognuno, poi i turni coperti, poi la comodità, poi l'equità.
// Celle fisse, ferie e richieste non si toccano; il weekend libero e i riposi di fila delle regole valgono come prima.
// Tre passi: 1. solo lavoro e riposo, per ognuno il mese migliore con gli altri fermi (riposi); 2. i turni su quei giorni (mese);
// 3. piccole mosse a caso, sempre meno casuali, più ogni tanto il mese intero di una persona rifatto da capo (ricottura simulata).
// Circa un decimo di secondo per reparto; se il tempo dato (ms) non basta il caso cala più in fretta e si finisce in tempo. Ritorna false se non trova di meglio.
const GIRI = 14, OGNI = 100, CALDO = 65; // giri del passo 1; ogni quante mosse si rifà un mese intero; quanto caso all'inizio
// Un riposo da solo va bene se dopo si lavora poco. È scomodo quando dopo ci sono almeno DOPO giorni di lavoro di fila; il caso da evitare
// è 5 giorni, un riposo, altri 5 (decisione del titolare, 23/12/2026)
export const DOPO = 4, SHORT_COST = 30; // SHORT_COST: punteggio di un riposo scomodo in scoreOf (un giorno di lavoro isolato pesa 25)
// con un solo riposo a settimana il riposo da solo è la regola: non costa. Costa ogni giorno di fila oltre il quinto, così le serie vengono pari (5 e 5, non 6 e 2)
const SERIE = 5, LUNGA = { rifinitura: 600, scelta: 0.15 };
// quanto costa ogni difetto (scelti provando 57 mesi tipo). Un riposo da solo: poco se dopo si lavorano 1-3 giorni (lieve), meno di un
// giorno in meno del contratto se sono 4 (medio), di più se sono 5 o più (solo)
const TIDY = { legge: 6000, scoperto: 3000, facoltativo: 700, sesto: 1100, solo: 900, medio: 300, lieve: 100, isolato: 560, weekend: 1870, blocco: 1040, contratto: [450, 1200], settimana: 120, equita: 7.4, ritmo: 15 };
function pairRests({ shifts, emps, n, P, seq, sk, rules, dow, hol, fx, memberRules, skills, prefs, TT, capOf, hoursT, hw, hrOf, hv, weights, conds, pairs, trainees, langs, langRules, current, slotsOf, frozen, evWeek, extraCap, SPL, OPT, nights, kN, RHM, RW, RK, PW, F, R, iters, ms = Infinity }) {
  const via = performance.now(), passato = () => (performance.now() - via) / ms; // parte del tempo già usata: 0 all'inizio, 1 alla fine
  const K = emps.length, S = shifts.length, L = P + n, wf = weights.fair ?? 1, wc = Math.min(1.3, Math.max(0.75, weights.comfort ?? 1)), ws = weights.stable ?? 0, arr = (k, f) => Array.from({ length: k }, (_, i) => f(i));
  if (K < 2 || !S || !(iters > 0)) return false;
  const full = staffingOf(rules) === 'full', ix = new Map(shifts.map((s, i) => [s.code, i])), nCode = (c) => (c === 'R' || c == null ? -1 : ix.has(c) ? ix.get(c) : S); // S = turno che non è di questo reparto: conta come lavoro, non si tocca
  const tab = (f) => { const t = new Uint8Array((S + 1) * (S + 1)); for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) t[a * (S + 1) + b] = f(shifts[a].code, shifts[b].code) ? 1 : 0; return t; };
  const vietato = tab((a, b) => !gapOk(shifts, a, b, rules) || !rhythmOk(shifts, a, b, rules)), salto = tab((a, b) => rhythmJump(shifts, a, b));
  const isN = arr(S + 1, (i) => i < S && nights.has(shifts[i].code)), pres = arr(S + 1, (i) => i < S && !isN[i] && toMin(shifts[i].start_time) < 720), spl = arr(S + 1, (i) => i < S && SPL.has(shifts[i].code)), hr = arr(S + 1, (i) => (i < S ? hrOf(shifts[i].code) : 0));
  const known = dow(0) >= 0, wday = (md) => (known ? (dow(md) + 6) % 7 : md % 7), gs = arr(n, dow), we = gs.map((g) => g === 0 || g === 6), fest = arr(n, (md) => hol.has(md)), rpw = rules.restPerWeek ?? 2;
  const wkOf = [], wkMax = []; // settimane (lunedì-domenica) e giorni di lavoro ammessi dal contratto; a cavallo del mese in proporzione
  for (let md = 0, w = -1; md < n; md++) { if (md === 0 || wday(md) === 0) { w++; let len = 1; while (md + len < n && wday(md + len) !== 0) len++; wkMax.push(len - (len < 7 ? Math.floor((len * rpw) / 7) : rpw)); } wkOf.push(w); }
  const wkEnds = known ? weekendsOf(n, dow) : [];
  // fabbisogno: per ogni giorno persone per turno, mansioni richieste, rinforzi ammessi
  const need = arr(n, () => new Int16Array(S)), top = arr(n, () => new Int16Array(S)), mans = arr(n, () => []), nomiM = [...new Set(slotsOf.flat().map((x) => x.skill).filter(Boolean))];
  slotsOf.forEach((l, md) => { for (const x of l) { const c = nCode(x.code); if (c < 0 || c >= S || !(x.need > 0)) continue; need[md][c] += x.need; if (x.skill) mans[md].push({ c, s: nomiM.indexOf(x.skill), k: x.need }); }
    for (let c = 0; c < S; c++) top[md][c] = need[md][c] ? need[md][c] + (full && !isN[c] && !evWeek(md) ? extraCap(shifts[c].code, need[md][c]) : 0) : 0; });
  const hasM = emps.map((e) => nomiM.map((s) => (skills[e] || []).includes(s)));
  // stato: codici come numeri (-1 = riposo); celle fisse; turni che ognuno può fare in ogni giorno
  const q = emps.map((e) => Int8Array.from(seq[e], nCode)), lock = emps.map((e, i) => Uint8Array.from({ length: n }, (_, md) => (frozen(e) || fx(e, md) !== undefined || q[i][md + P] === S ? 1 : 0)));
  const can = emps.map((e, i) => { const mr = memberRules[e] || [], t = new Uint8Array(n * S), only = mr.find((r) => r.kind === 'only_shifts');
    for (let md = 0; md < n; md++) { if (lock[i][md] || mr.some((r) => r.kind === 'unavailable_weekday' && r.weekday === gs[md] && !(r.except || []).includes(md))) continue;
      const dc = mr.find((r) => r.kind === 'day_codes' && r.day === md);
      for (let c = 0; c < S; c++) { const code = shifts[c].code; if (!need[md][c] || (dc && !dc.codes.includes(code)) || (spl[c] && mr.some((r) => r.kind === 'no_split')) || (only && !(only.shift_codes || []).includes(code) && !mr.some((r) => r.kind === 'max_per_month' && r.shift_code === code))) continue; t[md * S + c] = 1; } }
    return t; });
  const soft = emps.map((e) => { const mr = memberRules[e] || []; if (!mr.length) return null; const t = new Float64Array(n * (S + 1)); for (let md = 0; md < n; md++) for (let c = 0; c < S; c++) t[md * (S + 1) + c] = softCost(shifts[c].code, md, mr, dow) * TIDY.equita; return t; });
  const curN = current && ws ? emps.map((e) => (current[e] ? Int8Array.from(current[e], nCode) : null)) : null;
  // limiti personali che dipendono da quanti turni ha già nella settimana o nel mese
  const lim = emps.map((e) => { const mr = memberRules[e] || [], o = { set: mr.find((r) => r.kind === 'max_per_week'), mese: mr.filter((r) => r.kind === 'max_per_month').map((r) => [nCode(r.shift_code), r.value]), we: mr.find((r) => r.kind === 'max_weekends_per_month'), h: rules.maxWeekHours > 0 ? rules.maxWeekHours : 0, sp: SPL.size && rules.splitMaxWeek > 0 ? rules.splitMaxWeek : 0 }; return o.set || o.mese.length || o.we || o.h || o.sp ? o : null; });
  const wW = new Int16Array(wkMax.length), wH = new Float64Array(wkMax.length), wS = new Int16Array(wkMax.length), cT = new Int16Array(S + 1);
  // la scala di priorità del responsabile sposta i pesi della comodità; chi sta bene con un giorno libero da solo lo può avere
  const sc = (k, base) => (PW ? PW[k] * 8 : base), kSei = sc('sixth', TIDY.sesto), kIso = sc('isolated', TIDY.isolato) * wc * (F.isolated / 100), kWe = sc('weekend', TIDY.weekend) * wc * (F.weekend / 100), kBl = sc('block', TIDY.blocco) * wc * (F.block / 100), kRit = RHM === 'off' ? 0 : TIDY.ritmo * RK * wc;
  const gusto = emps.map((e) => { const pf = prefs[e]; return pf && pf.mgr && pf.mgr.single ? pf.mgr.single : pf && pf.emp && pf.emp.w > 0 ? pf.emp.single : null; });
  const kUno = (k, no) => gusto.map((v) => (rpw < 2 ? 0 : k * wc * (v === 'ok' ? 0.15 : v === 'no' ? no : 1))), kSolo = kUno(TIDY.solo, 1.4), kMedio = kUno(TIDY.medio, 3), kLieve = kUno(TIDY.lieve, 6);
  const nWe = known && (rules.freeWeekends || 0) > 0 && wkEnds.length >= rules.freeWeekends ? rules.freeWeekends : 0, nBl = known && (rules.restBlock || 0) > 1 ? rules.restBlock : 0, exC = exCap(rules);
  const hasH = emps.map((e) => hoursT[e] != null && hoursT[e] > 0), wd0 = q.map((s) => { let w = 0; for (let d = P; d < L; d++) if (s[d] >= 0) w++; return w; });
  const capD = emps.map((e, i) => Math.max(wd0[i], capOf(e))), capH = emps.map((e, i) => (hasH[i] ? Math.max(hw[e], hoursT[e] + 1) : Infinity));
  const lungaDa = rpw < 2 ? Math.min(SERIE, rules.maxConsec) : Infinity, kLunga = LUNGA.rifinitura * wc; // dopo quanti giorni di fila costa il giorno in più
  let regole = 0; // regole rotte nell'ultima persona contata
  const persona = (i) => {
    const e = emps[i], s = q[i], pf = prefs[e], D = lim[i], sf = soft[i], cn = curN ? curN[i] : null, lk = lock[i];
    let c = 0, bad = 0, run = 0, rest = 9, corte = 0, sei = 0, iso = 0, dopo = false, lungo = 0, sal = 0, cam = 0, nN = 0, nM = 0, wd = 0, h = 0, serieN = 0; wW.fill(0); if (D) { wH.fill(0); wS.fill(0); cT.fill(0); }
    for (let d = 0; d < L; d++) {
      const t = s[d], md = d - P;
      if (cn && md >= 0 && cn[md] !== t) c += 14 * ws;
      if (t < 0) { if (run === 1 && d - 1 >= P && !lk[md - 1]) iso++; else if (run === 2 || run === 3) corte += run === 2 ? 3 : 1; if (serieN === 1) c += 40; run = serieN = 0; rest++; if (md >= 0) { if (rest > lungo) lungo = Math.min(rest, 9); if (rest > 3 && rest < 9 && !lk[md]) c += 45; } continue; }
      if (rest) { dopo = rest === 1 && (d - 1 < P || !lk[md - 1]); if (dopo) c += kLieve[i]; }
      const pr = rest === 0 && d ? s[d - 1] : -1; run++; rest = 0;
      if (dopo && run >= DOPO) { if (run === DOPO) c += kMedio[i] - kLieve[i]; else { c += kSolo[i] - kMedio[i]; dopo = false; } }
      if (run > rules.maxConsec) { if (run > exC) bad++; else if (md >= 0) sei++; } else if (run > lungaDa && md >= 0) c += kLunga;
      if (pr >= 0 && t < S && pr < S) { const g = pr * (S + 1) + t; if (vietato[g]) bad++; if (md > 0) { if (salto[g]) sal++; else if (pr !== t) cam++; } }
      if (kN > 0) for (let j = 1; j <= kN && d - j >= 0; j++) { const y = s[d - j]; if (y >= 0) { if (isN[y] && !(j === 1 && isN[t])) bad++; break; } }
      if (md >= 0) { wd++; h += hr[t]; if (sf) c += sf[md * (S + 1) + t]; if (isN[t]) { nN++; serieN++; } else { serieN = 0; if (pres[t]) nM++; } const w = wkOf[md]; wW[w]++; if (D) { wH[w] += hr[t]; if (spl[t]) wS[w]++; cT[t]++; } }
    }
    if (run === 1 && !lk[n - 1]) iso += 0.4; // ultimo giorno del mese: la serie può continuare nel mese dopo
    if (rest === 1 && !lk[n - 1]) c += kLieve[i];
    for (let w = 0; w < wkMax.length; w++) { if (wW[w] > wkMax[w]) c += (wW[w] - wkMax[w]) * TIDY.settimana; if (D) { if (D.h && wH[w] > D.h + 0.01) bad++; if (D.sp && wS[w] > D.sp) bad += wS[w] - D.sp; if (D.set && wW[w] > D.set.value) bad += wW[w] - D.set.value; } }
    if (D) for (const [k, v] of D.mese) if (k >= 0 && cT[k] > v) bad += cT[k] - v;
    let fw = 0; for (const [a, b] of wkEnds) if (s[a + P] < 0 && s[b + P] < 0) fw++;
    if (D && D.we && wkEnds.length - fw > D.we.value) bad += wkEnds.length - fw - D.we.value;
    if (wd > capD[i]) bad += wd - capD[i]; if (h > capH[i] + 0.01) bad += 1 + Math.floor((h - capH[i]) / 8);
    const g = Math.max(0, hasH[i] ? Math.min(TT[e] - wd, (hoursT[e] - h) / 8) : TT[e] - wd), [c1, c2] = TIDY.contratto; c += full ? Math.min(1, g) * c1 + Math.max(0, g - 1) ** 2 * c2 : g * g * 5; // un giorno in meno si può: con cinque giorni e due riposi il mese viene da 21 a 23
    c += sei * kSei + iso * kIso + (nWe && fw < nWe ? kWe : 0) + (nBl && lungo < nBl ? kBl : 0) + corte * 6 * wc + (kRit ? (sal * 12 + cam + Math.min(nN, nM) * 0.8) * kRit * RW(e) : 0);
    if (pf) c += prefSeqCost(pf, Array.from(s.subarray(P), (t) => (t < 0 ? 'R' : t < S ? shifts[t].code : '?'))) * TIDY.equita;
    regole = bad; return c + bad * TIDY.legge;
  };
  // un giorno: turni e mansioni coperti, rinforzi divisi bene, squadra (nuovo assunto da solo, coppie, lingue, "se uno fa quel turno…")
  const at = new Map(emps.map((e, i) => [e, i])), nuovo = emps.map((e) => trainees.has(e)), squad = trainees.size || langRules.length || Object.keys(pairs).length || Object.keys(conds).length, h = new Int16Array(S + 1);
  const giorno = (md) => {
    const d = md + P; let c = 0; h.fill(0); for (let i = 0; i < K; i++) if (q[i][d] >= 0) h[q[i][d]]++;
    for (let t = 0; t < S; t++) { const nd = need[md][t]; let manca = nd - h[t]; for (const m of mans[md]) if (m.c === t) { let k = 0; for (let i = 0; i < K; i++) if (q[i][d] === t && hasM[i][m.s]) k++; if (k < m.k) manca = Math.max(manca, m.k - k); }
      if (manca > 0) c += manca * (OPT.has(shifts[t].code) ? TIDY.facoltativo : TIDY.scoperto); if (h[t] > nd) { const x = h[t] - nd; c += h[t] > top[md][t] ? (h[t] - top[md][t]) * 900 : 0; c += nd ? (x * x * 7) / nd : 0; } }
    if (squad) { for (let t = 0; t < S && (trainees.size || langRules.length); t++) { if (!h[t]) continue; let tr = 0; for (let i = 0; i < K; i++) if (nuovo[i] && q[i][d] === t) tr++; if (tr && tr === h[t]) c += 700;
      for (const lr of langRules) if (lr.code === shifts[t].code) { let k = 0; for (let i = 0; i < K; i++) if (q[i][d] === t && (langs[emps[i]] || []).includes(lr.lang)) k++; if (k < (lr.min || 1)) c += 700; } }
      for (let i = 0; i < K; i++) { const t = q[i][d]; if (t < 0 || t >= S) continue; const code = shifts[t].code;
        for (const x of pairs[emps[i]] || []) { const o = at.get(x.other); if (o == null) continue; const same = q[o][d] === t && (!x.code || x.code === code); if (x.kind === 'not') { if (same) c += 700; } else if (!same && q[o][d] >= 0) c += 25; }
        for (const x of conds[emps[i]] || []) { const o = at.get(x.other); if (o != null && q[o][d] === nCode(x.oc) && code !== x.my) c += 60; } } }
    return c; };
  // equità con lo storico: turni dello stesso tipo, weekend, festivi (somme e quadrati aggiornati a ogni mossa)
  const nC = S + 2, kC = shifts.map((s, i) => (isN[i] ? (PW ? PW.nights : 1) : 0.4) * wf * TIDY.equita).concat([(PW ? PW.wefair : 1) * 3 * wf * TIDY.equita, (PW ? PW.wefair : 1) * 6 * wf * TIDY.equita]), val = emps.map(() => new Float64Array(nC)), sx = new Float64Array(nC), sxx = new Float64Array(nC);
  const piu = (i, c, k) => { const v = val[i][c]; sx[c] += k; sxx[c] += k * (2 * v + k); val[i][c] = v + k; };
  emps.forEach((e, i) => { for (let c = 0; c < S; c++) if (isN[c]) piu(i, c, hv(e, 'nights')); piu(i, S, hv(e, 'weekends')); piu(i, S + 1, hv(e, 'holidays')); for (let md = 0; md < n; md++) { const t = q[i][md + P]; if (t < 0) continue; if (t < S) piu(i, t, 1); if (we[md]) piu(i, S, 1); if (fest[md]) piu(i, S + 1, 1); } });
  const equi = () => { let c = 0; for (let k = 0; k < nC; k++) c += (sxx[k] - (sx[k] * sx[k]) / K) * kC[k]; return c; };
  const cP = arr(K, persona), inizio = arr(K, (i) => { persona(i); return regole; }), cG = arr(n, giorno), vP = new Float64Array(K), vG = new Float64Array(n), mP = new Int32Array(K).fill(-1), mG = new Int32Array(n).fill(-1), pe = [], gi = [], lE = new Int16Array(96), lD = new Int16Array(96), lV = new Int8Array(96);
  let ce = equi(), tot = cP.reduce((a, x) => a + x, 0) + cG.reduce((a, x) => a + x, 0) + ce, best = tot, bq = null, nl = 0, g = 0; const tot0 = tot;
  const muovi = (i, d, c) => { const md = d - P, o = q[i][d]; if (o >= 0 && o < S) piu(i, o, -1); if (c >= 0 && c < S) piu(i, c, 1); if ((o < 0) !== (c < 0)) { const k = c < 0 ? -1 : 1; if (we[md]) piu(i, S, k); if (fest[md]) piu(i, S + 1, k); } q[i][d] = c; };
  const metti = (i, d, c) => { const md = d - P, o = q[i][d]; if (md < 0 || o === c || lock[i][md] || (c >= 0 && !can[i][md * S + c])) return; lE[nl] = i; lD[nl] = d; lV[nl++] = o; muovi(i, d, c); if (mP[i] !== g) { mP[i] = g; pe.push(i); } if (mG[md] !== g) { mG[md] = g; gi.push(md); } };
  const ri = (k) => Math.floor(R() * k);
  // la mossa preparata in q si tiene se il costo totale scende (o, a caldo, se sale di poco); altrimenti si torna indietro
  const decidi = (T) => { let dl = 0; const ve = ce; for (const x of pe) { vP[x] = cP[x]; dl += (cP[x] = persona(x)) - vP[x]; }
    if (dl < T * 40) { for (const x of gi) { vG[x] = cG[x]; dl += (cG[x] = giorno(x)) - vG[x]; } ce = equi(); dl += ce - ve; } else for (const x of gi) vG[x] = cG[x];
    if (dl <= 0 || R() < Math.exp(-dl / T)) { tot += dl; if (tot < best - 0.01) { best = tot; bq = q.map((x) => x.slice()); } }
    else { while (nl--) muovi(lE[nl], lD[nl], lV[nl]); for (const x of pe) cP[x] = vP[x]; for (const x of gi) cG[x] = vG[x]; ce = ve; } };
  // il mese migliore di una persona con gli altri fermi, giorno per giorno. Stato: turno e giorni di fila (o lunghezza del riposo; da SEG in poi
  // i giorni di fila dopo un riposo da solo),
  // giorni lavorati nella settimana, weekend liberi e blocco di riposi già ottenuti. Ne esce una proposta: decide il costo vero (persona + giorno)
  const weMin = lim.map((D) => (D && D.we ? Math.max(0, wkEnds.length - D.we.value) : 0)), nW = Math.max(nWe, ...weMin), premioWe = (i, k) => (k === nWe ? kWe : 0) + (k <= weMin[i] ? TIDY.legge : 0);
  const RM = Math.max(1, Math.min(exC, 9)), RIP = (S + 1) * RM, SEG = RIP + 8, NB = SEG + (S + 1) * DOPO, NF = (nW + 1) * 2, NS = NB * 8 * NF, INF = 1e9;
  let qua = new Float64Array(NS).fill(INF), poi = new Float64Array(NS).fill(INF), lQua = new Int32Array(NS), lPoi = new Int32Array(NS), nQua = 0, nPoi = 0;
  const da = new Int32Array(NS * n), cc = new Float64Array(n * (S + 1)), premio = new Float64Array(K).fill(full ? 120 : 20), proposta = new Int8Array(n), ultN = kN > 0 ? isN : isN.map(() => false);
  const vai = (md, id, c, prima) => { if (c < poi[id]) { if (poi[id] === INF) lPoi[nPoi++] = id; poi[id] = c; da[md * NS + id] = prima; } };
  const extra = new Float64Array(K * S); // prezzo in più dei turni che una persona può fare solo un certo numero di volte al mese
  const mese = (i, rumore, soloTurni) => {
    const D = lim[i]; for (let v = 0; ; v++) { const w = meseDi(i, rumore, soloTurni); if (w < 0 || !D || v > 5) return w; let ok = true; for (const [k, x] of D.mese) { if (k < 0 || k >= S) continue; let c = 0; for (let md = 0; md < n; md++) if (proposta[md] === k) c++; if (c > x) { ok = false; extra[i * S + k] += 90 + 60 * v; } else if (c < x) extra[i * S + k] *= 0.8; } if (ok) return w; } };
  const meseDi = (i, rumore, soloTurni) => {
    const e = emps[i], s = q[i], lk = lock[i], cn = curN ? curN[i] : null, sf = soft[i], D = lim[i], rw = kRit * RW(e), su = soloTurni ? 0 : premio[i];
    const maxW = D && D.set ? D.set.value : 0; // i giorni della settimana si contano solo per chi ha un massimo a settimana
    for (let md = 0; md < n; md++) { const d = md + P, o = s[d], k = md * (S + 1); if (lk[md]) continue;
      s[d] = -1; const g0 = giorno(md); cc[k + S] = (cn && cn[md] !== -1 ? 14 * ws : 0) + R() * rumore;
      for (let t = 0; t < S; t++) { if (!can[i][md * S + t]) continue; s[d] = t; let c = giorno(md) - g0 + (sf ? sf[k + t] : 0) + (cn && cn[md] !== t ? 14 * ws : 0) + 2 * kC[t] * (val[i][t] - sx[t] / K) - su * (hasH[i] ? hr[t] / 8 : 1) + extra[i * S + t] + R() * rumore;
        if (we[md]) c += 2 * kC[S] * (val[i][S] - sx[S] / K); if (fest[md]) c += 2 * kC[S + 1] * (val[i][S + 1] - sx[S + 1] / K); cc[k + t] = c; }
      s[d] = o; }
    // da dove si parte: la coda del mese prima
    for (let j = 0; j < nQua; j++) qua[lQua[j]] = INF; nQua = 0;
    { let b; if (!P) b = RIP + 3; else if (s[P - 1] >= 0) { let r = 1; while (r < P && s[P - 1 - r] >= 0) r++; b = r <= DOPO && r < P - 1 && s[P - 2 - r] >= 0 ? SEG + s[P - 1] * DOPO + r - 1 : s[P - 1] * RM + Math.min(r, RM) - 1; } else { let l = 1; while (l < P && s[P - 1 - l] < 0) l++; b = RIP + Math.min(l, 4) - 1 + (l < P && ultN[s[P - 1 - l]] && l < kN ? 4 : 0); } qua[b] = 0; lQua[nQua++] = b; }
    for (let md = 0; md < n; md++) {
      const d = md + P, k = md * (S + 1), fisso = lk[md] ? s[d] : -2, lunedi = md > 0 && wday(md) === 0, dom = gs[md] === 0 && md > 0, vuoto = !(d - 1 >= P && lk[md - 1]); nPoi = 0;
      for (let j = 0; j < nQua; j++) { const id = lQua[j], c0 = qua[id]; qua[id] = INF; const b = id % NB, wf0 = (id - b) / NB; let w = wf0 % 8, f = (wf0 - w) / 8; if (lunedi) w = 0;
        const seg = b >= SEG, lav = b < RIP || seg, t = seg ? ((b - SEG) / DOPO) | 0 : lav ? (b / RM) | 0 : -1, r = seg ? b - SEG - t * DOPO + 1 : lav ? b - t * RM + 1 : 0, l = lav ? 0 : ((b - RIP) & 3) + 1, dn = !lav && b - RIP > 3;
        if (soloTurni && !lk[md] ? s[d] < 0 : fisso < 0) { // riposo
          let c = c0 + (lk[md] ? 0 : cc[k + S]), l2 = 1, n2 = 0, f2 = f;
          if (lav) { if (r === 1) c += d - 1 >= P && vuoto ? kIso + (isN[t] ? 40 : 0) : 0; else if (r < 4) c += (r === 2 ? 18 : 6) * wc; n2 = ultN[t] && kN > 1 ? 1 : 0; }
          else { l2 = Math.min(4, l + 1); n2 = dn && l2 < kN ? 1 : 0; if (l2 === 4 && !lk[md]) c += 45; }
          if (nBl && !(f2 & 1) && l2 >= Math.min(4, nBl)) { f2 |= 1; c -= kBl; }
          if (dom && l2 > 1 && f2 >> 1 < nW) { f2 += 2; c -= premioWe(i, f2 >> 1); }
          vai(md, RIP + l2 - 1 + (n2 ? 4 : 0) + NB * (w + 8 * f2), c, id); }
        if (soloTurni && !lk[md] ? s[d] >= 0 : fisso !== -1) for (let x = fisso < 0 ? 0 : fisso; x <= (fisso < 0 ? S - 1 : fisso); x++) { // lavoro
          if (fisso < 0 && !can[i][md * S + x]) continue; let c = c0 + (fisso < 0 ? cc[k + x] : 0), r2 = 1, no = 0, sg = seg;
          if (lav) { r2 = r + 1; if (r2 > exC) no = 1; else if (r2 > rules.maxConsec) c += kSei; else if (r2 > lungaDa) c += kLunga; if (x < S && t < S) { const g = t * (S + 1) + x; if (vietato[g]) no = 1; if (md > 0) c += (salto[g] ? 12 : t !== x ? 1 : 0) * rw; } if (ultN[t] && !isN[x]) no = 1; }
          else { if (dn) no = 1; if (l === 1 && d > 1 && vuoto) { c += kLieve[i]; sg = true; } }
          if (sg && r2 >= DOPO) { if (r2 === DOPO) c += kMedio[i] - kLieve[i]; else { c += kSolo[i] - kMedio[i]; sg = false; } }
          const w2 = maxW ? Math.min(7, w + 1) : 0; if (w2 > maxW) no = 1;
          if (no) { if (fisso < 0) continue; c += TIDY.legge; }
          vai(md, (sg ? SEG + x * DOPO + r2 - 1 : x * RM + Math.min(RM, r2) - 1) + NB * (w2 + 8 * f), c, id); } }
      if (!nPoi) { nQua = 0; return -1; }
      let z = qua; qua = poi; poi = z; z = lQua; lQua = lPoi; lPoi = z; nQua = nPoi; }
    let fin = -1, cf = INF; for (let j = 0; j < nQua; j++) { const id = lQua[j], b = id % NB; let c = qua[id]; if (!lk[n - 1]) { if (b === RIP || b === RIP + 4) c += kLieve[i]; else if (b < RIP ? b % RM === 0 : b >= SEG && (b - SEG) % DOPO === 0) c += 0.4 * kIso; } if (c < cf) { cf = c; fin = id; } }
    let wd = 0, h = 0; for (let md = n - 1, id = fin; md >= 0; md--) { const b = id % NB, t = b < RIP ? (b / RM) | 0 : b >= SEG ? ((b - SEG) / DOPO) | 0 : -1; proposta[md] = t; if (t >= 0) { wd++; h += hr[t]; } id = da[md * NS + id]; }
    // il premio per giorno lavorato si aggiusta da solo finché il mese arriva ai giorni del contratto
    if (soloTurni) return wd; const g = hasH[i] ? Math.min(TT[e] - wd, (hoursT[e] - h) / 8) : TT[e] - wd; if (g > 0.5) premio[i] = Math.min(1200, premio[i] * 1.3 + 25); else if (wd > capD[i] || h > capH[i] + 0.01) premio[i] = premio[i] * 0.6 - 15; else if (g < 0.5) premio[i] *= 0.92;
    return wd;
  };
  // prima i riposi, poi i turni: per ognuno il mese di lavoro e riposo migliore con gli altri fermi (riposi doppi, uno da tre giorni, un weekend libero,
  // giorni del contratto), a giri sempre meno casuali. Conta quante persone ci sono ogni giorno e quante sanno fare ogni turno o mansione
  const riposi = (giri) => {
    const puo = arr(K, (i) => Uint8Array.from({ length: n }, (_, md) => { if (lock[i][md]) return q[i][md + P] >= 0 ? 3 : 2; for (let t = 0; t < S; t++) if (can[i][md * S + t]) return 1; return 0; }));
    const nd = need.map((x) => x.reduce((a, y) => a + y, 0)), tp = top.map((x) => x.reduce((a, y) => a + y, 0)), h = new Int16Array(n), pr = q.map((x) => Uint8Array.from(x.subarray(P), (t) => (t >= 0 ? 1 : 0)));
    const gruppi = []; for (let t = 0; t < S; t++) if (emps.some((e, i) => { for (let md = 0; md < n; md++) if (puo[i][md] === 1 && !can[i][md * S + t] && need[md][t]) return true; return false; })) gruppi.push({ sa: (i, md) => can[i][md * S + t] || q[i][md + P] === t, serve: need.map((x) => x[t]) });
    nomiM.forEach((_, s) => gruppi.push({ sa: (i) => hasM[i][s], serve: mans.map((l) => l.reduce((a, x) => a + (x.s === s ? x.k : 0), 0)) }));
    for (const x of gruppi) { x.h = new Int16Array(n); x.t = arr(K, (i) => Uint8Array.from({ length: n }, (_, md) => (x.sa(i, md) ? 1 : 0))); }
    for (let i = 0; i < K; i++) for (let md = 0; md < n; md++) if (pr[i][md]) { h[md]++; for (const x of gruppi) x.h[md] += x.t[i][md]; }
    const costoG = (md, k) => (k < nd[md] ? (nd[md] - k) * TIDY.scoperto : nd[md] ? ((k - nd[md]) ** 2 * 7) / nd[md] + Math.max(0, k - tp[md]) * 900 : k * 900);
    // stato: b = giorni di fila, o di riposo, o di fila dopo un riposo da solo (da SG in poi); f = weekend liberi e blocco di riposi già ottenuti; w = giorni
    // lavorati. Con b e f uguali una mossa costa lo stesso per ogni w: si calcola una volta e poi si somma a tutto il gruppo (passa)
    const SG = exC + 4, B = SG + DOPO, Fl = (nW + 1) * 2, Q = 33, NBF = B * Fl, TOT = NBF * Q; let a1 = new Float64Array(TOT), a2 = new Float64Array(TOT), o1 = new Uint8Array(NBF), o2 = new Uint8Array(NBF); const suo = new Float64Array(K), dove = new Uint16Array(TOT * n), pz = new Float64Array(n), minW = new Float64Array(n);
    const passa = (md, da, a, uno, c, lo, hi) => { if (!o2[a]) { o2[a] = 1; a2.fill(Infinity, a * Q, a * Q + Q); } const x = da * Q, y = a * Q + uno, z = md * TOT; for (let w = lo; w <= hi; w++) { const v = a1[x + w] + c; if (v < a2[y + w]) { a2[y + w] = v; dove[z + y + w] = x + w; } } };
    const orePer = emps.map((e, i) => { let a = 0, b = 0; for (let md = 0; md < n; md++) for (let t = 0; t < S; t++) if (can[i][md * S + t]) { a += need[md][t] * hr[t]; b += need[md][t]; } return b ? a / b : 8; });
    const T2 = emps.map((e, i) => Math.max(0, Math.min(32, hasH[i] ? Math.min(TT[e], Math.round(hoursT[e] / orePer[i])) : TT[e])));
    const nuovo = (i, rumore) => {
      const lk = lock[i], p = puo[i], mio = pr[i], sf = soft[i], pw = 2 * kC[S] * (val[i][S] - sx[S] / K), pf = 2 * kC[S + 1] * (val[i][S + 1] - sx[S + 1] / K);
      for (let md = 0; md < n; md++) { const k = h[md] - mio[md]; let c = costoG(md, k + 1) - costoG(md, k) + (R() - 0.5) * rumore; for (const x of gruppi) if (x.t[i][md] && x.h[md] - mio[md] < x.serve[md]) c -= TIDY.scoperto; if (we[md]) c += pw; if (fest[md]) c += pf;
        if (sf) { let mn = INF; for (let t = 0; t < S; t++) if (can[i][md * S + t]) mn = Math.min(mn, sf[md * (S + 1) + t]); if (mn < INF) c += mn; } pz[md] = c; }
      // giorni di lavoro minimi già fatti a ogni punto del mese: sotto, al contratto mancherebbero più di quattro giorni e il conto non serve
      { let k = 0, tutti = 0; for (let md = 0; md < n; md++) if (p[md] !== 2) tutti++; const giu = Math.min(T2[i], tutti) - 4; for (let md = n - 1; md >= 0; md--) { if (p[md] !== 2) k++; minW[md] = giu - Math.min(k, Math.ceil(((n - md) * exC) / (exC + 1))); } }
      { const s = q[i]; let b; if (!P) b = exC + 2; else if (s[P - 1] >= 0) { let r = 1; while (r < P && s[P - 1 - r] >= 0) r++; b = r <= DOPO && r < P - 1 && s[P - 2 - r] >= 0 ? SG + r - 1 : Math.min(r, exC) - 1; } else { let l = 1; while (l < P && s[P - 1 - l] < 0) l++; b = exC + Math.min(l, 4) - 1; } o1.fill(0); o1[b * Fl] = 1; a1.fill(Infinity, b * Fl * Q, b * Fl * Q + Q); a1[b * Fl * Q] = 0; }
      for (let md = 0; md < n; md++) { const dom = gs[md] === 0 && md > 0, vuoto = !(md > 0 && lk[md - 1]), pm = p[md], lo = Math.max(0, minW[md]), hi = Math.min(32, md); o2.fill(0);
        for (let b = 0; b < B; b++) { const seg = b >= SG, lav = b < exC || seg, rr = seg ? b - SG : b;
          let cr = 0, l = 1; if (lav) { if (rr === 0) cr = md > 0 && vuoto ? kIso : 0; else if (rr < 3) cr = (rr === 1 ? 18 : 6) * wc; } else { l = Math.min(4, b - exC + 2); if (l === 4 && !lk[md]) cr = 45; } // se riposa
          let cl = pm === 1 ? pz[md] : 0, r = 0, sg = seg, no = pm !== 1 && pm !== 3; if (lav) { r = rr + 1; if (r >= exC) { if (pm === 1) no = true; r = exC - 1; cl += TIDY.legge; } if (r >= rules.maxConsec) cl += kSei; else if (r >= lungaDa) cl += kLunga; } else if (b === exC && vuoto) { cl += kLieve[i]; sg = true; } // se lavora
          if (sg && r >= DOPO - 1) { if (r === DOPO - 1) cl += kMedio[i] - kLieve[i]; else { cl += kSolo[i] - kMedio[i]; sg = false; } }
          for (let f = 0; f < Fl; f++) { const k = b * Fl + f; if (!o1[k]) continue;
            if (pm !== 3) { let c = cr, f2 = f; if (nBl && !(f2 & 1) && l >= Math.min(4, nBl)) { f2 |= 1; c -= kBl; } if (dom && l > 1 && f2 >> 1 < nW) { f2 += 2; c -= premioWe(i, f2 >> 1); } passa(md, k, (exC + l - 1) * Fl + f2, 0, c, lo, hi); }
            if (!no) passa(md, k, ((sg ? SG : 0) + r) * Fl + f, 1, cl, lo, Math.min(hi, 31)); } }
        let z = a1; a1 = a2; a2 = z; z = o1; o1 = o2; o2 = z; }
      let fin = -1, cf = Infinity; for (let k = 0; k < NBF; k++) { if (!o1[k]) continue; const b = Math.floor(k / Fl), coda = lk[n - 1] ? 0 : b === exC ? kLieve[i] : b === 0 || b === SG ? 0.4 * kIso : 0;
        for (let w = 0; w < Q; w++) { const g = T2[i] - w, c = a1[k * Q + w] + (g > 0 ? (full ? Math.min(1, g) * TIDY.contratto[0] + Math.max(0, g - 1) ** 2 * TIDY.contratto[1] : g * g * 5) : 0) + Math.max(0, w - Math.min(32, capD[i])) * TIDY.legge + coda; if (c < cf) { cf = c; fin = k * Q + w; } } }
      if (fin < 0) return; // nessun mese possibile: resta com'era
      for (let md = n - 1, id = fin; md >= 0; md--) { const b = Math.floor(id / (Q * Fl)), v = b < exC || b >= SG ? 1 : 0; if (v && p[md] === 1) cf -= pz[md]; if (v !== mio[md]) { const k = v ? 1 : -1; mio[md] = v; h[md] += k; for (const x of gruppi) x.h[md] += k * x.t[i][md]; if (we[md]) piu(i, S, k); if (fest[md]) piu(i, S + 1, k); } id = dove[md * TOT + id]; } suo[i] = cf; };
    // a ogni giro meno caso; si tiene il giro migliore (costo di ognuno + copertura dei giorni)
    let meglio = null, minimo = Infinity;
    for (let v = 0; v < giri; v++) { const p = Math.min(1, Math.max(v / giri, passato() * 2)); if (p === 1 && v) break; const o = ri(K), f = 1 - p; for (let j = 0; j < K; j++) nuovo((j + o) % K, 790 * f * f);
      let t = 0; for (let i = 0; i < K; i++) t += suo[i]; for (let md = 0; md < n; md++) { t += costoG(md, h[md]); for (const x of gruppi) t += Math.max(0, x.serve[md] - x.h[md]) * TIDY.scoperto; } t += equi(); if (t < minimo) { minimo = t; meglio = pr.map((x) => x.slice()); } }
    return meglio; };
  { const pr = riposi(GIRI); for (const c of [S, S + 1]) for (let i = 0; i < K; i++) { let v = hv(emps[i], c === S ? 'weekends' : 'holidays'); for (let md = 0; md < n; md++) if (pr[i][md] && (c === S ? we[md] : fest[md])) v++; piu(i, c, v - val[i][c]); }
    for (let i = 0; i < K; i++) { for (let md = 0; md < n; md++) if (!lock[i][md]) { const d = md + P, o = q[i][d]; if (o >= 0 && o < S) piu(i, o, -1); q[i][d] = pr[i][md] ? S : -1; } }
    // se con quei riposi non c'è un mese possibile (massimo di giorni a settimana, riposo dopo le notti del mese prima) si rifà tutto il mese di quella
    // persona, riposi compresi: con i riposi liberi un mese c'è sempre, quindi nessuna casella resta con il segnaposto S
    for (let v = 0; v < 5; v++) for (let i = 0; i < K; i++) { const r = 60 * (1 - v / 5); if (mese(i, r, true) < 0) mese(i, r); for (let md = 0; md < n; md++) if (!lock[i][md]) muovi(i, md + P, proposta[md]); }
    for (let i = 0; i < K; i++) cP[i] = persona(i); for (let md = 0; md < n; md++) cG[md] = giorno(md); ce = equi(); tot = cP.reduce((a, x) => a + x, 0) + cG.reduce((a, x) => a + x, 0) + ce;
    if (tot < best) { best = tot; bq = q.map((x) => x.slice()); } }
  for (let u = 0; g < iters; g++) {
    if (g % 50 === 0 && (u = passato()) >= 1) break;
    const T = CALDO * Math.pow(1.4 / CALDO, Math.max(u, g / iters)), m = R(), i = ri(K), d = P + ri(n), s = q[i]; nl = pe.length = gi.length = 0;
    if (g % OGNI === 0) { if (mese(i, T * 0.64) < 0) continue; for (let md = 0; md < n; md++) metti(i, md + P, proposta[md]); } // il mese intero di una persona, rifatto da capo
    else if (m < 0.1) metti(i, d, R() < 0.3 ? -1 : ri(S)); // una casella
    else if (m < 0.32) { const f = ri(K); if (f === i) continue; const z = R() < 0.2 ? L : Math.min(L, d + 1 + ri(7)); for (let x = d; x < z; x++) { const a = q[i][x], b = q[f][x], mx = x - P; if (a === b || lock[i][mx] || lock[f][mx] || (a >= 0 && !can[f][mx * S + a]) || (b >= 0 && !can[i][mx * S + b])) continue; metti(i, x, b); metti(f, x, a); } } // due persone si scambiano un pezzo di mese
    else if (m < 0.58) { // un riposo scivola di un giorno
      let a = d; while (a < L && s[a] >= 0) a++; if (a === L) continue; let b = a; while (b < L && s[b] < 0) b++; while (a > P && s[a - 1] < 0) a--;
      if (R() < 0.5) { if (b < L && !lock[i][b - P] && !lock[i][a - P]) { const t = s[b]; metti(i, b, -1); metti(i, a, a > 0 && s[a - 1] >= 0 && s[a - 1] < S && R() < 0.75 ? s[a - 1] : t); } }
      else if (a > P && !lock[i][a - 1 - P] && !lock[i][b - 1 - P]) { const t = s[a - 1]; metti(i, a - 1, -1); metti(i, b - 1, b < L && s[b] < S && R() < 0.75 ? s[b] : t); }
    } else if (m < 0.72) { if (s[d] < 0) continue; let a = d, b = d; if (R() < 0.65) while (a > P && s[a - 1] >= 0) a--; while (b + 1 < L && s[b + 1] >= 0) b++; const t = ri(S); for (let x = a; x <= b; x++) metti(i, x, t); } // la serie, o il suo finale, sullo stesso turno
    else if (m < 0.87) { const f = ri(K), a = s[d], b = q[f][d], md = d - P; if (f === i || (a < 0) === (b < 0) || lock[i][md] || lock[f][md] || (a >= 0 && !can[f][md * S + a]) || (b >= 0 && !can[i][md * S + b])) continue; metti(i, d, b); metti(f, d, a); } // una persona lavora al posto dell'altra
    else { let a = d; while (a < L && !(s[a] < 0 && s[a - 1] >= 0 && (a === L - 1 || s[a + 1] >= 0))) a++; if (a === L) continue; const y = R() < 0.5 ? a + 1 : a - 1; if (y < P || y >= L) continue; if (R() < 0.7) metti(i, y, -1); else metti(i, a, s[y]); } // un riposo da solo si allunga o sparisce
    if (nl) decidi(T);
  }
  if (!bq || best > tot0 - 0.5) return false;
  // controllo finale: nessuna regola rotta in più rispetto al mese di partenza
  let peggio = 0; for (let i = 0; i < K; i++) { q[i].set(bq[i]); persona(i); peggio += Math.max(0, regole - inizio[i]); } if (peggio) return false;
  emps.forEach((e, i) => { for (let md = 0; md < n; md++) if (!lock[i][md]) { seq[e][md + P] = bq[i][md + P] < 0 ? 'R' : shifts[bq[i][md + P]].code; sk[e][md] = null; } });
  // mansioni: per ogni posto che la chiede, chi la sa fare (prima chi ha meno mansioni)
  let scoperti = 0; const raro = (s) => emps.filter((e) => (skills[e] || []).includes(s)).length;
  slotsOf.forEach((l, md) => { const usati = new Set(), posti = l.filter((x) => x.need > 0).map((x) => ({ ...x })).sort((a, b) => (a.skill ? raro(a.skill) : 999) - (b.skill ? raro(b.skill) : 999));
    emps.forEach((e, i) => { const c = seq[e][md + P]; if (!lock[i][md] || c === 'R') return; const x = posti.find((p) => p.need > 0 && p.code === c && (p.skill || null) === (sk[e][md] || null)) || posti.find((p) => p.need > 0 && p.code === c && (!p.skill || !sk[e][md])); if (x) x.need--; usati.add(e); });
    for (const x of posti) for (; x.need > 0; x.need--) { const e = emps.filter((e, i) => !lock[i][md] && !usati.has(e) && seq[e][md + P] === x.code && (!x.skill || (skills[e] || []).includes(x.skill))).sort((a, b) => (skills[a] || []).length - (skills[b] || []).length)[0]; if (!e) { scoperti += x.need; break; } usati.add(e); sk[e][md] = x.skill || null; } });
  return { scoperti };
}
// riposi scomodi: un solo giorno libero e poi almeno DOPO giorni di lavoro di fila. Ritorna i giorni del mese (negativi = mese prima); i
// giorni liberi fissati (ferie, richieste, caselle bloccate) non contano
export function shortRests(seq, pre = [], fixedOff = () => false) {
  const all = [...pre, ...seq], P = pre.length, lavora = (i) => i >= 0 && i < all.length && all[i] !== 'R', out = [];
  for (let i = Math.max(1, P - DOPO); i < all.length; i++) { if (all[i] !== 'R' || !lavora(i - 1) || (i >= P && fixedOff(i - P))) continue; let r = 0; while (r < DOPO && lavora(i + 1 + r)) r++; if (r === DOPO) out.push(i - P); }
  return out;
}

// Genera i turni di un reparto per un mese. Ritorna { seq, skillSeq, score, uncovered, exceptions, isolated }
// fixed: { id: { giorno: {code, skill} } } celle che non si toccano (bloccate, già passate, altre persone)
// history: { id: {nights, weekends, holidays} } lavorati negli ultimi 12 mesi → equità nel tempo
// holidays: giorni festivi del mese; current: turni attuali (per "meno cambi"); weights: {fair, comfort, stable}
// from: primo giorno da preparare (0 = tutto il mese); quelli prima sono celle fisse
export function generateDept({ shifts, memberIds, n, rules, seed, pre = {}, skills = {}, needs = [], memberRules = {}, dow = () => -1, dayAdjust = () => [], fixed = {}, history = {}, holidays = [], current = null, weights = {}, targetAdj = {}, team = {}, prefs = {}, caps = {}, lastResort = {}, hoursT = {}, peaks = [], dayPeaks = () => [], from = 0 }) {
  const wf = weights.fair ?? 1, wc = weights.comfort ?? 1, ws = weights.stable ?? 0;
  const hol = new Set(holidays);
  const isWE = (md) => dow(md) === 0 || dow(md) === 6;
  const fx = (e, md) => (fixed[e] ? fixed[e][md] : undefined);
  // squadra: coppie da separare o da unire, nuovi assunti da affiancare, lingue richieste per turno
  const conds = team.conds || {}, condsRev = team.condsRev || {};
  const pairs = team.pairs || {}, trainees = new Set(team.trainees || []), langs = team.langs || {}, langRules = team.langRules || [];
  const isTr = (e) => trainees.has(e);
  const R = rng(seed), T0 = targetDays(n, rules), emps = memberIds;
  // monte giorni personale: chi è in ferie lavora proporzionalmente meno
  const TT = Object.fromEntries(emps.map((e) => [e, Math.max(0, T0 - (targetAdj[e] || 0))]));
  const seq = {}, sk = {}, w = {}, consec = {}, cnt = {}, wkw = {};
  const P = CTX_DAYS; // i primi P giorni sono la coda del mese precedente
  emps.forEach((e) => {
    const tail = (pre[e] || []).slice(-P);
    seq[e] = [...Array(P - tail.length).fill('R'), ...tail, ...Array(n).fill('R')];
    sk[e] = Array(n).fill(null);
    w[e] = 0; cnt[e] = {}; consec[e] = 0; wkw[e] = new Set();
    for (let j = P - 1; j >= 0 && seq[e][j] !== 'R'; j--) consec[e]++;
    shifts.forEach((s) => (cnt[e][s.code] = 0));
  });
  // monte ore: ore nette di ogni turno; chi ha un monte ore riceve turni finché le ore non sono finite
  const HR = Object.fromEntries(shifts.map((s) => [s.code, netMinutes(s) / 60])), hrOf = (c) => (c && c !== 'R' ? HR[c] || 0 : 0);
  const hw = Object.fromEntries(emps.map((e) => [e, 0])), hasH = (e) => hoursT[e] != null && hoursT[e] > 0;
  const capOf = (e) => (caps[e] != null ? caps[e] : TT[e]); // giorni del contratto (a chiamata: il massimo)
  // scambi di comodità (giorni o riposi isolati): chi riceve il turno resta nel suo contratto. Con il monte ore contano le ore
  // (fino a 1 ora in più; i giorni restano quelli di prima, al massimo uno oltre l'obiettivo dei riposi), senza monte ore i giorni
  const comfortRoom = (f, c) => (hasH(f) ? w[f] < TT[f] + 1 && hw[f] + hrOf(c) <= hoursT[f] + 1 : w[f] < TT[f]);
  // celle fisse ancora da mettere nel mese: contano già nei limiti di giorni e ore (regola del 19/12/2026: al massimo un turno
  // in più, solo per coprire un buco), così chi ha turni fissati a fine mese non riceve prima anche il giorno o le ore in più
  const fixD = {}, fixH = {};
  emps.forEach((e) => { fixD[e] = 0; fixH[e] = 0; for (let md = 0; md < n; md++) { const f = fx(e, md); if (f && f.code !== 'R') { fixD[e]++; fixH[e] += hrOf(f.code); } } });
  const SPL = new Set(shifts.filter((s) => s.start2 && s.end2).map((s) => s.code)); // spezzati
  const OPT = new Set(shifts.filter((s) => s.optional).map((s) => s.code)); // se mancano persone resta scoperto questo, non mattina, pomeriggio o notte
  const RHM = rhythmMode(rules), RW = (e) => rhythmWeight(prefs[e]); // ritmo sonno-veglia
  const RK = RHM === 'soft' ? Math.max(0.1, (Number(rules.rhythmW) || 50) / 80) : 1; // quanto conta se è una preferenza (poco 20, abbastanza 50, molto 80)
  const has = (e, skill) => !skill || (skills[e] || []).includes(skill);
  const rarity = (skill) => emps.filter((e) => has(e, skill)).length;
  const start = Object.fromEntries(shifts.map((s) => [s.code, toMin(s.start_time)]));
  const nights = nightCodes(shifts), kN = restAfterNight(rules);
  const eventDay = (md) => dayAdjust(md).some((a) => a.delta > 0);
  const known = dow(0) >= 0;
  const EVD = [...Array(n).keys()].filter(eventDay); // giorni con un evento (es. una fiera): servono quasi tutti
  const SLOT = []; // posti di ogni giorno (turno, mansione, persone), per la rifinitura
  const DN = {}; // fabbisogno di ogni giorno per turno, prima di assegnare
  const FULL = staffingOf(rules) === 'full', rpw0 = rules.restPerWeek ?? 2;
  // rinforzi: al massimo 2 persone in più per turno (o metà del fabbisogno se è alto); 1 sui facoltativi; mai sugli spezzati
  // giorni di lavoro che serviranno da domani a fine mese (per non spendere oggi persone che serviranno dopo)
  const NEED = [...Array(n).keys()].map((md) => { const spc = hol.has(md) ? 7 : hol.has(md + 1) ? 8 : null; return applyAdjust(peakAdjust(shifts, slotsFor(shifts, needs, dow(md), spc), peaks.concat(dayPeaks(md)), dow(md), spc), dayAdjust(md)).reduce((a, x) => a + (OPT.has(x.code) ? 0 : x.need), 0); });
  const NEEDAFTER = NEED.map((_, md) => NEED.slice(md + 1).reduce((a, x) => a + x, 0));
  const xtra = new Set(); // rinforzi assegnati giorno per giorno ("persona|giorno"): si possono annullare se servono altrove
  const extraCap = (c, nd) => (SPL.has(c) ? 0 : OPT.has(c) ? 1 : Math.max(2, Math.ceil(nd / 2)));
  // nella settimana (lunedì-domenica) restano almeno i riposi del contratto
  // un evento nei prossimi giorni: lavorando oggi la persona arriverebbe all'evento senza più giorni di fila disponibili?
  const evTight = (e, md, run) => { if (!EVD.length || eventDay(md)) return false; const ev = EVD.find((x) => x > md && x - md <= rules.maxConsec + 1); if (ev == null) return false; let end = ev; while (end + 1 < n && eventDay(end + 1)) end++; return run + 1 + (end - md) > rules.maxConsec || (ev - md <= 2 && run + 1 + (end - md) > rules.maxConsec - 0); };
  const evWeek = (md) => { if (!EVD.length || eventDay(md)) return false; const k = known ? (dow(md) + 6) % 7 : md % 7; return EVD.some((x) => x >= md - k && x <= md - k + 6); };
  const weekRoom = (e, md) => { const k = known ? (dow(md) + 6) % 7 : md % 7, a = Math.max(0, md - k), b = Math.min(n - 1, md - k + 6), len = b - a + 1; let wd = 1; for (let j = a; j <= b; j++) if (j !== md && seq[e][j + P] !== 'R') wd++; return wd <= len - (len < 7 ? Math.floor((len * rpw0) / 7) : rpw0); }; // settimana a cavallo del mese: in proporzione
  const PW = priorityWeights(rules); // scala di priorità (null = comportamento di sempre)
  const F = flexOf(rules), HRX = hardRules(rules), kNx = restAfterNight(HRX);
  const flexOk = (k) => F[k] < 100 && R() * 100 >= F[k]; // la regola si può piegare questa volta?
  const hv = (e, k) => ((history[e] || {})[k] || 0);
  const havg = (k) => emps.reduce((a, e) => a + hv(e, k), 0) / (emps.length || 1);
  const HA = { nights: havg('nights'), weekends: havg('weekends'), holidays: havg('holidays'), splits: havg('splits') };
  // --- riposi protetti: a ognuno un weekend libero, allungato a un blocco di 3 giorni (ven-dom o sab-lun)
  const wk = known ? weekendsOf(n, dow) : [];
  const weekIdx = {}; wk.forEach(([a, b], i) => { weekIdx[a] = i; weekIdx[b] = i; });
  const prot = {}; emps.forEach((e) => (prot[e] = new Set()));
  if (wk.length && ((rules.freeWeekends || 0) > 0 || (rules.restBlock || 0) > 1)) {
    // preferisco i weekend senza eventi impegnativi; le persone con la stessa mansione finiscono su weekend diversi
    const order = wk.map((x, i) => i).sort((i, j) => (eventDay(wk[i][0]) || eventDay(wk[i][1]) ? 1 : 0) - (eventDay(wk[j][0]) || eventDay(wk[j][1]) ? 1 : 0) || R() - 0.5);
    const byskill = emps.toSorted((a, b) => String((skills[a] || [])[0] || '').localeCompare(String((skills[b] || [])[0] || '')) || R() - 0.5);
    const off = Math.floor(R() * order.length);
    byskill.forEach((e, i) => {
      if (F.weekend < 100 && R() * 100 >= F.weekend) return; // weekend libero non garantito a questa persona
      const [sa, su] = wk[order[(i + off) % order.length]];
      [sa, su].forEach((d) => { if (!fx(e, d) || fx(e, d).code === 'R') prot[e].add(d); });
      if ((rules.restBlock || 0) >= 3 && !(F.block < 100 && R() * 100 >= F.block)) { const ext = (!FULL && i % 2 === 0 && sa > 0) || su >= n - 1 ? sa - 1 : su + 1; /* personale completo: sabato-lunedì, così la settimana non perde un giorno di contratto */ if (ext >= 0 && ext < n && (!fx(e, ext) || fx(e, ext).code === 'R')) prot[e].add(ext); }
    });
  }
  // vincoli rigidi personali
  const hardOk = (e, code, md, useProt = false) => {
    if (prot[e].has(md) && !eventDay(md) && !useProt) return false;
    if (rules.maxWeekHours > 0) { const k = known ? (dow(md) + 6) % 7 : md % 7; let t = hrOf(code); for (let j = md - k; j < md - k + 7; j++) if (j !== md && j >= 0 && j < n) t += hrOf(seq[e][j + P]); if (t > rules.maxWeekHours + 0.01) return false; }
    if (SPL.has(code) && rules.splitMaxWeek > 0) { const k = known ? (dow(md) + 6) % 7 : md % 7; let c = 0; for (let j = md - k; j < md - k + 7; j++) if (j !== md && j >= 0 && j < n && SPL.has(seq[e][j + P])) c++; if (c >= rules.splitMaxWeek) return false; }
    const mr = memberRules[e]; if (!mr || !mr.length) return true;
    if (SPL.has(code) && mr.some((r) => r.kind === 'no_split')) return false;
    if (mr.some((r) => r.kind === 'unavailable_weekday' && r.weekday === dow(md) && !(r.except || []).includes(md))) return false;
    const mpw = mr.find((r) => r.kind === 'max_per_week'); // a chiamata: massimo di turni nella settimana (lunedì-domenica)
    if (mpw) { const k = known ? (dow(md) + 6) % 7 : md % 7; let c = 0; for (let j = md - k; j < md - k + 7; j++) if (j !== md && j >= 0 && j < n && seq[e][j + P] !== 'R') c++; if (c >= mpw.value) return false; }
    const dc = mr.find((r) => r.kind === 'day_codes' && r.day === md); // corsi: turni compatibili con l'orario del corso
    if (dc && !dc.codes.includes(code)) return false;
    const mx = mr.find((r) => r.kind === 'max_per_month' && r.shift_code === code);
    if (mx && cnt[e][code] >= mx.value) return false;
    const only = mr.find((r) => r.kind === 'only_shifts');
    if (only && !(only.shift_codes || []).includes(code) && !mx) return false;
    const mw = mr.find((r) => r.kind === 'max_weekends_per_month');
    if (mw && md in weekIdx && !wkw[e].has(weekIdx[md]) && wkw[e].size >= mw.value && !(mw.except || []).includes(md)) return false;
    return true;
  };
  let unc = 0;
  for (let d = P; d < P + n; d++) {
    const md = d - P, used = new Set();
    const spc = hol.has(md) ? 7 : hol.has(md + 1) ? 8 : null;
    const slots = applyAdjust(peakAdjust(shifts, slotsFor(shifts, needs, dow(md), spc), peaks.concat(dayPeaks(md)), dow(md), spc), dayAdjust(md)).map((x) => ({ ...x })).sort((a, b) => (OPT.has(a.code) - OPT.has(b.code)) || rarity(a.skill) - rarity(b.skill) || start[b.code] - start[a.code]); // i turni facoltativi (es. il centrale) per ultimi
    SLOT[md] = slots.map((x) => ({ ...x }));
    DN[md] = slots.reduce((o, x) => ((o[x.code] = (o[x.code] || 0) + x.need), o), {});
    // celle fisse: occupano il loro posto e tolgono la persona dai candidati
    for (const e of emps) {
      const f = fx(e, md); if (!f) continue;
      used.add(e); if (f.code === 'R') continue;
      seq[e][d] = f.code; sk[e][md] = f.skill || null; w[e]++; hw[e] += hrOf(f.code); fixD[e]--; fixH[e] -= hrOf(f.code); cnt[e][f.code] = (cnt[e][f.code] || 0) + 1; if (md in weekIdx) wkw[e].add(weekIdx[md]);
      const sl = slots.find((x) => x.need > 0 && x.code === f.code && (x.skill || null) === (f.skill || null)) || slots.find((x) => x.need > 0 && x.code === f.code && (!x.skill || !f.skill));
      if (sl) sl.need--;
    }
    // giorni prima dell'inizio (passati o non richiesti): non si coprono più, quindi i posti rimasti vuoti non sono turni scoperti di questo piano
    if (md < from) { SLOT[md] = SLOT[md].map((x, i) => ({ ...x, need: x.need - slots[i].need })); for (const x of slots) x.need = 0; }
    for (const sl of slots) {
      const avg = emps.reduce((a, x) => a + cnt[x][sl.code], 0) / (emps.length || 1);
      for (let k = 0; k < sl.need; k++) {
        let best = null, bs = Infinity, bestTi = -1, nAvg = null, ml = null; // nAvg, ml: notti e ore medie di questo momento, uguali per tutti i candidati
        // 1) limite normale  2) un giorno extra sul monte  3) eccezione: 6° giorno di fila solo se serve a coprire
        // 4) ultima risorsa: si usa un riposo protetto piuttosto che lasciare il turno scoperto
        // se il weekend libero conta meno del 6° giorno di fila, prima si usa un riposo protetto e solo dopo il 6° giorno
        // il 6° giorno di fila è l'ultima scelta: prima si usa anche un riposo protetto (weekend o giorni di fila),
        // salvo che la scala di priorità dica che il 6° giorno conta meno del weekend libero
        const tiers = PW && PW.sixth < PW.weekend
          ? [[rules.maxConsec, 0, false], [rules.maxConsec, 1, false], [exCap(rules), 1, false], [exCap(rules), 1, true]]
          : [[rules.maxConsec, 0, false], [rules.maxConsec, 1, false], [rules.maxConsec, 1, true], [exCap(rules), 1, false], [exCap(rules), 1, true]];
        // regola flessibile: oltre il 6° giorno di fila solo se serve e con la probabilità scelta
        if (F.maxConsec < 100 && flexOk('maxConsec')) tiers.push([consecMax(rules), 1, true]);
        for (const [ti, [cap, extra, useProt]] of tiers.entries()) {
          for (const e of emps) {
            if (lastResort[e] && ti < tiers.length - 1) continue; // a chiamata "solo se serve": solo se nessun altro può coprire
            if (OPT.has(sl.code) && (ti > 0 || w[e] + 1 > (TT[e] * (md + 1)) / n + 0.5)) continue; // turno facoltativo: solo a chi ha giorni in avanzo, mai con eccezioni
            if (used.has(e) || !has(e, sl.skill) || consec[e] >= cap || w[e] + fixD[e] >= (caps[e] != null ? caps[e] : TT[e] + extra)) continue;
            // oltre il monte ore solo come turno in più, uno al mese: chi è già oltre non ne riceve un altro, neanche se è corto
            if (hasH(e)) { const h0 = hw[e] + fixH[e], h1 = h0 + hrOf(sl.code), T1 = hoursT[e] + 1; if (h1 > T1 && !(extra && h0 <= T1 && h1 <= T1 + 8)) continue; }
            const prev = seq[e][d - 1], prev2 = seq[e][d - 2];
            let bend = 0; // regole flessibili piegate per questa scelta
            // ritmo sonno-veglia: niente salti all'indietro (es. pomeriggio → mattina) né giorno → notte; solo come ultimissima risorsa
            if (RHM === 'soft' && prev !== 'R' && rhythmJump(shifts, prev, sl.code)) bend += 12 * RW(e) * RK;
            if (prev !== 'R' && !rhythmOk(shifts, prev, sl.code, rules)) { if (F.minRest < 100 && !gapOk(shifts, prev, sl.code, rules) && flexOk('minRest')) bend += 10; /* chiusura-apertura permessa dall'hotel */ else if (ti < tiers.length - 1) continue; else bend += 20; }
            if (prev !== 'R' && !gapOk(shifts, prev, sl.code, rules)) { if (!(gapOk(shifts, prev, sl.code, HRX) && flexOk('minRest'))) continue; bend += 6 + F.minRest * 0.25; }
            if (kN > 0 && !nightRestOk(seq[e], d, sl.code, nights, kN)) { if (!(nightRestOk(seq[e], d, sl.code, nights, kNx) && flexOk('restAfterNight'))) continue; bend += 6 + F.restAfterNight * 0.25; }
            if (consec[e] >= exCap(rules)) bend += 10 + F.maxConsec * 0.3;
            if (!hardOk(e, sl.code, md, useProt)) continue;
            let s = bend + (w[e] - (TT[e] * (md + 1)) / n) * 4 + (cnt[e][sl.code] - avg) * 1.5 + consec[e] * 0.4 + R() * 1.5;
            if (lastResort[e]) s += 25;
            if (hasH(e)) { if (ml === null) { const hs = emps.filter(hasH), tw = hs.reduce((a, x) => a + w[x], 0); ml = tw ? hs.reduce((a, x) => a + hw[x], 0) / tw : hrOf(sl.code); } s += ((hw[e] - w[e] * ml) * (hrOf(sl.code) - ml)) / 16; } // a parità di giorni, chi ha fatto turni corti prende quelli lunghi
            if (prev === sl.code) s -= nights.has(sl.code) ? 9 : 4; // serie di notti più lunghe = meno riposi sprecati
            else if (nights.has(sl.code)) s += (cnt[e][sl.code] - avg) * 3 * wf; // una nuova serie di notti va a chi ne ha fatte meno
            if (RHM !== 'off') {
              if (prev !== 'R' && prev !== sl.code) s += 5 * wc * RW(e) * RK; // meglio serie dello stesso turno che un turno diverso ogni giorno
              // nel mese: chi fa tante notti riceve pomeriggi, non mattine (sbalzo troppo forte)
              const nOf = (x) => { let a = 0; for (const c of nights) a += cnt[x][c] || 0; return a; }, nN = nOf(e); if (nAvg === null) nAvg = emps.reduce((a, x) => a + nOf(x), 0) / (emps.length || 1);
              if (nN && !nights.has(sl.code)) s += (start[sl.code] < 720 ? (nN - nAvg + 1) * 1.5 : -(nN - nAvg + 1) * 0.5) * RW(e) * RK;
            }
            if (prev === 'R') s += prev2 !== 'R' ? 3 : -1;
            // evento in arrivo (es. una fiera): chi lavorandoci arriverebbe oltre il limite di giorni di fila riposa prima
            if (EVD.length && !eventDay(md)) { const ev = EVD.find((x) => x > md && x - md <= rules.maxConsec); if (ev != null) { let end = ev; while (end + 1 < n && eventDay(end + 1)) end++; if (consec[e] + 1 + (end - md) > rules.maxConsec) s += 15; } }
            // comodità: chi ha appena iniziato una serie la continua (niente giorni isolati)
            if (rules.noSingleDays !== false && consec[e] === 1) s -= 6 * wc * (F.isolated / 100);
            if (PW && consec[e] >= rules.maxConsec) s += PW.sixth / 12; // il 6° giorno di fila pesa secondo la scala
            // comodità: non richiamare chi domani è in riposo protetto per un giorno solo
            if (rules.noSingleDays !== false && prev === 'R' && prot[e].has(md + 1)) s += 8;
            if (sl.skill !== 'manager' && has(e, 'manager')) s += 3; // il manager resta libero per i posti da manager
            s += softCost(sl.code, md, memberRules[e], dow);
            if (prefs[e]) s += prefCost(prefs[e], sl.code, cnt[e], w[e], seq[e], d);
            // equità nel tempo: chi ha fatto più notti/weekend/festivi negli ultimi mesi ne riceve meno
            if (nights.has(sl.code)) s += (hv(e, 'nights') - HA.nights) * 0.5 * wf;
            if (SPL.has(sl.code)) s += (hv(e, 'splits') - HA.splits) * 0.5 * wf; // spezzati divisi anche guardando i mesi passati
            if (isWE(md)) s += (hv(e, 'weekends') - HA.weekends) * 0.6 * wf;
            if (hol.has(md)) s += (hv(e, 'holidays') - HA.holidays) * 2 * wf + 1;
            // meno cambi: preferisco lasciare il turno a chi lo ha già
            if (ws && current && current[e]) s -= current[e][md] === sl.code ? 6 * ws : 0;
            if (useProt && prot[e].has(md)) s += PW ? PW.weekend * 0.6 : 50;
            let banned = false;
            for (const x of pairs[e] || []) {
              if (seq[x.other] && seq[x.other][d] === sl.code && (!x.code || x.code === sl.code)) {
                if (x.kind === 'not') { if (useProt) s += 80; else banned = true; } else s -= 10;
              }
            }
            if (banned) continue;
            // "se X fa quel turno, lui fa quest'altro"
            for (const x of conds[e] || []) if (seq[x.other] && seq[x.other][d] === x.oc) s += sl.code === x.my ? -14 : 10;
            for (const x of condsRev[e] || []) if (sl.code === x.oc && seq[x.e] && seq[x.e][d] && seq[x.e][d] !== 'R' && seq[x.e][d] !== x.my) s += 6;
            // il nuovo assunto entra in un turno dove c'è già un collega esperto
            if (isTr(e) && !emps.some((x) => !isTr(x) && seq[x][d] === sl.code)) s += 25;
            for (const lr of langRules) if (lr.code === sl.code && (langs[e] || []).includes(lr.lang) && emps.filter((x) => seq[x][d] === sl.code && (langs[x] || []).includes(lr.lang)).length < (lr.min || 1)) s -= 12;
            if (s < bs) { bs = s; best = e; }
          }
          if (best) { bestTi = ti; break; }
        }
        // personale completo: se per coprire il turno bisognerebbe piegare una regola (ultima scelta),
        // si annulla piuttosto il rinforzo di ieri di qualcuno, che così è libero per questo turno
        if (FULL && (!best || bestTi === tiers.length - 1)) for (const e of emps) {
          const y = d - 1, c0 = seq[e][y];
          if (used.has(e) || !xtra.has(e + '|' + y) || !has(e, sl.skill) || lastResort[e]) continue;
          if (rules.noSingleDays !== false && seq[e][y - 1] !== 'R' && seq[e][y - 2] === 'R') continue; // ieri resterebbe un giorno isolato
          seq[e][y] = 'R';
          if ((kN <= 0 || nightRestOk(seq[e], d, sl.code, nights, kN)) && hardOk(e, sl.code, md)) { w[e]--; hw[e] -= hrOf(c0); cnt[e][c0]--; sk[e][md - 1] = null; xtra.delete(e + '|' + y); consec[e] = 0; best = e; break; }
          seq[e][y] = c0;
        }
        if (best) { seq[best][d] = sl.code; sk[best][md] = sl.skill; used.add(best); w[best]++; hw[best] += hrOf(sl.code); cnt[best][sl.code]++; if (md in weekIdx) wkw[best].add(weekIdx[md]); } else unc++;
      }
    }
    // personale completo: chi è indietro con i giorni del contratto lavora anche oggi come rinforzo,
    // continuando la sua serie (stesso turno se possibile) o iniziandone una nuova dopo almeno due riposi
    if (FULL) {
      const on = (c) => emps.reduce((a, x) => a + (seq[x][d] === c ? 1 : 0), 0);
      let slack = emps.reduce((a, e) => a + Math.max(0, (caps[e] != null ? caps[e] : TT[e]) - w[e]), 0) - NEEDAFTER[md];
      const order = slack <= NEEDAFTER[md] * 0.12 ? [] : emps.filter((e) => !used.has(e) && !lastResort[e] && !fx(e, md) && !prot[e].has(md)).map((e) => [e, (TT[e] * (md + 1)) / n - w[e]]).sort((a, b) => b[1] - a[1] || R() - 0.5);
      for (const [e, behind] of order) {
        const prev = seq[e][d - 1], prev2 = seq[e][d - 2], cap = caps[e] != null ? caps[e] : TT[e];
        if (w[e] + fixD[e] >= cap || consec[e] >= rules.maxConsec) continue;
        if (prev !== 'R' ? consec[e] > 1 && behind < -0.4 : (prev2 !== 'R' || behind < 1.2)) continue; // un giorno da solo no: chi ha appena iniziato continua
        if (!weekRoom(e, md) || evWeek(md) || evTight(e, md, consec[e])) continue; // prima di un evento i rinforzi aspettano: servono tutti all'evento
        let pick = null;
        for (const sh of shifts) {
          const c = sh.code, nd = (DN[md] || {})[c] || 0; if (!nd || nights.has(c)) continue;
          const o = on(c); if (o >= nd + extraCap(c, nd)) continue;
          if (hasH(e) && hw[e] + fixH[e] + hrOf(c) > hoursT[e] + 1) continue;
          if (prev !== 'R' && (!gapOk(shifts, prev, c, rules) || !rhythmOk(shifts, prev, c, rules) || (RHM !== 'off' && rhythmJump(shifts, prev, c)))) continue;
          if (kN > 0 && !nightRestOk(seq[e], d, c, nights, kN)) continue;
          if (!hardOk(e, c, md)) continue;
          let sc = (o < nd ? -14 : (o - nd) * 5) - nd * 0.8 - (eventDay(md) ? 10 : 0) + (prev === c ? -6 : 0) + (cnt[e][c] - emps.reduce((a, x) => a + cnt[x][c], 0) / emps.length) + softCost(c, md, memberRules[e], dow) + (prefs[e] ? prefCost(prefs[e], c, cnt[e], w[e], seq[e], d) : 0) + R() * 0.5;
          if (!pick || sc < pick.sc) pick = { c, sc };
        }
        if (!pick) continue;
        if (--slack <= NEEDAFTER[md] * 0.12) break; // margine finito: il resto del mese ha la precedenza
        seq[e][d] = pick.c; sk[e][md] = null; used.add(e); xtra.add(e + '|' + d); w[e]++; hw[e] += hrOf(pick.c); cnt[e][pick.c]++; if (md in weekIdx) wkw[e].add(weekIdx[md]);
      }
    }
    emps.forEach((e) => (consec[e] = seq[e][d] === 'R' ? 0 : consec[e] + 1));
  }
  // --- riparazione: un giorno lavorato isolato passa a un collega che così allunga la sua serie
  if (rules.noSingleDays !== false) {
    const runLen = (e, d) => { let a = d, b = d; while (a - 1 >= 0 && seq[e][a - 1] !== 'R') a--; while (b + 1 < P + n && seq[e][b + 1] !== 'R') b++; return b - a + 1; };
    for (let pass = 0; pass < 2; pass++) for (let d = P; d < P + n; d++) for (const e of emps) {
      const c = seq[e][d], md = d - P;
      if (c === 'R' || seq[e][d - 1] !== 'R' || (d + 1 < P + n && seq[e][d + 1] !== 'R') || eventDay(md) || fx(e, md)) continue;
      for (const f of emps) {
        if (f === e || seq[f][d] !== 'R' || !has(f, sk[e][md]) || prot[f].has(md) || fx(f, md)) continue;
        if (!(seq[f][d - 1] !== 'R' || (d + 1 < P + n && seq[f][d + 1] !== 'R'))) continue; // deve allungare una serie
        if (!comfortRoom(f, c) || lastResort[f]) continue; // comodità, non copertura: niente turno in più a chi riceve
        const save = [...seq[f]]; seq[f][d] = c;
        const ok = violations(seq[f], shifts, rules) <= violations(save, shifts, rules) && runLen(f, d) <= (PW && PW.isolated > PW.sixth ? exCap(rules) : rules.maxConsec) && hardOk(f, c, md)
          && ruleViolations(seq[f].slice(P), memberRules[f] || [], dow) === 0;
        if (!ok) { seq[f] = save; continue; }
        seq[e][d] = 'R'; sk[f][md] = sk[e][md]; sk[e][md] = null; w[e]--; w[f]++; hw[e] -= hrOf(c); hw[f] += hrOf(c); cnt[e][c]--; cnt[f][c]++;
        break;
      }
    }
  }
  // --- riparazione: chi non vuole un giorno libero da solo (tra due di lavoro) cede il turno del giorno dopo
  // (o di quello prima) a un collega libero, che così allunga una sua serie
  const singleOf = (e) => { const pf = prefs[e]; if (!pf) return null; const v = pf.mgr && pf.mgr.single ? pf.mgr.single : pf.emp && pf.emp.w > 0 ? pf.emp.single : null; return v === 'no' || v === 'avoid' ? v : null; };
  const isoR = (f, d) => seq[f][d] === 'R' && d - 1 >= 0 && seq[f][d - 1] !== 'R' && d + 1 < P + n && seq[f][d + 1] !== 'R';
  for (const e of emps) {
    if (!singleOf(e)) continue;
    for (let d = P; d < P + n - 1; d++) {
      if (!isoR(e, d)) continue;
      let done = false;
      for (const x of [d + 1, d - 1]) {
        if (x < P || x >= P + n) continue;
        const c = seq[e][x], mx = x - P; if (c === 'R' || fx(e, mx) || eventDay(mx)) continue;
        for (const f of emps) {
          if (f === e || seq[f][x] !== 'R' || !has(f, sk[e][mx]) || prot[f].has(mx) || fx(f, mx) || !comfortRoom(f, c) || lastResort[f]) continue;
          if (!(seq[f][x - 1] !== 'R' || (x + 1 < P + n && seq[f][x + 1] !== 'R'))) continue;
          const save = [...seq[f]]; seq[f][x] = c;
          const ok = violations(seq[f], shifts, rules) <= violations(save, shifts, rules) && hardOk(f, c, mx) && ruleViolations(seq[f].slice(P), memberRules[f] || [], dow) === 0
            && !(singleOf(f) && [x - 1, x + 1].some((y) => y >= P && y < P + n && isoR(f, y)));
          if (!ok) { seq[f] = save; continue; }
          seq[e][x] = 'R'; sk[f][mx] = sk[e][mx]; sk[e][mx] = null; w[e]--; w[f]++; hw[e] -= hrOf(c); hw[f] += hrOf(c); cnt[e][c]--; cnt[f][c]++; done = true; break;
        }
        if (done) break;
      }
    }
  }
  // --- personale completo: chi ha ancora giorni (o ore) di contratto rinforza i turni più carichi.
  // Nessuna regola si piega per un rinforzo: niente giorni di fila oltre il limite, 11 ore, ritmo, riposi dopo le notti,
  // riposi della settimana, weekend protetti; niente giorni isolati e, se si può, niente riposi isolati.
  if (staffingOf(rules) === 'full') {
    const rpw = rules.restPerWeek ?? 2, onShift = (d, c) => emps.reduce((a, x) => a + (seq[x][d] === c ? 1 : 0), 0);
    const runAt = (e, d) => { let a = d, b = d; while (a - 1 >= 0 && seq[e][a - 1] !== 'R') a--; while (b + 1 < P + n && seq[e][b + 1] !== 'R') b++; return [a, b]; };
    const weekOk = (e, md) => { const k = known ? (dow(md) + 6) % 7 : md % 7, a = Math.max(0, md - k), b = Math.min(n - 1, md - k + 6), len = b - a + 1; let wd = 0; for (let j = a; j <= b; j++) if (seq[e][j + P] !== 'R') wd++; return wd <= len - (len < 7 ? Math.floor((len * rpw) / 7) : rpw); };
    const fits = (e, d, c, single = false) => {
      const prev = seq[e][d - 1], next = d + 1 < P + n ? seq[e][d + 1] : 'R';
      for (const [x, y] of [[prev, c], [c, next]]) { if (x === 'R' || y === 'R') continue; if (!gapOk(shifts, x, y, rules) || !rhythmOk(shifts, x, y, rules) || (RHM !== 'off' && rhythmJump(shifts, x, y))) return false; }
      seq[e][d] = c; const [a, b] = runAt(e, d);
      let ok = b - a + 1 <= rules.maxConsec && (single || rules.noSingleDays === false || b > a) && weekOk(e, d - P);
      for (let j = d; ok && kN > 0 && j <= Math.min(P + n - 1, d + kN + 1); j++) if (seq[e][j] !== 'R' && !nightRestOk(seq[e], j, seq[e][j], nights, kN)) ok = false;
      seq[e][d] = 'R'; return ok;
    };
    const avgC = (c) => emps.reduce((a, x) => a + cnt[x][c], 0) / (emps.length || 1);
    const cand = (e, d, single = false) => { // il turno migliore da aggiungere a e nel giorno d (null se nessuno va bene)
      const md = d - P; if (seq[e][d] !== 'R' || fx(e, md) || prot[e].has(md) || !DN[md]) return null;
      let best = null;
      for (const sh of shifts) {
        const c = sh.code, nd = DN[md][c] || 0; if (!nd || nights.has(c)) continue; // le notti restano quelle che servono
        const on = onShift(d, c); if (on >= nd + extraCap(c, nd)) continue;
        if (hasH(e) && hw[e] + hrOf(c) > hoursT[e] + 1) continue;
        if (!hardOk(e, c, md) || !fits(e, d, c, single)) continue;
        const prev = seq[e][d - 1], next = d + 1 < P + n ? seq[e][d + 1] : 'R';
        let s = (on < nd ? -14 : (on - nd) * 5) - nd * 0.8 - (eventDay(md) ? 10 : 0) - (isWE(md) ? 1.5 : 0);
        if (prev === c || next === c) s -= 2;
        if (d - 2 >= 0 && prev === 'R' && seq[e][d - 2] !== 'R') s += 6; // lascerebbe un riposo da solo
        if (d + 2 < P + n && next === 'R' && seq[e][d + 2] !== 'R') s += 6;
        s += (cnt[e][c] - avgC(c)) + softCost(c, md, memberRules[e], dow) + (prefs[e] ? prefCost(prefs[e], c, cnt[e], w[e], seq[e], d) : 0) + R() * 0.5;
        if (!best || s < best.s) best = { d, c, s };
      }
      return best;
    };
    const put = (e, d, c) => { const md = d - P; seq[e][d] = c; sk[e][md] = null; w[e]++; hw[e] += hrOf(c); cnt[e][c]++; if (md in weekIdx) wkw[e].add(weekIdx[md]); };
    const room = (e) => !lastResort[e] && w[e] < (caps[e] != null ? caps[e] : TT[e]);
    for (let round = 0; round < n; round++) {
      let any = false;
      for (const e of emps.filter(room).sort((a, b) => w[a] - TT[a] - (w[b] - TT[b]) || R() - 0.5)) {
        let best = null;
        for (let d = P; d < P + n; d++) { const c = cand(e, d); if (c && (!best || c.s < best.s)) best = c; }
        if (best) { put(e, best.d, best.c); any = true; continue; }
        // nessun giorno da attaccare a una serie: una nuova serie di due giorni
        if (rules.noSingleDays === false || w[e] + 2 > (caps[e] != null ? caps[e] : TT[e])) continue;
        let pair = null;
        for (let d = P; d < P + n - 1; d++) {
          const a = cand(e, d, true); if (!a) continue;
          seq[e][d] = a.c; const b = cand(e, d + 1); seq[e][d] = 'R';
          if (b && (!pair || a.s + b.s < pair.s)) pair = { a, b, s: a.s + b.s };
        }
        if (pair) { put(e, pair.a.d, pair.a.c); put(e, pair.b.d, pair.b.c); any = true; }
      }
      if (!any) break;
    }
    // equilibrio finale: un turno passa da chi ha più giorni (rispetto al contratto) a chi ne ha meno, se per entrambi resta tutto regolare
    const gap = (e) => w[e] - (caps[e] != null ? caps[e] : TT[e]);
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (const B of emps.filter((e) => !lastResort[e] && gap(e) <= -1).sort((a, b) => gap(a) - gap(b))) {
        for (let d = P; d < P + n && gap(B) <= -1; d++) {
          const md = d - P; if (seq[B][d] !== 'R' || fx(B, md) || prot[B].has(md)) continue;
          for (const A of emps) {
            const c = seq[A][d]; if (A === B || c === 'R' || fx(A, md) || gap(A) - gap(B) < 2 || !has(B, sk[A][md])) continue;
            const l = seq[A][d - 1] !== 'R', r = d + 1 < P + n && seq[A][d + 1] !== 'R';
            if (rules.noSingleDays !== false && ((l && !r && d - 2 >= 0 && seq[A][d - 2] === 'R') || (r && !l && d + 2 < P + n && seq[A][d + 2] === 'R'))) continue; // ad A resterebbe un giorno isolato
            if (hasH(B) && hw[B] + hrOf(c) > hoursT[B] + 1) continue;
            if (!hardOk(B, c, md) || !fits(B, d, c)) continue;
            seq[A][d] = 'R';
            if (kN > 0 && seq[A].slice(d + 1, d + 1 + kN).some((x, j) => x !== 'R' && !nightRestOk(seq[A], d + 1 + j, x, nights, kN))) { seq[A][d] = c; continue; } // ad A resterebbe un solo riposo tra due notti
            w[A]--; hw[A] -= hrOf(c); cnt[A][c]--; const s0 = sk[A][md]; sk[A][md] = null;
            put(B, d, c); sk[B][md] = s0; moved = true; break;
          }
        }
      }
      if (!moved) break;
    }
  }
  // conta com'è venuto un piano. mesi: turni di ognuno con la coda del mese prima davanti; sk: mansioni; unc: posti scoperti
  const conta = (mesi, sk, unc) => {
    const seq = {}, cnt = {}, w = {}; emps.forEach((e) => { cnt[e] = Object.fromEntries(shifts.map((s) => [s.code, 0])); w[e] = 0; for (let md = 0; md < n; md++) { const c = mesi[e][md + P]; if (c !== 'R') { w[e]++; cnt[e][c] = (cnt[e][c] || 0) + 1; } } });
    let exc = 0, soft = 0, iso = 0, comfort = 0, cWe = 0, cBl = 0, short = 0; const shortBy = {};
    emps.forEach((e) => {
      exc += softFlags(mesi[e], rules).slice(P).filter(Boolean).length;
      const tail = mesi[e].slice(0, P);
      seq[e] = mesi[e].slice(P);
      if (rpw0 >= 2) { const x = shortRests(seq[e], tail, (md) => fx(e, md) !== undefined); if (x.length) { short += x.length; shortBy[e] = x; } }
      else { let r = 0; mesi[e].forEach((c, i) => { r = c === 'R' ? 0 : r + 1; if (i >= P && r > Math.min(SERIE, rules.maxConsec)) short += LUNGA.scelta; }); } // con un riposo a settimana sono tutti da soli: si contano i giorni oltre il quinto
      soft += seqSoft(seq[e], memberRules[e] || [], dow);
      if (prefs[e]) soft += prefSeqCost(prefs[e], seq[e]);
      if (known) { iso += comfortStats(seq[e], dow, tail).isolated; const cs = comfortSplit(seq[e], rules, dow, tail); cWe += cs.weekend; cBl += cs.block; comfort += cs.weekend + cs.block; }
    });
    // chi ha un turno in più: ore oltre il monte (oltre la tolleranza di 1 ora) o, senza monte ore, giorni oltre il contratto
    const over = {};
    emps.forEach((e) => {
      if (hasH(e)) { const x = Math.round((seq[e].reduce((a, c) => a + hrOf(c), 0) - hoursT[e]) * 2) / 2; if (x > 1) over[e] = { hours: x }; }
      else { const x = seq[e].filter((c) => c !== 'R').length - capOf(e); if (x >= 1) over[e] = { days: x }; }
    });
    let changes = 0;
    if (current) emps.forEach((e) => { if (current[e]) seq[e].forEach((c, d) => { if ((current[e][d] || 'R') !== c) changes++; }); });
    // equità: weekend e festivi lavorati, sommati allo storico; poi turni dello stesso tipo
    const variance = (a) => { const m = a.reduce((x, y) => x + y, 0) / (a.length || 1); return a.reduce((x, y) => x + (y - m) ** 2, 0); };
    const tot = (e, k, f) => hv(e, k) + seq[e].filter((c, d) => c !== 'R' && f(d)).length;
    const fairWE = variance(emps.map((e) => tot(e, 'weekends', isWE))) * 3 + variance(emps.map((e) => tot(e, 'holidays', (d) => hol.has(d)))) * 6;
    let fairN = 0, fairO = 0;
    shifts.forEach((sh) => { const v = variance(emps.map((e) => cnt[e][sh.code] + (nights.has(sh.code) ? hv(e, 'nights') : 0))); if (nights.has(sh.code)) fairN += v; else fairO += v; });
    const fair = fairWE + fairN + fairO;
    let base = 0;
    emps.forEach((e) => {
      base += (w[e] - TT[e]) ** 2 * 5;
      for (let d = 1; d < n - 1; d++) if (seq[e][d] === 'R' && seq[e][d - 1] !== 'R' && seq[e][d + 1] !== 'R') base += FULL ? 8 : 2;
    });
    // monte ore: le ore lavorate restano proporzionali al contratto di ognuno
    { const hs = emps.filter(hasH); if (hs.length > 1) { const r = hs.map((e) => seq[e].reduce((a, c) => a + hrOf(c), 0) / hoursT[e]), m = r.reduce((a, x) => a + x, 0) / r.length; hs.forEach((e, i) => { base += ((r[i] - m) * hoursT[e] / 8) ** 2 * 3; }); } }
    // problemi di squadra: nuovo assunto da solo, coppia da separare insieme, lingua mancante
    let teamIssues = 0;
    for (let d = 0; d < n; d++) {
      const codes = new Set(emps.map((e) => seq[e][d]).filter((c) => c !== 'R'));
      for (const c of codes) {
        const on = emps.filter((e) => seq[e][d] === c);
        if (trainees.size && on.some(isTr) && on.every(isTr)) teamIssues++;
        for (const lr of langRules) if (lr.code === c && on.filter((e) => (langs[e] || []).includes(lr.lang)).length < (lr.min || 1)) teamIssues++;
      }
      for (const e of emps) for (const x of pairs[e] || []) if (x.kind === 'not' && seq[e][d] !== 'R' && seq[x.other] && seq[x.other][d] === seq[e][d] && (!x.code || x.code === seq[e][d])) teamIssues++;
    }
    // quante volte si è piegata una regola flessibile (rispetto alle regole normali)
    const strict = { ...rules, maxConsec: exCap(rules) };
    let flexUsed = 0; if (FLEX_KEYS.some((k) => F[k] < 100)) emps.forEach((e) => { flexUsed += violations(seq[e], shifts, strict); });
    const rhy = RHM === 'off' ? 0 : emps.reduce((a, e) => a + rhythmCost(seq[e], shifts).cost * RW(e), 0) * RK;
    const parts = { unc, exc, soft, iso, short, comfort, cWe, cBl, changes, fair, fairWE, fairN, fairO, base, team: teamIssues, pw: priorityWeights(rules), fx: F, flexUsed, rhy };
    return { seq, skillSeq: sk, score: scoreOf(parts, weights), parts, uncovered: unc, exceptions: exc, isolated: iso, shortRests: shortBy, comfortMisses: comfort, changes, teamIssues, flexUsed, over };
  };
  // posti vuoti a mese finito: un rinforzo può averne coperto uno che durante il calcolo era stato contato come scoperto
  if (unc) {
    let vuoti = 0;
    for (let md = from; md < n; md++) {
      const posti = SLOT[md].filter((x) => x.need > 0).map((x) => ({ ...x })), presi = new Set();
      const siede = (va) => { for (const x of posti) for (const e of emps) if (x.need > 0 && seq[e][md + P] === x.code && !presi.has(e) && va(e, x)) { presi.add(e); x.need--; if (!fx(e, md)) sk[e][md] = x.skill || null; } };
      siede((e, x) => (sk[e][md] || null) === (x.skill || null)); // chi ha già quella mansione
      siede((e, x) => (fx(e, md) ? !x.skill || !sk[e][md] : !sk[e][md] && has(e, x.skill))); // celle fisse e rinforzi
      vuoti += posti.reduce((a, x) => a + x.need, 0);
    }
    unc = Math.min(unc, vuoti);
  }
  const r = conta(seq, sk, unc);
  // rifinitura: riposi di almeno due giorni di fila (solo sui piani già scelti, vedi planVariants). Parte da questo piano; null se non trova di meglio
  const rifinisci = (iters, pesi, ms) => { const mesi = Object.fromEntries(emps.map((e) => [e, seq[e].slice()])), man = Object.fromEntries(emps.map((e) => [e, sk[e].slice()]));
    const x = pairRests({ shifts, emps, n, P, seq: mesi, sk: man, rules, dow, hol, fx, memberRules, skills, prefs, TT, capOf, hoursT, hw, hrOf, hv, weights: pesi, conds, pairs, trainees, langs, langRules, current, slotsOf: SLOT, frozen: (e) => !!lastResort[e], evWeek, extraCap, SPL, OPT, nights, kN, RHM, RW, RK, PW, F, R, iters, ms });
    return x ? conta(mesi, man, x.scoperti) : null; };
  return Object.defineProperty(r, 'rifinisci', { value: rifinisci }); // non si vede e non si salva: serve solo a planVariants
}
export function scoreOf(p, weights = {}) {
  const wf = weights.fair ?? 1, wc = weights.comfort ?? 1, ws = weights.stable ?? 0;
  const pw = p.pw, fx = p.fx || {}, fk = (k) => (fx[k] ?? 100) / 100;
  const sg = (p.short || 0) * SHORT_COST * wc; // riposi scomodi
  const flexCost = (p.flexUsed || 0) * 30 * Math.max(fk('minRest'), fk('maxConsec'), fk('restAfterNight'));
  if (p.fx) p = { ...p, cWe: (p.cWe || 0) * fk('weekend'), cBl: (p.cBl || 0) * fk('block'), iso: p.iso * fk('isolated'), comfort: (p.cWe || 0) * fk('weekend') + (p.cBl || 0) * fk('block'), base: p.base + flexCost };
  if (pw && p.fairWE != null) {
    // con la scala scelta: ogni problema costa in base al posto che occupa
    return p.unc * 1000 + (p.team || 0) * 120 + p.soft + p.changes * 3 * ws + p.base + sg
      + (p.exc * pw.sixth + p.iso * pw.isolated + (p.cWe || 0) * pw.weekend + (p.cBl || 0) * pw.block + (p.rhy || 0) * 4) * wc
      + (p.fairN * pw.nights + p.fairWE * pw.wefair + p.fairO) * wf;
  }
  return p.unc * 1000 + (p.team || 0) * 120 + p.exc * 40 + p.soft + (p.iso * 25 + p.comfort * 60 + (p.rhy || 0) * 4) * wc + p.changes * 3 * ws + p.fair * wf + p.base + sg;
}

export function bestSchedule(opts, tries = 60) {
  let best = null;
  for (let s = 1; s <= tries; s++) {
    const r = generateDept({ ...opts, seed: s * 7919 + (opts.seedBase || 0) });
    if (!best || r.score < best.score) best = r;
  }
  return best;
}

// Tre versioni del piano con pesi diversi: la direzione sceglie quella che preferisce.
// tries: piani di partenza per versione (con la rifinitura ne bastano due: i riposi si rifanno da capo). tempo: millisecondi a disposizione. Senza
// limite il risultato dipende solo dai dati; con il limite, se il reparto è molto grande, si fanno meno piani e rifiniture più corte
export function planVariants(opts, tries = 40, refine = 9000, tempo = Infinity) {
  const via = performance.now(), resta = () => tempo - (performance.now() - via);
  { const f = opts.dow || (() => -1), g = []; opts = { ...opts, dow: (d) => (g[d] === undefined ? (g[d] = f(d)) : g[d]) }; } // il giorno della settimana si chiede migliaia di volte: si calcola una volta sola
  const hasCur = !!opts.current && Object.values(opts.current).some((s) => s.some((c) => c !== 'R'));
  const V = [
    { key: 'bal', label: 'Equilibrato', hint: 'Il miglior compromesso tra equità e comodità', weights: { fair: 1, comfort: 1, stable: hasCur ? 0.3 : 0 } },
    { key: 'comfort', label: 'Più comodo', hint: 'Serie lunghe e riposi di fila, anche a costo di un po\' di equità', weights: { fair: 0.5, comfort: 2.5, stable: 0 } },
    hasCur ? { key: 'stable', label: 'Meno cambi', hint: 'Cambia il meno possibile rispetto ai turni attuali', weights: { fair: 0.7, comfort: 0.8, stable: 4 } }
      : { key: 'fair', label: 'Più equo', hint: 'Notti, weekend e festivi divisi nel modo più uniforme', weights: { fair: 3, comfort: 0.7, stable: 0 } },
  ];
  // un'unica raccolta di piani (generati con i tre pesi), poi ogni versione sceglie il migliore secondo i suoi pesi
  const pool = [];
  for (let s = 1; s <= tries; s++) V.forEach((v, i) => { if (!pool.length || !(resta() < tempo * 0.6)) pool.push(generateDept({ ...opts, weights: v.weights, seed: s * 7919 + (opts.seedBase || 0) + i * 101 })); });
  // il piano scelto, rifinito con i pesi della versione: si tiene solo se è davvero migliore, non lascia niente di più scoperto e non aggiunge sesti
  // giorni di fila. Se non va bene si riprova (quando c'è tempo) facendo pesare meno le comodità, prima di rinunciare a tutti i riposi sistemati
  const rif = refine;
  let mancano = V.length, durata = 0; // versioni ancora da rifinire e tempo dell'ultima rifinitura
  const bad = (x) => x.uncovered + x.exceptions + x.teamIssues + x.flexUsed;
  const tidy = (r, weights) => { if (rif > 0) for (const f of [1, 0.4, 0.15]) {
      if (f < 1 && resta() < durata * (mancano + 0.5)) break;
      const a = resta(), b = r.rifinisci(rif, { ...weights, fair: weights.fair * f, comfort: weights.comfort * f }, Math.max(1, a / Math.max(1, mancano))); durata = a - resta();
      if (b && scoreOf(b.parts, weights) < scoreOf(r.parts, weights) && b.uncovered <= r.uncovered && bad(b) <= bad(r)) return b; }
    return r; };
  const taken = new Set();
  const out = [];
  // prima le versioni "specializzate", poi l'equilibrata: così ognuna ha davvero il suo piano migliore
  [2, 1, 0].forEach((k) => {
    const v = V[k], order = pool.map((r, i) => [scoreOf(r.parts, v.weights), i]).sort((a, b) => a[0] - b[0]);
    const prossimo = () => { const p = (order.find(([, i]) => !taken.has(i)) || order[0])[1]; taken.add(p); return tidy(pool[p], v.weights); };
    let best = prossimo(); mancano--;
    // resta un turno scoperto: se c'è tempo si rifinisce anche il piano che viene dopo e si tiene il migliore dei due
    if (rif > 0 && best.uncovered > 0 && !(resta() < durata * (mancano + 1.5))) { const alt = prossimo(); if (scoreOf(alt.parts, v.weights) < scoreOf(best.parts, v.weights)) best = alt; }
    out[k] = { ...v, result: best };
  });
  return out;
}
// numeri per confrontare le versioni
export function planMetrics(r, ids, shifts, dow, holidays = [], history = {}) {
  const nights = nightCodes(shifts), hol = new Set(holidays), hv = (e, k) => ((history[e] || {})[k] || 0);
  // differenza tra chi ne fa di più e chi di meno, contando anche gli ultimi 12 mesi
  const cnt = (f, k) => ids.map((e) => hv(e, k) + r.seq[e].filter((c, d) => c !== 'R' && f(c, d)).length);
  const spread = (a) => (a.length ? Math.max(...a) - Math.min(...a) : 0);
  return {
    rhythmJumps: ids.reduce((a, e) => a + rhythmCost(r.seq[e], shifts).jumps, 0), rhythmMix: ids.reduce((a, e) => a + rhythmCost(r.seq[e], shifts).mix, 0),
    uncovered: r.uncovered, isolated: r.isolated, shortRests: Object.values(r.shortRests || {}).reduce((a, x) => a + x.length, 0), comfortMisses: r.comfortMisses, exceptions: r.exceptions, changes: r.changes || 0, teamIssues: r.teamIssues || 0, flexUsed: r.flexUsed || 0,
    nightsSpread: spread(cnt((c) => nights.has(c), 'nights')), weekendSpread: spread(cnt((c, d) => dow(d) === 0 || dow(d) === 6, 'weekends')), holidaySpread: spread(cnt((c, d) => hol.has(d), 'holidays')),
  };
}

// Festività nazionali italiane (con Pasqua e Pasquetta)
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return [Math.floor((h + l - 7 * m + 114) / 31), ((h + l - 7 * m + 114) % 31) + 1]; // [mese 1-12, giorno]
}
// patron: Santo Patrono del comune ('MM-GG', dalle Regole), festivo in più
export function italianHolidays(y, patron) {
  const out = { '01-01': 'Capodanno', '01-06': 'Epifania', '04-25': 'Liberazione', '05-01': 'Festa dei lavoratori', '06-02': 'Festa della Repubblica', '08-15': 'Ferragosto', '11-01': 'Ognissanti', '12-08': 'Immacolata', '12-25': 'Natale', '12-26': 'Santo Stefano' };
  const [em, ed] = easter(y); const p = (x) => String(x).padStart(2, '0');
  out[`${p(em)}-${p(ed)}`] = 'Pasqua';
  const t = new Date(Date.UTC(y, em - 1, ed + 1)); out[`${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`] = 'Pasquetta';
  if (typeof patron === 'string' && /^\d\d-\d\d$/.test(patron) && !out[patron]) out[patron] = 'Santo Patrono';
  return out;
}
// indici (0-based) dei festivi in un mese 'YYYY-MM'
export function holidaysOfMonth(month, patron) {
  const [y, m] = month.split('-').map(Number), H = italianHolidays(y, patron), pre = String(m).padStart(2, '0') + '-';
  return Object.keys(H).filter((k) => k.startsWith(pre)).map((k) => Number(k.slice(3)) - 1).sort((a, b) => a - b);
}

// Trova i colleghi che possono coprire il giorno d del richiedente a.
// ctx: { seqs, skillSeqs, skills, memberRules, dow, colleagues, shifts, rules, n, locked(id,d), pre, post, open(d,turno), tocca(id,d,turno) }
// open dice se un turno si può ancora dare in cambio: non quelli passati né quelli di oggi già cominciati
// tocca dice se quel turno entra nelle ore di un permesso approvato della persona: non si propone
export function findOffers(ctx, a, d, exDays = [], exEmps = []) {
  const { seqs, colleagues, shifts, n, locked } = ctx, rules = ctx.rules, rules0 = ctx.rules, HR = hardRules(rules);
  const dow = ctx.dow || (() => -1), MR = (id) => (ctx.memberRules || {})[id] || [];
  const V = (id, sq) => violationsCtx(sq, shifts, HR, ctx.pre?.[id], ctx.post?.[id]) + ruleViolations(sq, MR(id), dow) + comfortViolations(sq, rules0, dow, ctx.pre?.[id]);
  const X = (id, sq) => softFlags(joinCtx(sq, ctx.pre?.[id], ctx.post?.[id]), rules).filter(Boolean).length; // giorni eccezionali
  const S = (id, sq) => seqSoft(sq, MR(id), dow);
  const has = (id, skill) => !skill || ((ctx.skills || {})[id] || []).includes(skill);
  const skillOf = (id, day) => ctx.skillSeqs?.[id]?.[day] ?? null;
  const sa = seqs[a], sh = sa[d];
  if (!sh || sh === 'R') return [];
  const T = targetDays(n, rules), vA = V(a, sa), res = [];
  for (const b of colleagues) {
    if (b === a || exEmps.includes(b)) continue;
    const sb = seqs[b];
    if (!sb || sb[d] !== 'R' || locked(b, d) || !has(b, skillOf(a, d)) || ctx.tocca?.(b, d, sh)) continue;
    const vB = V(b, sb);
    let best = null;
    for (let d2 = 0; d2 < n; d2++) {
      if (d2 === d || exDays.includes(d2) || sa[d2] !== 'R' || sb[d2] === 'R' || (ctx.open && !ctx.open(d2, sb[d2])) || locked(a, d2) || !has(a, skillOf(b, d2)) || ctx.tocca?.(a, d2, sb[d2])) continue;
      const s2 = sb[d2];
      const na = [...sa]; na[d] = 'R'; na[d2] = s2;
      const nb = [...sb]; nb[d] = sh; nb[d2] = 'R';
      if (V(a, na) > vA || V(b, nb) > vB) continue;
      const sc = 1 + Math.abs(d2 - d) * 0.3 + (X(a, na) > X(a, sa) || X(b, nb) > X(b, sb) ? 3 : 0)
        + Math.max(0, (S(a, na) - S(a, sa) + S(b, nb) - S(b, sb)) * 0.2);
      if (!best || sc < best.score) best = { type: 'swap', d2, s2, score: sc };
    }
    const wB = sb.filter((x) => x !== 'R').length;
    if (wB < T) {
      const na = [...sa]; na[d] = 'R';
      const nb = [...sb]; nb[d] = sh;
      if (V(a, na) <= vA && V(b, nb) <= vB) {
        const sc = 2.5 - (T - wB) * 0.5 + (X(b, nb) > X(b, sb) ? 3 : 0) + Math.max(0, (S(b, nb) - S(b, sb)) * 0.2);
        if (!best || sc < best.score) best = { type: 'cover', score: sc };
      }
    }
    if (best) res.push({ to: b, ...best });
  }
  return res.sort((x, y) => x.score - y.score);
}

// Tutti gli scambi diretti possibili per il giorno d di a: con chi e in cambio di quale giorno
export function swapOptions(ctx, a, d) {
  const { seqs, colleagues, n, locked } = ctx, out = [];
  const sa = seqs[a]; if (!sa || sa[d] === 'R') return out;
  for (const b of colleagues) {
    if (b === a || !seqs[b] || seqs[b][d] !== 'R') continue;
    for (let d2 = 0; d2 < n; d2++) {
      if (d2 === d || sa[d2] !== 'R' || seqs[b][d2] === 'R') continue;
      const o = { from: a, to: b, d, shift: sa[d], type: 'swap', d2, s2: seqs[b][d2] };
      if (offerValid(ctx, o)) out.push({ to: b, d2, s2: o.s2 });
    }
  }
  return out;
}

// Verifica che uno scambio sia ancora applicabile sui turni attuali.
export function offerValid(ctx, o) {
  const { seqs, shifts, locked } = ctx, rules0 = ctx.rules, HR = hardRules(ctx.rules);
  const dow = ctx.dow || (() => -1), MR = (id) => (ctx.memberRules || {})[id] || [];
  const V = (id, sq) => violationsCtx(sq, shifts, HR, ctx.pre?.[id], ctx.post?.[id]) + ruleViolations(sq, MR(id), dow) + comfortViolations(sq, rules0, dow, ctx.pre?.[id]);
  const has = (id, skill) => !skill || ((ctx.skills || {})[id] || []).includes(skill);
  const sa = seqs[o.from], sb = seqs[o.to];
  if (!sa || !sb) return false;
  if (sa[o.d] !== o.shift || sb[o.d] !== 'R' || locked(o.to, o.d) || ctx.tocca?.(o.to, o.d, o.shift)) return false;
  if (o.type === 'swap' && ctx.open && !ctx.open(o.d2, o.s2)) return false;
  if (!has(o.to, ctx.skillSeqs?.[o.from]?.[o.d] ?? null)) return false;
  const na = [...sa], nb = [...sb];
  na[o.d] = 'R'; nb[o.d] = o.shift;
  if (o.type === 'swap') {
    if (sa[o.d2] !== 'R' || sb[o.d2] !== o.s2 || locked(o.from, o.d2) || ctx.tocca?.(o.from, o.d2, o.s2)) return false;
    if (!has(o.from, ctx.skillSeqs?.[o.to]?.[o.d2] ?? null)) return false;
    na[o.d2] = o.s2; nb[o.d2] = 'R';
  }
  return V(o.from, na) <= V(o.from, sa) && V(o.to, nb) <= V(o.to, sb);
}

// ore nette di un turno (minuti): orario del turno o orario personalizzato della cella, meno la pausa
export function netMinutes(s, a) {
  const m = (x) => +String(x).slice(0, 2) * 60 + +String(x).slice(3, 5);
  const one = (x, y) => { let d = m(y) - m(x); if (d <= 0) d += 1440; return d; };
  // con un permesso a metà turno l'orario della cella ha due pezzi
  if (a && a.custom_start && a.custom_end) return Math.max(0, one(a.custom_start, a.custom_end) + (a.custom_start2 && a.custom_end2 ? one(a.custom_start2, a.custom_end2) : 0) - (a.custom_break != null ? Number(a.custom_break) : Number(s?.break_min) || 0));
  if (!s) return 0;
  return Math.max(0, one(s.start_time, s.end_time) + (s.start2 && s.end2 ? one(s.start2, s.end2) : 0) - (Number(s.break_min) || 0));
}

// Abitudini sulle richieste (solo numeri). La malattia resta un conteggio: non diventa mai un segnale.
// I giorni di malattia si contano dalle date (le assenze segnalate al momento hanno days = 0).
export const leaveDays = (l) => Number(l.days) > 0 ? Number(l.days) : (l.date_from && l.date_to ? Math.max(1, Math.round((Date.parse(l.date_to) - Date.parse(l.date_from)) / 864e5) + 1) : 0);
export function habitsRows({ members = [], reqs = [], rds = [], offs = [], lvs = [], av = [], pubs = [], only = null }) {
  const pubAt = new Map(pubs.map((x) => [x.department_id + '|' + String(x.month).slice(0, 7), x.published_at]));
  const r1 = (x) => Math.round(x * 10) / 10;
  return members.filter((m) => m.department_id && (!only || m.id === only)).map((m) => {
    const R = reqs.filter((r) => r.member_id === m.id && r.kind !== 'malattia');
    const afterPub = R.filter((r) => { const pa = pubAt.get(m.department_id + '|' + String(r.date_from).slice(0, 7)); return pa && Date.parse(r.created_at) > Date.parse(pa); }).length;
    const myDays = rds.filter((d) => d.member_id === m.id), okDays = myDays.filter((d) => d.status === 'approved').length;
    const got = offs.filter((o) => o.to_member === m.id && o.status !== 'invalid' && o.status !== 'pending');
    const acc = got.filter((o) => o.status === 'accepted').length, dec = got.filter((o) => o.status === 'declined').length, noAns = got.length - acc - dec;
    const L = lvs.filter((l) => l.member_id === m.id);
    const sick = L.filter((l) => l.kind === 'malattia' && l.status === 'approved');
    const A = av.filter((a) => a.member_id === m.id);
    const flags = [];
    if (afterPub >= 3) flags.push('cambia spesso dopo la pubblicazione');
    if (got.length >= 4 && acc === 0) flags.push('non accetta mai le richieste dei colleghi');
    else if (got.length >= 5 && acc / got.length < 0.2) flags.push('accetta raramente le richieste dei colleghi');
    if (R.length >= 4 && acc === 0 && got.length >= 2) flags.push('chiede ma non ricambia');
    if (noAns >= 5 && noAns / Math.max(1, got.length) > 0.6) flags.push('spesso non risponde');
    return { id: m.id, name: m.name, department_id: m.department_id,
      requests: R.length, afterPub, granted: okDays, refusedForMe: myDays.filter((d) => d.status === 'rejected' || d.status === 'failed').length,
      asked: got.length, accepted: acc, declined: dec, noAnswer: noAns, helpRate: got.length ? Math.round((acc / got.length) * 100) : null,
      ferie: L.filter((l) => l.kind === 'ferie').length, ferieDays: r1(L.filter((l) => l.kind === 'ferie' && l.status === 'approved').reduce((t, l) => t + leaveDays(l), 0)),
      permessoHours: r1(L.filter((l) => l.kind === 'permesso' && l.status === 'approved').reduce((t, l) => t + (l.hours != null ? Number(l.hours) : Number(l.days || 0) * 8), 0)),
      sickEpisodes: sick.length, sickDays: r1(sick.reduce((t, l) => t + leaveDays(l), 0)),
      no: A.filter((a) => a.kind === 'no').length, part: A.filter((a) => a.kind === 'part').length, late: A.filter((a) => a.late).length,
      shortenYes: A.filter((a) => a.ask_answer === 'yes').length, shortenNo: A.filter((a) => a.ask_answer === 'no').length, flags };
  });
}

// Stato di una voce del Direttore: todo (da fare), doing (in corso), done (fatto), info (solo da leggere).
// Se un agente o il titolare lo ha deciso (status) vale quello; altrimenti si capisce dai fatti.
export const verNum = (v) => { const m = String(v || '').match(/(\d+)/); return m ? Number(m[1]) : 0; };
export function reportState(r, { bug = null, version = '', collaudoGreenAt = null, now = Date.now() } = {}) {
  const H = 3600e3, age = now - Date.parse(r.created_at);
  if (r.status) return { state: r.status, note: r.status_note || '', auto: false };
  if (r.kind === 'decision') return r.answered_at ? { state: 'done', note: `Hai risposto: ${r.answer}`, auto: true } : { state: 'todo', note: 'Serve la tua risposta', auto: true };
  const isCollaudo = /collaudo/i.test(r.title || '') || (bug && bug.page === 'collaudo');
  const problem = r.kind === 'alarm' || !!bug || /errore|segnalazione|collaudo|fallisc/i.test(r.title || '');
  if (!problem) return { state: 'info', note: '', auto: true };
  if (isCollaudo && collaudoGreenAt && Date.parse(collaudoGreenAt) > Date.parse(r.created_at)) return { state: 'done', note: 'Il collaudo è tornato verde', auto: true };
  if (bug) {
    if (bug.status === 'fixed') return { state: 'done', note: bug.dev_note || 'Segnato come risolto', auto: true };
    const last = Date.parse(bug.last_at || bug.created_at);
    if (now - last > 72 * H && verNum(version) > verNum(bug.app_version)) return { state: 'done', note: `Non si è più ripetuto dopo la ${bug.app_version || 'versione di allora'} (ora ${version})`, auto: true };
    if (bug.status === 'seen') return { state: 'doing', note: 'Gli agenti lo hanno preso in carico', auto: true };
    return { state: 'todo', note: (bug.count || 1) > 1 ? `Si è ripetuto ${bug.count} volte` : 'Ancora da guardare', auto: true };
  }
  if (isCollaudo) return { state: 'doing', note: 'Il collaudo non è ancora tornato verde', auto: true };
  if (age > 7 * 24 * H) return { state: 'done', note: 'Nessun nuovo segnale da 7 giorni', auto: true };
  return { state: 'todo', note: 'Ancora da guardare', auto: true };
}
// trova l'errore a cui si riferisce un avviso vecchio (senza collegamento), dal testo del messaggio
export function matchBug(r, bugs = []) {
  if (r.bug_id) return bugs.find((b) => b.id === r.bug_id) || null;
  const msg = String(r.body || '').replace(/^Pagina [^:]*:\s*/, '').replace(/\s*\(\d+ volte\).*$/, '').trim().slice(0, 60);
  if (msg.length < 12) return null;
  return bugs.filter((b) => String(b.text || '').includes(msg)).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0] || null;
}

// Segnalazioni (bug_reports): chiude da sola quelle dei robot già risolte. Quelle scritte dalle persone le chiude solo un umano.
// Ritorna { status, note } se va chiusa, altrimenti null.
export function bugAutoFix(b, { version = '', collaudoGreenAt = null, now = Date.now() } = {}) {
  if (b.status === 'fixed' || b.kind === 'user') return null;
  const last = Date.parse(b.last_at || b.created_at), H = 3600e3;
  if (b.page === 'collaudo') return collaudoGreenAt && Date.parse(collaudoGreenAt) > last ? { status: 'fixed', note: b.dev_note || 'Collaudo di nuovo verde' } : null;
  if (now - last > 72 * H && verNum(version) > verNum(b.app_version)) return { status: 'fixed', note: b.dev_note || `Non si è più ripetuto dopo la ${b.app_version || 'versione di allora'}` };
  if (b.dev_note && b.status === 'seen' && now - last > 24 * H) return { status: 'fixed', note: b.dev_note };
  return null;
}

// Controllo prima del calcolo: giorni in cui le persone disponibili non bastano, turni che nessuno può fare,
// picchi che nessun turno copre e monte giorni del mese contro il fabbisogno. Non genera niente: avvisa.
export function precheck({ shifts, memberIds, n, needs = [], memberRules = {}, dow = () => -1, dayAdjust = () => [], fixed = {}, peaks = [], dayPeaks = () => [], holidays = [], rules = {}, targetAdj = {}, caps = {}, from = 0 }) {
  const hol = new Set(holidays), days = [], T0 = targetDays(n, rules);
  const canDo = (e, code, d) => {
    const f = fixed[e] && fixed[e][d]; if (f) return f.code === code;
    const mr = memberRules[e] || [];
    if (mr.some((r) => r.kind === 'unavailable_weekday' && r.weekday === dow(d) && !(r.except || []).includes(d))) return false;
    const dc = mr.find((r) => r.kind === 'day_codes' && r.day === d); if (dc && !dc.codes.includes(code)) return false;
    const only = mr.find((r) => r.kind === 'only_shifts'); if (only && !(only.shift_codes || []).includes(code)) return false;
    if (shifts.some((s) => s.code === code && s.start2 && s.end2) && mr.some((r) => r.kind === 'no_split')) return false;
    return true;
  };
  let needTot = 0;
  for (let d = from; d < n; d++) {
    const spc = hol.has(d) ? 7 : hol.has(d + 1) ? 8 : null;
    const sl = applyAdjust(peakAdjust(shifts, slotsFor(shifts, needs, dow(d), spc), peaks.concat(dayPeaks(d)), dow(d), spc), dayAdjust(d));
    const need = sl.reduce((a, x) => a + x.need, 0); needTot += need; if (!need) continue;
    const avail = memberIds.filter((e) => shifts.some((s) => canDo(e, s.code, d))).length;
    const codes = [...new Set(sl.map((x) => x.code))].map((c) => ({ code: c, need: sl.filter((x) => x.code === c).reduce((a, x) => a + x.need, 0), can: memberIds.filter((e) => canDo(e, c, d)).length })).filter((x) => x.can < x.need);
    if (avail < need || codes.length) days.push({ d, need, avail, codes });
  }
  const monte = memberIds.reduce((a, e) => a + (caps[e] != null ? caps[e] : Math.max(0, T0 - (targetAdj[e] || 0))), 0) * (n - from) / n;
  const peaksOff = peaks.filter((p) => !shifts.some((s) => shiftCovers(s, p.time_from, p.time_to)));
  return { days, peaksOff, need: needTot, monte: Math.round(monte) };
}

// Personale in base al lavoro del giorno (arrivi, partenze, camere da pulire).
// Fasce di punta: se non le scrive l'hotel le calcoliamo noi da check-out, check-in e orario della colazione:
// gli ospiti prima fanno colazione e poi lasciano la camera, quindi le partenze si concentrano tra la fine
// del picco della colazione e l'ora del check-out; gli arrivi nelle ore dopo il check-in.
const fm = (x) => +String(x).slice(0, 2) * 60 + +String(x).slice(3, 5), fh = (m) => { m = ((Math.round(m / 15) * 15) % 1440 + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const FLOW_DEF = { kind: 'front', checkout: '11:00', checkin: '15:00', bkFrom: '07:00', bkTo: '10:30', perOut: 35, perIn: 25, hkFrom: '09:00', hkTo: '13:00', perRoom: 14, stay: 0.5, partShifts: false };
export function flowWindows(f0) {
  const f = { ...FLOW_DEF, ...(f0 || {}) }, co = fm(f.checkout), ci = fm(f.checkin), b0 = fm(f.bkFrom), b1 = fm(f.bkTo);
  const autoOut = { from: fh(Math.max(b0 + 90, co - 180, b0)), to: fh(Math.max(co, b0 + 120)) };
  const autoIn = { from: fh(ci), to: fh(ci + 240) };
  const out = f.outFrom && f.outTo ? { from: f.outFrom, to: f.outTo, auto: false } : { ...autoOut, auto: true };
  const inn = f.inFrom && f.inTo ? { from: f.inFrom, to: f.inTo, auto: false } : { ...autoIn, auto: true };
  const why = {
    out: `Colazione ${f.bkFrom}–${f.bkTo}: nella prima ora e mezza quasi nessuno lascia la camera; le partenze si concentrano poi fino al check-out delle ${f.checkout}.`,
    in: `Gli arrivi si concentrano nelle 4 ore dopo il check-in delle ${f.checkin}.`,
  };
  return { out, in: inn, hk: { from: f.hkFrom, to: f.hkTo }, why, f };
}
// fasce di punta del giorno con le persone che servono (si sommano ai picchi fissi del reparto)
export function flowPeaks(f0, o) {
  if (!f0 || !f0.on || !o) return [];
  const W = flowWindows(f0), f = W.f, out = [];
  if (f.kind === 'hk') {
    const stay = Math.max(0, (+o.rooms || 0) - (+o.arrivals || 0)), load = (+o.departures || 0) + f.stay * stay;
    if (load > 0) out.push({ time_from: W.hk.from, time_to: W.hk.to, min_people: Math.max(1, Math.ceil(load / Math.max(1, f.perRoom))), why: 'camere' });
    return out;
  }
  if (+o.departures > 0) out.push({ time_from: W.out.from, time_to: W.out.to, min_people: Math.max(1, Math.ceil(+o.departures / Math.max(1, f.perOut))), why: 'partenze' });
  if (+o.arrivals > 0) out.push({ time_from: W.in.from, time_to: W.in.to, min_people: Math.max(1, Math.ceil(+o.arrivals / Math.max(1, f.perIn))), why: 'arrivi' });
  return out;
}
