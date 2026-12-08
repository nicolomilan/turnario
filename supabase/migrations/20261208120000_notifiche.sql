-- Notifiche: "Non disturbare" (ore di silenzio) e chi riceve le richieste di ferie.
-- Solo aggiunte: nessun dato esistente viene toccato o cancellato.

-- 1) Preferenze di notifica di ogni persona (si legge e si scrive solo dal server, con la service role)
create table if not exists public.notify_prefs (
  member_id   uuid primary key references public.members(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  quiet_on    boolean not null default false,          -- ore di silenzio attive
  quiet_from  time not null default '22:00',           -- ora di Roma
  quiet_to    time not null default '07:00',
  quiet_days  smallint[] not null default '{}',        -- giorni tutti silenziosi (0 = domenica … 6 = sabato)
  urgent_ok   boolean not null default true,           -- lascia passare i cambi turno di oggi o domani
  held        integer not null default 0,              -- notifiche trattenute (per il riepilogo del mattino)
  held_since  timestamptz,
  updated_at  timestamptz not null default now()
);
create index if not exists notify_prefs_business_idx on public.notify_prefs(business_id);
create index if not exists notify_prefs_held_idx on public.notify_prefs(held) where held > 0;
alter table public.notify_prefs enable row level security;
revoke all on public.notify_prefs from anon, authenticated;
-- nessuna policy per anon/authenticated: accesso solo dalla funzione api

-- 2) Chi riceve le notifiche delle ferie di ogni team (null = predefinito: responsabile e vice; Direzione = direttore)
alter table public.departments add column if not exists leave_notify uuid[];
-- La conferma della direzione si salva in businesses.rules.leaveNotifyOk (nessuna colonna nuova).

-- 3) Riepilogo al mattino ("Mentre dormivi: 3 avvisi"): ogni 15 minuti pg_cron chiama l'azione quiet_digest.
--    pg_cron e pg_net sono già installati nel progetto. La chiave è letta da app_secrets (agent_key), non è scritta qui.
select cron.schedule(
  'turnario-quiet-digest',
  '*/15 * * * *',
  $$select net.http_post(
      url := 'https://tsqxwhfdkqaychjdggvs.supabase.co/functions/v1/api',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object('action', 'quiet_digest', 'key', (select value from public.app_secrets where name = 'agent_key'))
    )$$
);
