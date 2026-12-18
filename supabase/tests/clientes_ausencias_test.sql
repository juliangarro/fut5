-- S15 (odd/tasks/fase-1-2.md): el dueño marca ausencias solo en partidos ya
-- empezados y ve sus clientes (con cuenta y manuales), no los de otros.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(7);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('a9000000-0000-0000-0000-000000000001', 'cli@example.com', '{"nombre":"Cliente Uno"}'),
  ('a9000000-0000-0000-0000-000000000002', 'due9@example.com', '{"rol":"admin_cancha"}'),
  ('a9000000-0000-0000-0000-000000000003', 'due9b@example.com', '{"rol":"admin_cancha"}');
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe) VALUES ('b9000000-0000-0000-0000-000000000001', 'a9000000-0000-0000-0000-000000000002', 'C9', '1');
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES
  ('c9000000-0000-0000-0000-000000000001', 'b9000000-0000-0000-0000-000000000001', current_date - 3, '18:00', '19:00', 1000),
  ('c9000000-0000-0000-0000-000000000002', 'b9000000-0000-0000-0000-000000000001', current_date + 3, '18:00', '19:00', 1000),
  ('c9000000-0000-0000-0000-000000000003', 'b9000000-0000-0000-0000-000000000001', current_date - 10, '18:00', '19:00', 1000);
INSERT INTO reservas (id, futbolero_id, slot_id, monto, estado, expira_at) VALUES
  ('d9000000-0000-0000-0000-000000000001', 'a9000000-0000-0000-0000-000000000001', 'c9000000-0000-0000-0000-000000000001', 1000, 'confirmada', now()),
  ('d9000000-0000-0000-0000-000000000002', 'a9000000-0000-0000-0000-000000000001', 'c9000000-0000-0000-0000-000000000002', 1000, 'confirmada', now());
INSERT INTO reservas (slot_id, monto, estado, origen, cliente_nombre, cliente_telefono)
VALUES ('c9000000-0000-0000-0000-000000000003', 5000, 'confirmada', 'manual', 'Juan Manual', '88880000');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a9000000-0000-0000-0000-000000000002"}', true);
SELECT lives_ok($$ UPDATE reservas SET asistencia = 'no_llego' WHERE id = 'd9000000-0000-0000-0000-000000000001' $$, 'marca ausencia de un partido ya jugado');
SELECT throws_ok($$ UPDATE reservas SET asistencia = 'llego' WHERE id = 'd9000000-0000-0000-0000-000000000002' $$, 'P0001', NULL, 'no marca un partido que todavía no empezó');
SELECT is((SELECT count(*)::int FROM clientes_de_admin()), 2, 've al cliente con cuenta y al manual');
SELECT is((SELECT ausencias FROM clientes_de_admin() WHERE futbolero_id = 'a9000000-0000-0000-0000-000000000001'), 1, 'cuenta la ausencia');
SELECT is((SELECT confirmadas FROM clientes_de_admin() WHERE futbolero_id = 'a9000000-0000-0000-0000-000000000001'), 2, 'cuenta sus reservas confirmadas');

SELECT set_config('request.jwt.claims', '{"sub":"a9000000-0000-0000-0000-000000000001"}', true);
SELECT throws_ok($$ UPDATE reservas SET asistencia = 'llego' WHERE id = 'd9000000-0000-0000-0000-000000000001' $$, 'P0001', NULL, 'el jugador no se marca asistencia');

SELECT set_config('request.jwt.claims', '{"sub":"a9000000-0000-0000-0000-000000000003"}', true);
SELECT is((SELECT count(*)::int FROM clientes_de_admin()), 0, 'otro dueño no ve estos clientes');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
