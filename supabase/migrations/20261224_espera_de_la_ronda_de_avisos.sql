-- 24-dic-2026 · La ronda diaria tardó 4,9 s y pg_net cuelga a los 5 s por defecto: con pocas personas más, quedaría cortada. Se le dan 60 s.
-- Aplicada en producción el 24-dic. Idempotente: solo toca las tareas que aún no traen la espera. Reversa: quitar «timeout_milliseconds».
do $$
declare j record;
begin
  for j in select jobid, command from cron.job
            where jobname in ('apex-morning-notifs','apex-midmorning-notifs','apex-afternoon-notifs')
              and command !~ 'timeout_milliseconds' and command ~ '\}''::jsonb\s*\);\s*$' loop
    perform cron.alter_job(j.jobid, command := regexp_replace(j.command, '\}''::jsonb\s*\);\s*$', E'}''::jsonb,\n    timeout_milliseconds := 60000\n  );\n'));
  end loop;
end $$;
