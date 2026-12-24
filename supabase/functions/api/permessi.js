// Permessi di poche ore (una visita alle 11, un figlio da prendere alle 16): come cambia il turno e quante ore si scalano.
// Modulo puro, senza database: lo usano main.ts (server) e i test in Node (tests/ui/t94.mjs).
// Regole decise dal titolare il 24/12/2026: un permesso di poche ore non è mai un giorno intero. Se c'è un altro turno che non tocca
// quelle ore si dà quello, se no il turno si accorcia. Quando il permesso cade a metà turno è il capo reparto a dire se la persona
// rientra. Se invece dà il giorno libero non si scala nessuna ora.
import { netMinutes } from './logic.js';

// orari di una casella diversi da quelli del turno: cinque colonne di assignments, tutte vuote = orario del turno
export const SENZA_ORARI = { custom_start: null, custom_end: null, custom_start2: null, custom_end2: null, custom_break: null };
const CAMPI = Object.keys(SENZA_ORARI);
export const orariDi = (a) => (a && a.custom_start && a.custom_end ? Object.fromEntries(CAMPI.map((k) => [k, a[k] ?? null])) : { ...SENZA_ORARI });
const stessi = (x, y) => CAMPI.every((k) => (x[k] ?? null) === (y[k] ?? null));

const RESTO_MIN = 120; // nel calcolo un turno che resterebbe sotto le due ore non si dà: meglio un altro turno o il riposo
const min = (t) => Number(String(t).slice(0, 2)) * 60 + Number(String(t).slice(3, 5));
const ora = (m) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const somma = (l) => l.reduce((a, b) => a + b, 0);
const piuGiorni = (g, k) => { const t = new Date(g + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
const giorniTra = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// minuti chiesti: se la fine non viene dopo l'inizio, il permesso passa la mezzanotte
export const durata = (da, a) => { const d = min(a) - min(da); return d > 0 ? d : d + 1440; };

// pezzi di lavoro di una casella, in minuti dalla mezzanotte del suo giorno (un turno di notte finisce oltre 1440)
export function pezzi(shift, orari) {
  const su = orari && orari.custom_start && orari.custom_end;
  const coppie = su ? [[orari.custom_start, orari.custom_end], [orari.custom_start2, orari.custom_end2]] : [[shift.start_time, shift.end_time], [shift.start2, shift.end2]];
  const out = []; let dopo = 0;
  for (const [a, z] of coppie) {
    if (!a || !z) continue;
    let s = min(a); while (s < dopo) s += 1440;
    const e = s + durata(a, z);
    out.push([s, e]); dopo = e;
  }
  return out;
}

// "07:00–11:00, 13:00–15:30": l'orario vero di una casella
export const testoOre = (shift, orari) => pezzi(shift, orari).map(([s, e]) => `${ora(s)}–${ora(e)}`).join(', ');

// Cosa resta di un turno con uno o più permessi della stessa persona.
// permessi = [{ id, date_from, time_from, time_to, back }]; giorno = giorno del turno; orari = orari della casella senza permessi.
// Torna: tocca (il permesso cade nel turno), vuoto (non resta niente da lavorare), resta (minuti netti), orari (quelli nuovi),
// minuti { id: da scalare }, mezzo { id: c'è lavoro prima e dopo }.
export function effetto(shift, orari, giorno, permessi) {
  const base = orariDi(orari), pausa = base.custom_break != null ? Number(base.custom_break) : Number(shift.break_min) || 0;
  const intero = pezzi(shift, base), netto = netMinutes(shift, base), minuti = {}, mezzo = {};
  let parti = intero;
  for (const p of permessi) {
    const da = min(p.time_from) + 1440 * giorniTra(giorno, p.date_from), a = da + durata(p.time_from, p.time_to);
    const comuni = somma(parti.map(([s, e]) => Math.max(0, Math.min(e, a) - Math.max(s, da))));
    if (!comuni) continue;
    const taglia = (l) => [l.map(([s, e]) => [s, Math.min(e, da)]).filter(([s, e]) => e > s), l.map(([s, e]) => [Math.max(s, a), e]).filter(([s, e]) => e > s)];
    const [prima, dopo] = taglia(parti), [p0, d0] = taglia(intero);
    mezzo[p.id] = p0.length > 0 && d0.length > 0;
    parti = prima.concat(prima.length && dopo.length && p.back === false ? [] : dopo);
    minuti[p.id] = comuni;
  }
  const id = Object.keys(minuti);
  if (!id.length) return { tocca: false, vuoto: false, resta: netto, orari: base, minuti, mezzo };
  // le caselle tengono due pezzi: con un turno spezzato e un permesso in mezzo si lascia il più corto
  while (parti.length > 2) parti = parti.filter((_, i) => i !== parti.reduce((k, [s, e], j) => (e - s < parti[k][1] - parti[k][0] ? j : k), 0));
  const resta = Math.max(0, somma(parti.map(([s, e]) => e - s)) - pausa);
  // mai più ore di quelle del turno: la pausa non si scala
  let troppi = Math.max(0, somma(id.map((k) => minuti[k])) - netto);
  for (const k of id.reverse()) { const x = Math.min(troppi, minuti[k]); minuti[k] -= x; troppi -= x; }
  const [uno, due] = parti;
  return { tocca: true, vuoto: !resta, resta, minuti, mezzo,
    orari: resta ? { custom_start: ora(uno[0]), custom_end: ora(uno[1]), custom_start2: due ? ora(due[0]) : null, custom_end2: due ? ora(due[1]) : null, custom_break: base.custom_break } : { ...SENZA_ORARI } };
}

// Dopo ogni cambio di turni: caselle da riscrivere, ore da scalare e memoria di com'era prima, per una persona.
// Si rifanno le caselle dei giorni [da..a]; servono tutti i permessi da un giorno prima a un giorno dopo.
// caselle = { giorno: riga di assignments }; turno(code) = il suo turno, o niente se è di un altro reparto (prestito);
// permessi = righe di leaves a ore, approvate o con una memoria; fatto(mese) = la persona ha già i turni di quel mese;
// nuovoDa = primo giorno appena ricalcolato: lì i turni tolti in passato da un permesso non contano più.
// Memoria (leaves.cut), un giorno per volta: { c: codice, b: orari di prima, o: orari messi da noi, h: minuti scalati }, oppure
// { c, v: 1, h } se il turno è sparito, { h } se la casella non si tocca (corso, prestito). Quando gli orari in casella non sono più
// quelli messi da noi li ha cambiati qualcuno: si riparte da quelli. Rifare il conto non cambia niente.
export function sistema({ caselle, turno, permessi, fatto, da, a, nuovoDa = '9999' }) {
  const vivi = permessi.filter((p) => p.status === 'approved'), cambi = [], cut = {};
  for (const p of permessi) cut[p.id] = p.status === 'approved' ? Object.fromEntries(Object.entries(p.cut || {}).filter(([g]) => g < da || g > a)) : {};
  for (let g = da; g <= a; g = piuGiorni(g, 1)) {
    const x = caselle[g], vicini = vivi.filter((p) => Math.abs(giorniTra(g, p.date_from)) <= 1);
    if (!x) { // il turno che il permesso ha tolto del tutto: le ore restano scalate
      for (const p of vicini) { const m = (p.cut || {})[g]; if (m && m.v && g < nuovoDa) cut[p.id][g] = m; }
      continue;
    }
    const s = turno(x.code);
    if (!s) { for (const p of vicini) if (p.date_from === g) cut[p.id][g] = { h: durata(p.time_from, p.time_to) }; continue; }
    const adesso = orariDi(x), m = permessi.map((p) => (p.cut || {})[g]).find((k) => k && k.o);
    const base = m && m.c === x.code && stessi(m.o, adesso) ? m.b : adesso, e = effetto(s, base, g, vicini);
    for (const [id, h] of Object.entries(e.minuti)) cut[id][g] = s.is_course ? { h } : e.vuoto ? { c: x.code, v: 1, h } : { c: x.code, b: base, o: e.orari, h };
    if (s.is_course) continue; // un corso non si accorcia
    if (e.vuoto) cambi.push({ day: g, code: x.code, riposo: true });
    else if (!stessi(e.orari, adesso)) cambi.push({ day: g, code: x.code, orari: e.orari });
  }
  return { cambi, permessi: permessi.map((p) => {
    if (p.status !== 'approved') return { id: p.id, hours: p.hours, cut: null };
    const k = Object.values(cut[p.id]);
    const min = k.length ? somma(k.map((x) => x.h)) : p.mode === 'off' || fatto(p.date_from.slice(0, 7)) ? 0 : durata(p.time_from, p.time_to);
    return { id: p.id, hours: Math.round((min / 60) * 100) / 100, cut: k.length ? cut[p.id] : null };
  }) };
}

// Per il calcolo dei turni: giorno per giorno, i turni che un permesso approvato vieta e quelli che accorcia (con le ore perse).
// Con "giorno libero" la persona riposa quel giorno e i turni dei giorni vicini che toccano quelle ore non si danno.
export function vincoli(shifts, permesso, orari) {
  const out = [], turni = shifts.filter((s) => !s.is_course), libero = permesso.mode === 'off';
  for (const k of [-1, 0, 1]) {
    const day = piuGiorni(permesso.date_from, k), vietati = [], accorciati = [];
    for (const s of turni) {
      const x = effetto(s, orari, day, [permesso]);
      if (!x.tocca) continue;
      if (libero || x.resta < RESTO_MIN) vietati.push(s.code); else accorciati.push({ code: s.code, ore: x.minuti[permesso.id] / 60 });
    }
    if (vietati.length || accorciati.length || (libero && !k)) out.push({ day, riposo: libero && !k, vietati, accorciati });
  }
  return out;
}
