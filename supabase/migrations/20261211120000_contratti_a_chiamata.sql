-- Contratti a chiamata: turni minimi e massimi a settimana, preavviso, "solo se serve", "solo nei giorni che offro"
-- e conferma della chiamata da parte della persona.
alter table public.contracts add column if not exists min_week numeric;
alter table public.contracts add column if not exists max_week numeric;
alter table public.contracts add column if not exists notice_days int;
alter table public.contracts add column if not exists only_if_needed boolean not null default false;
alter table public.contracts add column if not exists offer_only boolean not null default false;
create table if not exists public.call_confirms (
  member_id uuid not null references public.members(id) on delete cascade,
  day date not null,
  business_id uuid not null references public.businesses(id) on delete cascade,
  code text,
  status text not null default 'pending' check (status in ('pending', 'ok', 'no')),
  answered_at timestamptz,
  primary key (member_id, day)
);
create index if not exists call_confirms_biz on public.call_confirms (business_id, day);
alter table public.call_confirms enable row level security;
