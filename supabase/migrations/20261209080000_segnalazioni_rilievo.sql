-- segnalazioni di rilievo: quelle della direzione (direttore, vice) e le richieste di riaprire turni pubblicati
alter table bug_reports add column if not exists priority boolean not null default false;
alter table bug_reports add column if not exists reason text;
