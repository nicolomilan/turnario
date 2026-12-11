-- Prestito per un giorno: una persona lavora un turno in un altro reparto (conta nella copertura di quel reparto
-- e come giorno lavorato nel suo). member_teams: reparti in cui una persona può lavorare anche (proposta per prima).
create table if not exists public.loans (
  member_id uuid not null references public.members(id) on delete cascade,
  day date not null,
  business_id uuid not null references public.businesses(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete cascade,
  code text not null,
  created_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (member_id, day)
);
create index if not exists loans_biz_day on public.loans (business_id, day);
alter table public.loans enable row level security;
create table if not exists public.member_teams (
  member_id uuid not null references public.members(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  primary key (member_id, department_id)
);
alter table public.member_teams enable row level security;
