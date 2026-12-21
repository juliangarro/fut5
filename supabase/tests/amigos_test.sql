-- S12 (odd/tasks/fase-1-2.md): solicitudes de amistad y privacidad del perfil.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(11);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('a7000000-0000-0000-0000-000000000001', 'ana@example.com', '{"nombre":"Ana Jiménez"}'),
  ('a7000000-0000-0000-0000-000000000002', 'beto@example.com', '{"nombre":"Beto Ramírez"}'),
  ('a7000000-0000-0000-0000-000000000003', 'caro@example.com', '{"nombre":"Caro Soto"}'),
  ('a7000000-0000-0000-0000-000000000004', 'dueno@example.com', '{"nombre":"Dueño Ana","rol":"admin_cancha"}');
UPDATE usuarios SET posicion = 'portero' WHERE id = 'a7000000-0000-0000-0000-000000000002';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"a7000000-0000-0000-0000-000000000001"}', true);
SELECT is((SELECT count(*)::int FROM buscar_jugadores('RAMIREZ')), 1, 'la búsqueda ignora tildes y mayúsculas');
SELECT is((SELECT count(*)::int FROM buscar_jugadores('ana')), 0, 'no se encuentra a sí misma ni a dueños de cancha');
SELECT is((SELECT posicion FROM perfil_de_jugador('a7000000-0000-0000-0000-000000000002')), NULL, 'perfil cerrado: sin posición');

SELECT lives_ok($$ INSERT INTO amistades (solicitante_id, receptor_id) VALUES ('a7000000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000002') $$, 'Ana le pide amistad a Beto');
SELECT throws_ok($$ INSERT INTO amistades (solicitante_id, receptor_id) VALUES ('a7000000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000004') $$, '42501', NULL, 'no se agrega a un dueño de cancha');
UPDATE amistades SET estado = 'aceptada';
SELECT is((SELECT estado FROM amistades), 'pendiente', 'Ana no puede aceptar su propia solicitud (RLS no la deja tocar la fila)');

SELECT set_config('request.jwt.claims', '{"sub":"a7000000-0000-0000-0000-000000000002"}', true);
SELECT throws_ok($$ INSERT INTO amistades (solicitante_id, receptor_id) VALUES ('a7000000-0000-0000-0000-000000000002', 'a7000000-0000-0000-0000-000000000001') $$, '23505', NULL, 'no hay una segunda relación en sentido contrario');
SELECT lives_ok($$ UPDATE amistades SET estado = 'aceptada' $$, 'Beto acepta');

SELECT set_config('request.jwt.claims', '{"sub":"a7000000-0000-0000-0000-000000000001"}', true);
SELECT is((SELECT posicion FROM perfil_de_jugador('a7000000-0000-0000-0000-000000000002')), 'portero', 'entre amigos se ve el detalle');

SELECT set_config('request.jwt.claims', '{"sub":"a7000000-0000-0000-0000-000000000003"}', true);
SELECT is((SELECT count(*)::int FROM amistades), 0, 'un tercero no ve la amistad ajena');
SELECT is((SELECT detalle_visible FROM perfil_de_jugador('a7000000-0000-0000-0000-000000000002')), false, 'para un tercero el perfil sigue cerrado');
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
