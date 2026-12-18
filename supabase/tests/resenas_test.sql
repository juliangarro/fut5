-- S6 (odd/tasks/fase-1-2.md): solo se califica una reserva confirmada cuyo
-- horario ya terminó (hora de Costa Rica), una vez, y en su propia cancha.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(5);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('a2000000-0000-0000-0000-000000000001', 'r1@example.com', '{"nombre":"Ana María Soto"}'),
  ('a2000000-0000-0000-0000-000000000002', 'radm@example.com', '{"rol":"admin_cancha"}');
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe) VALUES
  ('b2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000002', 'C1', '1'),
  ('b2000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000002', 'C2', '2');

-- Un horario que ya terminó (ayer, hora CR) y uno de mañana.
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES
  ('c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001',
   (now() AT TIME ZONE 'America/Costa_Rica')::date - 1, '10:00', '11:00', 1000),
  ('c2000000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-000000000001',
   (now() AT TIME ZONE 'America/Costa_Rica')::date + 1, '10:00', '11:00', 1000);

INSERT INTO reservas (id, futbolero_id, slot_id, monto, estado, expira_at) VALUES
  ('d2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000001', 1000, 'confirmada', now() + interval '1 day'),
  ('d2000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000002', 1000, 'confirmada', now() + interval '1 day');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a2000000-0000-0000-0000-000000000001"}', true);

SELECT lives_ok(
  $$ INSERT INTO calificaciones (cancha_id, futbolero_id, reserva_id, puntaje, comentario)
     VALUES ('b2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000001', 5, 'Buena') $$,
  'califica un partido que ya terminó'
);
SELECT throws_ok(
  $$ INSERT INTO calificaciones (cancha_id, futbolero_id, reserva_id, puntaje)
     VALUES ('b2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000002', 5) $$,
  '42501', NULL, 'no califica un partido que todavía no se jugó'
);
SELECT throws_ok(
  $$ INSERT INTO calificaciones (cancha_id, futbolero_id, reserva_id, puntaje)
     VALUES ('b2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000001', 4) $$,
  '23505', NULL, 'una sola reseña por reserva'
);
RESET ROLE;
-- La reserva d2…01 se jugó en C1; calificar C2 con esa reserva no vale.
DELETE FROM calificaciones;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a2000000-0000-0000-0000-000000000001"}', true);
SELECT throws_ok(
  $$ INSERT INTO calificaciones (cancha_id, futbolero_id, reserva_id, puntaje)
     VALUES ('b2000000-0000-0000-0000-000000000002', 'a2000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000001', 1) $$,
  '42501', NULL, 'no se usa una reserva de otra cancha para calificar'
);
RESET ROLE;

INSERT INTO calificaciones (cancha_id, futbolero_id, reserva_id, puntaje)
VALUES ('b2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'd2000000-0000-0000-0000-000000000001', 5);
SET LOCAL ROLE anon;
SELECT is((SELECT autor FROM resenas_de_cancha('b2000000-0000-0000-0000-000000000001')), 'Ana', 'la reseña pública muestra solo el nombre de pila');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
