-- Segunda pasada del asesor de Supabase (get_advisors sobre fut5-staging,
-- 20 dic 2026), sobre lo que la migración 27 dejó abierto.
--
-- 1. Ayudantes de políticas y triggers fuera de la API. Seis funciones
--    SECURITY DEFINER que la app nunca llama por .rpc() quedaban expuestas en
--    /rest/v1/rpc/ para cualquier usuario con sesión. Por ejemplo,
--    es_futbolero(uuid) dejaba averiguar el rol de cualquier id y
--    equipo_de_partido(uuid) el equipo de cualquier partido. Pasan al esquema
--    `privado`, que PostgREST no expone (config.toml: solo public y
--    graphql_public). Las políticas las guardan por OID y siguen andando.
--    Las funciones que las llaman sin esquema reciben `privado` en su
--    search_path.
-- 2. Políticas permisivas duplicadas (mismo rol y acción) unidas en una sola
--    con OR. Postgres ya combinaba con OR las USING y las WITH CHECK de las
--    políticas permisivas por separado, así que la condición es la misma.
--    Se evalúa una vez por fila en lugar de dos.
-- 3. Índices para las claves foráneas sin índice.
--
-- Quedan a propósito, con su motivo (ver la migración 27):
-- - Las RPC que usa la app siguen en public: validan auth.uid() adentro.
-- - st_estimatedextent, spatial_ref_sys y PostGIS en public son de la
--   extensión. Moverla rompe la columna canchas.ubicacion.
-- - Protección de contraseñas filtradas: es un ajuste de Auth, no SQL.

-- 1. Esquema privado
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated, service_role;

alter function public.es_capitan_de(uuid) set schema privado;
alter function public.es_miembro_de(uuid) set schema privado;
alter function public.es_futbolero(uuid) set schema privado;
alter function public.equipo_de_partido(uuid) set schema privado;
alter function public.inicio_slot(uuid) set schema privado;
alter function public.slot_se_superpone(uuid, date, time, time, uuid) set schema privado;

-- Los propios ayudantes buscan sus tablas en public.
alter function privado.es_capitan_de(uuid) set search_path = public;
alter function privado.es_miembro_de(uuid) set search_path = public;
alter function privado.es_futbolero(uuid) set search_path = public;
alter function privado.equipo_de_partido(uuid) set search_path = public;
alter function privado.inicio_slot(uuid) set search_path = public;
alter function privado.slot_se_superpone(uuid, date, time, time, uuid) set search_path = public;

-- Quien llama a un ayudante por nombre lo encuentra en privado.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as firma
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('renovar_invitacion', 'miembros_de_equipo', 'partidos_de_equipo', 'asistencia_de_partido',
        'retener_slot_al_crear_reserva', 'fijar_expiracion_reserva_creada', 'autorizar_transicion_reserva',
        'generar_slots_desde_reglas', 'proteger_slot')
  loop
    execute format('alter function %s set search_path = public, privado', f.firma);
  end loop;
end;
$$;

-- 2. Políticas unificadas
drop policy if exists addons_suscripcion_select_propia on public.addons_suscripcion;
drop policy if exists addons_suscripcion_select_publico_destacado on public.addons_suscripcion;
create policy addons_suscripcion_select on public.addons_suscripcion for select
  using (admin_id = (select auth.uid()) or (addon = 'destacado' and estado = 'activo'));

drop policy if exists reservas_insert_admin_manual on public.reservas;
drop policy if exists reservas_insert_futbolero on public.reservas;
create policy reservas_insert on public.reservas for insert
  with check (
    (futbolero_id = (select auth.uid()) and rol_actual() = 'futbolero' and origen = 'app'
      and estado = 'creada' and comprobante_url is null and modo_cobro = 'individual')
    or (origen = 'manual' and futbolero_id is null and estado = 'confirmada' and es_admin_de_slot(slot_id))
  );

drop policy if exists reservas_update_admin on public.reservas;
drop policy if exists reservas_update_futbolero on public.reservas;
create policy reservas_update on public.reservas for update
  using (futbolero_id = (select auth.uid()) or es_admin_de_slot(slot_id))
  with check (futbolero_id = (select auth.uid()) or es_admin_de_slot(slot_id));

drop policy if exists usuarios_select_admin_de_sus_futboleros on public.usuarios;
drop policy if exists usuarios_select_propio on public.usuarios;
create policy usuarios_select on public.usuarios for select
  using (
    id = (select auth.uid())
    or exists (
      select 1 from reservas r
      join slots s on s.id = r.slot_id
      join canchas c on c.id = s.cancha_id
      where r.futbolero_id = usuarios.id and c.admin_id = (select auth.uid())
    )
  );

-- 3. Índices de claves foráneas
create index if not exists calificaciones_futbolero_idx on public.calificaciones (futbolero_id);
create index if not exists equipos_capitan_idx on public.equipos (capitan_id);
create index if not exists partido_asistencia_user_idx on public.partido_asistencia (user_id);
create index if not exists partidos_creado_por_idx on public.partidos (creado_por);
create index if not exists partidos_equipo_idx on public.partidos (equipo_id);
create index if not exists slots_regla_recurrente_idx on public.slots (regla_recurrente_id);
