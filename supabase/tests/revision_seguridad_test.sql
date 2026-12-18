-- Migración 25: regresión de los hallazgos de la revisión de seguridad.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(14);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('ac000000-0000-0000-0000-000000000001', 'rs1@example.com', '{}'),
  ('ac000000-0000-0000-0000-000000000002', 'rs2@example.com', '{"rol":"admin_cancha"}'),
  ('ac000000-0000-0000-0000-000000000003', 'rs3@example.com', '{}');
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe) VALUES
  ('bd000000-0000-0000-0000-000000000001', 'ac000000-0000-0000-0000-000000000002', 'A', '1'),
  ('bd000000-0000-0000-0000-000000000002', 'ac000000-0000-0000-0000-000000000002', 'B', '2');
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES
  ('ce000000-0000-0000-0000-000000000001', 'bd000000-0000-0000-0000-000000000001', current_date + 3, '18:00', '19:00', 1000),
  ('ce000000-0000-0000-0000-000000000002', 'bd000000-0000-0000-0000-000000000001', current_date + 4, '18:00', '19:00', 1000),
  ('ce000000-0000-0000-0000-000000000003', 'bd000000-0000-0000-0000-000000000001', current_date - 2, '18:00', '19:00', 1000);

-- 1. configuracion de solo lectura
SET LOCAL ROLE anon;
UPDATE configuracion SET valor = '100000' WHERE clave = 'ventana_pago_minutos';
RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);
SELECT is((SELECT valor FROM configuracion WHERE clave = 'ventana_pago_minutos'), '30', 'anon no cambia la configuración');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"ac000000-0000-0000-0000-000000000001"}', true);
SELECT is((SELECT count(*)::int FROM configuracion WHERE clave = 'cobro_grupal_habilitado'), 1, 'pero sí la lee');

-- 2. expira_at lo fija la base
INSERT INTO reservas (id, futbolero_id, slot_id, monto, expira_at)
VALUES ('de000000-0000-0000-0000-000000000001', 'ac000000-0000-0000-0000-000000000001', 'ce000000-0000-0000-0000-000000000001', 1000, '2999-01-01');
SELECT ok((SELECT expira_at < now() + interval '31 minutes' FROM reservas WHERE id = 'de000000-0000-0000-0000-000000000001'), 'un expira_at enviado por el cliente se ignora');
SELECT throws_ok($$ UPDATE reservas SET expira_at = NULL WHERE id = 'de000000-0000-0000-0000-000000000001' $$, 'P0001', NULL, 'tampoco se cambia después');

-- 4. cobro grupal: plazo acotado
UPDATE reservas SET modo_cobro = 'grupal', token_cobro = gen_random_uuid(), cantidad_aportes = 4 WHERE id = 'de000000-0000-0000-0000-000000000001';
SELECT ok((SELECT expira_at <= now() + interval '24 hours 1 minute' FROM reservas WHERE id = 'de000000-0000-0000-0000-000000000001'), 'el cobro grupal retiene como máximo 24 h');
RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);

-- 3. revivir una reserva expirada
INSERT INTO reservas (id, futbolero_id, slot_id, monto)
VALUES ('de000000-0000-0000-0000-000000000002', 'ac000000-0000-0000-0000-000000000001', 'ce000000-0000-0000-0000-000000000002', 1000);
UPDATE reservas SET estado = 'expirada' WHERE id = 'de000000-0000-0000-0000-000000000002';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"ac000000-0000-0000-0000-000000000001"}', true);
SELECT throws_ok($$ UPDATE reservas SET comprobante_url = 'x' WHERE id = 'de000000-0000-0000-0000-000000000002' $$, 'P0001', NULL, 'una reserva expirada no se revive subiendo comprobante');
RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);
SELECT is((SELECT estado::text FROM slots WHERE id = 'ce000000-0000-0000-0000-000000000002'), 'disponible', 'y el horario sigue libre');

-- 6. reseña no se mueve de cancha
INSERT INTO reservas (id, futbolero_id, slot_id, monto) VALUES ('de000000-0000-0000-0000-000000000003', 'ac000000-0000-0000-0000-000000000001', 'ce000000-0000-0000-0000-000000000003', 1000);
UPDATE reservas SET estado = 'confirmada' WHERE id = 'de000000-0000-0000-0000-000000000003';
INSERT INTO calificaciones (cancha_id, futbolero_id, reserva_id, puntaje) VALUES ('bd000000-0000-0000-0000-000000000001', 'ac000000-0000-0000-0000-000000000001', 'de000000-0000-0000-0000-000000000003', 5);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"ac000000-0000-0000-0000-000000000001"}', true);
SELECT throws_ok($$ UPDATE calificaciones SET cancha_id = 'bd000000-0000-0000-0000-000000000002', puntaje = 1 $$, 'P0001', NULL, 'una reseña no se muda a otra cancha');
SELECT lives_ok($$ UPDATE calificaciones SET puntaje = 4 $$, 'pero sí se edita el puntaje');

-- 5. helpers de amistad no se llaman con ids ajenos
SELECT throws_ok($$ SELECT son_amigos('ac000000-0000-0000-0000-000000000001', 'ac000000-0000-0000-0000-000000000003') $$, '42501', NULL, 'son_amigos no es consultable');
RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);

-- 9. horarios superpuestos
SELECT throws_ok($$ INSERT INTO slots (cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES ('bd000000-0000-0000-0000-000000000001', current_date + 3, '18:30', '19:30', 1000) $$,
  '23P01', NULL, 'no se crea un horario que se pisa con otro');
SELECT lives_ok($$ INSERT INTO slots (cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES ('bd000000-0000-0000-0000-000000000001', current_date + 3, '19:00', '20:00', 1000) $$,
  'uno que empieza justo cuando termina el otro sí');
INSERT INTO reglas_horario (cancha_id, dias_semana, hora_inicio, hora_fin, duracion_bloque_minutos, precio)
VALUES ('bd000000-0000-0000-0000-000000000001', '{0,1,2,3,4,5,6}', '17:30', '20:30', 90, 1000);
SELECT lives_ok($$ SELECT generar_slots_desde_reglas('bd000000-0000-0000-0000-000000000001') $$, 'el generador salta los bloques que se pisan');
SELECT is((
  SELECT count(*)::int FROM slots a JOIN slots b ON a.cancha_id = b.cancha_id AND a.fecha = b.fecha AND a.id < b.id
  AND a.hora_inicio < b.hora_fin AND b.hora_inicio < a.hora_fin), 0, 'no quedó ningún par superpuesto');

SELECT * FROM finish();
ROLLBACK;
