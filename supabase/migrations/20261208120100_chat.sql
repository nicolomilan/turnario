-- Chat aziendale: messaggi brevi tra colleghi (team, tutto l'hotel, diretti 1 a 1).
-- Migrazione SOLO ADDITIVA: tabelle nuove, nessuna modifica a quelle esistenti.
-- Accesso solo dal server (funzione api con la chiave di servizio): RLS attiva e nessuna policy
-- per anon/authenticated, quindi dal browser queste tabelle non si leggono né si scrivono.
-- Conservazione: i giorni si scelgono nelle impostazioni dell'hotel (businesses.rules.chatDays: 30/90/180, default 90);
-- il server non mostra e non restituisce i messaggi più vecchi.

create table if not exists public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  kind text not null check (kind in ('team', 'hotel', 'dm')),
  department_id uuid references public.departments(id) on delete cascade,
  a_member uuid references public.members(id) on delete cascade,
  b_member uuid references public.members(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_at timestamptz,
  constraint chat_threads_shape check (
    (kind = 'hotel' and department_id is null and a_member is null and b_member is null) or
    (kind = 'team' and department_id is not null and a_member is null and b_member is null) or
    (kind = 'dm' and department_id is null and a_member is not null and b_member is not null and a_member < b_member))
);
-- una sola conversazione per hotel, per team e per coppia di persone
create unique index if not exists chat_threads_hotel_uq on public.chat_threads (business_id) where kind = 'hotel';
create unique index if not exists chat_threads_team_uq on public.chat_threads (department_id) where kind = 'team';
create unique index if not exists chat_threads_dm_uq on public.chat_threads (business_id, a_member, b_member) where kind = 'dm';
create index if not exists chat_threads_a_idx on public.chat_threads (a_member) where kind = 'dm';
create index if not exists chat_threads_b_idx on public.chat_threads (b_member) where kind = 'dm';

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  member_id uuid references public.members(id) on delete set null,
  text text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists chat_messages_thread_idx on public.chat_messages (thread_id, created_at desc);
create index if not exists chat_messages_business_idx on public.chat_messages (business_id, created_at);

-- "letto" e "silenziata": servono solo a chi legge (contatore e notifiche), non si mostrano mai agli altri
create table if not exists public.chat_reads (
  member_id uuid not null references public.members(id) on delete cascade,
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  last_read_at timestamptz,
  muted boolean not null default false,
  primary key (member_id, thread_id)
);
create index if not exists chat_reads_thread_idx on public.chat_reads (thread_id);

-- "Ho capito" dell'informativa della chat
create table if not exists public.chat_prefs (
  member_id uuid primary key references public.members(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  info_ack_at timestamptz
);

-- segnalazioni alla direzione: contengono SOLO il messaggio segnalato (copia del testo al momento della segnalazione)
create table if not exists public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  message_id uuid references public.chat_messages(id) on delete set null,
  reporter_id uuid references public.members(id) on delete set null,
  author_id uuid references public.members(id) on delete set null,
  message_text text not null,
  message_at timestamptz not null,
  reason text,
  status text not null default 'new' check (status in ('new', 'closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid references public.members(id) on delete set null
);
create index if not exists chat_reports_business_idx on public.chat_reports (business_id, created_at desc);
create unique index if not exists chat_reports_once_uq on public.chat_reports (message_id, reporter_id);

alter table public.chat_threads enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_reads enable row level security;
alter table public.chat_prefs enable row level security;
alter table public.chat_reports enable row level security;
-- nessuna policy: anon e authenticated non hanno accesso (solo il server con la chiave di servizio)
revoke all on public.chat_threads, public.chat_messages, public.chat_reads, public.chat_prefs, public.chat_reports from anon, authenticated;

-- PULIZIA AUTOMATICA PROPOSTA (NON ATTIVA: la decide il titolare).
-- Oggi i messaggi oltre i giorni scelti dall'hotel non si mostrano e il server non li restituisce, ma restano nel database.
-- Se il titolare approva la cancellazione vera, si può programmare (es. ogni notte con pg_cron) questa query:
--
-- delete from public.chat_messages m
--  using public.businesses b
--  where b.id = m.business_id
--    and m.created_at < now() - make_interval(days => coalesce(nullif(b.rules->>'chatDays', '')::int, 90))
--    and not exists (select 1 from public.chat_reports r where r.message_id = m.id and r.status = 'new');
--
-- (le segnalazioni aperte tengono il loro messaggio; le copie in chat_reports seguono una regola a parte, da decidere)
