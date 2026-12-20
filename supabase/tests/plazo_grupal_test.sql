-- Migración 30: alternar el modo de cobro no alarga la retención, y el
-- cliente no puede fijar ni cambiar creada_at.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(5);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('a6000000-0000-0000-0000-000000000001', 'plazo-admin@example.com', '{"rol":"admin_cancha"}'),
  ('a6000000-0000-0000-0000-000000000002', 'plazo-f@example.com', '{"rol":"futbolero"}');
INSERT INTO canchas (id, admin_id, nombre, numero_sinpe) VALUES
  ('a6100000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000001', 'Plazo', '1');
INSERT INTO slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio) VALUES
  ('a6200000-0000-0000-0000-000000000001', 'a6100000-0000-0000-0000-000000000001', (now() AT TIME ZONE 'America/Costa_Rica')::date + 10, '18:00', '19:00', 1000);

SELECT set_config('request.jwt.claims', '{"sub":"a6000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
INSERT INTO reservas (id, slot_id, futbolero_id, monto, origen, estado, modo_cobro, creada_at)
VALUES ('a6300000-0000-0000-0000-000000000001', 'a6200000-0000-0000-0000-000000000001', 'a6000000-0000-0000-0000-000000000002',
        1000, 'app', 'creada', 'individual', now() + interval '8 days');
RESET ROLE;
SELECT ok((SELECT creada_at <= now() FROM reservas WHERE id = 'a6300000-0000-0000-0000-000000000001'), 'la base ignora una creada_at futura en el insert');

SET LOCAL ROLE authenticated;
UPDATE reservas SET creada_at = now() + interval '8 days' WHERE id = 'a6300000-0000-0000-0000-000000000001';
RESET ROLE;
SELECT ok((SELECT creada_at <= now() FROM reservas WHERE id = 'a6300000-0000-0000-0000-000000000001'), 'un update no cambia creada_at');

-- Simula que la reserva se creó hace 20 h y alterna el modo de cobro.
UPDATE reservas SET creada_at = now() - interval '20 hours' WHERE id = 'a6300000-0000-0000-0000-000000000001';
SELECT is((SELECT creada_at <= now() - interval '19 hours' FROM reservas WHERE id = 'a6300000-0000-0000-0000-000000000001'), false,
  'ni el sistema reescribe creada_at');
-- Para el resto, se fija con el trigger apagado (solo en el test).
ALTER TABLE reservas DISABLE TRIGGER z_reservas_fijar_expiracion_update;
UPDATE reservas SET creada_at = now() - interval '20 hours' WHERE id = 'a6300000-0000-0000-0000-000000000001';
ALTER TABLE reservas ENABLE TRIGGER z_reservas_fijar_expiracion_update;

SET LOCAL ROLE authenticated;
UPDATE reservas SET modo_cobro = 'grupal' WHERE id = 'a6300000-0000-0000-0000-000000000001';
UPDATE reservas SET modo_cobro = 'individual' WHERE id = 'a6300000-0000-0000-0000-000000000001';
UPDATE reservas SET modo_cobro = 'grupal' WHERE id = 'a6300000-0000-0000-0000-000000000001';
RESET ROLE;
SELECT ok((SELECT expira_at <= creada_at + interval '24 hours' + interval '1 second' FROM reservas WHERE id = 'a6300000-0000-0000-0000-000000000001'),
  'el plazo grupal no pasa de 24 h desde la creación');
SELECT ok((SELECT expira_at < now() + interval '5 hours' FROM reservas WHERE id = 'a6300000-0000-0000-0000-000000000001'),
  'alternar el modo no extiende la retención 24 h más');

SELECT * FROM finish();
ROLLBACK;
