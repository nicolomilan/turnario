-- Piani di Turnario: free (gratis, fino a 10 persone, con pubblicità della casa), turni, completo, illimitato.
-- Vuoto = non impostato: nessun limite e nessuna pubblicità (attività create prima dei piani o dallo sviluppatore).
alter table public.businesses add column if not exists plan text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'businesses_plan_check') then
    alter table public.businesses add constraint businesses_plan_check check (plan is null or plan in ('free', 'turni', 'completo', 'illimitato'));
  end if;
end $$;
