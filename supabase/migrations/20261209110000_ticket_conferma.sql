-- Ticket: dopo la correzione chi ha segnalato conferma se è risolto; se no, la segnalazione si riapre
alter table public.bug_reports add column if not exists fixed_at timestamptz;
alter table public.bug_reports add column if not exists confirmed boolean;
alter table public.bug_reports add column if not exists confirmed_at timestamptz;
alter table public.bug_reports add column if not exists reopened smallint not null default 0;

create or replace function private.bug_fixed_stamp() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'fixed' and coalesce(old.status, '') <> 'fixed' then new.fixed_at := now(); new.confirmed := null; new.confirmed_at := null; end if;
  return new;
end $$;
drop trigger if exists bug_fixed_stamp on public.bug_reports;
create trigger bug_fixed_stamp before update of status on public.bug_reports
  for each row execute function private.bug_fixed_stamp();

create or replace function private.bug_fixed_notify() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'fixed' and coalesce(old.status, '') <> 'fixed' and new.member_id is not null
     and coalesce(new.kind, 'user') not in ('auto', 'test', 'idea') then
    insert into public.notifications(business_id, member_id, text)
    values (new.business_id, new.member_id,
      '🔧 Abbiamo corretto il problema che ci hai segnalato. Chiudi e riapri l''app, ricontrolla e dicci se è tutto a posto: finché non ci confermi, la segnalazione resta aperta.');
  end if;
  return new;
end $$;
