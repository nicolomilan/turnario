-- Richieste di preventivo dal sito e dalla demo pubblica (scrive solo la funzione api)
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  business text,
  contact text not null,
  staff smallint,
  message text,
  source text,
  status text not null default 'new'
);
alter table public.leads enable row level security;
