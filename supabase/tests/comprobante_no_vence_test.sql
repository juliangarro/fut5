-- Decisión de Julián (20 dic, opción B): un comprobante subido no vence; la
-- reserva solo se libera si el dueño la rechaza.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(5);

INSERT INTO auth.users (id, email) VALUES ('d1000000-0000-0000-0000-000000000001', 'fnv@example.com');
INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES ('d1000000-0000-0000-0000-000000000002', 'anv@example.com', '{"rol":"admin_cancha"}'::jsonb);
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe)
VALUES ('e1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000002', 'NV', '88887777');
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES
  ('f1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', current_date + 3, '18:00', '19:00', 10000);
INSERT INTO reservas (id, futbolero_id, slot_id, monto)
VALUES ('ab000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', 10000);

-- El jugador sube el comprobante.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"d1000000-0000-0000-0000-000000000001"}', true);
INSERT INTO storage.objects (bucket_id, name) VALUES ('comprobantes', 'ab000000-0000-0000-0000-000000000001/c.jpg');
UPDATE reservas SET comprobante_url = 'ab000000-0000-0000-0000-000000000001/c.jpg'
WHERE id = 'ab000000-0000-0000-0000-000000000001';
RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);

SELECT is((SELECT estado::text FROM reservas WHERE id = 'ab000000-0000-0000-0000-000000000001'), 'pendiente_validacion', 'con comprobante pasa a revisión');
SELECT ok((SELECT expira_at IS NULL FROM reservas WHERE id = 'ab000000-0000-0000-0000-000000000001'), 'y ya no tiene vencimiento');

-- Aunque alguien le hubiera puesto un plazo pasado, el vencimiento no la toca.
UPDATE reservas SET expira_at = now() - interval '1 hour' WHERE id = 'ab000000-0000-0000-0000-000000000001';
SELECT expirar_reservas_vencidas();
SELECT is((SELECT estado::text FROM reservas WHERE id = 'ab000000-0000-0000-0000-000000000001'), 'pendiente_validacion', 'el vencimiento no libera una reserva en revisión');
SELECT is((SELECT estado::text FROM slots WHERE id = 'f1000000-0000-0000-0000-000000000001'), 'retenido', 'el horario sigue apartado');

-- Solo el rechazo del dueño libera el horario.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"d1000000-0000-0000-0000-000000000002"}', true);
UPDATE reservas SET estado = 'rechazada', motivo_rechazo = 'No se ve el monto' WHERE id = 'ab000000-0000-0000-0000-000000000001';
RESET ROLE;
SELECT set_config('request.jwt.claims', '', true);
SELECT is((SELECT estado::text FROM slots WHERE id = 'f1000000-0000-0000-0000-000000000001'), 'disponible', 'al rechazar, el horario se libera');

SELECT * FROM finish();
ROLLBACK;
