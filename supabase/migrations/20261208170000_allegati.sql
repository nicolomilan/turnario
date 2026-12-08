-- Allegati: screenshot/video delle segnalazioni e planning caricati alla creazione dell'hotel.
-- Cartella privata: si carica e si legge solo con link firmati creati dalla funzione api.
insert into storage.buckets (id, name, public, file_size_limit)
values ('allegati', 'allegati', false, 52428800)
on conflict (id) do nothing;

create table if not exists public.uploads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('bug', 'planning')),
  ref_id uuid not null,
  business_id uuid references public.businesses(id) on delete cascade,
  path text not null unique,
  name text,
  mime text,
  size bigint,
  created_at timestamptz not null default now(),
  uploaded boolean not null default false,
  processed_at timestamptz,
  note text
);
create index if not exists uploads_pending on public.uploads (processed_at) where processed_at is null;
alter table public.uploads enable row level security;
