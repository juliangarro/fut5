-- Acceso de un solo uso para las cuentas de prueba @staging.test, sin
-- contraseñas. Deja un token de "magic link" (igual al que crea Supabase al
-- mandar el correo) que vence en 1 hora o al primer uso, y devuelve su hash.
-- El hash se canjea por una sesión con scripts/qa/sesion.mjs.
--
-- Solo para el Supabase LOCAL o el proyecto fut5-staging (acbcakqdlsguhktzbqin).
-- Nunca en producción. Solo toca cuentas que terminan en @staging.test.
-- Correr en el SQL Editor del proyecto, con el conector de Supabase o con psql.
set search_path = public, extensions;

delete from auth.one_time_tokens
where token_type = 'recovery_token'
  and user_id in (select id from auth.users where email like '%@staging.test');

with tokens as (
  select id, email, encode(digest(gen_random_uuid()::text || clock_timestamp()::text, 'sha224'), 'hex') as token_hash
  from auth.users
  where email in ('ana@staging.test', 'beto@staging.test', 'caro@staging.test', 'dueno@staging.test')
),
usuarios as (
  update auth.users u set recovery_token = t.token_hash, recovery_sent_at = now()
  from tokens t where u.id = t.id
  returning u.id
),
nuevos as (
  insert into auth.one_time_tokens (id, user_id, token_type, token_hash, relates_to)
  select gen_random_uuid(), t.id, 'recovery_token', t.token_hash, t.email
  from tokens t join usuarios u on u.id = t.id
  returning user_id
)
select t.email, t.token_hash from tokens t join nuevos n on n.user_id = t.id order by t.email;
