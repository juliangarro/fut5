-- S3 (odd/tasks/fase-1-2.md): la foto de perfil solo se sube en la carpeta
-- propia, y la privacidad del perfil nace cerrada ('amigos').
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(4);

INSERT INTO auth.users (id, email) VALUES
  ('a1000000-0000-0000-0000-000000000001', 'p1@example.com'),
  ('a1000000-0000-0000-0000-000000000002', 'p2@example.com');

SELECT is((SELECT visibilidad_perfil FROM usuarios WHERE id = 'a1000000-0000-0000-0000-000000000001'), 'amigos', 'el perfil nace visible solo para amigos');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-000000000001"}', true);
SELECT lives_ok(
  $$ INSERT INTO storage.objects (bucket_id, name) VALUES ('avatares', 'a1000000-0000-0000-0000-000000000001/x.jpg') $$,
  'sube a su propia carpeta'
);
SELECT throws_ok(
  $$ INSERT INTO storage.objects (bucket_id, name) VALUES ('avatares', 'a1000000-0000-0000-0000-000000000002/x.jpg') $$,
  '42501', NULL, 'no sube a la carpeta de otra persona'
);
SELECT throws_ok(
  $$ UPDATE usuarios SET posicion = 'arquero' WHERE id = 'a1000000-0000-0000-0000-000000000001' $$,
  '23514', NULL, 'posición fuera de la lista se rechaza'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
