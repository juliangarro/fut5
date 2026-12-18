-- S13 + S14 (odd/tasks/fase-1-2.md): equipos con enlace de invitación y
-- confirmación de asistencia al partido.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(11);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('a8000000-0000-0000-0000-000000000001', 'cap@example.com', '{"nombre":"Capi"}'),
  ('a8000000-0000-0000-0000-000000000002', 'mem@example.com', '{"nombre":"Memo"}'),
  ('a8000000-0000-0000-0000-000000000003', 'otro@example.com', '{"nombre":"Otro"}'),
  ('a8000000-0000-0000-0000-000000000004', 'adm8@example.com', '{"rol":"admin_cancha"}');
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe) VALUES ('b8000000-0000-0000-0000-000000000001', 'a8000000-0000-0000-0000-000000000004', 'Cancha 8', '1');
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES
  ('c8000000-0000-0000-0000-000000000001', 'b8000000-0000-0000-0000-000000000001', current_date + 2, '19:00', '20:00', 20000);
INSERT INTO reservas (id, futbolero_id, slot_id, monto) VALUES
  ('d8000000-0000-0000-0000-000000000001', 'a8000000-0000-0000-0000-000000000001', 'c8000000-0000-0000-0000-000000000001', 20000);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a8000000-0000-0000-0000-000000000001"}', true);
SELECT lives_ok($$ INSERT INTO equipos (id, nombre, capitan_id) VALUES ('e8000000-0000-0000-0000-000000000001', 'Los Pibes', 'a8000000-0000-0000-0000-000000000001') $$, 'el capitán crea el equipo');
SELECT is((SELECT rol FROM equipo_miembros WHERE user_id = 'a8000000-0000-0000-0000-000000000001'), 'capitan', 'y queda como capitán');
SELECT throws_ok($$ INSERT INTO equipo_miembros (equipo_id, user_id) VALUES ('e8000000-0000-0000-0000-000000000001', 'a8000000-0000-0000-0000-000000000003') $$, '42501', NULL, 'no se mete gente sin el enlace');
SELECT lives_ok($$ INSERT INTO partidos (id, reserva_id, equipo_id, creado_por) VALUES ('f8000000-0000-0000-0000-000000000001', 'd8000000-0000-0000-0000-000000000001', 'e8000000-0000-0000-0000-000000000001', 'a8000000-0000-0000-0000-000000000001') $$, 'asocia su reserva al equipo');
RESET ROLE;

SELECT token_invitacion AS tok FROM equipos WHERE id = 'e8000000-0000-0000-0000-000000000001' \gset

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a8000000-0000-0000-0000-000000000002"}', true);
SELECT is((SELECT count(*)::int FROM equipos), 0, 'antes de unirse no ve el equipo');
SELECT is((SELECT miembros FROM equipo_por_invitacion(:'tok')), 1, 'con el enlace ve la vista previa');
SELECT is(unirse_a_equipo(:'tok'), 'e8000000-0000-0000-0000-000000000001'::uuid, 'se une con el enlace');
SELECT lives_ok($$ INSERT INTO partido_asistencia (partido_id, user_id, va) VALUES ('f8000000-0000-0000-0000-000000000001', 'a8000000-0000-0000-0000-000000000002', true) $$, 'confirma que va');
SELECT is((SELECT van FROM partidos_de_equipo('e8000000-0000-0000-0000-000000000001')), 1, 'el resumen cuenta quién va');

SELECT set_config('request.jwt.claims', '{"sub":"a8000000-0000-0000-0000-000000000003"}', true);
SELECT throws_ok($$ INSERT INTO partido_asistencia (partido_id, user_id, va) VALUES ('f8000000-0000-0000-0000-000000000001', 'a8000000-0000-0000-0000-000000000003', true) $$, '42501', NULL, 'alguien de afuera no responde');
SELECT is((SELECT count(*)::int FROM asistencia_de_partido('f8000000-0000-0000-0000-000000000001')), 0, 'ni ve la asistencia');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
