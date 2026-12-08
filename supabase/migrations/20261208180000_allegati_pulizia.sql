-- Segnalazioni: data di chiusura, per cancellarle 15 giorni dopo (con i loro allegati)
alter table public.bug_reports add column if not exists closed_at timestamptz;
create or replace function public.bug_closed_at() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'fixed' and (old.status is distinct from 'fixed') then new.closed_at := now(); end if;
  if new.status <> 'fixed' then new.closed_at := null; end if;
  return new;
end $$;
drop trigger if exists bug_closed_at on public.bug_reports;
create trigger bug_closed_at before update of status on public.bug_reports for each row execute function public.bug_closed_at();
update public.bug_reports set closed_at = now() where status = 'fixed' and closed_at is null;
-- pulizia giornaliera (allegati e segnalazioni chiuse da 15 giorni) tramite la funzione api
select cron.schedule('turnario-allegati-cleanup', '43 3 * * *', $$
  select net.http_post(url := 'https://tsqxwhfdkqaychjdggvs.supabase.co/functions/v1/api', headers := '{"Content-Type":"application/json"}'::jsonb,
    body := jsonb_build_object('action', 'agent_inbox', 'cleanup', true, 'key', (select value from public.app_secrets where name = 'agent_key')))
$$);
