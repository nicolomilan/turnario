-- Piano Gratis: 3 versioni dei turni al mese per team (un calcolo per team e per mese).
-- Ogni riga è un calcolo fatto da un'attività sul piano Gratis; la legge solo il server (nessun accesso dal browser).
create table if not exists public.plan_runs (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete cascade,
  month date not null,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists plan_runs_biz_month on public.plan_runs (business_id, month, department_id);
alter table public.plan_runs enable row level security;
