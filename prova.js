// Prova dei turni del sito e della demo: reparti con i loro nomi, calcolo dei turni, giorni scoperti e pause senza un collega
const mm = (x) => +x.slice(0, 2) * 60 + +x.slice(3, 5), dura = (a, b) => { const d = mm(b) - mm(a); return d <= 0 ? d + 1440 : d; };
// pausa: 30 minuti di base, 10 minuti per la notte; nessuna per gli spezzati e per i turni fino a 6 ore (come nell'app)
export const breakOf = (code, start, end, split) => { if (split) return 0; if (start && end) { let d = mm(end) - mm(start); if (d <= 0) d += 1440; if (d <= 360) return 0; } return code === 'N' ? 10 : 30; };
// quante persone servono ogni giorno per turno (fabbisogno base più le eccezioni per giorno della settimana)
export function needOf(shifts, needs, wd) {
  const o = Object.fromEntries(shifts.map((s) => [s.code, s.need]));
  for (const [c, w, n] of needs || []) if (w === wd) o[c] = n;
  return o;
}
// giorno per giorno: quali turni restano senza persone (il centrale, facoltativo, può saltare)
// plus(d): persone in più quel giorno per turno (es. la fiera), { M: 1, P: 1 }
export function gapsOf(seq, ids, shifts, needs, n, dow, plus = () => ({})) {
  const out = [];
  for (let d = 0; d < n; d++) {
    const want = needOf(shifts, needs, dow(d)), miss = [];
    for (const [c, k] of Object.entries(plus(d) || {})) want[c] = (want[c] || 0) + k;
    for (const s of shifts) { if (s.optional) continue; const have = ids.filter((e) => seq[e][d] === s.code).length, k = (want[s.code] || 0) - have; if (k > 0) miss.push({ code: s.code, name: s.name, k }); }
    out.push(miss);
  }
  return out;
}
// pause: ogni pausa (a metà turno) deve avere almeno un collega presente; quella breve della notte no
export function breakGaps(seq, ids, shifts, n) {
  const by = Object.fromEntries(shifts.map((s) => [s.code, s])), span = (s, off) => { const a = mm(s.start_time) + off; let b = mm(s.end_time) + off; if (b <= a) b += 1440; return [a, b]; };
  let miss = 0, tot = 0;
  for (let d = 0; d < n; d++) for (const e of ids) {
    const s = by[seq[e][d]]; if (!s || !s.break_min || s.break_min <= 10) continue; tot++; // la pausa breve della notte (10 minuti) non serve coprirla
    const [a, b] = span(s, 0), mid = (a + b) / 2, w0 = mid - s.break_min / 2, w1 = mid + s.break_min / 2;
    const ok = ids.some((f) => f !== e && [[d, 0], [d - 1, -1440]].some(([dd, off]) => { const t = dd >= 0 ? by[seq[f][dd]] : null; if (!t) return false; const [x, y] = span(t, off); return x <= w0 && y >= w1; }));
    if (!ok) miss++;
  }
  return { miss, tot };
}

// minuti pagati di un turno: le ore (anche in due parti) meno la pausa
export const minuti = (s) => Math.max(0, dura(s.start_time, s.end_time) + (s.start2 && s.end2 ? dura(s.start2, s.end2) : 0) - (s.break_min || 0));

// Reparti di prova: ognuno ha le sue persone. Ogni turno: codice, nome, inizio, fine, persone, colore, seconda parte.
// needs: [turno, giorno della settimana, persone]; closed: giorni di chiusura; fair: persone in più nei giorni di fiera.
export const PRESETS = {
  fo: { tab: 'Reception hotel', name: 'Reception d’hotel 24 ore', staff: ['Anna', 'Luca', 'Sara', 'Marco', 'Giulia', 'Paolo', 'Elena'],
    shifts: [['M', 'Mattina', '07:00', '15:30', 1, '#D97706'], ['C', 'Centrale', '10:30', '19:30', 1, '#0F9F6E'], ['P', 'Pomeriggio', '15:00', '23:30', 1, '#2563EB'], ['N', 'Notte', '23:00', '07:10', 1, '#5B3FD1']], fair: { P: 1 } },
  hk: { tab: 'Pulizie camere', name: 'Pulizie delle camere d’hotel', staff: ['Rosa', 'Tiziana', 'Carlo', 'Irina', 'Teresa', 'Samuele', 'Lucia', 'Miriam'],
    shifts: [['M', 'Camere', '09:30', '16:00', 3, '#0F9F6E'], ['PA', 'Partenze', '09:30', '13:30', 0, '#0E7490'], ['C', 'Couverture (sera)', '18:00', '21:00', 1, '#B45309']],
    needs: [['PA', 6, 2], ['PA', 0, 2], ['PA', 5, 1]], fair: { M: 1 } },
  rist: { tab: 'Ristorante', group: 'rist', sub: 'Sala', name: 'Ristorante · sala', closed: [1], staff: ['Davide', 'Chiara', 'Omar', 'Martina', 'Pietro', 'Sofia', 'Andrea', 'Noemi', 'Simone', 'Valentina'],
    shifts: [['PR', 'Pranzo', '11:00', '15:30', 2, '#D1365A'], ['CE', 'Cena', '18:00', '23:30', 3, '#A21CAF'], ['CH', 'Cena e chiusura sala', '18:30', '00:30', 1, '#6D28D9'], ['SP', 'Spezzato', '11:00', '15:00', 0, '#0E7490', '19:00', '23:00']],
    needs: [['PR', 2, 1], ['CE', 2, 1], ['PR', 5, 3], ['CE', 5, 4], ['PR', 6, 3], ['CE', 6, 4], ['PR', 0, 2], ['SP', 0, 1], ['CE', 0, 1]], fair: { CE: 1 } },
  cuc: { group: 'rist', sub: 'Cucina', name: 'Ristorante · cucina', closed: [1], staff: ['Giorgio', 'Fatima', 'Riccardo', 'Cristina', 'Hassan', 'Lorenzo', 'Gloria', 'Edoardo'],
    shifts: [['PP', 'Preparazione', '07:30', '13:30', 1, '#0F9F6E'], ['PR', 'Pranzo', '10:00', '15:00', 2, '#D1365A'], ['CE', 'Cena', '17:00', '23:00', 2, '#A21CAF'], ['SC', 'Spezzato', '10:00', '14:00', 0, '#0E7490', '18:00', '22:00']],
    needs: [['PR', 2, 1], ['CE', 2, 1], ['CE', 5, 3], ['CE', 6, 3], ['SC', 0, 1], ['CE', 0, 1], ['PP', 0, 0]], fair: { CE: 1 } },
  rbar: { group: 'rist', sub: 'Bar', name: 'Ristorante · bar', closed: [1], staff: ['Stefano', 'Ilaria', 'Greta', 'Nicola'], lend: { i: 3, days: 15, on: [5, 6, 0], from: 'dalla sala' },
    shifts: [['BP', 'Bar pranzo', '11:00', '15:30', 1, '#D97706'], ['BS', 'Bar sera', '18:00', '24:00', 1, '#2563EB']], needs: [['BS', 5, 2], ['BS', 6, 2]] },
  bar: { tab: 'Caffetteria', name: 'Caffetteria · orari insoliti', staff: ['Alessia', 'Matteo', 'Irene', 'Karim', 'Beatrice', 'Tommaso'],
    shifts: [['A', 'Apertura', '05:45', '13:45', 1, '#D97706'], ['CO', 'Colazioni', '07:00', '10:30', 1, '#C2410C'], ['SP', 'Spezzato', '07:00', '10:00', 0, '#0E7490', '16:00', '20:00'], ['P', 'Pomeriggio', '13:30', '19:30', 1, '#2563EB']],
    needs: [['SP', 5, 1], ['SP', 6, 1], ['SP', 0, 1]], fair: { CO: 1 } },
};

const VERSIONI = [
  { key: 'comfort', label: 'Più comodo', hint: 'Serie lunghe e riposi di fila, anche a costo di un po\' di equità' },
  { key: 'bal', label: 'Equilibrato', hint: 'Il miglior compromesso tra equità e comodità' },
  { key: 'fair', label: 'Più equo', hint: 'Notti, weekend e festivi divisi nel modo più uniforme' },
];
// Il mese di un reparto in tre versioni. T traduce i nomi dei turni; fiera: quattro giorni con più persone; persone: quante (di base quelle del reparto)
export function mese(p, y, m, { T = (x) => x, fiera = false, persone = p.staff.length, seme = 1 } = {}) {
  const n = new Date(y, m, 0).getDate(), dow = (d) => new Date(y, m - 1, d + 1).getDay(), ids = Array.from({ length: persone }, (_, i) => 'p' + i), closed = p.closed || [];
  const shifts = p.shifts.map(([code, name, start_time, end_time, need, color, start2, end2]) => ({ code, name: T(name), start_time, end_time, start2: start2 || null, end2: end2 || null, need, color, break_min: breakOf(code, start_time, end_time, !!start2), optional: name === 'Centrale' }));
  const needs = [...(p.needs || []), ...closed.flatMap((w) => p.shifts.map((x) => [x[0], w, 0]))], fair = [];
  if (fiera) { let d = 9; while (d < n && dow(d) !== 4) d++; for (let k = d; k < Math.min(n, d + 4); k++) fair.push(k); } // da giovedì a domenica, a metà mese
  const plus = (d) => (fair.includes(d) && !(closed.length && dow(d) === 0) ? p.fair || {} : {}); // chi chiude il lunedì riposa di domenica o di martedì: la domenica niente persone in più
  const need = (d) => { const o = needOf(shifts, needs, dow(d)); for (const [c, k] of Object.entries(plus(d))) o[c] = (o[c] || 0) + k; return o; };
  const T0 = n - Math.round((n * 2) / 7), L = p.lend && p.lend.i < persone ? p.lend : null; // giorni di lavoro del contratto: due riposi a settimana
  const work = ids.map((_, i) => (L && L.i === i ? Math.min(L.days, Array.from({ length: n }, (_, d) => d).filter((d) => L.on.includes(dow(d))).length) : T0));
  const V = VERSIONI.map((v, i) => ({ ...v, seq: Object.fromEntries(turniBelli({ k: persone, n, dow, shifts, need, work, closed, weekend: closed.length ? 0 : 1, free: L ? (e, d) => e === L.i && !L.on.includes(dow(d)) : undefined, seed: seme * 13 + i * 977, stile: v.key }).seq.map((s, e) => [ids[e], s])) }));
  return { V, ids, n, dow, shifts, needs, fair, plus };
}

// Turni ordinati per la prova del sito e della demo: serie dello stesso turno e riposi di almeno due giorni di fila.
// Parte da serie di 5 giorni e 2 riposi sfalsate, poi migliora a piccoli scambi. Il costo mette prima le regole
// (turni coperti, 11 ore, ritmo, giorni di fila), poi i riposi da soli, poi l'equità; lo stile cambia solo l'equilibrio finale.
const STILI = { comfort: { corta: 8, tre: 24, notti: 4, we: 5, cambio: 18 }, bal: { corta: 5, tre: 12, notti: 16, we: 24, cambio: 13 }, fair: { corta: 4, tre: 6, notti: 50, we: 100, cambio: 9 } };
// k persone, n giorni, dow(d) giorno della settimana, shifts [{code,start_time,end_time,start2,end2,optional}], need(d) → {codice: persone},
// work giorni di lavoro a testa (numero o elenco), free(e,d) vero se quel giorno la persona non può lavorare, closed giorni di chiusura
export function turniBelli(o) {
  let best = null;
  for (let t = 0, stop = o.prove || 14; t < stop; t++) { const r = unMese({ ...o, seed: (o.seed || 1) + t * 101 }); if (!best || r.brutti < best.brutti || (r.brutti === best.brutti && r.difetti < best.difetti)) best = r; if (!best.difetti || (!best.brutti && t > 1 && best.difetti > 3)) break; }
  return best;
}
function unMese({ k, n, dow, shifts, need, work, free = () => false, maxRun = 5, minRest = 11, weekend = 1, closed = [], seed = 1, stile = 'bal', giri = 40000 }) {
  const S = shifts.length, W = STILI[stile] || STILI.bal, R = -1, A = (x) => Array.from({ length: x }, (_, i) => i);
  let s0 = (seed * 7919 + 17) | 0; const r = () => { s0 = (s0 + 0x6D2B79F5) | 0; let t = Math.imul(s0 ^ (s0 >>> 15), 1 | s0); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ri = (x) => Math.floor(r() * x), ini = shifts.map((s) => mm(s.start_time)), fin = shifts.map((s, i) => { const b = mm(s.end2 || s.end_time); return b <= ini[i] ? b + 1440 : b; });
  const notte = fin.map((x) => x >= 1680), spez = shifts.map((s) => !!s.start2);
  // da un turno a quello del giorno dopo, come nel motore: 1700 = meno di 11 ore, 1500 = si torna indietro o si passa dal giorno alla notte
  const pas = A(S).map((a) => A(S).map((b) => (1440 + ini[b] - fin[a] < minRest * 60 ? 1700 : a === b ? 0 : ini[b] < ini[a] || (notte[b] && !notte[a] && ini[a] < 720) ? 1500 : W.cambio)));
  const N = A(n).map((d) => { const o = need(d); return shifts.map((s) => o[s.code] || 0); }), gs = A(n).map(dow), we = gs.map((g) => g === 0 || g === 6), chiuso = gs.map((g) => closed.includes(g));
  const lib = A(k).map((e) => A(n).map((d) => chiuso[d] || !!free(e, d))), solo = A(k).map((e) => A(n).some((d) => lib[e][d] && !chiuso[d])), tgt = A(k).map((e) => (Array.isArray(work) ? work[e] : work));
  const q = A(k).map((e) => { const o = Math.round((e * 7) / Math.max(1, k)) + ri(3); return Int8Array.from(A(n), (d) => (lib[e][d] || (d + o) % 7 >= 5 ? R : (e + Math.floor((d + o) / 7)) % S)); });
  const cnt = A(k).map(() => new Int16Array(S)), cw = new Int16Array(k); q.forEach((s, e) => s.forEach((t, d) => { if (t !== R) { cnt[e][t]++; if (we[d]) cw[e]++; } }));
  // una persona: riposi da soli, serie corte o troppo lunghe, cambi di turno, giorni di contratto, weekend liberi
  const persona = (e) => {
    const s = q[e]; let c = 0, w = 0, lw = 0, tre = 0, i = 0;
    while (i < n) {
      const off = s[i] === R; let j = i + 1; while (j < n && (s[j] === R) === off) j++;
      const len = j - i, bordo = i === 0 || j === n;
      if (off) {
        if (len === 1) c += bordo ? 700 : 1700; else { if (len > 3 && !solo[e]) c += (len - 3) * 45; if (len >= 3) tre = 1; }
        for (let d = i; d < j - 1; d++) if (gs[d] === 6) lw++;
      } else {
        w += len; let nn = 0;
        if (len > maxRun) c += (len - maxRun) * 1800;
        if (len === 1) c += solo[e] ? 400 : bordo ? 260 : 1600; else if (!solo[e]) { if (len === 2) c += bordo ? 0 : 14 + W.corta * 2; else if (len === 3 && !bordo) c += W.corta; }
        for (let d = i; d < j; d++) { const t = s[d]; if (notte[t]) nn++; if (d > i) c += pas[s[d - 1]][t]; }
        if (nn > 4) c += (nn - 4) * 40; else if (nn === 1 && !bordo) c += 40;
      }
      i = j;
    }
    if (weekend && lw < weekend) c += 110 * (weekend - lw);
    if (!tre) c += W.tre;
    const g = Math.abs(w - tgt[e]); return c + g * g * (solo[e] ? 4 : 95) + (w > tgt[e] + 1 ? (w - tgt[e] - 1) * 1600 : 0);
  };
  // un giorno: turni coperti, rinforzi divisi bene e mai di notte o sugli spezzati
  const h = new Int8Array(S), giorno = (d) => { h.fill(0); for (let e = 0; e < k; e++) if (q[e][d] !== R) h[q[e][d]]++; let c = 0; for (let t = 0; t < S; t++) { const x = h[t] - N[d][t]; if (x < 0) c -= x * (shifts[t].optional ? 700 : 1400); else if (x > 0) c += N[d][t] === 0 ? x * 900 : notte[t] || spez[t] ? x * 700 : (x * x * 7) / N[d][t]; } return c; };
  // equità: stessi turni e stessi weekend tra le persone che possono farli
  const equi = () => { let c = 0, a, b; for (let t = 0; t < S; t++) { a = b = 0; for (let e = 0; e < k; e++) { const x = cnt[e][t]; a += x; b += x * x; } c += (b - (a * a) / k) * (notte[t] ? W.notti : W.notti * 0.12); } a = b = 0; for (let e = 0; e < k; e++) { a += cw[e]; b += cw[e] * cw[e]; } return c + (b - (a * a) / k) * W.we * 0.5; };
  const cp = A(k).map(persona), cg = A(n).map(giorno), vp = new Float64Array(k), vg = new Float64Array(n), mp = new Int32Array(k).fill(-1), mg = new Int32Array(n).fill(-1);
  let ce = equi(), tot = cp.reduce((a, x) => a + x, 0) + cg.reduce((a, x) => a + x, 0) + ce, best = tot, bq = q.map((x) => x.slice());
  const cE = new Int16Array(64), cD = new Int16Array(64), cV = new Int8Array(64), pe = [], gi = []; let nc = 0, giro = 0;
  const mossa = (e, d, v) => { const o = q[e][d]; if (o !== R) { cnt[e][o]--; if (we[d]) cw[e]--; } if (v !== R) { cnt[e][v]++; if (we[d]) cw[e]++; } q[e][d] = v; };
  const metti = (e, d, v) => { if (q[e][d] === v || (v !== R && lib[e][d])) return; cE[nc] = e; cD[nc] = d; cV[nc++] = q[e][d]; mossa(e, d, v); if (mp[e] !== giro) { mp[e] = giro; pe.push(e); } if (mg[d] !== giro) { mg[d] = giro; gi.push(d); } };
  for (; giro < giri; giro++) {
    const T = 240 * Math.pow(0.005, giro / giri), m = r(), e = ri(k), d = ri(n), s = q[e]; nc = pe.length = gi.length = 0;
    if (m < 0.12) metti(e, d, r() < 0.3 ? R : ri(S)); // una casella
    else if (m < 0.32) { const f = ri(k); if (f === e) continue; const z = r() < 0.25 ? n : Math.min(n, d + 1 + ri(7)); for (let x = d; x < z; x++) { const a = q[e][x], b = q[f][x]; metti(e, x, b); metti(f, x, a); } } // due persone si scambiano un pezzo di mese
    else if (m < 0.58) { // un riposo scivola di un giorno
      let a = d; while (a < n && s[a] !== R) a++; if (a === n) continue; let b = a; while (b < n && s[b] === R) b++; while (a > 0 && s[a - 1] === R) a--;
      if (r() < 0.5) { if (b < n) { const t = s[b]; metti(e, b, R); metti(e, a, a > 0 && r() < 0.75 ? s[a - 1] : t); } } else if (a > 0) { const t = s[a - 1]; metti(e, a - 1, R); metti(e, b - 1, b < n && r() < 0.75 ? s[b] : t); }
    } else if (m < 0.74) { if (s[d] === R) continue; let a = d, b = d; if (r() < 0.65) while (a > 0 && s[a - 1] !== R) a--; while (b + 1 < n && s[b + 1] !== R) b++; const t = ri(S); for (let x = a; x <= b; x++) metti(e, x, t); } // la serie, o il suo finale, sullo stesso turno
    else if (m < 0.87) { const f = ri(k); if (f === e || (s[d] === R) === (q[f][d] === R)) continue; const a = s[d], b = q[f][d]; metti(e, d, b); metti(f, d, a); } // una persona lavora al posto dell'altra
    else { let a = d; while (a < n && !(s[a] === R && (a === 0 || s[a - 1] !== R) && (a === n - 1 || s[a + 1] !== R))) a++; if (a === n) continue; const y = r() < 0.5 ? a + 1 : a - 1; if (y < 0 || y >= n) continue; if (r() < 0.7) metti(e, y, R); else metti(e, a, s[y]); } // un riposo da solo si allunga o sparisce
    if (!nc) continue;
    let dl = 0; const ve = ce;
    for (const x of pe) { vp[x] = cp[x]; dl += (cp[x] = persona(x)) - vp[x]; } for (const x of gi) { vg[x] = cg[x]; dl += (cg[x] = giorno(x)) - vg[x]; }
    if (dl < T * 14) { ce = equi(); dl += ce - ve; }
    if (dl <= 0 || r() < Math.exp(-dl / T)) { tot += dl; if (tot < best - 0.01) { best = tot; for (let x = 0; x < k; x++) bq[x].set(q[x]); } }
    else { while (nc--) mossa(cE[nc], cD[nc], cV[nc]); for (const x of pe) cp[x] = vp[x]; for (const x of gi) cg[x] = vg[x]; ce = ve; }
  }
  // difetti che si vedono: riposi da soli, giorni di lavoro isolati, serie troppo lunghe, passaggi vietati, turni scoperti
  let dif = 0;
  for (let e = 0; e < k; e++) { const s = bq[e]; let run = 0; for (let d = 0; d < n; d++) { const off = s[d] === R, a = d === 0 || s[d - 1] === R, z = d === n - 1 || s[d + 1] === R; run = off ? 0 : run + 1; if (run > maxRun) dif++; if (off && !solo[e]) { const sx = d > 0 && !a, dx = d < n - 1 && !z; if ((sx && dx) || (sx && d === n - 1 && !chiuso[d]) || (dx && d === 0 && !chiuso[d])) dif++; } if (!off && a && z && d > 0 && d < n - 1) dif++; if (d && !off && s[d - 1] !== R && pas[s[d - 1]][s[d]] >= 1500) dif++; } }
  const brutti = dif; for (let d = 0; d < n; d++) for (let t = 0; t < S; t++) { let x = 0; for (let e = 0; e < k; e++) if (bq[e][d] === t) x++; if (x < N[d][t]) dif++; }
  return { seq: bq.map((x) => Array.from(x, (t) => (t === R ? 'R' : shifts[t].code))), costo: best, difetti: dif, brutti };
}
