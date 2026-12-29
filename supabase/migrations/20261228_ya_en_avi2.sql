-- v846 · Quien ya pasó a la app nueva (AVI 2) no puede seguir anotando en esta.
--
-- 🎯 La mudanza deja una seña en su ficha: `user_data.profile->>'enAvi2'` = cuándo pasó. La pone y la quita SOLO el programa de la mudanza
--    (llave del dueño, `auth.uid()` nulo; avi-2/servidor/08-mudanza.sql). Con la seña puesta:
--      · la persona no puede escribir su ficha: si no, un celular con una versión vieja de la app anotaría aquí lo que allá no se ve;
--      · ninguna cuenta, ni la del coach, puede poner, cambiar ni quitar la seña. El panel guarda el perfil ENTERO con la copia de cuando
--        se abrió, y la borraría sin querer;
--      · el coach con su propia ficha marcada sigue usando el panel (`coach_settings`, `templates`): solo se cierra lo de su entrenamiento;
--      · no se le vuelven a prender los avisos de esta app: allá ya le avisan.
-- 🔒 Se rechaza con error, nunca en silencio: la app cree que guardó solo si guardó, y lo que no pudo subir se queda en el celular.
-- ⚠️ Mientras nadie tenga la seña, no cambia nada para nadie. Idempotente. Prueba: avi-2/pruebas/ya-en-avi2.test.ts

create or replace function public.user_data_en_avi2()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid  := (select auth.uid());
  v_sena jsonb;
begin
  if v_uid is null then return new; end if;                         -- la mudanza, las migraciones
  if tg_op = 'UPDATE' and jsonb_typeof(old.profile) = 'object' then v_sena := old.profile -> 'enAvi2'; end if;

  if v_sena is null then
    if jsonb_typeof(new.profile) = 'object' and new.profile ? 'enAvi2' then new.profile := new.profile - 'enAvi2'; end if;
    return new;
  end if;

  if jsonb_typeof(new.profile) = 'object' then new.profile := new.profile || jsonb_build_object('enAvi2', v_sena); else new.profile := old.profile; end if;
  if v_uid = old.user_id and (old.role is distinct from 'coach'
       or (new.profile, new.routines, new.history, new.prs, new.bodyweight, new.medidas, new.nutrition, new.photos, new.msgs)
          is distinct from (old.profile, old.routines, old.history, old.prs, old.bodyweight, old.medidas, old.nutrition, old.photos, old.msgs)) then
    raise exception 'en_avi2' using errcode = 'P0001', hint = 'Esta persona ya está en la app nueva.';
  end if;
  return new;
end $$;
create or replace trigger user_data_en_avi2 before insert or update on public.user_data for each row execute function public.user_data_en_avi2();

create or replace function public.push_en_avi2()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- `_coach` son los avisos del panel: esos siguen.
  if (select auth.uid()) is not null and new.client_id <> '_coach'
     and exists (select 1 from public.user_data u where u.user_id = (select auth.uid()) and u.profile ? 'enAvi2') then
    raise exception 'en_avi2' using errcode = 'P0001', hint = 'Esta persona ya está en la app nueva.';
  end if;
  return new;
end $$;
create or replace trigger push_en_avi2 before insert or update on public.push_subscriptions for each row execute function public.push_en_avi2();

revoke all on function public.user_data_en_avi2(), public.push_en_avi2() from public, anon, authenticated;
