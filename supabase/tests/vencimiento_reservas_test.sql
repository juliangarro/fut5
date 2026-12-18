-- S5 (odd/tasks/fase-1-2.md): una reserva `creada` vence y libera el slot,
-- y el vencimiento se puede pedir "al vuelo" con la sesión de cualquier
-- usuario sin abrir la puerta a que un usuario cambie estados a mano.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(7);

INSERT INTO auth.users (id, email) VALUES
  ('d0000000-0000-0000-0000-000000000001', 'f1@example.com'),
  ('d0000000-0000-0000-0000-000000000004', 'f2@example.com');
INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES ('d0000000-0000-0000-0000-000000000002', 'adm@example.com', '{"rol":"admin_cancha"}'::jsonb);
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe)
VALUES ('e0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', 'C', '8888');
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES
  ('f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', current_date + 3, '18:00', '19:00', 10000),
  ('f0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', current_date + 4, '18:00', '19:00', 10000);

INSERT INTO reservas (id, futbolero_id, slot_id, monto)
VALUES ('aa000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 10000);

SELECT ok(
  (SELECT expira_at BETWEEN now() + interval '29 minutes' AND now() + interval '31 minutes'
   FROM reservas WHERE id = 'aa000000-0000-0000-0000-000000000001'),
  'una reserva creada nace con 30 min para pagar'
);

UPDATE reservas SET modo_cobro = 'grupal', token_cobro = gen_random_uuid(), cantidad_aportes = 5
WHERE id = 'aa000000-0000-0000-0000-000000000001';
SELECT ok(
  (SELECT expira_at BETWEEN now() + interval '23 hours 59 minutes' AND now() + interval '24 hours 1 minute'
   FROM reservas WHERE id = 'aa000000-0000-0000-0000-000000000001'),
  'al pasar a cobro grupal, tiene 24 h (el partido es en 3 días)'
);

-- Simular que pasó el plazo (como operación de sistema, sin sesión).
INSERT INTO reservas (id, futbolero_id, slot_id, monto)
VALUES ('aa000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002', 10000);
UPDATE reservas SET expira_at = now() - interval '1 minute' WHERE id = 'aa000000-0000-0000-0000-000000000002';

-- Otro futbolero, con su propia sesión, pide el vencimiento al vuelo.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-000000000004"}', true);
SELECT lives_ok($$ SELECT expirar_reservas_vencidas() $$, 'cualquier sesión puede pedir el vencimiento al vuelo');
RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);

SELECT is((SELECT estado::text FROM reservas WHERE id = 'aa000000-0000-0000-0000-000000000002'), 'expirada', 'la creada vencida expira');
SELECT is((SELECT estado::text FROM slots WHERE id = 'f0000000-0000-0000-0000-000000000002'), 'disponible', 'y su slot se libera');
SELECT is((SELECT estado::text FROM reservas WHERE id = 'aa000000-0000-0000-0000-000000000001'), 'creada', 'la que no venció no se toca');

-- La marca de sistema no se filtra fuera de la función: un usuario sigue sin poder confirmar.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-000000000001"}', true);
SELECT throws_ok(
  $$ UPDATE reservas SET estado = 'confirmada' WHERE id = 'aa000000-0000-0000-0000-000000000001' $$,
  'P0001', NULL, 'después del vencimiento al vuelo, el futbolero sigue sin poder autoconfirmar'
);
RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);

SELECT * FROM finish();
ROLLBACK;
