-- Opcional: lembretes automáticos de prazo a cada 5 minutos.
-- Rode depois de migrations/0001_portal.sql. Requer a extensão pg_cron
-- (Database > Extensions > pg_cron no painel do Supabase).

create extension if not exists pg_cron;

select cron.schedule(
  'portal-lembretes-de-prazo',
  '*/5 * * * *',
  $$ select public.run_deadline_reminders(); $$
);
