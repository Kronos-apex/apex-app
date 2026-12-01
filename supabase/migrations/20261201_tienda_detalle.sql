-- v768 · Cada producto de la tienda lleva su PRESENTACIÓN Y BENEFICIOS.
--
-- 🎯 Pedido del PO (1-dic): «una pequeña presentación del producto y sus beneficios. podemos ir poblando así la tienda».
--    La descripción corta (60 letras, debajo del nombre en la tarjeta) no alcanza para decir qué es, cuánto trae, cómo se toma
--    y para quién no es. `detalle` (hasta 400 letras) lo escribe el COACH en «Mis productos» y la persona lo lee completo en la
--    hoja «Pedir», debajo de la foto, antes de confirmar.
-- 🧱 Dos piezas:
--    1. `coach_productos.detalle` (texto, ≤ 400 letras: la MISMA cifra que el formulario y que lo que guarda el teléfono).
--    2. `tienda_catalogo` devuelve también `detalle`. Cambia lo que devuelve, así que se borra y se crea de nuevo. 🔒 La regla de
--       quién ve la tienda es LA MISMA de 20261123 y 20261130, letra por letra: una prueba de la suite compara las tres.
--
-- ⚠️ Idempotente. Los teléfonos con la v767 siguen funcionando: reciben una columna de más y no la miran.

-- ── 1 · La columna ─────────────────────────────────────────────────────────────────────────────────────
alter table public.coach_productos add column if not exists detalle text;
alter table public.coach_productos drop constraint if exists coach_productos_detalle_largo;
alter table public.coach_productos add constraint coach_productos_detalle_largo check (detalle is null or char_length(detalle) <= 400);

-- ── 2 · El catálogo devuelve el detalle (misma regla de 20261123) ──────────────────────────────────────
drop function if exists public.tienda_catalogo();
create function public.tienda_catalogo()
returns table (id uuid, nombre text, categoria text, descripcion text, precio bigint, disponible boolean, foto text, detalle text)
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
           nullif(p.foto, '') as foto,
           nullif(p.detalle, '') as detalle
    from public.coach_productos p
    where p.coach_id = v_coach and p.activo = true and p.en_tienda = true
      -- edad menor de 18 o desconocida → sin los «No para menores» (el coach ve todo)
      and (v_es_coach or p.no_menores = false or coalesce(v_edad, 0) >= 18)
    order by p.nombre;
end;
$$;

revoke execute on function public.tienda_catalogo() from public, anon;
grant execute on function public.tienda_catalogo() to authenticated;
