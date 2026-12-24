-- 24-dic-2026 · v837 · Cierres. Aplicada en producción el 24-dic con el sí del dueño.
-- 1) La ficha propia ya no se borra suelta: borrar la cuenta va por la función `delete-account` (completa) y el coach
--    conserva su permiso (`user_data_delete_coach`). La app nunca usó este camino para la ficha propia.
--    Reversa: create policy user_data_delete on public.user_data for delete to authenticated using ((select auth.uid()) = user_id);
drop policy if exists user_data_delete on public.user_data;

-- 2) El registro de errores acepta el aviso «mudanza» (se perdía).
alter table public.app_errors drop constraint if exists app_errors_kind_check;
alter table public.app_errors add constraint app_errors_kind_check check (kind in ('error','promise','mudanza'));
