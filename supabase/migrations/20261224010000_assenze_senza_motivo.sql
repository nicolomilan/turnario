-- Il motivo di un'assenza (ferie, permesso, malattia) e la nota li leggono solo la persona, chi fa i turni del suo team e la direzione.
-- Prima ogni persona dell'hotel leggeva le assenze approvate di tutti, motivo compreso. Nessun dato cambia.
drop policy if exists "read leaves" on public.leaves;
create policy "read leaves" on public.leaves for select to authenticated using (
  (select private.is_dev())
  or member_id in (select private.my_member_ids())
  or private.schedules_member(member_id)
  or private.is_manager(business_id)
);

-- Ai colleghi serve sapere solo chi manca e quando: niente motivo e niente nota.
create or replace function private.team_absences(b uuid, a date, z date)
returns table (id uuid, member_id uuid, date_from date, date_to date)
language sql stable security definer set search_path to ''
as $$
  select l.id, l.member_id, l.date_from, l.date_to
  from public.leaves l
  where l.business_id = b and l.status = 'approved' and l.date_from <= z and l.date_to >= a
    and (b in (select private.my_business_ids()) or (select private.is_dev()))
$$;
revoke all on function private.team_absences(uuid, date, date) from public, anon;
grant execute on function private.team_absences(uuid, date, date) to authenticated;

create or replace function public.team_absences(b uuid, a date, z date)
returns table (id uuid, member_id uuid, date_from date, date_to date)
language sql stable security invoker set search_path to ''
as $$ select * from private.team_absences(b, a, z) $$;
revoke all on function public.team_absences(uuid, date, date) from public, anon;
grant execute on function public.team_absences(uuid, date, date) to authenticated;
