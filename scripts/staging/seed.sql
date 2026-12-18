-- Datos de prueba para el ambiente de STAGING (nunca producción).
-- Correr DESPUÉS de schema.sql, en el SQL Editor del proyecto fut5-staging.
-- Es idempotente: se puede correr de nuevo sin duplicar.
--
-- Cuentas (todas con la contraseña Staging-2026!):
--   dueno@staging.test     dueño con 2 canchas
--   ana@staging.test       jugadora, capitana de "Los Pibes", amiga de Beto
--   beto@staging.test      jugador, miembro de "Los Pibes"
--   caro@staging.test      jugadora, le mandó solicitud de amistad a Ana

-- pgcrypto vive en "extensions" en Supabase y en "public" en el Postgres local.
set search_path = public, extensions;

create or replace function pg_temp.crear_cuenta(p_id uuid, p_email text, p_nombre text, p_rol text)
returns void language plpgsql as $$
begin
  if exists (select 1 from auth.users where id = p_id) then return; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    crypt('Staging-2026!', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}',
    jsonb_build_object('nombre', p_nombre, 'rol', p_rol, 'consentimiento_version', '2026-12-borrador'),
    now(), now(), '', '', '', '');
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (p_id::text, p_id, jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true), 'email', now(), now(), now());
end $$;

select pg_temp.crear_cuenta('5ea90000-0000-4000-8000-000000000001', 'dueno@staging.test', 'Daniel Dueño', 'admin_cancha');
select pg_temp.crear_cuenta('5ea90000-0000-4000-8000-000000000002', 'ana@staging.test', 'Ana Jiménez', 'futbolero');
select pg_temp.crear_cuenta('5ea90000-0000-4000-8000-000000000003', 'beto@staging.test', 'Beto Ramírez', 'futbolero');
select pg_temp.crear_cuenta('5ea90000-0000-4000-8000-000000000004', 'caro@staging.test', 'Caro Soto', 'futbolero');

update usuarios set telefono = '88881111', posicion = 'medio', visibilidad_perfil = 'publico' where id = '5ea90000-0000-4000-8000-000000000002';
update usuarios set telefono = '88882222', posicion = 'portero' where id = '5ea90000-0000-4000-8000-000000000003';

insert into perfiles_negocio (admin_id, nombre_negocio, telefono_contacto, email_contacto)
values ('5ea90000-0000-4000-8000-000000000001', 'Canchas El Sol (staging)', '88887777', 'dueno@staging.test')
on conflict (admin_id) do nothing;

insert into canchas (id, admin_id, nombre, numero_sinpe, descripcion, politica_cancelacion, amenidades, provincia, canton) values
  ('5ea90000-0000-4000-8000-0000000000c1', '5ea90000-0000-4000-8000-000000000001', 'El Sol Norte', '88887777',
   'Sintética, techada', 'Cancelación gratis hasta 24 h antes.', '["techada","parqueo","iluminacion"]', 'Heredia', 'Santo Domingo'),
  ('5ea90000-0000-4000-8000-0000000000c2', '5ea90000-0000-4000-8000-000000000001', 'El Sol Sur', '88887777',
   'Al aire libre', null, '["parqueo","duchas"]', 'San José', 'Escazú')
on conflict (id) do nothing;

-- Horario semanal: lunes a viernes 18-22 h y sábado/domingo 8-12 h (Norte), todos los días 19-22 (Sur).
insert into reglas_horario (id, cancha_id, dias_semana, hora_inicio, hora_fin, duracion_bloque_minutos, precio) values
  ('5ea90000-0000-4000-8000-0000000000a1', '5ea90000-0000-4000-8000-0000000000c1', '{1,2,3,4,5}', '18:00', '22:00', 60, 25000),
  ('5ea90000-0000-4000-8000-0000000000a2', '5ea90000-0000-4000-8000-0000000000c1', '{0,6}', '08:00', '12:00', 60, 20000),
  ('5ea90000-0000-4000-8000-0000000000a3', '5ea90000-0000-4000-8000-0000000000c2', '{0,1,2,3,4,5,6}', '19:00', '22:00', 60, 18000)
on conflict (id) do nothing;
select generar_slots_desde_reglas(null);

-- Partidos ya jugados (para reseñas, asistencia y clientes): hace 3 y 10 días.
insert into slots (id, cancha_id, fecha, hora_inicio, hora_fin, precio)
select v.id, '5ea90000-0000-4000-8000-0000000000c1', (now() at time zone 'America/Costa_Rica')::date - v.dias, '07:00', '08:00', 25000
from (values ('5ea90000-0000-4000-8000-0000000000b1'::uuid, 3), ('5ea90000-0000-4000-8000-0000000000b2'::uuid, 10), ('5ea90000-0000-4000-8000-0000000000b3'::uuid, 20)) v(id, dias)
where not exists (select 1 from slots s where s.id = v.id);

insert into reservas (id, futbolero_id, slot_id, monto)
select v.id, v.futbolero, v.slot, 25000
from (values
  ('5ea90000-0000-4000-8000-0000000000d1'::uuid, '5ea90000-0000-4000-8000-000000000002'::uuid, '5ea90000-0000-4000-8000-0000000000b1'::uuid),
  ('5ea90000-0000-4000-8000-0000000000d2'::uuid, '5ea90000-0000-4000-8000-000000000003'::uuid, '5ea90000-0000-4000-8000-0000000000b2'::uuid),
  ('5ea90000-0000-4000-8000-0000000000d3'::uuid, '5ea90000-0000-4000-8000-000000000003'::uuid, '5ea90000-0000-4000-8000-0000000000b3'::uuid)
) v(id, futbolero, slot)
where not exists (select 1 from reservas r where r.id = v.id);
update reservas set estado = 'confirmada'
where id in ('5ea90000-0000-4000-8000-0000000000d1', '5ea90000-0000-4000-8000-0000000000d2', '5ea90000-0000-4000-8000-0000000000d3')
  and estado = 'creada';

-- Una reserva manual futura (llegó por WhatsApp).
insert into reservas (slot_id, monto, estado, origen, cliente_nombre, cliente_telefono)
select s.id, 20000, 'confirmada', 'manual', 'Juan Manual', '88880000'
from slots s
where s.cancha_id = '5ea90000-0000-4000-8000-0000000000c2' and s.estado = 'disponible'
  and s.fecha = (now() at time zone 'America/Costa_Rica')::date + 2
  and not exists (select 1 from reservas r where r.origen = 'manual' and r.cliente_nombre = 'Juan Manual')
order by s.hora_inicio limit 1;

-- Amistades y equipo.
insert into amistades (solicitante_id, receptor_id, estado) values
  ('5ea90000-0000-4000-8000-000000000002', '5ea90000-0000-4000-8000-000000000003', 'aceptada'),
  ('5ea90000-0000-4000-8000-000000000004', '5ea90000-0000-4000-8000-000000000002', 'pendiente')
on conflict do nothing;

insert into equipos (id, nombre, descripcion, capitan_id)
values ('5ea90000-0000-4000-8000-0000000000e1', 'Los Pibes', 'Mejenga de los jueves', '5ea90000-0000-4000-8000-000000000002')
on conflict (id) do nothing;
insert into equipo_miembros (equipo_id, user_id) values ('5ea90000-0000-4000-8000-0000000000e1', '5ea90000-0000-4000-8000-000000000003')
on conflict do nothing;

select 'seed ok' as resultado,
  (select count(*) from slots) as horarios,
  (select count(*) from reservas) as reservas,
  (select count(*) from usuarios) as usuarios;
