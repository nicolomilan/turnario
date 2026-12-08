-- Chat: conservazione decisa dal titolare (8 dicembre 2026)
-- 1) i messaggi oltre i giorni scelti dall'hotel (30/90/180, base 90) si cancellano davvero
-- 2) il testo dei messaggi cancellati da chi li ha scritti non resta nel database
-- 3) le copie dei messaggi segnalati alla direzione restano 12 mesi
-- Ogni notte alle 02:17 UTC (03:17 ora italiana d'inverno).
create or replace function public.chat_cleanup() returns void language sql security definer set search_path = public as $$
  delete from public.chat_messages m
   using public.businesses b
   where b.id = m.business_id
     and m.created_at < now() - make_interval(days => case when (b.rules->>'chatDays') in ('30','90','180') then (b.rules->>'chatDays')::int else 90 end);
  update public.chat_messages set text = '-' where deleted_at is not null and text <> '-';
  delete from public.chat_reports where created_at < now() - interval '12 months';
$$;
revoke all on function public.chat_cleanup() from public, anon, authenticated;
select cron.schedule('turnario-chat-cleanup', '17 2 * * *', 'select public.chat_cleanup()');
