-- Regole per persona: il controllo sul tipo accetta anche "solo se manca personale", "se un collega fa X" e "niente spezzati".
-- Si allarga solo l'elenco dei valori ammessi: nessun dato cambia.
alter table public.member_rules drop constraint if exists member_rules_kind_check;
alter table public.member_rules add constraint member_rules_kind_check check (kind = any (array['avoid_shift', 'prefer_shift', 'only_shifts', 'max_per_month', 'unavailable_weekday', 'avoid_weekday', 'max_weekends_per_month', 'not_with', 'with', 'only_if_short', 'if_other', 'no_split']));
