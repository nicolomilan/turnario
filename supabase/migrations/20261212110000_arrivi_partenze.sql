-- Personale in base al lavoro: arrivi e partenze del giorno (dal gestionale) e, per reparto, come trasformarli in persone
-- (fasce di punta del check-out e del check-in, camere da pulire per persona, turni corti per i part time).
alter table public.occupancy add column if not exists arrivals int;
alter table public.occupancy add column if not exists departures int;
alter table public.departments add column if not exists flow jsonb;
