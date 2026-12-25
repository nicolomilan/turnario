-- Permessi di poche ore: un permesso può avere un orario ("dalle 11 alle 13") e non è più un giorno intero.
-- Solo colonne in più, vuote per tutto quello che c'è già: nessun dato cambia. Si può rifare senza danni.
alter table public.leaves
  add column if not exists time_from text,   -- ora di inizio; vuota = giorni interi, come prima
  add column if not exists time_to text,     -- ora di fine; se non è dopo l'inizio, passa la mezzanotte
  add column if not exists mode text,        -- cosa ha deciso chi approva: 'short' turno più corto, 'off' giorno libero
  add column if not exists back boolean,     -- permesso a metà turno: la persona rientra?
  add column if not exists cut jsonb,        -- turni accorciati: gli orari di prima, per poter tornare indietro
  add column if not exists cut_n integer not null default 0; -- quante volte è stato riscritto cut: due richieste insieme non si pestano

-- con un permesso a metà turno la casella ha due pezzi: 07:00–11:00 e 13:00–15:30
alter table public.assignments
  add column if not exists custom_start2 text,
  add column if not exists custom_end2 text,
  add column if not exists custom_ref uuid;  -- di chi è l'orario della casella: l'id del permesso, o un numero a caso se l'ha scritto una persona

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'leaves_ore_check' and conrelid = 'public.leaves'::regclass) then
    alter table public.leaves add constraint leaves_ore_check check (
      (time_from is null) = (time_to is null)
      and (time_from is null or (kind = 'permesso' and date_from = date_to and time_from ~ '^([01]\d|2[0-3]):[0-5]\d$' and time_to ~ '^([01]\d|2[0-3]):[0-5]\d$' and time_from <> time_to)));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'leaves_mode_check' and conrelid = 'public.leaves'::regclass) then
    alter table public.leaves add constraint leaves_mode_check check (mode is null or (time_from is not null and mode in ('short', 'off')));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'assignments_custom2_check' and conrelid = 'public.assignments'::regclass) then
    alter table public.assignments add constraint assignments_custom2_check check (
      (custom_start2 is null) = (custom_end2 is null)
      and (custom_start2 is null or (custom_start is not null and custom_start2 ~ '^\d\d:\d\d$' and custom_end2 ~ '^\d\d:\d\d$')));
  end if;
end $$;

-- un solo permesso a ore aperto per persona e giorno (anche con un doppio tocco su "Invia")
create unique index if not exists leaves_ore_una on public.leaves (member_id, date_from)
  where time_from is not null and status in ('pending', 'approved');

-- ai colleghi serve sapere chi manca tutto il giorno: un permesso di poche ore non è un'assenza
create or replace function private.team_absences(b uuid, a date, z date)
returns table (id uuid, member_id uuid, date_from date, date_to date)
language sql stable security definer set search_path to ''
as $$
  select l.id, l.member_id, l.date_from, l.date_to
  from public.leaves l
  where l.business_id = b and l.status = 'approved' and l.time_from is null and l.date_from <= z and l.date_to >= a
    and (b in (select private.my_business_ids()) or (select private.is_dev()))
$$;
