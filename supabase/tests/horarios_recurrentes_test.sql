-- S10 (odd/tasks/fase-1-2.md): una regla semanal genera horarios sin
-- duplicar, y el dueño solo puede bloquear/desbloquear y cambiar precio de
-- horarios libres.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(10);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('a5000000-0000-0000-0000-000000000001', 'hr@example.com', '{"rol":"admin_cancha"}'),
  ('a5000000-0000-0000-0000-000000000002', 'hr2@example.com', '{"rol":"admin_cancha"}');
INSERT INTO auth.users (id, email) VALUES ('a5000000-0000-0000-0000-000000000003', 'hrf@example.com');
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe) VALUES
  ('b5000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000001', 'R', '1');
-- Todos los días, 18:00-21:00, bloques de 60 min = 3 horarios por día.
INSERT INTO reglas_horario (id, cancha_id, dias_semana, hora_inicio, hora_fin, duracion_bloque_minutos, precio)
VALUES ('e5000000-0000-0000-0000-000000000001', 'b5000000-0000-0000-0000-000000000001', '{0,1,2,3,4,5,6}', '18:00', '21:00', 60, 25000);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a5000000-0000-0000-0000-000000000002"}', true);
SELECT throws_ok($$ SELECT generar_slots_desde_reglas('b5000000-0000-0000-0000-000000000001') $$, 'P0001', NULL, 'no genera para canchas ajenas');
SELECT set_config('request.jwt.claims', '{"sub":"a5000000-0000-0000-0000-000000000001"}', true);
SELECT ok(generar_slots_desde_reglas('b5000000-0000-0000-0000-000000000001') BETWEEN 81 AND 84, '4 semanas x 3 bloques (menos los de hoy que ya pasaron)');
SELECT is(generar_slots_desde_reglas('b5000000-0000-0000-0000-000000000001'), 0, 'correrlo de nuevo no duplica');
RESET ROLE;

SELECT is((SELECT count(*)::int FROM slots WHERE fecha = (now() AT TIME ZONE 'America/Costa_Rica')::date + 1), 3, 'mañana tiene 18, 19 y 20 h');

-- Reservar uno para probar las protecciones.
INSERT INTO reservas (id, futbolero_id, slot_id, monto)
SELECT 'd5000000-0000-0000-0000-000000000001', 'a5000000-0000-0000-0000-000000000003', id, 25000
FROM slots WHERE fecha = (now() AT TIME ZONE 'America/Costa_Rica')::date + 1 AND hora_inicio = '18:00';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a5000000-0000-0000-0000-000000000001"}', true);
SELECT lives_ok(
  $$ UPDATE slots SET estado = 'bloqueado' WHERE fecha = (now() AT TIME ZONE 'America/Costa_Rica')::date + 1 AND hora_inicio = '19:00' $$,
  'bloquea un horario libre'
);
SELECT lives_ok(
  $$ UPDATE slots SET precio = 18000 WHERE fecha = (now() AT TIME ZONE 'America/Costa_Rica')::date + 1 AND hora_inicio = '20:00' $$,
  'cambia el precio de un horario libre'
);
SELECT throws_ok(
  $$ UPDATE slots SET estado = 'disponible' WHERE fecha = (now() AT TIME ZONE 'America/Costa_Rica')::date + 1 AND hora_inicio = '18:00' $$,
  'P0001', NULL, 'no libera a mano un horario con una reserva en curso'
);
SELECT throws_ok(
  $$ UPDATE slots SET precio = 1 WHERE fecha = (now() AT TIME ZONE 'America/Costa_Rica')::date + 1 AND hora_inicio = '18:00' $$,
  'P0001', NULL, 'no cambia el precio de un horario retenido'
);
SELECT ok(retirar_slots_de_regla('e5000000-0000-0000-0000-000000000001') >= 78, 'al retirar la regla se van los libres');
RESET ROLE;
SELECT is((SELECT count(*)::int FROM slots WHERE regla_recurrente_id = 'e5000000-0000-0000-0000-000000000001' AND estado <> 'disponible'), 2,
  'quedan el reservado y el bloqueado');

SELECT * FROM finish();
ROLLBACK;
