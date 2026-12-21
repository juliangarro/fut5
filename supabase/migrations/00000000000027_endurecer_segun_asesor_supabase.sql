-- Endurecimiento según el asesor de seguridad y rendimiento de Supabase
-- (get_issues sobre fut5-staging, 20 dic 2026). Ver odd/tasks/fase-1-2-uat.md §G.
--
-- 1. Funciones de trigger: nadie las llama por la API. Postgres no revisa
--    EXECUTE al disparar un trigger, así que se revoca a PUBLIC, anon y
--    authenticated sin afectar los triggers.
-- 2. Funciones de cron (vencer_suscripciones_y_addons): solo service role.
-- 3. Ayudantes de equipos que el linter vio ejecutables por anon: se repite
--    el revoke de la migración 24 (se habían vuelto a crear después).
-- 4. search_path fijo en las funciones que no lo tenían.
-- 5. Política duplicada de notificaciones (select_propia == select_propias).
-- 6. RLS con (select auth.uid()) en vez de auth.uid(): se evalúa una vez
--    por consulta en lugar de una vez por fila. Misma condición.
--
-- Quedan a propósito, con su motivo:
-- - expirar_reservas_vencidas y resenas_de_cancha abiertas a anon
--   (migración 24: idempotente y sin datos privados).
-- - Ayudantes SECURITY DEFINER para authenticated: cada uno valida
--   auth.uid() adentro y los usan las políticas o la app.
-- - st_estimatedextent y spatial_ref_sys son de PostGIS (dueño del sistema).

-- 1. Triggers
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as firma
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.firma);
  end loop;
end;
$$;

-- 2. Cron
revoke execute on function public.vencer_suscripciones_y_addons() from public, anon, authenticated;
grant execute on function public.vencer_suscripciones_y_addons() to service_role;

-- 3. Ayudantes de equipos
do $$
declare f text;
begin
  foreach f in array array['es_capitan_de(uuid)', 'es_miembro_de(uuid)', 'equipo_de_partido(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end;
$$;

-- 4. search_path fijo
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as firma
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('es_admin_de_cancha', 'es_admin_de_slot', 'es_operacion_de_sistema', 'evitar_cambio_de_rol',
        'marcar_respuesta_amistad', 'marcar_respuesta_asistencia', 'proteger_calificacion', 'proteger_equipo',
        'proteger_notificacion', 'proteger_partido', 'proteger_slot', 'proteger_verificacion_negocio', 'rol_actual')
  loop
    execute format('alter function %s set search_path = public', f.firma);
  end loop;
end;
$$;

-- 5. Política duplicada
drop policy if exists notificaciones_select_propia on public.notificaciones;

-- 6. auth.uid() una vez por consulta
do $$
declare
  pol record;
  nueva_qual text;
  nuevo_check text;
  sql text;
begin
  for pol in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') ~ 'auth\.uid\(\)' or coalesce(with_check, '') ~ 'auth\.uid\(\)')
  loop
    nueva_qual := regexp_replace(pol.qual, '(?<!SELECT )auth\.uid\(\)', '(select auth.uid())', 'g');
    nuevo_check := regexp_replace(pol.with_check, '(?<!SELECT )auth\.uid\(\)', '(select auth.uid())', 'g');
    sql := format('alter policy %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    if pol.qual is not null then sql := sql || format(' using (%s)', nueva_qual); end if;
    if pol.with_check is not null then sql := sql || format(' with check (%s)', nuevo_check); end if;
    execute sql;
  end loop;
end;
$$;
