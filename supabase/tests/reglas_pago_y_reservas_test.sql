-- Migración 31: pago entre varios, tope de reservas, columnas de sistema y
-- datos visibles para el dueño.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(42);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('a7000000-0000-0000-0000-000000000001', 'rp-dueno@example.com', '{"rol":"admin_cancha"}'),
  ('a7000000-0000-0000-0000-000000000002', 'rp-ana@example.com', '{"nombre":"Ana"}'),
  ('a7000000-0000-0000-0000-000000000003', 'rp-otro@example.com', '{"rol":"admin_cancha"}');
UPDATE usuarios SET telefono = '88881111' WHERE id = 'a7000000-0000-0000-0000-000000000002';
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe) VALUES
  ('a7100000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000001', 'RP', '88887777');
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio)
SELECT ('a7200000-0000-0000-0000-00000000000' || i)::uuid, 'a7100000-0000-0000-0000-000000000001', current_date + 2 + i, '18:00', '19:00', 20000
FROM generate_series(1, 7) i;

CREATE FUNCTION pg_temp.como(p text) RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('request.jwt.claims', CASE WHEN p = '' THEN '' ELSE json_build_object('sub', p)::text END, true) $$;

-- Pago entre 3 de 20.000: 6.667 + 6.667 + 6.666
SELECT pg_temp.como('a7000000-0000-0000-0000-000000000002');
SET LOCAL ROLE authenticated;
INSERT INTO reservas (id, futbolero_id, slot_id, monto) VALUES
  ('a7300000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000002', 'a7200000-0000-0000-0000-000000000001', 1);
UPDATE reservas SET modo_cobro = 'grupal', token_cobro = 'a7400000-0000-0000-0000-000000000001', cantidad_aportes = 3
  WHERE id = 'a7300000-0000-0000-0000-000000000001';
SELECT throws_ok($$ SELECT * FROM crear_aporte('a7400000-0000-0000-0000-000000000001', 'X') $$, '42501', NULL, 'un usuario no llama crear_aporte directo');
SELECT throws_ok($$ SELECT monto_proximo_aporte('a7400000-0000-0000-0000-000000000001') $$, '42501', NULL, 'ni monto_proximo_aporte');
RESET ROLE; SELECT pg_temp.como('');
SET LOCAL ROLE service_role;
SELECT throws_ok($$ SELECT * FROM crear_aporte(gen_random_uuid(), 'X') $$, 'DC404', NULL, 'un token inventado no existe');
SELECT is((SELECT monto FROM crear_aporte('a7400000-0000-0000-0000-000000000001', 'Uno')), 6667, 'el primero paga su parte');
SELECT is((SELECT count(*)::int FROM generate_series(1, 70) i, LATERAL crear_aporte('a7400000-0000-0000-0000-000000000001', 'Relleno' || i)), 70, 'nombres sin comprobante no llenan el cobro');
SELECT ok((SELECT count(*) <= 60 FROM aportes), 'y no se acumulan sin límite');
DELETE FROM aportes;
SELECT crear_aporte('a7400000-0000-0000-0000-000000000001', 'Uno');
SELECT crear_aporte('a7400000-0000-0000-0000-000000000001', 'Dos');
UPDATE aportes SET estado = 'comprobante_subido';
SELECT is(monto_proximo_aporte('a7400000-0000-0000-0000-000000000001'), 6666, 'el último paga solo lo que falta');
SELECT is((SELECT monto FROM crear_aporte('a7400000-0000-0000-0000-000000000001', 'Tres')), 6666, 'y puede entrar');
UPDATE aportes SET estado = 'comprobante_subido' WHERE nombre = 'Tres';
SELECT throws_ok($$ SELECT * FROM crear_aporte('a7400000-0000-0000-0000-000000000001', 'Cuatro') $$, 'DC409', NULL, 'cubierto el monto, no entra nadie más');
UPDATE aportes SET estado = 'confirmado' WHERE nombre = 'Uno';
RESET ROLE;

-- Con pagos, no vence ni se cancela
UPDATE reservas SET expira_at = now() - interval '1 minute' WHERE id = 'a7300000-0000-0000-0000-000000000001';
SELECT expirar_reservas_vencidas();
SELECT is((SELECT estado::text FROM reservas WHERE id = 'a7300000-0000-0000-0000-000000000001'), 'creada', 'con pagos no vence');
SELECT is((SELECT estado::text FROM slots WHERE id = 'a7200000-0000-0000-0000-000000000001'), 'retenido', 'y la hora sigue apartada');
SELECT pg_temp.como('a7000000-0000-0000-0000-000000000002');
SET LOCAL ROLE authenticated;
SELECT throws_ok($$ UPDATE reservas SET estado = 'cancelada' WHERE id = 'a7300000-0000-0000-0000-000000000001' $$, 'DC409', NULL, 'quien organiza no cancela con pagos');
SELECT throws_ok($$ UPDATE reservas SET cantidad_aportes = 30 WHERE id = 'a7300000-0000-0000-0000-000000000001' $$, 'DC409', NULL, 'ni cambia entre cuántos');
SELECT throws_ok($$ UPDATE reservas SET modo_cobro = 'individual' WHERE id = 'a7300000-0000-0000-0000-000000000001' $$, 'DC409', NULL, 'ni el modo de cobro');
RESET ROLE; SELECT pg_temp.como('');
SELECT throws_ok($$ UPDATE aportes SET estado = 'rechazado' WHERE nombre = 'Uno' $$, 'DC409', NULL, 'un aporte confirmado no se rechaza después');
UPDATE aportes SET estado = 'confirmado' WHERE nombre IN ('Dos', 'Tres');
SELECT is((SELECT estado::text FROM reservas WHERE id = 'a7300000-0000-0000-0000-000000000001'), 'confirmada', 'con los tres pagos se confirma sola');

-- Si se rechazan todos los comprobantes, sí vence
INSERT INTO reservas (id, futbolero_id, slot_id, monto, modo_cobro) VALUES
  ('a7300000-0000-0000-0000-000000000002', 'a7000000-0000-0000-0000-000000000002', 'a7200000-0000-0000-0000-000000000002', 1, 'grupal');
UPDATE reservas SET expira_at = now() - interval '1 minute' WHERE id = 'a7300000-0000-0000-0000-000000000002';
INSERT INTO aportes (reserva_id, nombre, monto, estado) VALUES
  ('a7300000-0000-0000-0000-000000000002', 'Rechazada', 10000, 'rechazado'),
  ('a7300000-0000-0000-0000-000000000002', 'SinPagar', 10000, 'pendiente');
SELECT expirar_reservas_vencidas();
SELECT is((SELECT estado::text FROM reservas WHERE id = 'a7300000-0000-0000-0000-000000000002'), 'expirada', 'sin pagos vigentes sí vence');
SELECT throws_ok($$ UPDATE aportes SET estado = 'comprobante_subido' WHERE nombre = 'SinPagar' $$, 'DC409', NULL, 'y no entra un comprobante tarde');

-- Con pagos incompletos se cierra al empezar el partido, salvo uno en revisión
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES
  ('a7200000-0000-0000-0000-000000000008', 'a7100000-0000-0000-0000-000000000001', current_date + 20, '18:00', '19:00', 20000);
INSERT INTO reservas (id, futbolero_id, slot_id, monto, modo_cobro) VALUES
  ('a7300000-0000-0000-0000-000000000008', 'a7000000-0000-0000-0000-000000000002', 'a7200000-0000-0000-0000-000000000008', 1, 'grupal');
UPDATE reservas SET expira_at = now() - interval '1 minute' WHERE id = 'a7300000-0000-0000-0000-000000000008';
INSERT INTO aportes (reserva_id, nombre, monto, estado) VALUES
  ('a7300000-0000-0000-0000-000000000008', 'Pago', 5000, 'confirmado'),
  ('a7300000-0000-0000-0000-000000000008', 'Revision', 5000, 'comprobante_subido');
UPDATE slots SET fecha = current_date - 2 WHERE id = 'a7200000-0000-0000-0000-000000000008';
SELECT expirar_reservas_vencidas();
SELECT is((SELECT estado::text FROM reservas WHERE id = 'a7300000-0000-0000-0000-000000000008'), 'creada', 'un comprobante en revisión no vence ni después del partido');
UPDATE aportes SET estado = 'rechazado' WHERE nombre = 'Revision';
SELECT expirar_reservas_vencidas();
SELECT is((SELECT estado::text FROM reservas WHERE id = 'a7300000-0000-0000-0000-000000000008'), 'expirada', 'sin nada en revisión se cierra al empezar el partido');

-- Tope y comprobante real
SELECT pg_temp.como('a7000000-0000-0000-0000-000000000002');
SET LOCAL ROLE authenticated;
INSERT INTO reservas (id, futbolero_id, slot_id, monto) VALUES
  ('a7300000-0000-0000-0000-000000000003', 'a7000000-0000-0000-0000-000000000002', 'a7200000-0000-0000-0000-000000000003', 1),
  ('a7300000-0000-0000-0000-000000000004', 'a7000000-0000-0000-0000-000000000002', 'a7200000-0000-0000-0000-000000000004', 1),
  ('a7300000-0000-0000-0000-000000000005', 'a7000000-0000-0000-0000-000000000002', 'a7200000-0000-0000-0000-000000000005', 1);
SELECT throws_ok($$ INSERT INTO reservas (futbolero_id, slot_id, monto) VALUES ('a7000000-0000-0000-0000-000000000002', 'a7200000-0000-0000-0000-000000000006', 1) $$, 'DC429', NULL, 'la cuarta sin confirmar se rechaza');
SELECT is((SELECT estado::text FROM slots WHERE id = 'a7200000-0000-0000-0000-000000000006'), 'disponible', 'y no retiene la hora');
UPDATE reservas SET estado = 'cancelada' WHERE id = 'a7300000-0000-0000-0000-000000000005';
SELECT lives_ok($$ INSERT INTO reservas (futbolero_id, slot_id, monto) VALUES ('a7000000-0000-0000-0000-000000000002', 'a7200000-0000-0000-0000-000000000006', 1) $$, 'al soltar una, puede apartar otra');
SELECT throws_ok($$ INSERT INTO reservas (futbolero_id, slot_id, monto) VALUES ('a7000000-0000-0000-0000-000000000003', 'a7200000-0000-0000-0000-000000000007', 1) $$, '42501', NULL, 'nadie reserva a nombre de otro');
RESET ROLE; SELECT pg_temp.como('');
UPDATE reservas SET expira_at = now() - interval '1 minute' WHERE slot_id = 'a7200000-0000-0000-0000-000000000006';
SELECT pg_temp.como('a7000000-0000-0000-0000-000000000002');
SET LOCAL ROLE authenticated;
SELECT lives_ok($$ INSERT INTO reservas (futbolero_id, slot_id, monto) VALUES ('a7000000-0000-0000-0000-000000000002', 'a7200000-0000-0000-0000-000000000007', 1) $$, 'una vencida no cuenta para el tope');
SELECT is((SELECT estado::text FROM reservas WHERE slot_id = 'a7200000-0000-0000-0000-000000000006'), 'expirada', 'y queda cerrada: no se puede revivir');
SELECT throws_ok($$ UPDATE reservas SET comprobante_url = 'inventado.jpg' WHERE id = 'a7300000-0000-0000-0000-000000000003' $$, 'P0001', NULL, 'un comprobante inventado no pasa');
SELECT throws_ok($$ UPDATE reservas SET comprobante_url = 'a7300000-0000-0000-0000-000000000003/no-esta.jpg' WHERE id = 'a7300000-0000-0000-0000-000000000003' $$, 'P0001', NULL, 'ni una ruta propia sin archivo');
INSERT INTO storage.objects (bucket_id, name) VALUES ('comprobantes', 'a7300000-0000-0000-0000-000000000003/c.jpg');
SELECT throws_ok($$ UPDATE reservas SET comprobante_url = 'a7300000-0000-0000-0000-000000000003/c.jpg' WHERE id = 'a7300000-0000-0000-0000-000000000004' $$, 'P0001', NULL, 'ni el archivo de otra reserva');
SELECT lives_ok($$ UPDATE reservas SET comprobante_url = 'a7300000-0000-0000-0000-000000000003/c.jpg' WHERE id = 'a7300000-0000-0000-0000-000000000003' $$, 'con el archivo subido sí');

-- Columnas de sistema
SELECT throws_ok($$ UPDATE usuarios SET email = 'ajeno@example.com' WHERE id = auth.uid() $$, 'P0001', NULL, 'el correo del perfil no se cambia');
SELECT lives_ok($$ UPDATE usuarios SET nombre = 'Ana R' WHERE id = auth.uid() $$, 'el nombre sí');
SELECT pg_temp.como('a7000000-0000-0000-0000-000000000001');
SELECT throws_ok($$ UPDATE canchas SET rating_promedio = 5 $$, 'P0001', NULL, 'el dueño no fija su calificación');
SELECT lives_ok($$ UPDATE canchas SET descripcion = 'x' $$, 'pero edita el resto');
INSERT INTO canchas (admin_id, nombre, numero_sinpe, rating_promedio) VALUES (auth.uid(), 'Nueva', '88887777', 5);
SELECT is((SELECT rating_promedio FROM canchas WHERE nombre = 'Nueva'), 0::numeric, 'una cancha nueva empieza sin calificación');

-- Datos del jugador para el dueño
SELECT is((SELECT count(*)::int FROM usuarios WHERE id = 'a7000000-0000-0000-0000-000000000002'), 0, 'el dueño no lee la fila del jugador');
SELECT results_eq($$ SELECT nombre, telefono FROM jugadores_de_mis_canchas(ARRAY['a7000000-0000-0000-0000-000000000002'::uuid]) $$,
  $$ VALUES ('Ana R'::text, '88881111'::text) $$, 've nombre y teléfono de quien pagó');
SELECT pg_temp.como('a7000000-0000-0000-0000-000000000003');
SELECT is((SELECT count(*)::int FROM jugadores_de_mis_canchas(ARRAY['a7000000-0000-0000-0000-000000000002'::uuid])), 0, 'otro dueño no ve nada');
RESET ROLE; SELECT pg_temp.como('');
UPDATE reservas SET comprobante_subido_at = NULL, estado = 'expirada' WHERE futbolero_id = 'a7000000-0000-0000-0000-000000000002';
SELECT pg_temp.como('a7000000-0000-0000-0000-000000000001');
SET LOCAL ROLE authenticated;
SELECT is((SELECT telefono FROM jugadores_de_mis_canchas(ARRAY['a7000000-0000-0000-0000-000000000002'::uuid])), NULL, 'sin pago, no ve el teléfono');
RESET ROLE; SELECT pg_temp.como('');

-- Borrar la cuenta
UPDATE slots SET estado = 'disponible' WHERE id = 'a7200000-0000-0000-0000-000000000007';
INSERT INTO reservas (id, futbolero_id, slot_id, monto, modo_cobro) VALUES
  ('a7300000-0000-0000-0000-000000000009', 'a7000000-0000-0000-0000-000000000002', 'a7200000-0000-0000-0000-000000000007', 1, 'grupal');
INSERT INTO aportes (reserva_id, nombre, monto, estado) VALUES ('a7300000-0000-0000-0000-000000000009', 'P', 10, 'confirmado');
SELECT lives_ok($$ DELETE FROM auth.users WHERE id = 'a7000000-0000-0000-0000-000000000002' $$, 'se puede borrar una cuenta con pagos entre varios');
SELECT is((SELECT estado::text FROM slots WHERE id = 'a7200000-0000-0000-0000-000000000007'), 'disponible', 'y su hora queda libre');
SELECT is((SELECT count(*)::int FROM aportes WHERE nombre = 'P'), 0, 'sin aportes sueltos');

SELECT * FROM finish();
ROLLBACK;
