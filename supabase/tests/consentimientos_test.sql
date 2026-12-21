-- S2 (odd/tasks/fase-1-2.md): el registro deja constancia del consentimiento
-- y nadie puede leer ni borrar la constancia de otra persona.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgtap WITH SCHEMA extensions;
SELECT plan(4);

INSERT INTO auth.users (id, email, raw_user_meta_data)
VALUES ('c0000000-0000-0000-0000-000000000001', 'con@example.com', '{"consentimiento_version":"v-test"}'::jsonb);
INSERT INTO auth.users (id, email)
VALUES ('c0000000-0000-0000-0000-000000000002', 'sin@example.com');

SELECT is(
  (SELECT count(*)::int FROM consentimientos WHERE user_id = 'c0000000-0000-0000-0000-000000000001' AND version = 'v-test'),
  2, 'registro con versión guarda términos y privacidad'
);
SELECT is(
  (SELECT count(*)::int FROM consentimientos WHERE user_id = 'c0000000-0000-0000-0000-000000000002'),
  0, 'registro sin versión (cuentas viejas/admin API) no inventa constancia'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-000000000002"}', true);
SELECT is((SELECT count(*)::int FROM consentimientos), 0, 'no se ven constancias ajenas');
DELETE FROM consentimientos;
RESET ROLE;
SELECT is((SELECT count(*)::int FROM consentimientos), 2, 'sin policy de delete: la constancia no se puede borrar');

SELECT * FROM finish();
ROLLBACK;
