-- Richiesta a un collega preciso, anche se è in ferie o se il cambio supera i limiti: la proposta è "forzata"
-- e porta con sé l'avviso mostrato a chi la riceve (e al responsabile).
alter table public.offers add column if not exists forced boolean not null default false;
alter table public.offers add column if not exists warn text;
alter table public.offers add column if not exists direct boolean not null default false;
