-- S7: el dueño guarda su perfil de negocio pero no puede autoverificarse.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(4);
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('a3000000-0000-0000-0000-000000000001', 'neg@example.com', '{"rol":"admin_cancha"}'),
  ('a3000000-0000-0000-0000-000000000002', 'jug@example.com', '{}');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a3000000-0000-0000-0000-000000000001"}', true);
SELECT lives_ok($$ INSERT INTO perfiles_negocio (admin_id, nombre_negocio, telefono_contacto, verificado)
  VALUES ('a3000000-0000-0000-0000-000000000001', 'Canchas El Sol', '88887777', true) $$, 'el dueño crea su perfil');
SELECT is((SELECT verificado FROM perfiles_negocio), false, 'aunque mande verificado=true, nace sin verificar');
SELECT throws_ok($$ UPDATE perfiles_negocio SET verificado = true $$, 'P0001', NULL, 'no se autoverifica');
SELECT set_config('request.jwt.claims', '{"sub":"a3000000-0000-0000-0000-000000000002"}', true);
SELECT throws_ok($$ INSERT INTO perfiles_negocio (admin_id, nombre_negocio) VALUES ('a3000000-0000-0000-0000-000000000002', 'X jugador') $$,
  '42501', NULL, 'un jugador no crea perfil de negocio');
RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
