-- v835 · Dos reglas que faltaban en la base.
-- 1. La foto de Comunidad: la restricción miraba solo el COMIENZO de la dirección. Ahora mira la dirección entera
--    (letras, números y / _ . -, más «?t=…»), igual que `cmtyAvatarOk` en la app.
-- 2. Tope de avisos por persona y hora hacia el celular del coach. Lo cuenta la base y solo lo llama el servidor.
-- Idempotente.

alter table public.community_profiles drop constraint if exists cp_avatar_url_bucket;
alter table public.community_profiles add constraint cp_avatar_url_bucket check (
  avatar_url is null
  or avatar_url ~ '^https://eoebhrxbokyllqalyecj\.supabase\.co/storage/v1/object/public/avatars/[A-Za-z0-9/_.-]+(\?[A-Za-z0-9=&_.-]*)?$'
);

create table if not exists public.push_conteo (
  user_id uuid not null references auth.users(id) on delete cascade,
  hora timestamptz not null,
  n integer not null default 0,
  primary key (user_id, hora)
);
alter table public.push_conteo enable row level security;   -- sin políticas: nadie la lee ni la escribe desde la app
revoke all on public.push_conteo from anon, authenticated;

create or replace function public.push_tope(p_uid uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v integer;
begin
  delete from public.push_conteo where user_id = p_uid and hora < now() - interval '2 days';
  insert into public.push_conteo as c (user_id, hora, n) values (p_uid, date_trunc('hour', now()), 1)
  on conflict (user_id, hora) do update set n = c.n + 1
  returning c.n into v;
  return v;
end;
$$;
revoke all on function public.push_tope(uuid) from public, anon, authenticated;
grant execute on function public.push_tope(uuid) to service_role;
