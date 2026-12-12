-- Timbrature: si tengono al massimo 2 mesi (deciso il 12/12/2026). Quando la direzione chiude il mese,
-- resta solo il riepilogo (conteggi, senza orari) in attendance_reports e le timbrature di quel mese si cancellano.
create table if not exists public.attendance_reports (
  business_id uuid not null references public.businesses(id) on delete cascade,
  month date not null,
  department_id uuid,
  summary jsonb not null,
  sent_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (business_id, month)
);
alter table public.attendance_reports enable row level security;
create or replace function private.attendance_retention()
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare n int;
begin
  delete from public.punches p using public.businesses b
  where b.id = p.business_id and p.day < (current_date - make_interval(months => least(coalesce((b.rules->'attendance'->>'retentionMonths')::int, 2), 2)));
  get diagnostics n = row_count;
  delete from public.attendance_notes x using public.businesses b
  where b.id = x.business_id and x.day < (current_date - make_interval(months => least(coalesce((b.rules->'attendance'->>'retentionMonths')::int, 2), 2)));
  return n;
end $function$;
