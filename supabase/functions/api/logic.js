// Logica pura dei turni: nessun accesso al database, testabile da sola.
// seq = array di codici turno per giorno del mese ('R' = riposo).

export const toMin = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };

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

// Genera i turni di un reparto per un mese. Ritorna { seq, skillSeq, score, uncovered, exceptions, isolated }
// fixed: { id: { giorno: {code, skill} } } celle che non si toccano (bloccate, già passate, altre persone)
// history: { id: {nights, weekends, holidays} } lavorati negli ultimi 12 mesi → equità nel tempo
// holidays: giorni festivi del mese; current: turni attuali (per "meno cambi"); weights: {fair, comfort, stable}
export function generateDept({ shifts, memberIds, n, rules, seed, pre = {}, skills = {}, needs = [], memberRules = {}, dow = () => -1, dayAdjust = () => [], fixed = {}, history = {}, holidays = [], current = null, weights = {}, targetAdj = {}, team = {}, prefs = {}, caps = {}, lastResort = {}, hoursT = {}, peaks = [], dayPeaks = () => [] }) {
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
    DN[md] = slots.reduce((o, x) => ((o[x.code] = (o[x.code] || 0) + x.need), o), {});
    // celle fisse: occupano il loro posto e tolgono la persona dai candidati
    for (const e of emps) {
      const f = fx(e, md); if (!f) continue;
      used.add(e); if (f.code === 'R') continue;
      seq[e][d] = f.code; sk[e][md] = f.skill || null; w[e]++; hw[e] += hrOf(f.code); fixD[e]--; fixH[e] -= hrOf(f.code); cnt[e][f.code] = (cnt[e][f.code] || 0) + 1; if (md in weekIdx) wkw[e].add(weekIdx[md]);
      const sl = slots.find((x) => x.need > 0 && x.code === f.code && (x.skill || null) === (f.skill || null)) || slots.find((x) => x.need > 0 && x.code === f.code && (!x.skill || !f.skill));
      if (sl) sl.need--;
    }
    for (const sl of slots) {
      const avg = emps.reduce((a, x) => a + cnt[x][sl.code], 0) / (emps.length || 1);
      for (let k = 0; k < sl.need; k++) {
        let best = null, bs = Infinity, bestTi = -1;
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
            if (hasH(e)) { const hs = emps.filter(hasH), tw = hs.reduce((a, x) => a + w[x], 0), ml = tw ? hs.reduce((a, x) => a + hw[x], 0) / tw : hrOf(sl.code); s += ((hw[e] - w[e] * ml) * (hrOf(sl.code) - ml)) / 16; } // a parità di giorni, chi ha fatto turni corti prende quelli lunghi
            if (prev === sl.code) s -= nights.has(sl.code) ? 9 : 4; // serie di notti più lunghe = meno riposi sprecati
            else if (nights.has(sl.code)) s += (cnt[e][sl.code] - avg) * 3 * wf; // una nuova serie di notti va a chi ne ha fatte meno
            if (RHM !== 'off') {
              if (prev !== 'R' && prev !== sl.code) s += 5 * wc * RW(e) * RK; // meglio serie dello stesso turno che un turno diverso ogni giorno
              // nel mese: chi fa tante notti riceve pomeriggi, non mattine (sbalzo troppo forte)
              const nOf = (x) => [...nights].reduce((a, c) => a + (cnt[x][c] || 0), 0), nN = nOf(e), nAvg = emps.reduce((a, x) => a + nOf(x), 0) / (emps.length || 1);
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
            seq[A][d] = 'R'; w[A]--; hw[A] -= hrOf(c); cnt[A][c]--; const s0 = sk[A][md]; sk[A][md] = null;
            put(B, d, c); sk[B][md] = s0; moved = true; break;
          }
        }
      }
      if (!moved) break;
    }
  }
  let exc = 0, soft = 0, iso = 0, comfort = 0, cWe = 0, cBl = 0;
  emps.forEach((e) => {
    exc += softFlags(seq[e], rules).slice(P).filter(Boolean).length;
    const tail = seq[e].slice(0, P);
    seq[e] = seq[e].slice(P);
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
  const parts = { unc, exc, soft, iso, comfort, cWe, cBl, changes, fair, fairWE, fairN, fairO, base, team: teamIssues, pw: priorityWeights(rules), fx: F, flexUsed, rhy };
  return { seq, skillSeq: sk, score: scoreOf(parts, weights), parts, uncovered: unc, exceptions: exc, isolated: iso, comfortMisses: comfort, changes, teamIssues, flexUsed, over };
}
export function scoreOf(p, weights = {}) {
  const wf = weights.fair ?? 1, wc = weights.comfort ?? 1, ws = weights.stable ?? 0;
  const pw = p.pw, fx = p.fx || {}, fk = (k) => (fx[k] ?? 100) / 100;
  const flexCost = (p.flexUsed || 0) * 30 * Math.max(fk('minRest'), fk('maxConsec'), fk('restAfterNight'));
  if (p.fx) p = { ...p, cWe: (p.cWe || 0) * fk('weekend'), cBl: (p.cBl || 0) * fk('block'), iso: p.iso * fk('isolated'), comfort: (p.cWe || 0) * fk('weekend') + (p.cBl || 0) * fk('block'), base: p.base + flexCost };
  if (pw && p.fairWE != null) {
    // con la scala scelta: ogni problema costa in base al posto che occupa
    return p.unc * 1000 + (p.team || 0) * 120 + p.soft + p.changes * 3 * ws + p.base
      + (p.exc * pw.sixth + p.iso * pw.isolated + (p.cWe || 0) * pw.weekend + (p.cBl || 0) * pw.block + (p.rhy || 0) * 4) * wc
      + (p.fairN * pw.nights + p.fairWE * pw.wefair + p.fairO) * wf;
  }
  return p.unc * 1000 + (p.team || 0) * 120 + p.exc * 40 + p.soft + (p.iso * 25 + p.comfort * 60 + (p.rhy || 0) * 4) * wc + p.changes * 3 * ws + p.fair * wf + p.base;
}

export function bestSchedule(opts, tries = 60) {
  let best = null;
  for (let s = 1; s <= tries; s++) {
    const r = generateDept({ ...opts, seed: s * 7919 + (opts.seedBase || 0) });
    if (!best || r.score < best.score) best = r;
  }
  return best;
}

// Tre versioni del piano con pesi diversi: la direzione sceglie quella che preferisce
export function planVariants(opts, tries = 40) {
  const hasCur = !!opts.current && Object.values(opts.current).some((s) => s.some((c) => c !== 'R'));
  const V = [
    { key: 'bal', label: 'Equilibrato', hint: 'Il miglior compromesso tra equità e comodità', weights: { fair: 1, comfort: 1, stable: hasCur ? 0.3 : 0 } },
    { key: 'comfort', label: 'Più comodo', hint: 'Serie lunghe e riposi di fila, anche a costo di un po\' di equità', weights: { fair: 0.5, comfort: 2.5, stable: 0 } },
    hasCur ? { key: 'stable', label: 'Meno cambi', hint: 'Cambia il meno possibile rispetto ai turni attuali', weights: { fair: 0.7, comfort: 0.8, stable: 4 } }
      : { key: 'fair', label: 'Più equo', hint: 'Notti, weekend e festivi divisi nel modo più uniforme', weights: { fair: 3, comfort: 0.7, stable: 0 } },
  ];
  // un'unica raccolta di piani (generati con i tre pesi), poi ogni versione sceglie il migliore secondo i suoi pesi
  const pool = [];
  V.forEach((v, i) => { for (let s = 1; s <= tries; s++) pool.push(generateDept({ ...opts, weights: v.weights, seed: s * 7919 + (opts.seedBase || 0) + i * 101 })); });
  const taken = new Set();
  const out = [];
  // prima le versioni "specializzate", poi l'equilibrata: così ognuna ha davvero il suo piano migliore
  [2, 1, 0].forEach((k) => {
    const v = V[k], order = pool.map((r, i) => [scoreOf(r.parts, v.weights), i]).sort((a, b) => a[0] - b[0]);
    const pick = (order.find(([, i]) => !taken.has(i)) || order[0])[1]; taken.add(pick);
    out[k] = { ...v, result: pool[pick] };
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
    uncovered: r.uncovered, isolated: r.isolated, comfortMisses: r.comfortMisses, exceptions: r.exceptions, changes: r.changes || 0, teamIssues: r.teamIssues || 0, flexUsed: r.flexUsed || 0,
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
// ctx: { seqs, skillSeqs, skills, memberRules, dow, colleagues, shifts, rules, n, locked(id,d), pre, post }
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
    if (!sb || sb[d] !== 'R' || locked(b, d) || !has(b, skillOf(a, d))) continue;
    const vB = V(b, sb);
    let best = null;
    for (let d2 = 0; d2 < n; d2++) {
      if (d2 === d || exDays.includes(d2) || sa[d2] !== 'R' || sb[d2] === 'R' || locked(a, d2) || !has(a, skillOf(b, d2))) continue;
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
  if (sa[o.d] !== o.shift || sb[o.d] !== 'R' || locked(o.to, o.d)) return false;
  if (!has(o.to, ctx.skillSeqs?.[o.from]?.[o.d] ?? null)) return false;
  const na = [...sa], nb = [...sb];
  na[o.d] = 'R'; nb[o.d] = o.shift;
  if (o.type === 'swap') {
    if (sa[o.d2] !== 'R' || sb[o.d2] !== o.s2 || locked(o.from, o.d2)) return false;
    if (!has(o.from, ctx.skillSeqs?.[o.to]?.[o.d2] ?? null)) return false;
    na[o.d2] = o.s2; nb[o.d2] = 'R';
  }
  return V(o.from, na) <= V(o.from, sa) && V(o.to, nb) <= V(o.to, sb);
}

// ore nette di un turno (minuti): orario del turno o orario personalizzato della cella, meno la pausa
export function netMinutes(s, a) {
  const m = (x) => +String(x).slice(0, 2) * 60 + +String(x).slice(3, 5);
  const one = (x, y) => { let d = m(y) - m(x); if (d <= 0) d += 1440; return d; };
  if (a && a.custom_start && a.custom_end) return Math.max(0, one(a.custom_start, a.custom_end) - (a.custom_break != null ? Number(a.custom_break) : Number(s?.break_min) || 0));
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
