-- Preferenze a sezioni: quanto fare di ogni turno (in percentuale) e come avere i giorni liberi.
-- side = 'emp': lo indica il dipendente; side = 'mgr': lo decide il responsabile (vince sempre).
-- La legge solo il server: le indicazioni del responsabile restano riservate.
create table if not exists public.pref_profiles (
  member_id uuid not null references public.members(id) on delete cascade,
  side text not null check (side in ('emp', 'mgr')),
  business_id uuid not null references public.businesses(id) on delete cascade,
  mix jsonb not null default '{}'::jsonb,
  strength int not null default 60 check (strength between 0 and 100),
  off_block int check (off_block between 1 and 4),
  single_off text check (single_off in ('ok', 'avoid', 'no')),
  updated_by uuid,
  updated_at timestamptz not null default now(),
  primary key (member_id, side)
);
create index if not exists pref_profiles_biz on public.pref_profiles (business_id);
alter table public.pref_profiles enable row level security;

-- Per ogni persona il responsabile decide se usare le sue preferenze e quanto (null = come per tutti).
create table if not exists public.pref_control (
  member_id uuid primary key references public.members(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  enabled boolean,
  weight int check (weight between 0 and 100),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
create index if not exists pref_control_biz on public.pref_control (business_id);
alter table public.pref_control enable row level security;
