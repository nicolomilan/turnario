-- storico calendario: commento della direzione alle modifiche fatte dopo la pubblicazione
alter table change_log add column if not exists note text;
