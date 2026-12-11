-- Fabbisogno: oltre ai giorni della settimana (0-6) anche festivo (7) e prefestivo (8). Si allarga solo l'elenco dei valori ammessi.
alter table public.shift_needs drop constraint if exists shift_needs_weekday_check;
alter table public.shift_needs add constraint shift_needs_weekday_check check (weekday >= 0 and weekday <= 8);
-- Picchi per fascia oraria: "dalle 8 alle 10 servono almeno 3 persone" (anche solo in un giorno della settimana, festivo o prefestivo)
create table if not exists public.dept_peaks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete cascade,
  time_from text not null,
  time_to text not null,
  min_people int not null check (min_people between 1 and 50),
  weekday int check (weekday between 0 and 8),
  created_at timestamptz not null default now()
);
create index if not exists dept_peaks_dept on public.dept_peaks (department_id);
alter table public.dept_peaks enable row level security;
