-- S9 (odd/tasks/fase-1-2.md): el dueño carga reservas hechas fuera de la
-- app, y se cierra el hueco de insertar una reserva ya confirmada o con
-- otro monto desde el cliente del futbolero.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(9);

INSERT INTO auth.users (id, email) VALUES ('a4000000-0000-0000-0000-000000000001', 'fm@example.com');
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('a4000000-0000-0000-0000-000000000002', 'am@example.com', '{"rol":"admin_cancha"}'),
  ('a4000000-0000-0000-0000-000000000003', 'am2@example.com', '{"rol":"admin_cancha"}');
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe) VALUES
  ('b4000000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-000000000002', 'Mía', '1');
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES
  ('c4000000-0000-0000-0000-000000000001', 'b4000000-0000-0000-0000-000000000001', current_date + 2, '18:00', '19:00', 20000),
  ('c4000000-0000-0000-0000-000000000002', 'b4000000-0000-0000-0000-000000000001', current_date + 3, '18:00', '19:00', 20000),
  ('c4000000-0000-0000-0000-000000000003', 'b4000000-0000-0000-0000-000000000001', current_date + 4, '18:00', '19:00', 20000);

SET LOCAL ROLE authenticated;

-- Futbolero: no puede insertar una reserva ya confirmada.
SELECT set_config('request.jwt.claims', '{"sub":"a4000000-0000-0000-0000-000000000001"}', true);
SELECT throws_ok(
  $$ INSERT INTO reservas (futbolero_id, slot_id, monto, estado) VALUES ('a4000000-0000-0000-0000-000000000001', 'c4000000-0000-0000-0000-000000000001', 20000, 'confirmada') $$,
  '42501', NULL, 'un futbolero no inserta una reserva confirmada'
);
SELECT lives_ok(
  $$ INSERT INTO reservas (id, futbolero_id, slot_id, monto) VALUES ('d4000000-0000-0000-0000-000000000009', 'a4000000-0000-0000-0000-000000000001', 'c4000000-0000-0000-0000-000000000003', 1) $$,
  'el futbolero reserva normal'
);
RESET ROLE;
SELECT is((SELECT monto::int FROM reservas WHERE id = 'd4000000-0000-0000-0000-000000000009'), 20000, 'aunque mande otro monto, se cobra el precio del horario');

-- Dueño de otra cancha no carga manuales acá.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a4000000-0000-0000-0000-000000000003"}', true);
SELECT throws_ok(
  $$ INSERT INTO reservas (slot_id, monto, estado, origen, cliente_nombre) VALUES ('c4000000-0000-0000-0000-000000000001', 20000, 'confirmada', 'manual', 'Juan') $$,
  '42501', NULL, 'un dueño no carga reservas en canchas ajenas'
);

-- Dueño de la cancha carga una manual.
SELECT set_config('request.jwt.claims', '{"sub":"a4000000-0000-0000-0000-000000000002"}', true);
SELECT lives_ok(
  $$ INSERT INTO reservas (id, slot_id, monto, estado, origen, cliente_nombre, cliente_telefono)
     VALUES ('d4000000-0000-0000-0000-000000000001', 'c4000000-0000-0000-0000-000000000001', 15000, 'confirmada', 'manual', 'Juan Pérez', '88881111') $$,
  'el dueño carga una reserva manual'
);
RESET ROLE;
SELECT is((SELECT estado::text FROM slots WHERE id = 'c4000000-0000-0000-0000-000000000001'), 'reservado', 'el horario queda reservado de una vez');
SELECT is((SELECT monto::int FROM reservas WHERE id = 'd4000000-0000-0000-0000-000000000001'), 15000, 'en una manual el dueño define el monto');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a4000000-0000-0000-0000-000000000002"}', true);
SELECT lives_ok($$ UPDATE reservas SET estado = 'cancelada' WHERE id = 'd4000000-0000-0000-0000-000000000001' $$, 'el dueño cancela su manual');
RESET ROLE;
SELECT is((SELECT estado::text FROM slots WHERE id = 'c4000000-0000-0000-0000-000000000001'), 'disponible', 'y el horario se libera');

SELECT * FROM finish();
ROLLBACK;
