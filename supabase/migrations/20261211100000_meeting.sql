-- Meeting (di solito della direzione): chi lo crea sceglie reparto per reparto chi lo vede.
-- Solo il server legge e scrive queste tabelle: chi non è invitato non vede nemmeno che il meeting esiste.
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  title text not null,
  day date not null,
  time_from text,
  time_to text,
  place text,
  notes text,
  created_by uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists meetings_biz_day on public.meetings (business_id, day);
alter table public.meetings enable row level security;

create table if not exists public.meeting_guests (
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  answer text check (answer in ('yes', 'no', 'maybe')),
  answered_at timestamptz,
  primary key (meeting_id, member_id)
);
create index if not exists meeting_guests_member on public.meeting_guests (member_id);
create index if not exists meeting_guests_biz on public.meeting_guests (business_id);
alter table public.meeting_guests enable row level security;
