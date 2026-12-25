// Turnario · feed calendario (.ics) per iPhone, Android (Google Calendar), Outlook.
// URL: /functions/v1/calendar?t=<token personale>
import { createClient } from 'npm:@supabase/supabase-js@2';
import LINGUE from '../api/lingue.js';
import { faiTraduttore } from '../api/trad.js';
import { pezzi, testoOre } from '../api/permessi.js';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

// titoli nella lingua scelta nel profilo: si scrive in italiano e traduce lo stesso dizionario degli avvisi (docs/LINGUE.md).
// Nomi di persone, reparti, hotel e corsi restano fuori: si traducono solo le parole nostre e i nomi dei turni
const TRAD: Record<string, any> = {};
function parla(m: any): (x: string) => string {
  const l = m.lang, dz = (LINGUE as any)[l]; if (!dz) return (x) => x;
  const T = TRAD[l] ||= faiTraduttore(l, dz, () => new Set<string>(), null);
  return (x) => { try { return T(x) || x; } catch (e: any) { console.warn('lingua', l, e?.message); return x; } };
}
const VTIMEZONE = [
  'BEGIN:VTIMEZONE', 'TZID:Europe/Rome',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE',
];
const esc = (s: string) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const addDays = (date: string, k: number) => { const t = new Date(date + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + k); return t.toISOString().slice(0, 10); };
const local = (date: string, time: string) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;
const toMin = (t: string) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
// minuti dalla mezzanotte di quel giorno → data e ora (oltre le 24 è il giorno dopo)
const quando = (date: string, m: number) => local(addDays(date, Math.floor(m / 1440)), `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
// righe ICS max 75 caratteri
const fold = (line: string) => { const out: string[] = []; let s = line; while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); } out.push(s); return out.join('\r\n'); };

// calendario del team per i responsabili (Google Calendar, Outlook): un evento per turno con i nomi
async function teamFeed(m: any, today: string) {
  const T = parla(m);
  const { data: ds } = await db.from('departments').select('*').eq('business_id', m.business_id).order('position');
  const on = (d: any) => d.delegate_id === m.id && (!d.delegate_from || d.delegate_from <= today) && (!d.delegate_to || d.delegate_to >= today);
  const teams = (ds || []).filter((d: any) => m.role === 'manager' || d.scheduler_id === m.id || d.deputy_id === m.id || on(d));
  if (!teams.length) return new Response('Riservato a chi fa i turni', { status: 403 });
  const from = addDays(today, -14), to = addDays(today, 75), tids = teams.map((d: any) => d.id);
  const [{ data: biz }, { data: shifts }, { data: ms }, { data: pubs }] = await Promise.all([
    db.from('businesses').select('name').eq('id', m.business_id).single(),
    db.from('shift_types').select('*').in('department_id', tids),
    db.from('members').select('id,name,department_id').in('department_id', tids).eq('active', true),
    db.from('publications').select('department_id,month').in('department_id', tids)]);
  const ids = (ms || []).map((x: any) => x.id);
  const asg: any[] = []; for (let i = 0; i < ids.length; i += 150) { const { data } = await db.from('assignments').select('member_id,day,code,custom_start,custom_end,custom_start2,custom_end2').in('member_id', ids.slice(i, i + 150)).gte('day', from).lte('day', to); asg.push(...(data || [])); }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//Turnario//Team//${String(m.lang || 'it').toUpperCase()}`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(`${T('Team')} · ${biz?.name || 'Turnario'}`)}`, 'X-WR-TIMEZONE:Europe/Rome', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...VTIMEZONE];
  const first = (n: string) => n.split(' ')[0];
  for (const d of teams) for (let k = 0; k <= 89; k++) { const day = addDays(from, k); const pub = (pubs || []).some((p: any) => p.department_id === d.id && String(p.month).slice(0, 7) === day.slice(0, 7));
    for (const s of (shifts || []).filter((x: any) => x.department_id === d.id)) {
      const who = asg.filter((a: any) => a.day === day && a.code === s.code && (ms || []).some((x: any) => x.id === a.member_id && x.department_id === d.id));
      if (!who.length) continue;
      // chi quel giorno ha un orario diverso (personale o accorciato) lo porta accanto al nome
      const names = who.map((a: any) => first((ms || []).find((x: any) => x.id === a.member_id).name) + (a.custom_start ? ` (${testoOre(s, a)})` : '')).sort();
      const st = s.start_time, en = s.end2 || s.end_time, endDay = toMin(en) <= toMin(st) ? addDays(day, 1) : day;
      lines.push('BEGIN:VEVENT', `UID:team-${d.id}-${s.code}-${day}@turnario`, `DTSTAMP:${stamp}`, `DTSTART;TZID=Europe/Rome:${local(day, st)}`, `DTEND;TZID=Europe/Rome:${local(endDay, en)}`,
        `SUMMARY:${esc(`${d.name} · ${s.code}: ${names.join(', ')}${pub ? '' : ` (${T('bozza')})`}`)}`, `DESCRIPTION:${esc(`${T(s.name)} ${st}–${en} · ${T(names.length === 1 ? '1 persona' : `${names.length} persone`)}`)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT'); } }
  lines.push('END:VCALENDAR');
  return new Response(lines.map(fold).join('\r\n') + '\r\n', { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store' } });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const token = url.searchParams.get('t') || '';
  if (!/^[a-f0-9]{64}$/.test(token)) return new Response('Link non valido', { status: 404 });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'ip?';
  for (const [k, max] of [['cal:ip:' + ip, 300], ['cal:t:' + token.slice(0, 16), 60]] as [string, number][]) {
    const { data } = await db.rpc('rl_hit', { p_key: k, p_max: max, p_window_s: 3600 });
    if (data === false) return new Response('Troppe richieste', { status: 429, headers: { 'Retry-After': '3600' } });
  }
  const { data: tok } = await db.from('calendar_tokens').select('member_id,reminder').eq('token', token).maybeSingle();
  if (!tok) return new Response('Link non valido', { status: 404 });
  const { data: m } = await db.from('members').select('*').eq('id', tok.member_id).eq('active', true).maybeSingle();
  if (!m) return new Response('Account non attivo', { status: 404 });

  const today = new Date().toISOString().slice(0, 10), T = parla(m);
  if (url.searchParams.get('team') === '1') return teamFeed(m, today);
  const [{ data: biz }, { data: shifts }, { data: asg0 }, { data: pubs }] = await Promise.all([
    db.from('businesses').select('name').eq('id', m.business_id).single(),
    db.from('shift_types').select('*').eq('department_id', m.department_id),
    db.from('assignments').select('day,code,custom_start,custom_end,custom_start2,custom_end2').eq('member_id', m.id).gte('day', addDays(today, -45)).lte('day', addDays(today, 120)),
    db.from('publications').select('month').eq('department_id', m.department_id),
  ]);
  // nel calendario finiscono solo i mesi pubblicati (le bozze no)
  const pub = new Set((pubs || []).map((x: any) => String(x.month).slice(0, 7)));
  const asg = (asg0 || []).filter((a: any) => pub.has(String(a.day).slice(0, 7)));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//Turnario//Turni//${String(m.lang || 'it').toUpperCase()}`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(`${T('Turni')} · ${biz?.name || 'Turnario'}`)}`, 'X-WR-TIMEZONE:Europe/Rome',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
    ...VTIMEZONE,
  ];
  for (const a of asg || []) {
    const s = (shifts || []).find((x: any) => x.code === a.code);
    if (!s) continue;
    // orario su misura della cella (personale o accorciato da un permesso), oppure le parti del turno: due se è spezzato
    const parts = pezzi(s, a) as [number, number][], all = testoOre(s, a), st = all.slice(0, 5);
    parts.forEach(([da, fino], i) => {
      lines.push(
        'BEGIN:VEVENT',
        `UID:${m.id}-${a.day}${i ? '-' + i : ''}@turnario`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=Europe/Rome:${quando(a.day, da)}`,
        `DTEND;TZID=Europe/Rome:${quando(a.day, fino)}`,
        `SUMMARY:${esc(`${T(s.is_course ? 'Corso' : s.name)} (${s.code})${parts.length > 1 ? ` · ${T(i ? '2ª parte' : '1ª parte')}` : ''}`)}`,
        `DESCRIPTION:${esc(`${T('Turno')} ${all} · ${biz?.name || ''}`)}`,
        'TRANSP:OPAQUE',
        ...(i || tok.reminder === 'none' ? [] : tok.reminder === 'evening'
          ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(T(`Domani: ${s.name} alle ${st}`))}`, `TRIGGER:-PT${240 + da}M`, 'END:VALARM']
          : ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(T(`Tra un'ora: ${s.name}`))}`, 'TRIGGER:-PT1H', 'END:VALARM']),
        'END:VEVENT',
      );
    });
  }
  // riposi e ferie/permessi/malattia approvati: eventi di tutto il giorno, senza allarme (un permesso di poche ore si vede già nell'orario del turno)
  const offDay = (day: string, uid: string, title: string, to = addDays(day, 1)) => lines.push('BEGIN:VEVENT', `UID:${uid}@turnario`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${to.replace(/-/g, '')}`, `SUMMARY:${esc(title)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT');
  const { data: lv } = await db.from('leaves').select('id,kind,date_from,date_to').is('time_from', null).eq('member_id', m.id).eq('status', 'approved').lte('date_from', addDays(today, 120)).gte('date_to', addDays(today, -45));
  const LV: Record<string, string> = { ferie: 'Ferie', permesso: 'Permesso', malattia: 'Malattia' };
  const inLeave = (day: string) => (lv || []).some((l: any) => l.date_from <= day && l.date_to >= day);
  for (const l of lv || []) if (l.kind !== 'malattia') offDay(String(l.date_from), `leave-${l.id}`, T(LV[l.kind] || 'Assenza'), addDays(String(l.date_to), 1));
  for (const a of asg) if (a.code === 'R' && !inLeave(a.day)) offDay(a.day, `${m.id}-${a.day}`, T('Riposo'));
  // corsi fuori dal turno, durante il turno o nel giorno libero: evento a parte (quelli "al posto del turno" sono già nei turni)
  const { data: cp } = await db.from('course_people').select('course_id,session_id,status').eq('member_id', m.id);
  if (cp && cp.length) {
    const { data: cs } = await db.from('courses').select('*').in('id', cp.map((x: any) => x.course_id)).eq('status', 'active');
    const { data: ss } = await db.from('course_sessions').select('*').in('id', cp.map((x: any) => x.session_id));
    for (const x of cp) { const c = (cs || []).find((y: any) => y.id === x.course_id), s = (ss || []).find((y: any) => y.id === x.session_id);
      if (!c || !s || c.mode === 'replace' || x.status === 'declined' || (!c.mandatory && x.status === 'invited')) continue;
      for (const d of s.days) { if (d < addDays(today, -45) || d > addDays(today, 120)) continue;
        const where = c.location_type === 'online' ? T('Online') : c.location || T(c.location_type === 'other_site' ? 'Altra sede' : 'In sede');
        lines.push('BEGIN:VEVENT', `UID:course-${c.id}-${m.id}-${d}@turnario`, `DTSTAMP:${stamp}`,
          `DTSTART;TZID=Europe/Rome:${local(d, s.start_time)}`, `DTEND;TZID=Europe/Rome:${local(d, s.end_time)}`,
          `SUMMARY:${esc(`${T('Corso')}: ${c.title}`)}`, `LOCATION:${esc(where)}`, `DESCRIPTION:${esc(c.notes || `${T('Corso')} · ${biz?.name || ''}`)}`, 'TRANSP:OPAQUE',
          ...(tok.reminder === 'none' ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${T('Corso')}: ${c.title}`)}`, `TRIGGER:-PT${60 + (c.travel_min || 0)}M`, 'END:VALARM']),
          'END:VEVENT'); } } }
  lines.push('END:VCALENDAR');
  return new Response(lines.map(fold).join('\r\n') + '\r\n', {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-cache, max-age=0', 'Content-Disposition': 'inline; filename="turni.ics"' },
  });
});
