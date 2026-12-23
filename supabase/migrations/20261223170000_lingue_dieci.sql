-- Lingua dell'app scelta da ogni persona: da due (it, en) a dieci. L'italiano resta quella di partenza; nessun dato cambia.
alter table public.members drop constraint if exists members_lang_check;
alter table public.members add constraint members_lang_check check (lang in ('it', 'en', 'de', 'fr', 'es', 'pt', 'nl', 'pl', 'el', 'hr'));
