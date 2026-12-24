-- 24-dic-2026 · v836 · Topes (auditoría de seguridad). Solo añade: no cambia ni borra ningún dato. Aplicada en producción
-- el 24-dic como `topes_por_persona_y_por_hora`, después de probarla en una transacción deshecha. Idempotente.

-- 1) Tope de tamaño de una ficha escrita por su dueño. La más pesada de hoy: 0,8 MB. Tope: 12 MB.
create or replace function public.user_data_tope()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not distinct from new.user_id
     and coalesce(pg_column_size(new.profile),0) + coalesce(pg_column_size(new.routines),0) + coalesce(pg_column_size(new.history),0)
       + coalesce(pg_column_size(new.msgs),0) + coalesce(pg_column_size(new.bodyweight),0) + coalesce(pg_column_size(new.prs),0)
       + coalesce(pg_column_size(new.medidas),0) + coalesce(pg_column_size(new.nutrition),0) + coalesce(pg_column_size(new.photos),0) > 12582912 then
    raise exception 'ficha_demasiado_grande' using errcode = '54000';
  end if;
  return new;
end $$;
create or replace trigger user_data_tope before insert or update on public.user_data for each row execute function public.user_data_tope();

-- 2) Registro de errores: se escribe sin sesión, así que tiene tope por hora; y anota de quién es, para que se vaya con su cuenta.
create index if not exists app_errors_at_idx on public.app_errors (at);
create or replace function public.app_errors_tope()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from (select 1 from public.app_errors where at > now() - interval '1 hour' limit 300) z) >= 300 then
    return null;
  end if;
  new.at := now();
  if new.uid is null and jsonb_typeof(new.ctx) = 'object' and (new.ctx ->> 'uid') ~ '^[0-9a-fA-F-]{36}$' then
    begin new.uid := (new.ctx ->> 'uid')::uuid; exception when others then null; end;
  end if;
  return new;
end $$;
create or replace trigger app_errors_tope before insert on public.app_errors for each row execute function public.app_errors_tope();

-- 3) Embudo del registro: también se escribe sin sesión. La hora con más movimiento tuvo 41 pasos; tope: 600.
create index if not exists signup_funnel_at_idx on public.signup_funnel (at);
create or replace function public.signup_funnel_tope()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from (select 1 from public.signup_funnel where at > now() - interval '1 hour' limit 600) z) >= 600 then
    return null;
  end if;
  new.at := now();
  return new;
end $$;
create or replace trigger signup_funnel_tope before insert on public.signup_funnel for each row execute function public.signup_funnel_tope();

-- 4) Suscripciones de avisos: solo a los servicios de los navegadores (nuestro servidor les escribe) y máximo 10 aparatos por persona.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'push_endpoint_conocido') then
    alter table public.push_subscriptions add constraint push_endpoint_conocido check (
      char_length(coalesce(subscription ->> 'endpoint','')) <= 1000
      and coalesce(subscription ->> 'endpoint','') ~ '^https://([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
    );
  end if;
end $$;
create or replace function public.push_subscriptions_tope()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Las del MISMO aparato no cuentan: la app vuelve a guardar la suya cada vez que se abre.
  if (select count(*) from public.push_subscriptions s
       where s.client_id = new.client_id and s.subscription ->> 'endpoint' is distinct from new.subscription ->> 'endpoint') >= 10 then
    raise exception 'demasiadas_suscripciones' using errcode = '54000';
  end if;
  return new;
end $$;
create or replace trigger push_tope before insert on public.push_subscriptions for each row execute function public.push_subscriptions_tope();

-- 5) Estas funciones son de disparador: nadie necesita llamarlas sueltas.
revoke all on function public.user_data_tope(), public.app_errors_tope(), public.signup_funnel_tope(), public.push_subscriptions_tope()
  from public, anon, authenticated;
