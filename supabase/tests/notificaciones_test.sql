-- S11: cada quien ve solo sus avisos y solo puede marcarlos como leídos.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(4);
INSERT INTO auth.users (id, email) VALUES
  ('a6000000-0000-0000-0000-000000000001', 'n1@example.com'),
  ('a6000000-0000-0000-0000-000000000002', 'n2@example.com');
INSERT INTO notificaciones (id, user_id, tipo, canal, titulo, cuerpo, url) VALUES
  ('f6000000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000001', 't', 'in_app', 'Hola', 'C', '/x');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a6000000-0000-0000-0000-000000000002"}', true);
SELECT is((SELECT count(*)::int FROM notificaciones), 0, 'no ve avisos ajenos');
SELECT set_config('request.jwt.claims', '{"sub":"a6000000-0000-0000-0000-000000000001"}', true);
SELECT lives_ok($$ UPDATE notificaciones SET leida_at = now() $$, 'marca su aviso como leído');
SELECT throws_ok($$ UPDATE notificaciones SET url = '/phishing' $$, 'P0001', NULL, 'no cambia el contenido del aviso');
SELECT throws_ok($$ INSERT INTO notificaciones (user_id, tipo, canal, titulo, cuerpo) VALUES ('a6000000-0000-0000-0000-000000000002', 't', 'in_app', 'x', 'y') $$,
  '42501', NULL, 'un usuario no crea avisos');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
