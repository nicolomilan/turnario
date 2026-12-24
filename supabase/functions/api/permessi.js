// Permessi di poche ore (una visita alle 11, un figlio da prendere alle 16): come cambia il turno e quante ore si scalano.
// Modulo puro, senza database: lo usano main.ts (server) e i test in Node (tests/ui/t94.mjs).
// Regole decise dal titolare il 24/12/2026: un permesso di poche ore non è mai un giorno intero. Se c'è un altro turno che non tocca
// quelle ore si dà quello, se no il turno si accorcia. Quando il permesso cade a metà turno è il capo reparto a dire se la persona
// rientra. Se invece dà il giorno libero non si scala nessuna ora.
import { netMinutes } from './logic.js';

// orari di una casella diversi da quelli del turno: colonne di assignments, tutte vuote = orario del turno. custom_ref dice di chi è
// quell'orario: l'id del permesso che l'ha accorciato, oppure un numero a caso se l'ha scritto una persona. Le caselle le leggono anche
// i colleghi: così nessuno di loro può distinguere un permesso da un orario cambiato a mano
export const SENZA_ORARI = { custom_start: null, custom_end: null, custom_start2: null, custom_end2: null, custom_break: null, custom_ref: null };
export const orarioAMano = (da, a, pausa) => ({ ...SENZA_ORARI, custom_start: da, custom_end: a, custom_break: pausa ?? null, custom_ref: crypto.randomUUID() });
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

// minuti che una lista di pezzi ha in comune con [da, a]
const comuni = (l, da, a) => somma(l.map(([s, e]) => Math.max(0, Math.min(e, a) - Math.max(s, da))));
const inFila = (coppie, da = 0) => {
  const out = []; let dopo = da;
  for (const [a, z] of coppie) {
    if (!a || !z) continue;
    let s = min(a); while (s < dopo) s += 1440;
    dopo = s + durata(a, z); out.push([s, dopo]);
  }
  return out;
};
// pezzi di lavoro di una casella, in minuti dalla mezzanotte del suo giorno (un turno di notte finisce oltre 1440)
export function pezzi(shift, orari) {
  const suoi = inFila([[shift.start_time, shift.end_time], [shift.start2, shift.end2]]);
  if (!orari || !orari.custom_start || !orari.custom_end) return suoi;
  const coppie = [[orari.custom_start, orari.custom_end], [orari.custom_start2, orari.custom_end2]], [[s, e]] = inFila(coppie);
  // una notte accorciata può cominciare dopo mezzanotte (01:30–07:30 di una 23:00–07:30): quelle ore sono del giorno dopo
  return suoi.length && s < suoi[0][0] && comuni(suoi, s + 1440, e + 1440) * 2 >= e - s ? inFila(coppie, 1440) : inFila(coppie);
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
    const tolti = comuni(parti, da, a);
    if (!tolti) continue;
    const taglia = (l) => [l.map(([s, e]) => [s, Math.min(e, da)]).filter(([s, e]) => e > s), l.map(([s, e]) => [Math.max(s, a), e]).filter(([s, e]) => e > s)];
    const [prima, dopo] = taglia(parti), [p0, d0] = taglia(intero);
    mezzo[p.id] = p0.length > 0 && d0.length > 0;
    parti = prima.concat(prima.length && dopo.length && p.back === false ? [] : dopo);
    minuti[p.id] = tolti;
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
// caselle = { giorno: riga di assignments, oppure { code, prestito: turno } se lavora in un altro reparto }; turno(code) = il suo turno;
// permessi = righe di leaves a ore, approvate o con una memoria; fatto(mese) = il suo reparto ha già i turni di quel mese;
// rifatto(giorno) = giorno appena ricalcolato: se lì il permesso aveva tolto un turno, ora è un riposo come gli altri.
// Memoria (leaves.cut), un giorno per volta: { b: orari di prima ({} = quelli del turno), h: minuti scalati }, oppure { c: codice, v: 1, h } se il turno è
// sparito, { h } se la casella non si tocca (corso, prestito). Una casella con il nome di un permesso (custom_ref) riparte dagli orari
// di prima scritti nella sua memoria; ogni altra li ha decisi qualcuno e si riparte da quelli. La memoria di un permesso annullato
// resta: se due richieste si incrociano serve ancora. Rifare il conto non cambia niente (diverso = c'è da riscrivere).
const ordine = (p) => p.date_from + p.time_from + p.id;
export function sistema({ caselle, turno, permessi, fatto, da, a, rifatto = () => false }) {
  const vivi = permessi.filter((p) => p.status === 'approved').sort((x, y) => (ordine(x) < ordine(y) ? -1 : 1)), cambi = [], cut = {};
  for (const p of vivi) cut[p.id] = Object.fromEntries(Object.entries(p.cut || {}).filter(([g]) => g < da || g > a));
  for (let g = da; g <= a; g = piuGiorni(g, 1)) {
    const x = caselle[g], vicini = vivi.filter((p) => Math.abs(giorniTra(g, p.date_from)) <= 1);
    if (!x) { // il turno che il permesso ha tolto del tutto: le ore restano scalate
      for (const p of vicini) { const m = (p.cut || {})[g]; if (m && m.v && !rifatto(g)) cut[p.id][g] = m; }
      continue;
    }
    const s = x.prestito || turno(x.code), fermo = x.prestito || s?.is_course; // un corso o un prestito non si accorciano: si scalano le ore in comune
    if (!s) { for (const p of vicini) if (p.date_from === g) cut[p.id][g] = { h: durata(p.time_from, p.time_to) }; continue; }
    const letti = orariDi(x), suo = letti.custom_ref && permessi.find((p) => p.id === letti.custom_ref), prima = suo?.cut?.[g]?.b, base = prima ? orariDi(prima) : letti;
    const e = effetto(s, base, g, vicini), chi = Object.entries(e.minuti);
    for (const [id, h] of chi) cut[id][g] = fermo ? { h } : e.vuoto ? { c: x.code, v: 1, h } : { b: base.custom_start ? base : {}, h };
    if (fermo) continue;
    const orari = e.tocca ? { ...e.orari, custom_ref: chi[0][0] } : base;
    if (e.vuoto) cambi.push({ day: g, code: x.code, riposo: true, letti });
    else if (!stessi(orari, letti)) cambi.push({ day: g, code: x.code, orari, letti }); // si scrive solo se la casella è ancora come letta
  }
  return { cambi, permessi: vivi.map((p) => {
    const k = Object.values(cut[p.id]), nuova = k.length ? cut[p.id] : null;
    const min = k.length ? somma(k.map((x) => x.h)) : p.mode === 'off' || fatto(p.date_from.slice(0, 7)) ? 0 : durata(p.time_from, p.time_to);
    const hours = Math.round((min / 60) * 100) / 100;
    return { id: p.id, hours, cut: nuova, diverso: Number(p.hours) !== Number(hours) || !uguali(p.cut ?? null, nuova) };
  }) };
}
// il database rimette in ordine le chiavi della memoria: il confronto non deve guardarlo
const uguali = (x, y) => x === y || (!!x && !!y && typeof x === 'object' && typeof y === 'object' && Object.keys(x).length === Object.keys(y).length && Object.keys(x).every((k) => uguali(x[k], y[k])));

// ore di permesso giorno per giorno: quelle tolte a una notte sono della notte, anche se il permesso è del mattino dopo
export const oreDi = (l) => (l.cut ? Object.fromEntries(Object.entries(l.cut).map(([g, x]) => [g, x.h / 60])) : Number(l.hours) ? { [l.date_from]: Number(l.hours) } : {});

// Per il calcolo dei turni: giorno per giorno, i turni che un permesso approvato vieta e quelli che accorcia (con le ore perse).
// Con "giorno libero" la persona riposa quel giorno e i turni dei giorni vicini che toccano quelle ore non si danno.
// orari(code) = l'orario personale che quella persona fa con quel turno, se ne ha uno
export function vincoli(shifts, permesso, orari = () => null) {
  const out = [], turni = shifts.filter((s) => !s.is_course), libero = permesso.mode === 'off';
  for (const k of [-1, 0, 1]) {
    const day = piuGiorni(permesso.date_from, k), vietati = [], accorciati = [];
    for (const s of turni) {
      const x = effetto(s, orari(s.code), day, [permesso]);
      if (!x.tocca) continue;
      if (libero || x.resta < RESTO_MIN) vietati.push(s.code); else accorciati.push({ code: s.code, ore: x.minuti[permesso.id] / 60 });
    }
    if (vietati.length || accorciati.length || (libero && !k)) out.push({ day, riposo: libero && !k, vietati, accorciati });
  }
  return out;
}
