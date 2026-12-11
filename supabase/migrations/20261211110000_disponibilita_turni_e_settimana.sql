-- Disponibilità più precisa: per un giorno si possono scegliere i turni possibili (codes),
-- oppure una settimana tipo che si ripete (anche solo per un periodo, es. esami). La settimana tipo la approva il responsabile.
alter table public.availability add column if not exists codes text[];
create table if not exists public.avail_patterns (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  label text,
  date_from date,
  date_to date,
  grid jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'ok', 'rejected')),
  note text,
  decided_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists avail_patterns_member on public.avail_patterns (member_id);
create index if not exists avail_patterns_biz on public.avail_patterns (business_id);
alter table public.avail_patterns enable row level security;
