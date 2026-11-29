-- Recordatorios a tiempo (24 h y 2 h antes) con pg_cron de Supabase.
-- El plan Hobby de Vercel solo deja un cron al día; este lo llama cada 5 minutos gratis.
--
-- 1) En Supabase: Database → Extensions → activa «pg_cron» y «pg_net».
-- 2) Cambia TU-DOMINIO y TU_CRON_SECRET (el mismo valor que CRON_SECRET en Vercel).
-- 3) Pégalo en SQL Editor y ejecútalo.

select cron.unschedule('jarry-reminders') where exists (select 1 from cron.job where jobname = 'jarry-reminders');

select cron.schedule(
  'jarry-reminders',
  '*/5 * * * *',
  $$
  select net.http_get(
    url := 'https://TU-DOMINIO.vercel.app/api/cron/reminders',
    headers := jsonb_build_object('Authorization', 'Bearer TU_CRON_SECRET'),
    timeout_milliseconds := 30000
  );
  $$
);

-- Ver las últimas ejecuciones:
-- select status, return_message, start_time from cron.job_run_details order by start_time desc limit 10;
