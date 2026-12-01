-- v767 · Cada producto de la tienda lleva SU FOTO.
--
-- 🎯 Pedido del PO (30-nov): *«ir mejorándola poniéndole imágenes a los productos que vamos a vender, que la gente vea qué es lo
--    que va a comprar»*. La foto la sube el COACH desde «Mis productos» (cámara o galería) y la persona la ve en la tienda y en «Pedir».
-- 🧱 Tres piezas:
--    1. `coach_productos.foto` (texto): la dirección PÚBLICA de la foto. Solo se acepta una dirección del almacén `tienda` de ESTE
--       proyecto (restricción `coach_productos_foto_url`): un teléfono no puede apuntar la tienda a una imagen de otro sitio.
--    2. El almacén `tienda` es PÚBLICO de lectura (son fotos de un tarro, no datos de nadie) y solo el coach escribe, y solo en su
--       carpeta (`<uid del coach>/…`). Tope de 2 MB y solo jpg, png o webp: el teléfono la achica antes de subirla.
--    3. `tienda_catalogo` devuelve también `foto`. Cambia lo que devuelve, así que se borra y se crea de nuevo (con `create or
--       replace` Postgres no deja cambiar las columnas). 🔒 La regla de quién ve la tienda es LA MISMA de 20261123, letra por letra:
--       una prueba de la suite compara las dos.
--
-- ⚠️ Idempotente (se puede correr dos veces). Los teléfonos con la v766 siguen funcionando: reciben una columna de más y no la miran.

-- ── 1 · La columna ─────────────────────────────────────────────────────────────────────────────────────
alter table public.coach_productos add column if not exists foto text;
alter table public.coach_productos drop constraint if exists coach_productos_foto_url;
alter table public.coach_productos add constraint coach_productos_foto_url check (
  foto is null or foto = ''
  or (foto ~ '^https://eoebhrxbokyllqalyecj\.supabase\.co/storage/v1/object/public/tienda/[A-Za-z0-9/_.-]+$'
      and position('..' in foto) = 0)
);

-- ── 2 · El almacén de las fotos ────────────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tienda', 'tienda', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists tienda_fotos_select on storage.objects;
drop policy if exists tienda_fotos_insert on storage.objects;
drop policy if exists tienda_fotos_update on storage.objects;
drop policy if exists tienda_fotos_delete on storage.objects;
create policy tienda_fotos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'tienda' and (select auth.uid()) = '0a6484ed-42af-449d-9903-e440ac683ecf'::uuid
         and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy tienda_fotos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'tienda' and (select auth.uid()) = '0a6484ed-42af-449d-9903-e440ac683ecf'::uuid
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy tienda_fotos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'tienda' and (select auth.uid()) = '0a6484ed-42af-449d-9903-e440ac683ecf'::uuid
         and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'tienda' and (select auth.uid()) = '0a6484ed-42af-449d-9903-e440ac683ecf'::uuid
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy tienda_fotos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'tienda' and (select auth.uid()) = '0a6484ed-42af-449d-9903-e440ac683ecf'::uuid
         and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ── 3 · El catálogo devuelve la foto (misma regla de 20261123) ─────────────────────────────────────────
drop function if exists public.tienda_catalogo();
create function public.tienda_catalogo()
returns table (id uuid, nombre text, categoria text, descripcion text, precio bigint, disponible boolean, foto text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach constant uuid := '0a6484ed-42af-449d-9903-e440ac683ecf';
  v_uid   uuid := (select auth.uid());
  v_es_coach boolean;
  v_edad  int;
begin
  if v_uid is null then return; end if;
  v_es_coach := (v_uid = v_coach);
  if not v_es_coach then
    -- Solo las personas que entrenan con este coach (user_data.coach_id) ven la tienda.
    if not exists (select 1 from public.user_data u
                   where u.user_id = v_uid and u.coach_id = v_coach
                     and case when jsonb_exists(u.profile, 'tiendaVer') then lower(u.profile ->> 'tiendaVer') = 'true'
                          else lower(coalesce(u.profile ->> 'tier', '')) not in ('libre', 'app') end) then
      return;
    end if;
    v_edad := public._tienda_edad(v_uid);
  end if;
  return query
    select p.id, p.nombre, p.categoria, p.descripcion, p.precio,
           (p.stock_entradas is null
            or (public._tienda_stock_actual(p.id) - public._tienda_apartado(p.id)) > 0) as disponible,
           nullif(p.foto, '') as foto
    from public.coach_productos p
    where p.coach_id = v_coach and p.activo = true and p.en_tienda = true
      -- edad menor de 18 o desconocida → sin los «No para menores» (el coach ve todo)
      and (v_es_coach or p.no_menores = false or coalesce(v_edad, 0) >= 18)
    order by p.nombre;
end;
$$;

revoke execute on function public.tienda_catalogo() from public, anon;
grant execute on function public.tienda_catalogo() to authenticated;
