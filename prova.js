// Prova dei turni (sito e demo): pause, giorni scoperti e pause senza un collega
const mm = (x) => +x.slice(0, 2) * 60 + +x.slice(3, 5);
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
