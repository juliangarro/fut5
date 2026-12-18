-- Migración 24: sin sesión no se puede llamar a las funciones que escriben
-- o leen datos de usuarios.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(5);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ('ab000000-0000-0000-0000-000000000001', 'perm@example.com', '{"rol":"admin_cancha"}');
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe) VALUES ('bc000000-0000-0000-0000-000000000001', 'ab000000-0000-0000-0000-000000000001', 'P', '1');
INSERT INTO reglas_horario (id, cancha_id, dias_semana, hora_inicio, hora_fin, precio)
VALUES ('cd000000-0000-0000-0000-000000000001', 'bc000000-0000-0000-0000-000000000001', '{0,1,2,3,4,5,6}', '18:00', '20:00', 1000);
SELECT generar_slots_desde_reglas('bc000000-0000-0000-0000-000000000001');

SET LOCAL ROLE anon;
SELECT throws_ok($$ SELECT retirar_slots_de_regla('cd000000-0000-0000-0000-000000000001') $$, '42501', NULL, 'anon no borra horarios');
SELECT throws_ok($$ SELECT generar_slots_desde_reglas(NULL) $$, '42501', NULL, 'anon no genera horarios');
SELECT throws_ok($$ SELECT * FROM buscar_jugadores('ana') $$, '42501', NULL, 'anon no busca jugadores');
SELECT lives_ok($$ SELECT * FROM resenas_de_cancha('bc000000-0000-0000-0000-000000000001') $$, 'anon sí lee reseñas públicas');
RESET ROLE;
SELECT ok((SELECT count(*) FROM slots WHERE cancha_id = 'bc000000-0000-0000-0000-000000000001') > 0, 'los horarios siguen ahí');

SELECT * FROM finish();
ROLLBACK;
