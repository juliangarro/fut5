-- Prueba funcional en staging (18 dic): a las 22:12 la app ofrecía y dejaba
-- reservar los horarios de 19:00 a 21:00 del mismo día. La reserva nacía
-- vencida (expira_at = inicio del partido, ya pasado).
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(4);

INSERT INTO auth.users (id, email) VALUES ('a9000000-0000-0000-0000-000000000001', 'fp@example.com');
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('a9000000-0000-0000-0000-000000000002', 'ap@example.com', '{"rol":"admin_cancha"}');
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe) VALUES
  ('b9000000-0000-0000-0000-000000000001', 'a9000000-0000-0000-0000-000000000002', 'Pasado', '1');
-- Uno que empezó hace 2 horas (hora CR) y uno de mañana.
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio)
SELECT 'c9000000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-000000000001',
       (now() at time zone 'America/Costa_Rica' - interval '2 hours')::date,
       (now() at time zone 'America/Costa_Rica' - interval '2 hours')::time(0),
       (now() at time zone 'America/Costa_Rica' - interval '1 hour')::time(0), 20000;
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES
  ('c9000000-0000-0000-0000-000000000002', 'b9000000-0000-0000-0000-000000000001',
   (now() at time zone 'America/Costa_Rica')::date + 1, '10:00', '11:00', 20000);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a9000000-0000-0000-0000-000000000001"}', true);
SELECT throws_ok(
  $$ INSERT INTO reservas (futbolero_id, slot_id, monto) VALUES ('a9000000-0000-0000-0000-000000000001', 'c9000000-0000-0000-0000-000000000001', 20000) $$,
  '23514', NULL, 'un futbolero no reserva un horario que ya empezó'
);
SELECT lives_ok(
  $$ INSERT INTO reservas (futbolero_id, slot_id, monto) VALUES ('a9000000-0000-0000-0000-000000000001', 'c9000000-0000-0000-0000-000000000002', 20000) $$,
  'un horario futuro se reserva normal'
);
RESET ROLE;
SELECT is((SELECT estado::text FROM slots WHERE id = 'c9000000-0000-0000-0000-000000000001'), 'disponible', 'el horario pasado no queda retenido');

-- El dueño sí puede registrar un partido que ya se jugó (reserva manual).
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a9000000-0000-0000-0000-000000000002"}', true);
SELECT lives_ok(
  $$ INSERT INTO reservas (slot_id, monto, estado, origen, cliente_nombre) VALUES ('c9000000-0000-0000-0000-000000000001', 20000, 'confirmada', 'manual', 'Juan') $$,
  'el dueño registra un partido ya jugado como reserva manual'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
