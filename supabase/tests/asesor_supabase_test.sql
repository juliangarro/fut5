-- Migraciones 27 y 29 (asesor de Supabase): los ayudantes de políticas no se
-- llaman por la API, las funciones de trigger no son ejecutables por los
-- roles de la API y las políticas unificadas siguen separando lo propio de
-- lo ajeno.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(15);

-- 1. Ayudantes fuera de public
SELECT is(
  (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname IN ('es_capitan_de', 'es_miembro_de', 'es_futbolero',
     'equipo_de_partido', 'inicio_slot', 'slot_se_superpone')),
  0, 'los ayudantes de políticas ya no están en public');
SELECT is(
  (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'privado' AND p.proname IN ('es_capitan_de', 'es_miembro_de', 'es_futbolero',
     'equipo_de_partido', 'inicio_slot', 'slot_se_superpone')),
  6, 'los seis ayudantes están en privado');
SELECT ok(NOT has_schema_privilege('anon', 'privado', 'usage'), 'anon no usa el esquema privado');

-- 2. Triggers no ejecutables por la API (migración 27)
SELECT is(
  (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.prorettype = 'trigger'::regtype
     AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
     AND (has_function_privilege('anon', p.oid, 'execute') OR has_function_privilege('authenticated', p.oid, 'execute'))),
  0, 'ninguna función de trigger propia es ejecutable por anon o authenticated');

-- 3. Una sola política permisiva por tabla, rol y acción en las tablas unificadas
SELECT is(
  (SELECT count(*)::int FROM (
     SELECT tablename, cmd FROM pg_policies
     WHERE schemaname = 'public' AND permissive = 'PERMISSIVE'
       AND tablename IN ('reservas', 'usuarios', 'addons_suscripcion')
     GROUP BY tablename, cmd, roles HAVING count(*) > 1) d),
  0, 'sin políticas permisivas duplicadas en reservas, usuarios y addons');

-- Datos: un admin con cancha y horario, dos futboleros
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('a5000000-0000-0000-0000-000000000001', 'asesor-admin@example.com', '{"rol":"admin_cancha"}'),
  ('a5000000-0000-0000-0000-000000000002', 'asesor-f1@example.com', '{"rol":"futbolero"}'),
  ('a5000000-0000-0000-0000-000000000003', 'asesor-f2@example.com', '{"rol":"futbolero"}');
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe) VALUES
  ('a5100000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000001', 'Asesor', '1');
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES
  ('a5200000-0000-0000-0000-000000000001', 'a5100000-0000-0000-0000-000000000001', (now() AT TIME ZONE 'America/Costa_Rica')::date + 3, '18:00', '19:00', 1000),
  ('a5200000-0000-0000-0000-000000000002', 'a5100000-0000-0000-0000-000000000001', (now() AT TIME ZONE 'America/Costa_Rica')::date + 3, '19:00', '20:00', 1000),
  ('a5200000-0000-0000-0000-000000000003', 'a5100000-0000-0000-0000-000000000001', (now() AT TIME ZONE 'America/Costa_Rica')::date + 3, '20:00', '21:00', 1000);

-- 4. Futbolero: inserta su reserva (trigger que usa privado.inicio_slot) y no una confirmada
SELECT set_config('request.jwt.claims', '{"sub":"a5000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT lives_ok($$ INSERT INTO reservas (slot_id, futbolero_id, monto, origen, estado, modo_cobro)
  VALUES ('a5200000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000002', 1000, 'app', 'creada', 'individual') $$,
  'el futbolero crea su reserva');
SELECT throws_ok($$ INSERT INTO reservas (slot_id, futbolero_id, monto, origen, estado, modo_cobro)
  VALUES ('a5200000-0000-0000-0000-000000000002', 'a5000000-0000-0000-0000-000000000002', 1000, 'app', 'confirmada', 'individual') $$,
  '42501', NULL, 'el futbolero no inserta una reserva confirmada');
SELECT throws_ok($$ INSERT INTO reservas (slot_id, futbolero_id, monto, origen, estado, cliente_nombre)
  VALUES ('a5200000-0000-0000-0000-000000000002', NULL, 1000, 'manual', 'confirmada', 'Juan') $$,
  '42501', NULL, 'el futbolero no inserta una reserva manual');
SELECT is((SELECT count(*)::int FROM usuarios), 1, 'el futbolero solo ve su propio usuario');
RESET ROLE;

-- 5. Otro futbolero no ve ni modifica la reserva ajena
SELECT set_config('request.jwt.claims', '{"sub":"a5000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*)::int FROM reservas WHERE slot_id = 'a5200000-0000-0000-0000-000000000001'), 0, 'otro futbolero no ve la reserva');
UPDATE reservas SET estado = 'cancelada' WHERE slot_id = 'a5200000-0000-0000-0000-000000000001';
RESET ROLE;
SELECT is((SELECT estado::text FROM reservas WHERE slot_id = 'a5200000-0000-0000-0000-000000000001'), 'creada', 'otro futbolero no cancela la reserva');

-- 6. Admin: ve al futbolero que le reservó, carga una reserva manual y edita un horario (proteger_slot usa privado.slot_se_superpone)
SELECT set_config('request.jwt.claims', '{"sub":"a5000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
SELECT is((SELECT count(*)::int FROM jugadores_de_mis_canchas(ARRAY['a5000000-0000-0000-0000-000000000002'::uuid])), 1, 'el admin ve el nombre del futbolero que le reservó');
SELECT lives_ok($$ INSERT INTO reservas (slot_id, futbolero_id, monto, origen, estado, cliente_nombre)
  VALUES ('a5200000-0000-0000-0000-000000000002', NULL, 1000, 'manual', 'confirmada', 'Juan') $$,
  'el admin carga una reserva manual');
SELECT lives_ok($$ UPDATE slots SET precio = 1200 WHERE id = 'a5200000-0000-0000-0000-000000000003' $$,
  'el admin edita su horario');
SELECT throws_ok($$ INSERT INTO slots (cancha_id, fecha, hora_inicio, hora_fin, precio)
  VALUES ('a5100000-0000-0000-0000-000000000001', (now() AT TIME ZONE 'America/Costa_Rica')::date + 3, '20:30', '21:30', 1000) $$,
  '23P01', 'Ese horario se superpone con otro de la misma cancha', 'el chequeo de superposición (privado.slot_se_superpone) sigue andando');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
