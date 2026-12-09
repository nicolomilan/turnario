-- Segnalazioni risolte: voto da 1 a 10 sul team e avviso automatico a chi ha scritto
alter table public.bug_reports add column if not exists rating smallint check (rating between 1 and 10);
alter table public.bug_reports add column if not exists rating_note text;
alter table public.bug_reports add column if not exists rated_at timestamptz;

-- quando una segnalazione di una persona passa a "risolta" (dallo sviluppatore o da un agente), chi l'ha inviata riceve un avviso nell'app
create or replace function private.bug_fixed_notify() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'fixed' and coalesce(old.status, '') <> 'fixed' and new.member_id is not null
     and coalesce(new.kind, 'user') not in ('auto', 'test', 'idea') then
    insert into public.notifications(business_id, member_id, text)
    values (new.business_id, new.member_id,
      '✅ Problema risolto: il problema che ci hai segnalato è stato corretto. Chiudi e riapri l''app e controlla che non si ripeta, altrimenti ricontattaci. Ci dai un voto da 1 a 10? Lo trovi in Aiuto › Segnalazioni.');
  end if;
  return new;
end $$;
drop trigger if exists bug_fixed_notify on public.bug_reports;
create trigger bug_fixed_notify after update of status on public.bug_reports
  for each row execute function private.bug_fixed_notify();
