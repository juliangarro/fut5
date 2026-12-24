-- GENERADO por scripts/staging/build.sh — no editar a mano.
-- Esquema completo de Dale Cancha para un proyecto de Supabase NUEVO (staging).
-- Migraciones incluidas: 00000000000001_schema.sql … 00000000000031_reglas_pago_y_reservas.sql

-- ====================================================================
-- 00000000000001_schema.sql
-- ====================================================================
-- Esquema inicial: usuarios, canchas, slots, reservas, calificaciones, notificaciones.
-- Ver SPEC.md Sección 7 (Modelo de datos) y Sección 5.2 (máquina de estados de Reserva).

create extension if not exists "pgcrypto";
create extension if not exists postgis;

create type rol_usuario as enum ('futbolero', 'admin_cancha');
create type estado_slot as enum ('disponible', 'retenido', 'reservado', 'bloqueado');
create type estado_reserva as enum ('creada', 'pendiente_validacion', 'confirmada', 'rechazada', 'expirada', 'cancelada');
create type canal_notificacion as enum ('push', 'email');
create type estado_envio_notificacion as enum ('pendiente', 'enviada', 'fallida');

-- usuarios: extiende auth.users con datos de dominio. 1:1 vía id compartido.
create table usuarios (
  id uuid primary key references auth.users (id) on delete cascade,
  rol rol_usuario not null default 'futbolero',
  nombre text not null,
  telefono text,
  email text not null unique,
  auth_provider text not null default 'email',
  created_at timestamptz not null default now()
);

create table canchas (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references usuarios (id) on delete cascade,
  nombre text not null,
  ubicacion geography(point, 4326),
  descripcion text,
  amenidades jsonb not null default '[]'::jsonb,
  fotos text[] not null default '{}',
  numero_sinpe text not null,
  politica_cancelacion text,
  rating_promedio numeric(3, 2) not null default 0,
  created_at timestamptz not null default now()
);

create index canchas_admin_id_idx on canchas (admin_id);
create index canchas_ubicacion_idx on canchas using gist (ubicacion);

-- Reglas de horario recurrentes: generan Slots hacia adelante (Sección 3.2.2).
create table reglas_horario (
  id uuid primary key default gen_random_uuid(),
  cancha_id uuid not null references canchas (id) on delete cascade,
  dias_semana int[] not null, -- 0=domingo .. 6=sábado
  hora_inicio time not null,
  hora_fin time not null,
  duracion_bloque_minutos int not null default 60,
  precio numeric(10, 2) not null,
  activa boolean not null default true,
  created_at timestamptz not null default now(),
  constraint reglas_horario_rango_valido check (hora_fin > hora_inicio)
);

create index reglas_horario_cancha_id_idx on reglas_horario (cancha_id);

create table slots (
  id uuid primary key default gen_random_uuid(),
  cancha_id uuid not null references canchas (id) on delete cascade,
  fecha date not null,
  hora_inicio time not null,
  hora_fin time not null,
  precio numeric(10, 2) not null,
  estado estado_slot not null default 'disponible',
  regla_recurrente_id uuid references reglas_horario (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint slots_rango_valido check (hora_fin > hora_inicio),
  constraint slots_unicidad unique (cancha_id, fecha, hora_inicio)
);

create index slots_cancha_id_fecha_idx on slots (cancha_id, fecha);
create index slots_estado_idx on slots (estado);

create table reservas (
  id uuid primary key default gen_random_uuid(),
  futbolero_id uuid not null references usuarios (id) on delete cascade,
  slot_id uuid not null references slots (id) on delete restrict,
  estado estado_reserva not null default 'creada',
  comprobante_url text,
  monto numeric(10, 2) not null,
  motivo_rechazo text,
  creada_at timestamptz not null default now(),
  comprobante_subido_at timestamptz,
  expira_at timestamptz,
  resuelta_at timestamptz
);

create index reservas_futbolero_id_idx on reservas (futbolero_id);
create index reservas_slot_id_idx on reservas (slot_id);
create index reservas_estado_idx on reservas (estado);

-- Regla dura (Sección 5.2): un Slot solo puede tener una Reserva activa a la vez.
-- Índice único parcial sobre slot_id mientras estado in (creada, pendiente_validacion, confirmada).
-- Esto es lo que previene doble reserva bajo concurrencia, no la lógica de aplicación (ver 10.2).
create unique index reservas_slot_activa_unica
  on reservas (slot_id)
  where estado in ('creada', 'pendiente_validacion', 'confirmada');

create table calificaciones (
  id uuid primary key default gen_random_uuid(),
  cancha_id uuid not null references canchas (id) on delete cascade,
  futbolero_id uuid not null references usuarios (id) on delete cascade,
  reserva_id uuid not null references reservas (id) on delete cascade,
  puntaje int not null check (puntaje between 1 and 5),
  comentario text,
  created_at timestamptz not null default now(),
  constraint calificaciones_reserva_unica unique (reserva_id)
);

create index calificaciones_cancha_id_idx on calificaciones (cancha_id);

create table notificaciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references usuarios (id) on delete cascade,
  tipo text not null,
  canal canal_notificacion not null,
  estado_envio estado_envio_notificacion not null default 'pendiente',
  created_at timestamptz not null default now()
);

create index notificaciones_user_id_idx on notificaciones (user_id);

-- ====================================================================
-- 00000000000002_functions_triggers.sql
-- ====================================================================
-- Funciones y triggers que mantienen la máquina de estados de Reserva/Slot
-- consistente a nivel de base de datos (ver SPEC.md 5.2 y 10.2 — la integridad
-- transaccional no puede depender solo de la lógica de aplicación).

create table configuracion (
  clave text primary key,
  valor text not null
);

insert into configuracion (clave, valor) values ('ventana_retencion_minutos', '30');

-- 1) Crear automáticamente la fila de `usuarios` al registrarse en Supabase Auth.
create function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.usuarios (id, rol, nombre, email, auth_provider)
  values (
    new.id,
    coalesce((new.raw_user_meta_data ->> 'rol')::rol_usuario, 'futbolero'),
    coalesce(new.raw_user_meta_data ->> 'nombre', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_app_meta_data ->> 'provider', 'email')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- 2) Al crear una Reserva, retener el Slot. Si el Slot no está disponible
--    (bloqueado, o ya retenido por otra reserva activa) se aborta la transacción.
--    El índice único parcial `reservas_slot_activa_unica` es la garantía final
--    contra doble reserva concurrente; este trigger da además un mensaje claro.
create function retener_slot_al_crear_reserva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  slot_actual estado_slot;
begin
  select estado into slot_actual from slots where id = new.slot_id for update;

  if slot_actual is null then
    raise exception 'El slot % no existe', new.slot_id;
  end if;

  if slot_actual <> 'disponible' then
    raise exception 'El slot % no está disponible (estado actual: %)', new.slot_id, slot_actual
      using errcode = 'check_violation';
  end if;

  update slots set estado = 'retenido' where id = new.slot_id;
  return new;
end;
$$;

create trigger reservas_retener_slot
  before insert on reservas
  for each row execute function retener_slot_al_crear_reserva();

comment on function retener_slot_al_crear_reserva is
  'security definer: el futbolero que inserta la reserva no tiene UPDATE policy sobre slots '
  '(solo el admin de la cancha la tiene) — esta función necesita escribir slots.estado igual.';

-- 3) Al subir el Comprobante, mover creada -> pendiente_validacion y calcular
--    expira_at según la ventana de retención configurada (default 30 min).
--    Al resolver la reserva (confirmada/rechazada/expirada/cancelada), marcar
--    resuelta_at y sincronizar el estado del Slot.
create function sincronizar_estado_reserva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ventana_minutos int;
begin
  if new.comprobante_url is not null and old.comprobante_url is null then
    select valor::int into ventana_minutos from configuracion where clave = 'ventana_retencion_minutos';
    new.comprobante_subido_at := now();
    new.estado := 'pendiente_validacion';
    new.expira_at := now() + (coalesce(ventana_minutos, 30) || ' minutes')::interval;
  end if;

  if new.estado in ('confirmada', 'rechazada', 'expirada', 'cancelada') and old.resuelta_at is null then
    new.resuelta_at := now();
  end if;

  if new.estado <> old.estado then
    if new.estado = 'confirmada' then
      update slots set estado = 'reservado' where id = new.slot_id;
    elsif new.estado in ('rechazada', 'expirada', 'cancelada') then
      update slots set estado = 'disponible' where id = new.slot_id;
    end if;
  end if;

  return new;
end;
$$;

create trigger reservas_sincronizar_estado
  before update on reservas
  for each row execute function sincronizar_estado_reserva();

comment on function sincronizar_estado_reserva is
  'security definer: ni el futbolero (sube comprobante) ni el admin (confirma/rechaza) '
  'tienen UPDATE policy sobre slots — esta función necesita escribir slots.estado igual.';

-- 4) Expirar reservas `pendiente_validacion` cuya ventana de retención venció.
--    Invocar periódicamente (pg_cron si está disponible, o un cron externo
--    -Vercel Cron- que llame a una API route con el service role). No se asume
--    disponibilidad de pg_cron en todos los planes, por eso esta función es
--    autocontenida y segura de invocar desde afuera.
create function expirar_reservas_vencidas()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update reservas
  set estado = 'expirada'
  where estado = 'pendiente_validacion'
    and expira_at < now();
end;
$$;

-- 5) Recalcular canchas.rating_promedio cuando cambian las calificaciones,
--    en vez de promediarlo en cada lectura (ver 10.8, rendimiento y costos).
create function recalcular_rating_cancha()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cancha_afectada uuid;
begin
  cancha_afectada := coalesce(new.cancha_id, old.cancha_id);

  update canchas
  set rating_promedio = coalesce(
    (select round(avg(puntaje)::numeric, 2) from calificaciones where cancha_id = cancha_afectada),
    0
  )
  where id = cancha_afectada;

  return null;
end;
$$;

create trigger calificaciones_recalcular_rating
  after insert or update or delete on calificaciones
  for each row execute function recalcular_rating_cancha();

-- ====================================================================
-- 00000000000003_rls_policies.sql
-- ====================================================================
-- Row Level Security. Toda autorización de escritura y todo acceso a un
-- Comprobante se valida acá, no solo en el frontend (ver SPEC.md 2 y 10.1).
--
-- Nota de diseño (ver 10.7): RLS acá garantiza los límites de propiedad de fila
-- (nadie toca filas que no le pertenecen). Qué transición de estado de Reserva
-- es válida para cada rol (ej. un futbolero no puede poner estado=confirmada)
-- se valida además en las API routes de Next.js, que son las únicas que deben
-- escribir `reservas.estado` directamente — ver DECISIONS.md.

-- Evitar que un usuario se autopromueva de futbolero a admin_cancha por UPDATE directo.
create function evitar_cambio_de_rol()
returns trigger
language plpgsql
as $$
begin
  if new.rol <> old.rol then
    raise exception 'No se puede cambiar el rol de un usuario existente';
  end if;
  return new;
end;
$$;

create trigger usuarios_evitar_cambio_rol
  before update on usuarios
  for each row execute function evitar_cambio_de_rol();

create function rol_actual()
returns rol_usuario
language sql
stable
as $$
  select rol from usuarios where id = auth.uid();
$$;

create function es_admin_de_cancha(p_cancha_id uuid)
returns boolean
language sql
stable
as $$
  select exists (select 1 from canchas where id = p_cancha_id and admin_id = auth.uid());
$$;

create function es_admin_de_slot(p_slot_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1 from slots s
    join canchas c on c.id = s.cancha_id
    where s.id = p_slot_id and c.admin_id = auth.uid()
  );
$$;

alter table usuarios enable row level security;
alter table canchas enable row level security;
alter table reglas_horario enable row level security;
alter table slots enable row level security;
alter table reservas enable row level security;
alter table calificaciones enable row level security;
alter table notificaciones enable row level security;

-- usuarios ------------------------------------------------------------
create policy usuarios_select_propio on usuarios
  for select using (id = auth.uid());

create policy usuarios_select_admin_de_sus_futboleros on usuarios
  for select using (
    exists (
      select 1 from reservas r
      join slots s on s.id = r.slot_id
      join canchas c on c.id = s.cancha_id
      where r.futbolero_id = usuarios.id and c.admin_id = auth.uid()
    )
  );

create policy usuarios_update_propio on usuarios
  for update using (id = auth.uid()) with check (id = auth.uid());

-- canchas ---------------------------------------------------------------
create policy canchas_select_publico on canchas
  for select using (true);

create policy canchas_insert_admin on canchas
  for insert with check (admin_id = auth.uid() and rol_actual() = 'admin_cancha');

create policy canchas_update_propia on canchas
  for update using (admin_id = auth.uid()) with check (admin_id = auth.uid());

create policy canchas_delete_propia on canchas
  for delete using (admin_id = auth.uid());

-- reglas_horario ----------------------------------------------------------
create policy reglas_horario_select_propia on reglas_horario
  for select using (es_admin_de_cancha(cancha_id));

create policy reglas_horario_insert_propia on reglas_horario
  for insert with check (es_admin_de_cancha(cancha_id));

create policy reglas_horario_update_propia on reglas_horario
  for update using (es_admin_de_cancha(cancha_id)) with check (es_admin_de_cancha(cancha_id));

create policy reglas_horario_delete_propia on reglas_horario
  for delete using (es_admin_de_cancha(cancha_id));

-- slots -------------------------------------------------------------------
create policy slots_select_publico on slots
  for select using (true);

create policy slots_insert_admin on slots
  for insert with check (es_admin_de_cancha(cancha_id));

create policy slots_update_admin on slots
  for update using (es_admin_de_cancha(cancha_id)) with check (es_admin_de_cancha(cancha_id));

create policy slots_delete_admin on slots
  for delete using (es_admin_de_cancha(cancha_id));

-- reservas ------------------------------------------------------------------
create policy reservas_select_propia_o_admin on reservas
  for select using (futbolero_id = auth.uid() or es_admin_de_slot(slot_id));

create policy reservas_insert_futbolero on reservas
  for insert with check (futbolero_id = auth.uid() and rol_actual() = 'futbolero');

create policy reservas_update_futbolero on reservas
  for update using (futbolero_id = auth.uid()) with check (futbolero_id = auth.uid());

create policy reservas_update_admin on reservas
  for update using (es_admin_de_slot(slot_id)) with check (es_admin_de_slot(slot_id));

-- calificaciones --------------------------------------------------------------
create policy calificaciones_select_publico on calificaciones
  for select using (true);

create policy calificaciones_insert_propia on calificaciones
  for insert with check (
    futbolero_id = auth.uid()
    and exists (
      select 1 from reservas r
      join slots s on s.id = r.slot_id
      where r.id = reserva_id
        and r.futbolero_id = auth.uid()
        and r.estado = 'confirmada'
        and s.fecha < current_date
    )
  );

create policy calificaciones_update_propia on calificaciones
  for update using (futbolero_id = auth.uid()) with check (futbolero_id = auth.uid());

create policy calificaciones_delete_propia on calificaciones
  for delete using (futbolero_id = auth.uid());

-- notificaciones ------------------------------------------------------------
-- Sin políticas de insert/update: solo el backend (service role) las escribe,
-- y el service role bypassea RLS.
create policy notificaciones_select_propia on notificaciones
  for select using (user_id = auth.uid());

-- ====================================================================
-- 00000000000004_storage.sql
-- ====================================================================
-- Buckets de Storage: fotos de cancha (públicas) y comprobantes (privados).
-- Convención de paths (ver DECISIONS.md):
--   fotos-cancha/{cancha_id}/{archivo}
--   comprobantes/{reserva_id}/{archivo}
-- El primer segmento del path es lo que las policies usan para resolver
-- propiedad — nunca servir un Comprobante por URL pública sin autenticación
-- (ver SPEC.md 5.2 y 10.1).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-cancha', 'fotos-cancha', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprobantes', 'comprobantes', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- fotos-cancha: lectura pública, escritura solo del admin dueño de la cancha.
create policy fotos_cancha_select_publico on storage.objects
  for select using (bucket_id = 'fotos-cancha');

create policy fotos_cancha_insert_admin on storage.objects
  for insert with check (
    bucket_id = 'fotos-cancha'
    and es_admin_de_cancha(((storage.foldername(name))[1])::uuid)
  );

create policy fotos_cancha_delete_admin on storage.objects
  for delete using (
    bucket_id = 'fotos-cancha'
    and es_admin_de_cancha(((storage.foldername(name))[1])::uuid)
  );

-- comprobantes: privado. Solo el futbolero dueño de la reserva y el admin de
-- esa cancha pueden ver o subir el archivo. Nunca público, nunca indexado.
create policy comprobantes_select_dueno on storage.objects
  for select using (
    bucket_id = 'comprobantes'
    and exists (
      select 1 from reservas r
      join slots s on s.id = r.slot_id
      join canchas c on c.id = s.cancha_id
      where r.id = ((storage.foldername(name))[1])::uuid
        and (r.futbolero_id = auth.uid() or c.admin_id = auth.uid())
    )
  );

create policy comprobantes_insert_dueno on storage.objects
  for insert with check (
    bucket_id = 'comprobantes'
    and exists (
      select 1 from reservas r
      where r.id = ((storage.foldername(name))[1])::uuid
        and r.futbolero_id = auth.uid()
        and r.estado = 'creada'
    )
  );

-- ====================================================================
-- 00000000000005_realtime.sql
-- ====================================================================
-- Habilita Realtime (postgres_changes) sobre reservas: el Futbolero necesita
-- ver el cambio de estado de su Reserva sin recargar (ver SPEC.md 3.1.7) y el
-- AdminCancha necesita ver aparecer nuevas reservas pendientes_validacion en
-- su cola en vivo. Realtime respeta las políticas RLS ya definidas.
alter publication supabase_realtime add table reservas;

-- ====================================================================
-- 00000000000006_autorizar_transiciones_reserva.sql
-- ====================================================================
-- Cierra un gap de autorización de code review: las políticas RLS
-- `reservas_update_futbolero` / `reservas_update_admin` (00000000000003)
-- solo verifican propiedad de fila (`futbolero_id = auth.uid()` /
-- `es_admin_de_slot`), no qué columnas ni qué transición de estado es
-- válida. Eso se documentó como validado "en las rutas API de Next.js",
-- pero esa capa es evitable: cualquier futbolero puede llamar al cliente
-- Supabase directamente desde el browser con su propia sesión y hacer
-- `update({ estado: 'confirmada' })` sobre su propia reserva, saltándose
-- por completo la validación manual del comprobante SINPE (y quedándose
-- además el slot como 'reservado', vía el trigger sincronizar_estado_reserva).
--
-- Este trigger es la capa de autorización real (RLS ya limita la fila;
-- esto limita la transición). Corre ANTES que `reservas_sincronizar_estado`
-- (orden alfabético de nombre de trigger: "autorizar" < "sincronizar"),
-- así valida lo que el cliente mandó, no el estado ya reescrito por ese
-- otro trigger.
--
-- No aplica a escrituras del service role (cron de expiración, etc.):
-- auth.uid() es null en ese contexto porque el JWT del service role no
-- trae un `sub` de auth.users.
create function autorizar_transicion_reserva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if new.futbolero_id <> old.futbolero_id
    or new.slot_id <> old.slot_id
    or new.monto <> old.monto
  then
    raise exception 'No se puede modificar este campo de la reserva';
  end if;

  if es_admin_de_slot(old.slot_id) then
    if new.estado <> old.estado and not (
      old.estado = 'pendiente_validacion' and new.estado in ('confirmada', 'rechazada')
    ) then
      raise exception 'Transición de estado no permitida';
    end if;
    return new;
  end if;

  -- Dueño de la reserva (futbolero): solo puede cancelar desde 'creada' o
  -- subir el comprobante una vez (comprobante_url null -> valor, lo que
  -- dispara reservas_sincronizar_estado y no requiere tocar `estado` a mano).
  if old.futbolero_id = auth.uid() then
    if new.estado <> old.estado and not (old.estado = 'creada' and new.estado = 'cancelada') then
      raise exception 'Transición de estado no permitida';
    end if;
    if old.comprobante_url is not null and new.comprobante_url <> old.comprobante_url then
      raise exception 'El comprobante ya fue subido';
    end if;
    return new;
  end if;

  raise exception 'No autorizado';
end;
$$;

create trigger reservas_autorizar_transicion
  before update on reservas
  for each row execute function autorizar_transicion_reserva();

-- ====================================================================
-- 00000000000007_cobro_grupal.sql
-- ====================================================================
-- Link de cobro grupal (ver handoff spec en la sesión de diseño): un
-- futbolero que reserva puede generar un link público para que sus amigos
-- paguen su parte del monto sin necesitar cuenta. Cada aporte se valida
-- individualmente por el admin de la cancha; la reserva se confirma sola
-- (creada -> confirmada, sin pasar por pendiente_validacion) cuando la suma
-- de aportes confirmados cubre el monto total.
--
-- Decisión de diseño: no se reutiliza reservas.comprobante_url para esto.
-- El trigger sincronizar_estado_reserva (00000000000002) y
-- autorizar_transicion_reserva (00000000000006) ya asumen "un comprobante =
-- la reserva". Meter N comprobantes ahí rompería ambos. `aportes` es una
-- tabla nueva y separada a propósito.

alter table reservas
  add column modo_cobro text not null default 'individual'
    check (modo_cobro in ('individual', 'grupal')),
  add column token_cobro uuid unique,
  add column cantidad_aportes int
    check (cantidad_aportes is null or cantidad_aportes between 2 and 30);

create table aportes (
  id uuid primary key default gen_random_uuid(),
  reserva_id uuid not null references reservas(id),
  nombre text not null check (char_length(nombre) between 1 and 60),
  telefono text,
  monto int not null check (monto > 0),
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'comprobante_subido', 'confirmado', 'rechazado')),
  motivo_rechazo text,
  comprobante_url text,
  comprobante_subido_at timestamptz,
  resuelto_at timestamptz,
  created_at timestamptz not null default now()
);

create index aportes_reserva_idx on aportes (reserva_id);
create index aportes_estado_idx on aportes (estado);

-- RLS: solo lectura por policy (organizador dueño de la reserva, o admin de
-- esa cancha — mismo patrón que storage.comprobantes_select_dueno). No hay
-- policy de insert/update/delete a propósito: el amigo que aporta no tiene
-- auth.uid() (no tiene cuenta), y el admin confirma/rechaza vía Route
-- Handler. Todas las escrituras pasan por createServiceRoleClient(), que
-- bypasea RLS igual que el cron de expiración (ver lib/supabase/service-role.ts)
-- — la validación de "quién puede hacer qué" vive en esos Route Handlers,
-- no acá, porque el actor real (un desconocido con un link) no es
-- representable como un rol de Postgres.
alter table aportes enable row level security;

create policy aportes_select_organizador_o_admin on aportes
  for select using (
    exists (
      select 1 from reservas r
      join slots s on s.id = r.slot_id
      where r.id = aportes.reserva_id
        and (r.futbolero_id = auth.uid() or es_admin_de_slot(s.id))
    )
  );

-- Cuando un aporte pasa a 'confirmado', revisa si ya se cubrió el monto
-- total de la reserva y, si es así, confirma la reserva directamente
-- (salta pendiente_validacion: cada aporte ya fue validado individualmente
-- por el admin, no hace falta una segunda revisión consolidada).
create function confirmar_reserva_si_aportes_completos()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reserva reservas%rowtype;
  v_total_confirmado int;
begin
  if new.estado <> 'confirmado' or old.estado = 'confirmado' then
    return new;
  end if;

  select * into v_reserva from reservas where id = new.reserva_id;

  if v_reserva.estado <> 'creada' then
    return new;
  end if;

  select coalesce(sum(monto), 0) into v_total_confirmado
  from aportes
  where reserva_id = new.reserva_id and estado = 'confirmado';

  if v_total_confirmado >= v_reserva.monto then
    update reservas set estado = 'confirmada' where id = new.reserva_id;
  end if;

  return new;
end;
$$;

create trigger aportes_confirmar_reserva
  after update on aportes
  for each row execute function confirmar_reserva_si_aportes_completos();

-- El organizador ve la lista de aportes en vivo (CobroGrupal.tsx se
-- suscribe a postgres_changes) — mismo patrón que reservas en
-- 00000000000005_realtime.sql. Respeta la policy de select de arriba.
alter publication supabase_realtime add table aportes;

comment on function confirmar_reserva_si_aportes_completos is
  'security definer: el admin que confirma un aporte no tiene UPDATE policy '
  'sobre reservas fuera de la transición pendiente_validacion->confirmada '
  '(ver autorizar_transicion_reserva) — este trigger es la única vía para '
  'que un aporte confirmado cierre una reserva en modo_cobro=grupal.';

-- Reusa el bucket "comprobantes" ya existente (privado). Convención de path
-- nueva: comprobantes/{reserva_id}/aportes/{aporte_id}/{archivo} — el primer
-- segmento se mantiene como reserva_id a propósito, para no romper
-- comprobantes_select_dueno (00000000000004_storage.sql), que castea ese
-- segmento a uuid y resuelve propiedad (futbolero dueño o admin de la
-- cancha) contra `reservas`. Eso deja la firma de URL para el admin
-- funcionando con su sesión normal, sin policy nueva.
-- La escritura (subida del amigo) sí pasa por createServiceRoleClient() —
-- el amigo no tiene sesión, no puede pegarle directo a Storage — así que
-- comprobantes_insert_dueno no aplica ahí, pero tampoco hace falta: el
-- service role bypasea RLS igual que en el resto de este archivo.

-- ====================================================================
-- 00000000000008_flag_cobro_grupal.sql
-- ====================================================================
-- Kill switch para el cobro grupal (00000000000007). Mismo patrón que
-- 'ventana_retencion_minutos' (00000000000002): una fila en `configuracion`,
-- sin UI de admin — se cambia a mano en el SQL Editor de Supabase.
--
-- Apagarlo (UPDATE configuracion SET valor = 'false' WHERE clave =
-- 'cobro_grupal_habilitado';) NO rompe nada en curso: los links ya
-- generados siguen aceptando pagos y confirmándose solos (ver
-- app/api/pago/[token]/... y el trigger aportes_confirmar_reserva). Solo
-- bloquea que un organizador ARRANQUE un cobro grupal nuevo — se oculta el
-- botón "Cobrar entre amigos" en la UI (lib/featureFlags.ts) y
-- /api/reservas/[id]/link-cobro lo rechaza igual como defensa en profundidad
-- por si la UI vieja quedó cacheada en el teléfono de alguien.
--
-- No hace falta ninguna migración para "apagar" la feature — es a propósito
-- para no necesitar un deploy ni tocar el schema. Ver
-- supabase/rollback/00000000000007_cobro_grupal_DOWN.sql si en algún
-- momento se decide sacar el feature del todo (eso sí borra datos).
insert into configuracion (clave, valor) values ('cobro_grupal_habilitado', 'true')
on conflict (clave) do nothing;

-- ====================================================================
-- 00000000000009_suscripciones.sql
-- ====================================================================
-- Suscripción SaaS por cuenta AdminCancha (no por cancha individual) — ver
-- plan-monetizacion-admin.md sección 6.1/6.0. Cuadra con "descuento por
-- volumen a partir de 2+ canchas" (sección 1): la unidad de facturación es
-- la cuenta admin, no cada cancha que administra.
--
-- Sin fila para un admin_id = tier gratis. Mismo patrón de "ausencia =
-- default" que `configuracion` (00000000000002) y el flag de
-- 00000000000008: el helper de gating (lib/suscripciones.ts) trata "no
-- encontrado" como gratis, sin necesidad de un valor explícito 'gratis'.
--
-- No hay tabla de pagos/facturas todavía: el cobro sigue siendo SINPE
-- manual fuera de la app (sección 1). Ops actualiza `periodo_actual_fin`/
-- `estado` a mano en el SQL Editor de Supabase al confirmar el pago
-- mensual — no hay flujo de reactivación in-app en v1.
create table suscripciones (
  admin_id uuid primary key references usuarios (id) on delete cascade,
  tier text not null check (tier in ('pro', 'pro_plus')),
  estado text not null default 'activa'
    check (estado in ('activa', 'en_gracia', 'vencida')),
  periodo_actual_fin date not null,
  gracia_hasta date,
  notas text,
  created_at timestamptz not null default now()
);

comment on column suscripciones.notas is
  'Referencia libre del comprobante SINPE del mes, anotada a mano por ops — no hay tabla de pagos en v1.';

insert into configuracion (clave, valor) values
  ('monetizacion_habilitada', 'true'),
  ('suscripcion_gracia_dias', '7')
on conflict (clave) do nothing;

alter table suscripciones enable row level security;

-- Solo SELECT por policy, para que el AdminCancha vea su propio estado en
-- el dashboard. Sin policy de insert/update/delete a propósito: solo ops
-- escribe esta tabla, vía createServiceRoleClient() (mismo patrón que
-- `aportes`, 00000000000007) — no hay flujo de autoservicio de
-- facturación en v1.
create policy suscripciones_select_propia on suscripciones
  for select using (admin_id = auth.uid());

-- ====================================================================
-- 00000000000010_addons_suscripcion.sql
-- ====================================================================
-- Add-ons de monetización, separados de `suscripciones` (00000000000009) a
-- propósito: un AdminCancha del tier gratis puede comprar "Destacado" sin
-- pasar por Pro (plan-monetizacion-admin.md sección 6.0/6.1). `destacado`
-- se activa por cancha (una cancha específica se posiciona en el listado
-- de búsqueda del Futbolero); `moderacion_reportes` se activa por cuenta
-- (habilita el botón de reportar un comentario a un moderador humano —
-- sección 4.2 del plan; el filtro automático de lenguaje ofensivo NO pasa
-- por este check, aplica a todos los AdminCancha por igual).
create table addons_suscripcion (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references usuarios (id) on delete cascade,
  addon text not null check (addon in ('destacado', 'moderacion_reportes')),
  cancha_id uuid references canchas (id) on delete cascade,
  estado text not null default 'activo' check (estado in ('activo', 'vencido')),
  periodo_actual_fin date not null,
  created_at timestamptz not null default now(),
  constraint addons_destacado_requiere_cancha check (
    (addon = 'destacado' and cancha_id is not null) or
    (addon = 'moderacion_reportes' and cancha_id is null)
  )
);

-- Un admin no puede tener dos filas activas del mismo add-on para la misma
-- cancha (o, para 'moderacion_reportes', dos filas para la misma cuenta) —
-- coalesce contra un uuid fijo porque un índice único trata cada NULL como
-- distinto de cualquier otro NULL.
create unique index addons_suscripcion_unico
  on addons_suscripcion (admin_id, addon, coalesce(cancha_id, '00000000-0000-0000-0000-000000000000'));

create index addons_suscripcion_admin_idx on addons_suscripcion (admin_id);
create index addons_suscripcion_cancha_idx on addons_suscripcion (cancha_id) where cancha_id is not null;

insert into configuracion (clave, valor) values
  ('destacados_max_por_busqueda', '2')
on conflict (clave) do nothing;

alter table addons_suscripcion enable row level security;

create policy addons_suscripcion_select_propia on addons_suscripcion
  for select using (admin_id = auth.uid());

-- 'destacado' activo es información pública en la práctica (se muestra
-- como "Patrocinado" en el listado) — el listado de búsqueda del
-- Futbolero (app/futbolero/canchas/page.tsx) necesita poder leer qué
-- canchas están destacadas sin ser su admin. `moderacion_reportes` no
-- necesita esta policy: es una capacidad interna del AdminCancha, nadie
-- más la consulta.
create policy addons_suscripcion_select_publico_destacado on addons_suscripcion
  for select using (addon = 'destacado' and estado = 'activo');

-- Sin policy de insert/update/delete, mismo motivo que suscripciones: solo
-- ops escribe, vía service role.

-- ====================================================================
-- 00000000000011_vencer_suscripciones.sql
-- ====================================================================
-- Vencimiento automático de suscripciones y add-ons — mismo patrón que
-- expirar_reservas_vencidas (00000000000002): función autocontenida,
-- invocada por un cron externo (Vercel Cron -> app/api/cron/
-- vencer-suscripciones/route.ts), no se asume pg_cron disponible.
--
-- Solo mueve hacia adelante (activa -> en_gracia -> vencida para
-- suscripciones; activo -> vencido para add-ons), nunca hacia atrás.
-- Reactivar por pago confirmado sigue siendo manual en v1 — ver
-- plan-monetizacion-admin.md sección 6.3.
create function vencer_suscripciones_y_addons()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  gracia_dias int;
begin
  select coalesce((select valor::int from configuracion where clave = 'suscripcion_gracia_dias'), 7)
    into gracia_dias;

  update suscripciones
  set estado = 'en_gracia', gracia_hasta = current_date + gracia_dias
  where estado = 'activa' and periodo_actual_fin < current_date;

  update suscripciones
  set estado = 'vencida'
  where estado = 'en_gracia' and gracia_hasta < current_date;

  update addons_suscripcion
  set estado = 'vencido'
  where estado = 'activo' and periodo_actual_fin < current_date;
end;
$$;

comment on function vencer_suscripciones_y_addons is
  'security definer: ni suscripciones ni addons_suscripcion tienen policy de update '
  '(solo ops escribe, vía service role) — esta función es la única vía para vencer '
  'automáticamente, aunque en la práctica el cron ya llama vía service role.';

-- ====================================================================
-- 00000000000012_consentimientos.sql
-- ====================================================================
-- Consentimiento informado (Ley 8968, art. 5) — ver odd/tasks/fase-1-2.md S2.
--
-- Una fila por documento aceptado (términos y aviso de privacidad), con la
-- versión exacta del texto. Si el texto cambia, se sube la versión en
-- lib/legal.ts y la aceptación nueva queda como otra fila: no se pisa la
-- constancia anterior.
--
-- Se escribe desde handle_new_user (abajo) leyendo la versión que el
-- formulario de registro manda en raw_user_meta_data. Así la constancia
-- queda en la misma transacción que crea la cuenta, aunque Supabase exija
-- confirmar el correo y todavía no haya sesión.

create table consentimientos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references usuarios (id) on delete cascade,
  documento text not null check (documento in ('terminos', 'privacidad')),
  version text not null check (char_length(version) between 1 and 40),
  aceptado_at timestamptz not null default now(),
  constraint consentimientos_unico unique (user_id, documento, version)
);

create index consentimientos_user_idx on consentimientos (user_id);

alter table consentimientos enable row level security;

create policy consentimientos_select_propio on consentimientos
  for select using (user_id = auth.uid());

-- Aceptar una versión nueva desde la app (re-consentimiento). Sin update ni
-- delete: la constancia es inmutable.
create policy consentimientos_insert_propio on consentimientos
  for insert with check (user_id = auth.uid());

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_version text;
begin
  insert into public.usuarios (id, rol, nombre, email, auth_provider)
  values (
    new.id,
    coalesce((new.raw_user_meta_data ->> 'rol')::rol_usuario, 'futbolero'),
    coalesce(new.raw_user_meta_data ->> 'nombre', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_app_meta_data ->> 'provider', 'email')
  );

  v_version := nullif(new.raw_user_meta_data ->> 'consentimiento_version', '');
  if v_version is not null then
    insert into public.consentimientos (user_id, documento, version)
    values (new.id, 'terminos', v_version), (new.id, 'privacidad', v_version);
  end if;

  return new;
end;
$$;

-- ====================================================================
-- 00000000000013_vencer_reservas_creadas.sql
-- ====================================================================
-- S5 (odd/tasks/fase-1-2.md): una reserva `creada` (sin comprobante) ya no
-- retiene el horario para siempre.
--
-- Antes, expirar_reservas_vencidas() solo miraba `pendiente_validacion`, y
-- una `creada` abandonada dejaba el slot en 'retenido' indefinidamente.
--
-- Reglas:
-- - Cobro individual: vence a los `ventana_pago_minutos` (default 30) de
--   creada.
-- - Cobro grupal (00000000000007): los amigos necesitan más tiempo para
--   pagar. Vence a la hora de inicio del partido, porque una reserva sin
--   pagar no sirve después de esa hora.
--
-- Además, la función ya se puede invocar "al vuelo" con la sesión de
-- cualquier usuario (detalle de cancha, crear reserva), no solo desde el
-- cron. En Vercel Hobby el cron corre 1 vez al día, así que sin esto la
-- ventana de 30 min de SPEC.md 5.1 era en la práctica de hasta 24 h.

insert into configuracion (clave, valor) values ('ventana_pago_minutos', '30')
on conflict (clave) do nothing;

-- Inicio del partido como timestamptz. slots guarda fecha y hora locales
-- de Costa Rica (ver lib/fecha.ts).
create or replace function inicio_slot(p_slot_id uuid)
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select (s.fecha + s.hora_inicio) at time zone 'America/Costa_Rica'
  from slots s where s.id = p_slot_id;
$$;

create or replace function fijar_expiracion_reserva_creada()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ventana int;
begin
  if tg_op = 'INSERT' then
    if new.estado = 'creada' and new.expira_at is null then
      select coalesce((select valor::int from configuracion where clave = 'ventana_pago_minutos'), 30)
        into ventana;
      new.expira_at := least(now() + make_interval(mins => ventana), inicio_slot(new.slot_id));
    end if;
  elsif new.modo_cobro = 'grupal' and old.modo_cobro = 'individual' and new.estado = 'creada' then
    new.expira_at := inicio_slot(new.slot_id);
  end if;
  return new;
end;
$$;

create trigger reservas_fijar_expiracion_insert
  before insert on reservas
  for each row execute function fijar_expiracion_reserva_creada();

-- Nombre con prefijo "a_" a propósito: los triggers BEFORE corren en orden
-- alfabético, y este tiene que correr antes que `reservas_sincronizar_estado`,
-- que reescribe expira_at al subir el comprobante.
create trigger a_reservas_fijar_expiracion_update
  before update of modo_cobro on reservas
  for each row execute function fijar_expiracion_reserva_creada();

-- Marca de "operación de sistema" para autorizar_transicion_reserva. Solo
-- la puede poner código que corre dentro de una función security definer
-- de este esquema: PostgREST no expone set_config como RPC.
create or replace function es_operacion_de_sistema()
returns boolean
language sql
stable
as $$
  select coalesce(current_setting('app.operacion_sistema', true), '') = 'on';
$$;

create or replace function expirar_reservas_vencidas()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('app.operacion_sistema', 'on', true);

  update reservas
  set estado = 'expirada'
  where estado in ('creada', 'pendiente_validacion')
    and expira_at < now();

  perform set_config('app.operacion_sistema', '', true);
end;
$$;

-- Al vuelo: cualquier sesión puede pedir que se venza lo vencido. Es
-- idempotente y solo toca filas cuyo plazo ya pasó.
grant execute on function expirar_reservas_vencidas() to anon, authenticated;

create or replace function autorizar_transicion_reserva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or es_operacion_de_sistema() then
    return new;
  end if;

  if new.futbolero_id <> old.futbolero_id
    or new.slot_id <> old.slot_id
    or new.monto <> old.monto
  then
    raise exception 'No se puede modificar este campo de la reserva';
  end if;

  if es_admin_de_slot(old.slot_id) then
    if new.estado <> old.estado and not (
      old.estado = 'pendiente_validacion' and new.estado in ('confirmada', 'rechazada')
    ) then
      raise exception 'Transición de estado no permitida';
    end if;
    return new;
  end if;

  if old.futbolero_id = auth.uid() then
    if new.estado <> old.estado and not (old.estado = 'creada' and new.estado = 'cancelada') then
      raise exception 'Transición de estado no permitida';
    end if;
    if old.comprobante_url is not null and new.comprobante_url <> old.comprobante_url then
      raise exception 'El comprobante ya fue subido';
    end if;
    return new;
  end if;

  raise exception 'No autorizado';
end;
$$;

-- Las reservas `creada` que ya existen (anteriores a esta migración) toman
-- la ventana desde ahora, no desde su creación, para no vencer de golpe las
-- de hoy.
update reservas
set expira_at = least(now() + interval '30 minutes', inicio_slot(slot_id))
where estado = 'creada' and expira_at is null and modo_cobro = 'individual';

update reservas
set expira_at = inicio_slot(slot_id)
where estado = 'creada' and expira_at is null and modo_cobro = 'grupal';

-- ====================================================================
-- 00000000000014_perfil_jugador.sql
-- ====================================================================
-- S3 (odd/tasks/fase-1-2.md): perfil del jugador — foto opcional,
-- posición y privacidad del perfil.
--
-- `visibilidad_perfil` se usa en S12 (amigos). El default es 'amigos':
-- privacidad por defecto, la persona decide abrirlo.

alter table usuarios
  add column posicion text
    check (posicion in ('portero', 'defensa', 'medio', 'delantero', 'cualquiera')),
  add column foto_path text,
  add column visibilidad_perfil text not null default 'amigos'
    check (visibilidad_perfil in ('publico', 'amigos'));

-- Avatares: lectura pública (una foto de perfil se muestra a otros
-- jugadores según la privacidad que se aplica en las consultas, no en el
-- archivo). La escritura es solo dentro de la carpeta propia:
-- avatares/{user_id}/{archivo}.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy avatares_select_publico on storage.objects
  for select using (bucket_id = 'avatares');

create policy avatares_insert_propio on storage.objects
  for insert with check (
    bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy avatares_delete_propio on storage.objects
  for delete using (
    bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ====================================================================
-- 00000000000015_localidad_cancha.sql
-- ====================================================================
-- S4 (odd/tasks/fase-1-2.md): localidad de la cancha para filtrar por
-- provincia y cantón. Texto simple, sin catálogo de cantones en la base:
-- la provincia sí se restringe a las 7, y el cantón lo escribe el dueño
-- (el filtro ofrece solo los cantones que ya existen en canchas reales).
-- La columna PostGIS `ubicacion` sigue sin uso (cercanía queda para cuando
-- se decida el proveedor de mapa).
alter table canchas
  add column provincia text
    check (provincia in ('San José', 'Alajuela', 'Cartago', 'Heredia', 'Guanacaste', 'Puntarenas', 'Limón')),
  add column canton text check (char_length(canton) between 2 and 60);

create index canchas_provincia_idx on canchas (provincia);

-- ====================================================================
-- 00000000000016_resenas.sql
-- ====================================================================
-- S6 (odd/tasks/fase-1-2.md): reseñas de la cancha.
--
-- La tabla `calificaciones` y su RLS existen desde el slice inicial, pero
-- no había pantalla para escribir una. Además, la policy de insert usaba
-- `s.fecha < current_date`. current_date está en UTC, así que desde las
-- 18:00 de Costa Rica permitía calificar un partido que todavía no se
-- jugó, y el mismo día del partido no dejaba calificar aunque ya se
-- hubiera jugado. Ahora la regla es: el horario ya terminó, en hora de
-- Costa Rica.

alter table calificaciones
  add constraint calificaciones_comentario_largo check (comentario is null or char_length(comentario) <= 500);

drop policy calificaciones_insert_propia on calificaciones;

create policy calificaciones_insert_propia on calificaciones
  for insert with check (
    futbolero_id = auth.uid()
    and exists (
      select 1 from reservas r
      join slots s on s.id = r.slot_id
      where r.id = reserva_id
        and r.futbolero_id = auth.uid()
        and r.estado = 'confirmada'
        and s.cancha_id = calificaciones.cancha_id
        and ((s.fecha + s.hora_fin) at time zone 'America/Costa_Rica') < now()
    )
  );

-- Reseñas públicas de una cancha con el nombre de pila del autor.
-- `usuarios` no es legible por otros jugadores (RLS), y no hace falta
-- exponer más que el primer nombre.
create or replace function resenas_de_cancha(p_cancha_id uuid, p_limite int default 20)
returns table (id uuid, puntaje int, comentario text, created_at timestamptz, autor text)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.puntaje, c.comentario, c.created_at, split_part(u.nombre, ' ', 1)
  from calificaciones c
  join usuarios u on u.id = c.futbolero_id
  where c.cancha_id = p_cancha_id
  order by c.created_at desc
  limit least(greatest(p_limite, 1), 100);
$$;

grant execute on function resenas_de_cancha(uuid, int) to anon, authenticated;

-- ====================================================================
-- 00000000000017_perfil_negocio.sql
-- ====================================================================
-- S7 (odd/tasks/fase-1-2.md): perfil del dueño de cancha con los datos del
-- negocio.
--
-- `verificado` existe pero no bloquea nada todavía. DECISIÓN D8: quién
-- verifica que un dueño es real antes de recibir pagos SINPE. Solo
-- operaciones (service role) lo cambia: el dueño no puede autoverificarse.
create table perfiles_negocio (
  admin_id uuid primary key references usuarios (id) on delete cascade,
  nombre_negocio text not null check (char_length(nombre_negocio) between 2 and 100),
  telefono_contacto text check (telefono_contacto ~ '^(\+506)?[0-9]{8}$'),
  email_contacto text check (email_contacto ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  cedula text check (char_length(cedula) between 9 and 20),
  verificado boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table perfiles_negocio enable row level security;

create policy perfiles_negocio_select_propio on perfiles_negocio
  for select using (admin_id = auth.uid());

create policy perfiles_negocio_insert_propio on perfiles_negocio
  for insert with check (admin_id = auth.uid() and rol_actual() = 'admin_cancha');

create policy perfiles_negocio_update_propio on perfiles_negocio
  for update using (admin_id = auth.uid()) with check (admin_id = auth.uid());

create function proteger_verificacion_negocio()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.verificado := false;
    elsif new.verificado <> old.verificado then
      raise exception 'Solo operaciones puede cambiar la verificación';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger perfiles_negocio_proteger_verificacion
  before insert or update on perfiles_negocio
  for each row execute function proteger_verificacion_negocio();

-- ====================================================================
-- 00000000000018_reservas_manuales.sql
-- ====================================================================
-- S9 (odd/tasks/fase-1-2.md): reservas hechas fuera de la app (teléfono o
-- WhatsApp), cargadas a mano por el dueño para que la agenda esté
-- completa y no haya choques con las reservas de la app.
--
-- Una reserva manual no tiene futbolero con cuenta: guarda nombre y
-- teléfono del cliente. Nace `confirmada`, porque el dueño ya acordó con
-- el cliente. Cómo y cuándo paga ese cliente queda fuera
-- (DECISIÓN D2: pago en persona).
--
-- De paso se cierra un hueco de autorización: la policy de insert del
-- futbolero no restringía `estado` ni `monto`, y el trigger de transiciones
-- (00000000000006) solo corre en UPDATE. Un futbolero podía insertar
-- directo con el cliente de Supabase una reserva ya `confirmada`, o con un
-- monto menor al precio del horario.

alter table reservas
  alter column futbolero_id drop not null,
  add column origen text not null default 'app' check (origen in ('app', 'manual')),
  add column cliente_nombre text check (char_length(cliente_nombre) between 2 and 80),
  add column cliente_telefono text check (cliente_telefono ~ '^(\+506)?[0-9]{8}$'),
  add constraint reservas_origen_coherente check (
    (origen = 'app' and futbolero_id is not null)
    or (origen = 'manual' and futbolero_id is null and cliente_nombre is not null)
  );

-- Insert del futbolero: solo su propia reserva, recién creada, sin
-- comprobante, por la app.
drop policy reservas_insert_futbolero on reservas;
create policy reservas_insert_futbolero on reservas
  for insert with check (
    futbolero_id = auth.uid()
    and rol_actual() = 'futbolero'
    and origen = 'app'
    and estado = 'creada'
    and comprobante_url is null
    and modo_cobro = 'individual'
  );

-- Insert del dueño: solo reservas manuales en horarios de sus canchas.
create policy reservas_insert_admin_manual on reservas
  for insert with check (
    origen = 'manual'
    and futbolero_id is null
    and estado = 'confirmada'
    and es_admin_de_slot(slot_id)
  );

-- El monto de una reserva de la app es siempre el precio del horario, lo
-- mande quien lo mande. El dueño puede cobrar distinto en una manual.
create or replace function retener_slot_al_crear_reserva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  slot_actual estado_slot;
  slot_precio numeric(10, 2);
begin
  select estado, precio into slot_actual, slot_precio from slots where id = new.slot_id for update;

  if slot_actual is null then
    raise exception 'El slot % no existe', new.slot_id;
  end if;

  if slot_actual <> 'disponible' then
    raise exception 'El slot % no está disponible (estado actual: %)', new.slot_id, slot_actual
      using errcode = 'check_violation';
  end if;

  if new.origen = 'app' then
    new.monto := slot_precio;
  end if;

  -- Una manual nace confirmada: el horario queda reservado de una vez
  -- (sincronizar_estado_reserva solo corre en UPDATE).
  update slots
  set estado = case when new.estado = 'confirmada' then 'reservado'::estado_slot else 'retenido'::estado_slot end
  where id = new.slot_id;
  return new;
end;
$$;

-- Transiciones: el dueño puede además cancelar una reserva manual (el
-- cliente avisó que no viene). Una cancelada libera el horario vía
-- sincronizar_estado_reserva.
create or replace function autorizar_transicion_reserva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or es_operacion_de_sistema() then
    return new;
  end if;

  if new.futbolero_id is distinct from old.futbolero_id
    or new.slot_id <> old.slot_id
    or new.monto <> old.monto
    or new.origen <> old.origen
  then
    raise exception 'No se puede modificar este campo de la reserva';
  end if;

  if es_admin_de_slot(old.slot_id) then
    if new.estado <> old.estado and not (
      (old.estado = 'pendiente_validacion' and new.estado in ('confirmada', 'rechazada'))
      or (old.origen = 'manual' and old.estado = 'confirmada' and new.estado = 'cancelada')
    ) then
      raise exception 'Transición de estado no permitida';
    end if;
    return new;
  end if;

  if old.futbolero_id = auth.uid() then
    if new.estado <> old.estado and not (old.estado = 'creada' and new.estado = 'cancelada') then
      raise exception 'Transición de estado no permitida';
    end if;
    if old.comprobante_url is not null and new.comprobante_url <> old.comprobante_url then
      raise exception 'El comprobante ya fue subido';
    end if;
    return new;
  end if;

  raise exception 'No autorizado';
end;
$$;

-- ====================================================================
-- 00000000000019_horarios_recurrentes.sql
-- ====================================================================
-- S10 (odd/tasks/fase-1-2.md): horario semanal que se repite, bloqueos y
-- precio editable.
--
-- `reglas_horario` existe desde el slice inicial (SPEC.md 3.2.2), pero
-- nunca se implementó el generador: el dueño creaba cada horario a mano.

alter table reglas_horario
  add constraint reglas_horario_dias_validos check (dias_semana <@ array[0, 1, 2, 3, 4, 5, 6] and cardinality(dias_semana) > 0),
  add constraint reglas_horario_duracion_valida check (duracion_bloque_minutos between 30 and 240),
  add constraint reglas_horario_precio_valido check (precio > 0);

insert into configuracion (clave, valor) values ('semanas_horario_adelante', '4')
on conflict (clave) do nothing;

-- Genera los slots de las reglas activas desde hoy (hora CR) hasta N
-- semanas adelante. Es idempotente: un horario que ya existe (por la regla
-- o creado a mano) no se toca, gracias a slots_unicidad. Devuelve cuántos
-- creó.
-- Con sesión de usuario solo genera para canchas propias. Sin sesión
-- (cron con service role) genera para todas.
create or replace function generar_slots_desde_reglas(p_cancha_id uuid default null)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  semanas int;
  hoy date := (now() at time zone 'America/Costa_Rica')::date;
  creados int := 0;
  n int;
  r reglas_horario%rowtype;
  dia date;
  inicio time;
begin
  if auth.uid() is not null and (p_cancha_id is null or not es_admin_de_cancha(p_cancha_id)) then
    raise exception 'No autorizado';
  end if;

  select coalesce((select valor::int from configuracion where clave = 'semanas_horario_adelante'), 4) into semanas;

  for r in
    select * from reglas_horario
    where activa and (p_cancha_id is null or cancha_id = p_cancha_id)
  loop
    for dia in select generate_series(hoy, hoy + semanas * 7 - 1, interval '1 day')::date loop
      continue when not (extract(dow from dia)::int = any (r.dias_semana));
      inicio := r.hora_inicio;
      while inicio + make_interval(mins => r.duracion_bloque_minutos) <= r.hora_fin
        and inicio + make_interval(mins => r.duracion_bloque_minutos) > inicio -- no pasar de medianoche
      loop
        -- Un horario de hoy que ya empezó no se publica.
        if dia > hoy or inicio > (now() at time zone 'America/Costa_Rica')::time then
          insert into slots (cancha_id, fecha, hora_inicio, hora_fin, precio, regla_recurrente_id)
          values (r.cancha_id, dia, inicio, inicio + make_interval(mins => r.duracion_bloque_minutos), r.precio, r.id)
          on conflict (cancha_id, fecha, hora_inicio) do nothing;
          get diagnostics n = row_count;
          creados := creados + n;
        end if;
        inicio := inicio + make_interval(mins => r.duracion_bloque_minutos);
      end loop;
    end loop;
  end loop;

  return creados;
end;
$$;

grant execute on function generar_slots_desde_reglas(uuid) to authenticated;

-- Al borrar o desactivar una regla, sus horarios futuros todavía libres y
-- sin historial se retiran. Los que tienen reservas (activas o pasadas) se
-- quedan, porque reservas.slot_id es "on delete restrict".
create or replace function retirar_slots_de_regla(p_regla_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cancha uuid;
  n int;
begin
  select cancha_id into v_cancha from reglas_horario where id = p_regla_id;
  if v_cancha is null then
    return 0;
  end if;
  if auth.uid() is not null and not es_admin_de_cancha(v_cancha) then
    raise exception 'No autorizado';
  end if;

  delete from slots s
  where s.regla_recurrente_id = p_regla_id
    and s.estado = 'disponible'
    and s.fecha >= (now() at time zone 'America/Costa_Rica')::date
    and not exists (select 1 from reservas r where r.slot_id = s.id);
  get diagnostics n = row_count;
  return n;
end;
$$;

grant execute on function retirar_slots_de_regla(uuid) to authenticated;

-- Escritura directa de slots por el dueño (vía PostgREST): solo puede
-- alternar disponible <-> bloqueado y cambiar el precio de un horario
-- libre. Antes, slots_update_admin dejaba poner cualquier estado, incluso
-- 'reservado' sobre un horario con una reserva en curso. Las funciones
-- security definer (triggers de reservas, generador) corren como el
-- dueño de la función, no como 'authenticated', y quedan fuera de esta
-- regla.
create or replace function proteger_slot()
returns trigger
language plpgsql
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.estado not in ('disponible', 'bloqueado') then
      raise exception 'Un horario nuevo solo puede estar disponible o bloqueado';
    end if;
    return new;
  end if;

  if new.cancha_id <> old.cancha_id or new.fecha <> old.fecha
    or new.hora_inicio <> old.hora_inicio or new.hora_fin <> old.hora_fin then
    raise exception 'No se puede mover un horario: borralo y creá otro';
  end if;

  if new.estado <> old.estado and not (
    (old.estado = 'disponible' and new.estado = 'bloqueado')
    or (old.estado = 'bloqueado' and new.estado = 'disponible')
  ) then
    raise exception 'Solo se puede bloquear o desbloquear un horario libre';
  end if;

  if new.precio <> old.precio and old.estado not in ('disponible', 'bloqueado') then
    raise exception 'No se cambia el precio de un horario con una reserva en curso';
  end if;

  return new;
end;
$$;

create trigger slots_proteger
  before insert or update on slots
  for each row execute function proteger_slot();

-- ====================================================================
-- 00000000000020_notificaciones.sql
-- ====================================================================
-- S11 (odd/tasks/fase-1-2.md): base de notificaciones (jugador #N1).
--
-- `notificaciones` existe desde el slice inicial sin uso. Pasa a ser la
-- bandeja de avisos dentro de la app: cada aviso queda guardado aunque el
-- push o el correo fallen, y `canal` registra por dónde salió. Los avisos
-- los escribe el servidor con el service role (lib/notificaciones.ts),
-- nunca el cliente.
--
-- WhatsApp queda fuera (DECISIÓN D4).

alter type canal_notificacion add value if not exists 'in_app';

alter table notificaciones
  add column titulo text not null default '' check (char_length(titulo) <= 120),
  add column cuerpo text not null default '' check (char_length(cuerpo) <= 500),
  add column url text check (url ~ '^/'),
  add column leida_at timestamptz;

create index notificaciones_user_created_idx on notificaciones (user_id, created_at desc);

create policy notificaciones_select_propias on notificaciones
  for select using (user_id = auth.uid());

-- Solo marcar como leída: el trigger impide cambiar cualquier otra columna.
create policy notificaciones_update_propias on notificaciones
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create function proteger_notificacion()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') and (
    new.titulo <> old.titulo or new.cuerpo <> old.cuerpo or new.url is distinct from old.url
    or new.tipo <> old.tipo or new.canal <> old.canal or new.estado_envio <> old.estado_envio
  ) then
    raise exception 'Solo se puede marcar un aviso como leído';
  end if;
  return new;
end;
$$;

create trigger notificaciones_proteger
  before update on notificaciones
  for each row execute function proteger_notificacion();

-- Suscripciones de push web (un registro por navegador o teléfono).
create table push_suscripciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references usuarios (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index push_suscripciones_user_idx on push_suscripciones (user_id);

alter table push_suscripciones enable row level security;

create policy push_suscripciones_select_propias on push_suscripciones
  for select using (user_id = auth.uid());
create policy push_suscripciones_insert_propias on push_suscripciones
  for insert with check (user_id = auth.uid());
create policy push_suscripciones_delete_propias on push_suscripciones
  for delete using (user_id = auth.uid());

-- Preferencia de correo para avisos (los de la app siempre se guardan).
alter table usuarios add column avisos_por_correo boolean not null default true;

-- ====================================================================
-- 00000000000021_amigos.sql
-- ====================================================================
-- S12 (odd/tasks/fase-1-2.md): amigos tipo red social (jugador #3) y
-- privacidad del perfil (jugador #2c, columna visibilidad_perfil de la
-- migración 14).
--
-- Nombre y foto de un jugador se pueden encontrar siempre (si no, nadie
-- podría mandar una solicitud a un perfil cerrado). Posición, equipos y
-- demás detalles se ven solo si el perfil es público o si son amigos.

create table amistades (
  id uuid primary key default gen_random_uuid(),
  solicitante_id uuid not null references usuarios (id) on delete cascade,
  receptor_id uuid not null references usuarios (id) on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada')),
  created_at timestamptz not null default now(),
  respondida_at timestamptz,
  constraint amistades_no_consigo_mismo check (solicitante_id <> receptor_id)
);

-- Una sola relación por par, sin importar quién la pidió.
create unique index amistades_par_unico
  on amistades (least(solicitante_id, receptor_id), greatest(solicitante_id, receptor_id));
create index amistades_receptor_idx on amistades (receptor_id, estado);
create index amistades_solicitante_idx on amistades (solicitante_id, estado);

alter table amistades enable row level security;

-- security definer: RLS de `usuarios` no deja leer filas ajenas, y la
-- policy de insert necesita saber si el receptor es jugador.
create or replace function es_futbolero(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from usuarios where id = p_id and rol = 'futbolero');
$$;

create policy amistades_select_propias on amistades
  for select using (auth.uid() in (solicitante_id, receptor_id));

create policy amistades_insert_solicitud on amistades
  for insert with check (
    solicitante_id = auth.uid()
    and estado = 'pendiente'
    and rol_actual() = 'futbolero'
    and es_futbolero(receptor_id)
  );

-- Solo quien recibe acepta.
create policy amistades_update_receptor on amistades
  for update using (receptor_id = auth.uid()) with check (receptor_id = auth.uid() and estado = 'aceptada');

-- Cualquiera de los dos borra: rechazar, cancelar la solicitud o dejar de ser amigos.
create policy amistades_delete_propias on amistades
  for delete using (auth.uid() in (solicitante_id, receptor_id));

create function marcar_respuesta_amistad()
returns trigger
language plpgsql
as $$
begin
  if new.solicitante_id <> old.solicitante_id or new.receptor_id <> old.receptor_id then
    raise exception 'No se puede cambiar quiénes son amigos';
  end if;
  if new.estado = 'aceptada' and old.estado = 'pendiente' then
    new.respondida_at := now();
  end if;
  return new;
end;
$$;

create trigger amistades_marcar_respuesta
  before update on amistades
  for each row execute function marcar_respuesta_amistad();

create or replace function son_amigos(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from amistades
    where estado = 'aceptada'
      and least(solicitante_id, receptor_id) = least(a, b)
      and greatest(solicitante_id, receptor_id) = greatest(a, b)
  );
$$;

-- ¿Puede `observador` ver el detalle del perfil de `jugador`?
create or replace function puede_ver_perfil(observador uuid, jugador uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select observador = jugador
    or exists (select 1 from usuarios where id = jugador and visibilidad_perfil = 'publico')
    or son_amigos(observador, jugador);
$$;

-- Búsqueda por nombre (sin tildes ni mayúsculas). Solo jugadores, solo
-- nombre y foto, máximo 20, mínimo 2 letras.
create extension if not exists unaccent with schema extensions;

create or replace function buscar_jugadores(p_q text)
returns table (id uuid, nombre text, foto_path text)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select u.id, u.nombre, u.foto_path
  from usuarios u
  where auth.uid() is not null
    and char_length(trim(p_q)) >= 2
    and u.rol = 'futbolero'
    and u.id <> auth.uid()
    and unaccent(lower(u.nombre)) like '%' || unaccent(lower(trim(p_q))) || '%'
  order by u.nombre
  limit 20;
$$;

grant execute on function buscar_jugadores(text) to authenticated;

-- Perfil de otro jugador, respetando su privacidad. `detalle_visible`
-- indica si se devolvieron los campos privados.
create or replace function perfil_de_jugador(p_id uuid)
returns table (id uuid, nombre text, foto_path text, posicion text, detalle_visible boolean)
language sql
stable
security definer
set search_path = public
as $$
  select u.id, u.nombre, u.foto_path,
    case when puede_ver_perfil(auth.uid(), u.id) then u.posicion end,
    puede_ver_perfil(auth.uid(), u.id)
  from usuarios u
  where u.id = p_id and u.rol = 'futbolero' and auth.uid() is not null;
$$;

grant execute on function perfil_de_jugador(uuid) to authenticated;

-- Nombres y fotos de quienes tienen una relación conmigo (amigos o
-- solicitudes), para listar sin abrir `usuarios` entero.
create or replace function mis_contactos()
returns table (amistad_id uuid, otro_id uuid, nombre text, foto_path text, estado text, la_pedi_yo boolean)
language sql
stable
security definer
set search_path = public
as $$
  select a.id,
    case when a.solicitante_id = auth.uid() then a.receptor_id else a.solicitante_id end,
    u.nombre, u.foto_path, a.estado, a.solicitante_id = auth.uid()
  from amistades a
  join usuarios u on u.id = case when a.solicitante_id = auth.uid() then a.receptor_id else a.solicitante_id end
  where auth.uid() in (a.solicitante_id, a.receptor_id)
  order by a.estado desc, u.nombre;
$$;

grant execute on function mis_contactos() to authenticated;

-- ====================================================================
-- 00000000000022_equipos_partidos.sql
-- ====================================================================
-- S13 + S14 (odd/tasks/fase-1-2.md): equipos (jugador #11a), invitación
-- por enlace (#N3) y confirmación del equipo para el partido (#13).
--
-- Partido: una reserva a la que se le asigna un equipo. Es la pieza que
-- la Fase 2 en adelante necesita (pool, publicaciones, estadísticas,
-- cumplimiento), y por eso vive aparte de `reservas`.

create table equipos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 2 and 50),
  descripcion text check (char_length(descripcion) <= 300),
  imagen_path text,
  capitan_id uuid not null references usuarios (id) on delete cascade,
  token_invitacion uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table equipo_miembros (
  equipo_id uuid not null references equipos (id) on delete cascade,
  user_id uuid not null references usuarios (id) on delete cascade,
  rol text not null default 'miembro' check (rol in ('capitan', 'miembro')),
  unido_at timestamptz not null default now(),
  primary key (equipo_id, user_id)
);

create index equipo_miembros_user_idx on equipo_miembros (user_id);

create or replace function es_miembro_de(p_equipo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from equipo_miembros where equipo_id = p_equipo_id and user_id = auth.uid());
$$;

create or replace function es_capitan_de(p_equipo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from equipos where id = p_equipo_id and capitan_id = auth.uid());
$$;

-- Quien crea el equipo queda como capitán y miembro.
create function agregar_capitan_como_miembro()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into equipo_miembros (equipo_id, user_id, rol) values (new.id, new.capitan_id, 'capitan');
  return new;
end;
$$;

create trigger equipos_agregar_capitan
  after insert on equipos
  for each row execute function agregar_capitan_como_miembro();

create function proteger_equipo()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon')
    and (new.capitan_id <> old.capitan_id or new.token_invitacion <> old.token_invitacion) then
    raise exception 'No se puede cambiar el capitán ni el enlace desde acá';
  end if;
  return new;
end;
$$;

create trigger equipos_proteger
  before update on equipos
  for each row execute function proteger_equipo();

alter table equipos enable row level security;
alter table equipo_miembros enable row level security;

create policy equipos_select_miembros on equipos for select using (es_miembro_de(id));
create policy equipos_insert_capitan on equipos
  for insert with check (capitan_id = auth.uid() and rol_actual() = 'futbolero');
create policy equipos_update_capitan on equipos for update using (capitan_id = auth.uid()) with check (capitan_id = auth.uid());
create policy equipos_delete_capitan on equipos for delete using (capitan_id = auth.uid());

create policy equipo_miembros_select on equipo_miembros for select using (es_miembro_de(equipo_id));
-- Salir del equipo (no el capitán) o que el capitán saque a alguien.
create policy equipo_miembros_delete on equipo_miembros
  for delete using (
    rol <> 'capitan' and (user_id = auth.uid() or es_capitan_de(equipo_id))
  );
-- Sin policy de insert: se entra solo con el enlace (unirse_a_equipo).

-- Vista previa del enlace de invitación (antes de unirse).
create or replace function equipo_por_invitacion(p_token uuid)
returns table (id uuid, nombre text, descripcion text, imagen_path text, miembros int, ya_soy_miembro boolean)
language sql
stable
security definer
set search_path = public
as $$
  select e.id, e.nombre, e.descripcion, e.imagen_path,
    (select count(*)::int from equipo_miembros m where m.equipo_id = e.id),
    exists (select 1 from equipo_miembros m where m.equipo_id = e.id and m.user_id = auth.uid())
  from equipos e
  where e.token_invitacion = p_token and auth.uid() is not null;
$$;

create or replace function unirse_a_equipo(p_token uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_equipo uuid;
begin
  if auth.uid() is null or rol_actual() <> 'futbolero' then
    raise exception 'Solo jugadores pueden unirse a un equipo';
  end if;
  select id into v_equipo from equipos where token_invitacion = p_token;
  if v_equipo is null then
    raise exception 'El enlace no es válido';
  end if;
  insert into equipo_miembros (equipo_id, user_id) values (v_equipo, auth.uid())
  on conflict do nothing;
  return v_equipo;
end;
$$;

-- Integrantes con nombre y foto, solo para quien es del equipo.
create or replace function miembros_de_equipo(p_equipo_id uuid)
returns table (user_id uuid, nombre text, foto_path text, rol text)
language sql
stable
security definer
set search_path = public
as $$
  select m.user_id, u.nombre, u.foto_path, m.rol
  from equipo_miembros m join usuarios u on u.id = m.user_id
  where m.equipo_id = p_equipo_id and es_miembro_de(p_equipo_id)
  order by m.rol, u.nombre;
$$;

-- El capitán puede generar un enlace nuevo (invalida el anterior).
create or replace function renovar_invitacion(p_equipo_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token uuid := gen_random_uuid();
begin
  if not es_capitan_de(p_equipo_id) then
    raise exception 'Solo el capitán';
  end if;
  update equipos set token_invitacion = v_token where id = p_equipo_id;
  return v_token;
end;
$$;

grant execute on function equipo_por_invitacion(uuid), unirse_a_equipo(uuid), miembros_de_equipo(uuid), renovar_invitacion(uuid)
  to authenticated;

-- Imagen del equipo: equipos/{equipo_id}/{archivo}, la sube el capitán.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('equipos', 'equipos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy equipos_img_select on storage.objects for select using (bucket_id = 'equipos');
create policy equipos_img_insert on storage.objects
  for insert with check (bucket_id = 'equipos' and es_capitan_de(((storage.foldername(name))[1])::uuid));
create policy equipos_img_delete on storage.objects
  for delete using (bucket_id = 'equipos' and es_capitan_de(((storage.foldername(name))[1])::uuid));

-- Partido = reserva + equipo. `cupo` es cuántos jugadores hacen falta
-- (10 en fútbol 5 completo; el organizador lo ajusta).
create table partidos (
  id uuid primary key default gen_random_uuid(),
  reserva_id uuid not null unique references reservas (id) on delete cascade,
  equipo_id uuid not null references equipos (id) on delete cascade,
  creado_por uuid not null references usuarios (id) on delete cascade,
  cupo int not null default 10 check (cupo between 2 and 30),
  created_at timestamptz not null default now()
);

create table partido_asistencia (
  partido_id uuid not null references partidos (id) on delete cascade,
  user_id uuid not null references usuarios (id) on delete cascade,
  va boolean not null,
  respondido_at timestamptz not null default now(),
  primary key (partido_id, user_id)
);

create or replace function equipo_de_partido(p_partido_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select equipo_id from partidos where id = p_partido_id;
$$;

alter table partidos enable row level security;
alter table partido_asistencia enable row level security;

create policy partidos_select on partidos for select using (es_miembro_de(equipo_id));
-- Quien reservó asocia SU reserva activa a un equipo del que es miembro.
create policy partidos_insert on partidos
  for insert with check (
    creado_por = auth.uid()
    and es_miembro_de(equipo_id)
    and exists (
      select 1 from reservas r
      where r.id = reserva_id and r.futbolero_id = auth.uid()
        and r.estado in ('creada', 'pendiente_validacion', 'confirmada')
    )
  );
create policy partidos_update on partidos for update using (creado_por = auth.uid()) with check (creado_por = auth.uid());
create policy partidos_delete on partidos for delete using (creado_por = auth.uid());

create policy asistencia_select on partido_asistencia for select using (es_miembro_de(equipo_de_partido(partido_id)));
create policy asistencia_insert on partido_asistencia
  for insert with check (user_id = auth.uid() and es_miembro_de(equipo_de_partido(partido_id)));
create policy asistencia_update on partido_asistencia
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create function marcar_respuesta_asistencia()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and (new.partido_id <> old.partido_id or new.user_id <> old.user_id) then
    raise exception 'No se puede mover una respuesta';
  end if;
  new.respondido_at := now();
  return new;
end;
$$;

create trigger asistencia_marcar_respuesta
  before insert or update on partido_asistencia
  for each row execute function marcar_respuesta_asistencia();

-- Partidos de un equipo con el horario y el resumen de asistencia, para
-- los miembros (los slots son públicos pero la reserva no).
create or replace function partidos_de_equipo(p_equipo_id uuid)
returns table (
  partido_id uuid, reserva_id uuid, cancha text, fecha date, hora_inicio time, hora_fin time,
  cupo int, van int, no_van int, mi_respuesta boolean, estado_reserva text
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, r.id, c.nombre, s.fecha, s.hora_inicio, s.hora_fin, p.cupo,
    (select count(*)::int from partido_asistencia a where a.partido_id = p.id and a.va),
    (select count(*)::int from partido_asistencia a where a.partido_id = p.id and not a.va),
    (select a.va from partido_asistencia a where a.partido_id = p.id and a.user_id = auth.uid()),
    r.estado::text
  from partidos p
  join reservas r on r.id = p.reserva_id
  join slots s on s.id = r.slot_id
  join canchas c on c.id = s.cancha_id
  where p.equipo_id = p_equipo_id and es_miembro_de(p_equipo_id)
  order by s.fecha, s.hora_inicio;
$$;

-- Quién va / no va / no respondió, para un partido.
create or replace function asistencia_de_partido(p_partido_id uuid)
returns table (user_id uuid, nombre text, foto_path text, va boolean)
language sql
stable
security definer
set search_path = public
as $$
  select m.user_id, u.nombre, u.foto_path, a.va
  from partidos p
  join equipo_miembros m on m.equipo_id = p.equipo_id
  join usuarios u on u.id = m.user_id
  left join partido_asistencia a on a.partido_id = p.id and a.user_id = m.user_id
  where p.id = p_partido_id and es_miembro_de(p.equipo_id)
  order by a.va desc nulls last, u.nombre;
$$;

grant execute on function partidos_de_equipo(uuid), asistencia_de_partido(uuid) to authenticated;

-- ====================================================================
-- 00000000000023_clientes_ausencias.sql
-- ====================================================================
-- S15 (odd/tasks/fase-1-2.md): clientes del dueño (#6 equipos y personas
-- que más van, #11 ficha del cliente, #5 clientes que dejaron de ir) y
-- registro de ausencias (#N3).

alter table reservas
  add column asistencia text check (asistencia in ('llego', 'no_llego')),
  add column asistencia_marcada_at timestamptz;

-- El dueño marca la asistencia solo en reservas confirmadas cuyo partido
-- ya empezó. El jugador no la puede tocar.
create or replace function autorizar_transicion_reserva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or es_operacion_de_sistema() then
    return new;
  end if;

  if new.futbolero_id is distinct from old.futbolero_id
    or new.slot_id <> old.slot_id
    or new.monto <> old.monto
    or new.origen <> old.origen
  then
    raise exception 'No se puede modificar este campo de la reserva';
  end if;

  if es_admin_de_slot(old.slot_id) then
    if new.estado <> old.estado and not (
      (old.estado = 'pendiente_validacion' and new.estado in ('confirmada', 'rechazada'))
      or (old.origen = 'manual' and old.estado = 'confirmada' and new.estado = 'cancelada')
    ) then
      raise exception 'Transición de estado no permitida';
    end if;
    if new.asistencia is distinct from old.asistencia then
      if old.estado <> 'confirmada' or new.estado <> 'confirmada' or inicio_slot(old.slot_id) > now() then
        raise exception 'La asistencia se marca solo en reservas confirmadas que ya empezaron';
      end if;
      new.asistencia_marcada_at := now();
    end if;
    return new;
  end if;

  if old.futbolero_id = auth.uid() then
    if new.estado <> old.estado and not (old.estado = 'creada' and new.estado = 'cancelada') then
      raise exception 'Transición de estado no permitida';
    end if;
    if old.comprobante_url is not null and new.comprobante_url <> old.comprobante_url then
      raise exception 'El comprobante ya fue subido';
    end if;
    if new.asistencia is distinct from old.asistencia then
      raise exception 'Solo la cancha marca la asistencia';
    end if;
    return new;
  end if;

  raise exception 'No autorizado';
end;
$$;

-- Clientes de las canchas del dueño que llama: jugadores con cuenta y
-- clientes cargados a mano (agrupados por nombre + teléfono). Cuenta
-- reservas confirmadas, ausencias y la última fecha.
create or replace function clientes_de_admin()
returns table (
  clave text, futbolero_id uuid, nombre text, telefono text, manual boolean,
  confirmadas int, ausencias int, monto_total numeric, primera_fecha date, ultima_fecha date
)
language sql
stable
security definer
set search_path = public
as $$
  with mias as (
    select r.futbolero_id, r.cliente_nombre, r.cliente_telefono, r.asistencia, r.monto, s.fecha,
      coalesce(r.futbolero_id::text, 'manual:' || lower(r.cliente_nombre) || ':' || coalesce(r.cliente_telefono, '')) as clave
    from reservas r
    join slots s on s.id = r.slot_id
    join canchas c on c.id = s.cancha_id
    where c.admin_id = auth.uid() and r.estado = 'confirmada'
  )
  select
    m.clave,
    m.futbolero_id,
    coalesce(max(u.nombre), max(m.cliente_nombre)),
    coalesce(max(u.telefono), max(m.cliente_telefono)),
    m.futbolero_id is null,
    count(*)::int,
    count(*) filter (where m.asistencia = 'no_llego')::int,
    sum(m.monto),
    min(m.fecha),
    max(m.fecha)
  from mias m
  left join usuarios u on u.id = m.futbolero_id
  group by m.clave, m.futbolero_id
  order by count(*) desc, max(m.fecha) desc;
$$;

-- Equipos que más juegan en las canchas del dueño (los partidos solo los
-- ven los miembros del equipo, por eso security definer).
create or replace function equipos_frecuentes_de_admin()
returns table (equipo_id uuid, nombre text, partidos int, ultima_fecha date)
language sql
stable
security definer
set search_path = public
as $$
  select e.id, e.nombre, count(*)::int, max(s.fecha)
  from partidos p
  join equipos e on e.id = p.equipo_id
  join reservas r on r.id = p.reserva_id and r.estado = 'confirmada'
  join slots s on s.id = r.slot_id
  join canchas c on c.id = s.cancha_id
  where c.admin_id = auth.uid()
  group by e.id, e.nombre
  order by count(*) desc, max(s.fecha) desc
  limit 20;
$$;

grant execute on function clientes_de_admin(), equipos_frecuentes_de_admin() to authenticated;

-- ====================================================================
-- 00000000000024_endurecer_permisos_funciones.sql
-- ====================================================================
-- Endurecimiento de permisos sobre las funciones de las migraciones 12–23
-- (odd/tasks/fase-1-2.md, revisión de seguridad).
--
-- En Postgres toda función nueva se puede ejecutar por PUBLIC. Supabase
-- además da EXECUTE a anon, authenticated y service_role por default
-- privileges, así que cualquier función de `public` queda expuesta por
-- PostgREST como RPC, incluso sin sesión.
--
-- Hueco reproducido: `retirar_slots_de_regla` y `generar_slots_desde_reglas`
-- tratan "sin auth.uid()" como el cron con service role. Un visitante
-- anónimo podía llamarlas: ver los ids de regla en `slots`, que es de
-- lectura pública, y borrar los horarios libres de cualquier cancha.
--
-- Regla desde acá: se revoca a PUBLIC y anon, y se concede solo a quien
-- la usa.

do $$
declare
  f text;
begin
  foreach f in array array[
    'inicio_slot(uuid)',
    'es_operacion_de_sistema()',
    'generar_slots_desde_reglas(uuid)',
    'retirar_slots_de_regla(uuid)',
    'es_futbolero(uuid)',
    'son_amigos(uuid, uuid)',
    'puede_ver_perfil(uuid, uuid)',
    'buscar_jugadores(text)',
    'perfil_de_jugador(uuid)',
    'mis_contactos()',
    'es_miembro_de(uuid)',
    'es_capitan_de(uuid)',
    'equipo_por_invitacion(uuid)',
    'unirse_a_equipo(uuid)',
    'miembros_de_equipo(uuid)',
    'renovar_invitacion(uuid)',
    'equipo_de_partido(uuid)',
    'partidos_de_equipo(uuid)',
    'asistencia_de_partido(uuid)',
    'clientes_de_admin()',
    'equipos_frecuentes_de_admin()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end;
$$;

-- Reseñas públicas y vencimiento al vuelo siguen abiertas a anon a
-- propósito: no exponen nada privado y son idempotentes.
grant execute on function resenas_de_cancha(uuid, int) to anon, authenticated, service_role;
grant execute on function expirar_reservas_vencidas() to anon, authenticated, service_role;

-- ====================================================================
-- 00000000000025_correcciones_revision_seguridad.sql
-- ====================================================================
-- Correcciones de la revisión de seguridad independiente de las
-- migraciones 12–24 (odd/tasks/fase-1-2.md). Cada bloque cita el hallazgo.

-- 1. CRÍTICO: `configuracion` no tenía RLS. Con los permisos por defecto de
--    Supabase, cualquiera (anon incluido) podía cambiar la ventana de pago,
--    las semanas de horario (DoS del generador) o los kill switches. La app
--    la lee con la sesión del usuario (lib/featureFlags.ts,
--    lib/suscripciones.ts): queda solo lectura. Escribe solo el service role.
alter table configuracion enable row level security;
create policy configuracion_select_todos on configuracion for select using (true);

-- 2 y 3. ALTO: un futbolero podía retener un horario sin pagar fijando
--    `expira_at`, o revivir una reserva expirada, cancelada o rechazada
--    tocando `comprobante_url` (sincronizar_estado_reserva la pasaba a
--    pendiente_validacion sin re-tomar el slot).
--    - En el insert de la app, las columnas de sistema las fija la base.
--    - En el update de usuario, las columnas de sistema no se tocan, y el
--      comprobante solo se sube una vez, desde 'creada'.
--    - sincronizar solo aplica la subida de comprobante desde 'creada'.
create or replace function fijar_expiracion_reserva_creada()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ventana int;
  horas_grupal int;
begin
  if tg_op = 'INSERT' then
    if new.origen = 'app' then
      new.comprobante_subido_at := null;
      new.resuelta_at := null;
      new.asistencia := null;
      new.asistencia_marcada_at := null;
      new.token_cobro := null;
      new.cantidad_aportes := null;
      new.motivo_rechazo := null;
      new.expira_at := null;
    end if;
    if new.estado = 'creada' and new.expira_at is null then
      select coalesce((select valor::int from configuracion where clave = 'ventana_pago_minutos'), 30)
        into ventana;
      new.expira_at := least(now() + make_interval(mins => ventana), inicio_slot(new.slot_id));
    end if;
  elsif new.modo_cobro = 'grupal' and old.modo_cobro = 'individual' and new.estado = 'creada' then
    -- 4. MEDIO: pasar a cobro grupal ya no retiene gratis hasta el partido.
    --    Se respeta el kill switch en la base (antes solo en la route), y el
    --    plazo queda en `horas_cobro_grupal` (24 h) o 1 h antes del partido,
    --    lo que pase primero. Default provisional: ver DECISIONS.md.
    if exists (select 1 from configuracion where clave = 'cobro_grupal_habilitado' and valor = 'false') then
      raise exception 'El cobro entre amigos está deshabilitado';
    end if;
    select coalesce((select valor::int from configuracion where clave = 'horas_cobro_grupal'), 24) into horas_grupal;
    new.expira_at := greatest(
      least(now() + make_interval(hours => horas_grupal), inicio_slot(new.slot_id) - interval '1 hour'),
      old.expira_at
    );
  end if;
  return new;
end;
$$;

insert into configuracion (clave, valor) values ('horas_cobro_grupal', '24')
on conflict (clave) do nothing;

create or replace function sincronizar_estado_reserva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ventana_minutos int;
begin
  if new.comprobante_url is not null and old.comprobante_url is null and old.estado = 'creada' then
    select valor::int into ventana_minutos from configuracion where clave = 'ventana_retencion_minutos';
    new.comprobante_subido_at := now();
    new.estado := 'pendiente_validacion';
    new.expira_at := now() + (coalesce(ventana_minutos, 30) || ' minutes')::interval;
  end if;

  if new.estado in ('confirmada', 'rechazada', 'expirada', 'cancelada') and old.resuelta_at is null then
    new.resuelta_at := now();
  end if;

  if new.estado <> old.estado then
    if new.estado = 'confirmada' then
      update slots set estado = 'reservado' where id = new.slot_id;
    elsif new.estado in ('rechazada', 'expirada', 'cancelada') then
      update slots set estado = 'disponible' where id = new.slot_id;
    end if;
  end if;

  return new;
end;
$$;

create or replace function autorizar_transicion_reserva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or es_operacion_de_sistema() then
    return new;
  end if;

  if new.futbolero_id is distinct from old.futbolero_id
    or new.slot_id <> old.slot_id
    or new.monto <> old.monto
    or new.origen <> old.origen
    or new.expira_at is distinct from old.expira_at
    or new.comprobante_subido_at is distinct from old.comprobante_subido_at
    or new.resuelta_at is distinct from old.resuelta_at
    or new.asistencia_marcada_at is distinct from old.asistencia_marcada_at
    or new.cliente_nombre is distinct from old.cliente_nombre
    or new.cliente_telefono is distinct from old.cliente_telefono
  then
    raise exception 'No se puede modificar este campo de la reserva';
  end if;

  if es_admin_de_slot(old.slot_id) then
    if new.estado <> old.estado and not (
      (old.estado = 'pendiente_validacion' and new.estado in ('confirmada', 'rechazada'))
      or (old.origen = 'manual' and old.estado = 'confirmada' and new.estado = 'cancelada')
    ) then
      raise exception 'Transición de estado no permitida';
    end if;
    if new.comprobante_url is distinct from old.comprobante_url
      or new.token_cobro is distinct from old.token_cobro
      or new.cantidad_aportes is distinct from old.cantidad_aportes
      or new.modo_cobro <> old.modo_cobro then
      raise exception 'No se puede modificar este campo de la reserva';
    end if;
    if new.motivo_rechazo is distinct from old.motivo_rechazo and new.estado <> 'rechazada' then
      raise exception 'El motivo solo se escribe al rechazar';
    end if;
    if new.asistencia is distinct from old.asistencia then
      if old.estado <> 'confirmada' or new.estado <> 'confirmada' or inicio_slot(old.slot_id) > now() then
        raise exception 'La asistencia se marca solo en reservas confirmadas que ya empezaron';
      end if;
      new.asistencia_marcada_at := now();
    end if;
    return new;
  end if;

  if old.futbolero_id = auth.uid() then
    if new.estado <> old.estado and not (old.estado = 'creada' and new.estado = 'cancelada') then
      raise exception 'Transición de estado no permitida';
    end if;
    if new.comprobante_url is distinct from old.comprobante_url
      and not (old.estado = 'creada' and old.comprobante_url is null and new.comprobante_url is not null) then
      raise exception 'El comprobante se sube una sola vez, mientras la reserva espera el pago';
    end if;
    if new.asistencia is distinct from old.asistencia or new.motivo_rechazo is distinct from old.motivo_rechazo then
      raise exception 'Solo la cancha marca la asistencia o el motivo';
    end if;
    if new.modo_cobro <> old.modo_cobro and old.estado <> 'creada' then
      raise exception 'El modo de cobro se elige antes de pagar';
    end if;
    return new;
  end if;

  raise exception 'No autorizado';
end;
$$;

-- 5. MEDIO: son_amigos / puede_ver_perfil aceptaban ids arbitrarios. Solo
--    las llaman funciones security definer (que corren como su dueño), así
--    que ninguna sesión necesita ejecutarlas directo. es_futbolero se queda
--    para authenticated porque la evalúa una policy de insert.
revoke execute on function son_amigos(uuid, uuid), puede_ver_perfil(uuid, uuid) from authenticated;

-- Efecto secundario de la migración 24: las policies de equipos llaman a
-- estos helpers. Con anon sin EXECUTE, una lectura anónima daba error en
-- vez de vacío. Devuelven false sin sesión: se pueden reabrir.
grant execute on function es_miembro_de(uuid), es_capitan_de(uuid), equipo_de_partido(uuid) to anon;

-- 6. MEDIO: una reseña se podía mover a otra cancha (la policy de update
--    solo miraba futbolero_id), y el promedio de la cancha original quedaba
--    viejo.
create function proteger_calificacion()
returns trigger
language plpgsql
as $$
begin
  if new.cancha_id <> old.cancha_id or new.reserva_id <> old.reserva_id or new.futbolero_id <> old.futbolero_id then
    raise exception 'Una reseña no se puede mover de reserva ni de cancha';
  end if;
  return new;
end;
$$;

create trigger calificaciones_proteger
  before update on calificaciones
  for each row execute function proteger_calificacion();

-- 8. BAJO: el creador de un partido podía apuntarlo a otra reserva o a
--    otro equipo.
create function proteger_partido()
returns trigger
language plpgsql
as $$
begin
  if new.reserva_id <> old.reserva_id or new.equipo_id <> old.equipo_id or new.creado_por <> old.creado_por then
    raise exception 'Solo se puede cambiar el cupo de un partido';
  end if;
  return new;
end;
$$;

create trigger partidos_proteger
  before update on partidos
  for each row execute function proteger_partido();

-- 9. BAJO: horarios superpuestos en la misma cancha (p. ej. 18:00–19:00 y
--    18:30–19:30), que permitían reservarla dos veces. slots_unicidad solo
--    mira la hora de inicio. Se rechaza el insert directo superpuesto y el
--    generador salta los bloques que se pisan con uno existente.
create or replace function slot_se_superpone(p_cancha uuid, p_fecha date, p_inicio time, p_fin time, p_excluir uuid default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from slots s
    where s.cancha_id = p_cancha and s.fecha = p_fecha
      and s.id is distinct from p_excluir
      and s.hora_inicio < p_fin and p_inicio < s.hora_fin
  );
$$;

revoke execute on function slot_se_superpone(uuid, date, time, time, uuid) from public, anon;
grant execute on function slot_se_superpone(uuid, date, time, time, uuid) to authenticated, service_role;

create or replace function proteger_slot()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' and slot_se_superpone(new.cancha_id, new.fecha, new.hora_inicio, new.hora_fin) then
    raise exception 'Ese horario se superpone con otro de la misma cancha'
      using errcode = '23P01';
  end if;

  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.estado not in ('disponible', 'bloqueado') then
      raise exception 'Un horario nuevo solo puede estar disponible o bloqueado';
    end if;
    return new;
  end if;

  if new.cancha_id <> old.cancha_id or new.fecha <> old.fecha
    or new.hora_inicio <> old.hora_inicio or new.hora_fin <> old.hora_fin then
    raise exception 'No se puede mover un horario: borralo y creá otro';
  end if;

  if new.estado <> old.estado and not (
    (old.estado = 'disponible' and new.estado = 'bloqueado')
    or (old.estado = 'bloqueado' and new.estado = 'disponible')
  ) then
    raise exception 'Solo se puede bloquear o desbloquear un horario libre';
  end if;

  if new.precio <> old.precio and old.estado not in ('disponible', 'bloqueado') then
    raise exception 'No se cambia el precio de un horario con una reserva en curso';
  end if;

  return new;
end;
$$;

create or replace function generar_slots_desde_reglas(p_cancha_id uuid default null)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  semanas int;
  hoy date := (now() at time zone 'America/Costa_Rica')::date;
  creados int := 0;
  r reglas_horario%rowtype;
  dia date;
  inicio time;
  fin time;
begin
  if auth.uid() is not null and (p_cancha_id is null or not es_admin_de_cancha(p_cancha_id)) then
    raise exception 'No autorizado';
  end if;

  -- Tope duro: aunque alguien cambie la configuración, no más de 12 semanas.
  select least(coalesce((select valor::int from configuracion where clave = 'semanas_horario_adelante'), 4), 12) into semanas;

  for r in
    select * from reglas_horario
    where activa and (p_cancha_id is null or cancha_id = p_cancha_id)
  loop
    for dia in select generate_series(hoy, hoy + semanas * 7 - 1, interval '1 day')::date loop
      continue when not (extract(dow from dia)::int = any (r.dias_semana));
      inicio := r.hora_inicio;
      loop
        fin := inicio + make_interval(mins => r.duracion_bloque_minutos);
        exit when fin > r.hora_fin or fin <= inicio;
        if (dia > hoy or inicio > (now() at time zone 'America/Costa_Rica')::time)
          and not slot_se_superpone(r.cancha_id, dia, inicio, fin) then
          insert into slots (cancha_id, fecha, hora_inicio, hora_fin, precio, regla_recurrente_id)
          values (r.cancha_id, dia, inicio, fin, r.precio, r.id);
          creados := creados + 1;
        end if;
        inicio := fin;
      end loop;
    end loop;
  end loop;

  return creados;
end;
$$;

-- Orden de triggers: el que fija `expira_at` al pasar a cobro grupal tiene
-- que correr DESPUÉS de autorizar_transicion_reserva, que ahora rechaza
-- cambios de expira_at hechos por el usuario. Los BEFORE corren en orden
-- alfabético: "z_" queda último.
drop trigger a_reservas_fijar_expiracion_update on reservas;
create trigger z_reservas_fijar_expiracion_update
  before update of modo_cobro on reservas
  for each row execute function fijar_expiracion_reserva_creada();

-- ====================================================================
-- 00000000000026_no_reservar_horario_pasado.sql
-- ====================================================================
-- Un futbolero no puede reservar un horario que ya empezó.
--
-- Encontrado en la prueba funcional en staging (18 dic): a las 22:12 se
-- ofrecían y se podían reservar los horarios de 19:00 a 21:00 del mismo día.
-- La reserva nacía con expira_at en el pasado. La UI ya filtra esos
-- horarios; esto es la capa que no se puede saltar desde el navegador.
-- El dueño sí puede registrar un partido ya jugado (origen 'manual').

create or replace function retener_slot_al_crear_reserva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  slot_actual estado_slot;
  slot_precio numeric(10, 2);
begin
  select estado, precio into slot_actual, slot_precio from slots where id = new.slot_id for update;

  if slot_actual is null then
    raise exception 'El slot % no existe', new.slot_id;
  end if;

  if slot_actual <> 'disponible' then
    raise exception 'El slot % no está disponible (estado actual: %)', new.slot_id, slot_actual
      using errcode = 'check_violation';
  end if;

  -- Sin sesión (seed, tests, sistema) no se aplica: así se carga historial.
  if new.origen = 'app' and auth.uid() is not null and not es_operacion_de_sistema()
     and inicio_slot(new.slot_id) <= now() then
    raise exception 'Ese horario ya empezó'
      using errcode = 'check_violation';
  end if;

  if new.origen = 'app' then
    new.monto := slot_precio;
  end if;

  -- Una manual nace confirmada: el horario queda reservado de una vez
  -- (sincronizar_estado_reserva solo corre en UPDATE).
  update slots
  set estado = case when new.estado = 'confirmada' then 'reservado'::estado_slot else 'retenido'::estado_slot end
  where id = new.slot_id;
  return new;
end;
$$;

-- ====================================================================
-- 00000000000027_endurecer_segun_asesor_supabase.sql
-- ====================================================================
-- Endurecimiento según el asesor de seguridad y rendimiento de Supabase
-- (get_issues sobre fut5-staging, 20 dic 2026). Ver odd/tasks/fase-1-2-uat.md §G.
--
-- 1. Funciones de trigger: nadie las llama por la API. Postgres no revisa
--    EXECUTE al disparar un trigger, así que se revoca a PUBLIC, anon y
--    authenticated sin afectar los triggers.
-- 2. Funciones de cron (vencer_suscripciones_y_addons): solo service role.
-- 3. Ayudantes de equipos que el linter vio ejecutables por anon: se repite
--    el revoke de la migración 24 (se habían vuelto a crear después).
-- 4. search_path fijo en las funciones que no lo tenían.
-- 5. Política duplicada de notificaciones (select_propia == select_propias).
-- 6. RLS con (select auth.uid()) en vez de auth.uid(): se evalúa una vez
--    por consulta en lugar de una vez por fila. Misma condición.
--
-- Quedan a propósito, con su motivo:
-- - expirar_reservas_vencidas y resenas_de_cancha abiertas a anon
--   (migración 24: idempotente y sin datos privados).
-- - Ayudantes SECURITY DEFINER para authenticated: cada uno valida
--   auth.uid() adentro y los usan las políticas o la app.
-- - st_estimatedextent y spatial_ref_sys son de PostGIS (dueño del sistema).

-- 1. Triggers
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as firma
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.firma);
  end loop;
end;
$$;

-- 2. Cron
revoke execute on function public.vencer_suscripciones_y_addons() from public, anon, authenticated;
grant execute on function public.vencer_suscripciones_y_addons() to service_role;

-- 3. Ayudantes de equipos
do $$
declare f text;
begin
  foreach f in array array['es_capitan_de(uuid)', 'es_miembro_de(uuid)', 'equipo_de_partido(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end;
$$;

-- 4. search_path fijo
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as firma
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('es_admin_de_cancha', 'es_admin_de_slot', 'es_operacion_de_sistema', 'evitar_cambio_de_rol',
        'marcar_respuesta_amistad', 'marcar_respuesta_asistencia', 'proteger_calificacion', 'proteger_equipo',
        'proteger_notificacion', 'proteger_partido', 'proteger_slot', 'proteger_verificacion_negocio', 'rol_actual')
  loop
    execute format('alter function %s set search_path = public', f.firma);
  end loop;
end;
$$;

-- 5. Política duplicada
drop policy if exists notificaciones_select_propia on public.notificaciones;

-- 6. auth.uid() una vez por consulta
do $$
declare
  pol record;
  nueva_qual text;
  nuevo_check text;
  sql text;
begin
  for pol in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (coalesce(qual, '') ~ 'auth\.uid\(\)' or coalesce(with_check, '') ~ 'auth\.uid\(\)')
  loop
    nueva_qual := regexp_replace(pol.qual, '(?<!SELECT )auth\.uid\(\)', '(select auth.uid())', 'g');
    nuevo_check := regexp_replace(pol.with_check, '(?<!SELECT )auth\.uid\(\)', '(select auth.uid())', 'g');
    sql := format('alter policy %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    if pol.qual is not null then sql := sql || format(' using (%s)', nueva_qual); end if;
    if pol.with_check is not null then sql := sql || format(' with check (%s)', nuevo_check); end if;
    execute sql;
  end loop;
end;
$$;

-- ====================================================================
-- 00000000000028_comprobante_no_vence.sql
-- ====================================================================
-- Decisión de Julián (20 dic, opción B): un comprobante subido ya no vence a
-- los 30 minutos. La reserva queda en `pendiente_validacion` con el horario
-- apartado hasta que el dueño la confirme o la rechace; solo el rechazo
-- libera el horario. Lo que sí sigue venciendo es la reserva `creada` sin
-- comprobante (plazo para pagar, SPEC §5 punto 1).

-- 1) Al subir el comprobante ya no se fija un vencimiento.
create or replace function sincronizar_estado_reserva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.comprobante_url is not null and old.comprobante_url is null and old.estado = 'creada' then
    new.comprobante_subido_at := now();
    new.estado := 'pendiente_validacion';
    new.expira_at := null;
  end if;

  if new.estado in ('confirmada', 'rechazada', 'expirada', 'cancelada') and old.resuelta_at is null then
    new.resuelta_at := now();
  end if;

  if new.estado <> old.estado then
    if new.estado = 'confirmada' then
      update slots set estado = 'reservado' where id = new.slot_id;
    elsif new.estado in ('rechazada', 'expirada', 'cancelada') then
      update slots set estado = 'disponible' where id = new.slot_id;
    end if;
  end if;

  return new;
end;
$$;

-- 2) El vencimiento solo toca reservas `creada` (sin comprobante).
create or replace function expirar_reservas_vencidas()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform set_config('app.operacion_sistema', 'on', true);

  update reservas
  set estado = 'expirada'
  where estado = 'creada'
    and expira_at < now();

  perform set_config('app.operacion_sistema', '', true);
end;
$$;

-- 3) Las que ya están esperando revisión dejan de tener vencimiento.
select set_config('app.operacion_sistema', 'on', true);
update reservas set expira_at = null where estado = 'pendiente_validacion' and expira_at is not null;
select set_config('app.operacion_sistema', '', true);

-- ====================================================================
-- 00000000000029_helpers_privados_y_politicas_unificadas.sql
-- ====================================================================
-- Segunda pasada del asesor de Supabase (get_advisors sobre fut5-staging,
-- 20 dic 2026), sobre lo que la migración 27 dejó abierto.
--
-- 1. Ayudantes de políticas y triggers fuera de la API. Seis funciones
--    SECURITY DEFINER que la app nunca llama por .rpc() quedaban expuestas en
--    /rest/v1/rpc/ para cualquier usuario con sesión. Por ejemplo,
--    es_futbolero(uuid) dejaba averiguar el rol de cualquier id y
--    equipo_de_partido(uuid) el equipo de cualquier partido. Pasan al esquema
--    `privado`, que PostgREST no expone (config.toml: solo public y
--    graphql_public). Las políticas las guardan por OID y siguen andando.
--    Las funciones que las llaman sin esquema reciben `privado` en su
--    search_path.
-- 2. Políticas permisivas duplicadas (mismo rol y acción) unidas en una sola
--    con OR. Postgres ya combinaba con OR las USING y las WITH CHECK de las
--    políticas permisivas por separado, así que la condición es la misma.
--    Se evalúa una vez por fila en lugar de dos.
-- 3. Índices para las claves foráneas sin índice.
--
-- Quedan a propósito, con su motivo (ver la migración 27):
-- - Las RPC que usa la app siguen en public: validan auth.uid() adentro.
-- - st_estimatedextent, spatial_ref_sys y PostGIS en public son de la
--   extensión. Moverla rompe la columna canchas.ubicacion.
-- - Protección de contraseñas filtradas: es un ajuste de Auth, no SQL.

-- 1. Esquema privado
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated, service_role;

alter function public.es_capitan_de(uuid) set schema privado;
alter function public.es_miembro_de(uuid) set schema privado;
alter function public.es_futbolero(uuid) set schema privado;
alter function public.equipo_de_partido(uuid) set schema privado;
alter function public.inicio_slot(uuid) set schema privado;
alter function public.slot_se_superpone(uuid, date, time, time, uuid) set schema privado;

-- Los propios ayudantes buscan sus tablas en public.
alter function privado.es_capitan_de(uuid) set search_path = public;
alter function privado.es_miembro_de(uuid) set search_path = public;
alter function privado.es_futbolero(uuid) set search_path = public;
alter function privado.equipo_de_partido(uuid) set search_path = public;
alter function privado.inicio_slot(uuid) set search_path = public;
alter function privado.slot_se_superpone(uuid, date, time, time, uuid) set search_path = public;

-- Quien llama a un ayudante por nombre lo encuentra en privado.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as firma
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('renovar_invitacion', 'miembros_de_equipo', 'partidos_de_equipo', 'asistencia_de_partido',
        'retener_slot_al_crear_reserva', 'fijar_expiracion_reserva_creada', 'autorizar_transicion_reserva',
        'generar_slots_desde_reglas', 'proteger_slot')
  loop
    execute format('alter function %s set search_path = public, privado', f.firma);
  end loop;
end;
$$;

-- 2. Políticas unificadas
drop policy if exists addons_suscripcion_select_propia on public.addons_suscripcion;
drop policy if exists addons_suscripcion_select_publico_destacado on public.addons_suscripcion;
create policy addons_suscripcion_select on public.addons_suscripcion for select
  using (admin_id = (select auth.uid()) or (addon = 'destacado' and estado = 'activo'));

drop policy if exists reservas_insert_admin_manual on public.reservas;
drop policy if exists reservas_insert_futbolero on public.reservas;
create policy reservas_insert on public.reservas for insert
  with check (
    (futbolero_id = (select auth.uid()) and rol_actual() = 'futbolero' and origen = 'app'
      and estado = 'creada' and comprobante_url is null and modo_cobro = 'individual')
    or (origen = 'manual' and futbolero_id is null and estado = 'confirmada' and es_admin_de_slot(slot_id))
  );

drop policy if exists reservas_update_admin on public.reservas;
drop policy if exists reservas_update_futbolero on public.reservas;
create policy reservas_update on public.reservas for update
  using (futbolero_id = (select auth.uid()) or es_admin_de_slot(slot_id))
  with check (futbolero_id = (select auth.uid()) or es_admin_de_slot(slot_id));

drop policy if exists usuarios_select_admin_de_sus_futboleros on public.usuarios;
drop policy if exists usuarios_select_propio on public.usuarios;
create policy usuarios_select on public.usuarios for select
  using (
    id = (select auth.uid())
    or exists (
      select 1 from reservas r
      join slots s on s.id = r.slot_id
      join canchas c on c.id = s.cancha_id
      where r.futbolero_id = usuarios.id and c.admin_id = (select auth.uid())
    )
  );

-- 3. Índices de claves foráneas
create index if not exists calificaciones_futbolero_idx on public.calificaciones (futbolero_id);
create index if not exists equipos_capitan_idx on public.equipos (capitan_id);
create index if not exists partido_asistencia_user_idx on public.partido_asistencia (user_id);
create index if not exists partidos_creado_por_idx on public.partidos (creado_por);
create index if not exists partidos_equipo_idx on public.partidos (equipo_id);
create index if not exists slots_regla_recurrente_idx on public.slots (regla_recurrente_id);

-- ====================================================================
-- 00000000000030_plazo_grupal_desde_creacion.sql
-- ====================================================================
-- Hallazgos de la revisión de seguridad independiente (20 dic 2026).
--
-- MEDIO: un futbolero podía retener un horario sin pagar hasta 1 h antes del
-- partido. Alternando modo_cobro entre individual y grupal, cada paso a
-- grupal recalculaba expira_at desde now(). Ahora el plazo grupal se cuenta
-- desde creada_at, que la base fija al insertar desde la app y que ningún
-- update puede cambiar (antes el cliente podía mandarla).

create or replace function fijar_expiracion_reserva_creada()
returns trigger
language plpgsql
security definer
set search_path = public, privado
as $$
declare
  ventana int;
  horas_grupal int;
begin
  if tg_op = 'INSERT' then
    if new.origen = 'app' then
      new.comprobante_subido_at := null;
      new.resuelta_at := null;
      new.asistencia := null;
      new.asistencia_marcada_at := null;
      new.token_cobro := null;
      new.cantidad_aportes := null;
      new.motivo_rechazo := null;
      new.expira_at := null;
      new.creada_at := now();
    end if;
    if new.estado = 'creada' and new.expira_at is null then
      select coalesce((select valor::int from configuracion where clave = 'ventana_pago_minutos'), 30)
        into ventana;
      new.expira_at := least(now() + make_interval(mins => ventana), inicio_slot(new.slot_id));
    end if;
  elsif tg_op = 'UPDATE' then
    -- La fecha de creación no cambia nunca: ancla el plazo del cobro grupal.
    new.creada_at := old.creada_at;
  end if;

  if tg_op = 'UPDATE' and new.modo_cobro = 'grupal' and old.modo_cobro = 'individual' and new.estado = 'creada' then
    -- 4. MEDIO: pasar a cobro grupal ya no retiene gratis hasta el partido.
    --    Se respeta el kill switch en la base (antes solo en la route), y el
    --    plazo queda en `horas_cobro_grupal` (24 h) o 1 h antes del partido,
    --    lo que pase primero. Default provisional: ver DECISIONS.md.
    if exists (select 1 from configuracion where clave = 'cobro_grupal_habilitado' and valor = 'false') then
      raise exception 'El cobro entre amigos está deshabilitado';
    end if;
    select coalesce((select valor::int from configuracion where clave = 'horas_cobro_grupal'), 24) into horas_grupal;
    new.expira_at := greatest(
      least(new.creada_at + make_interval(hours => horas_grupal), inicio_slot(new.slot_id) - interval '1 hour'),
      old.expira_at
    );
  end if;
  return new;
end;
$$;

-- El trigger de update corría solo si el update tocaba modo_cobro. Ahora
-- corre en todo update, para que creada_at quede fija siempre. Conserva el
-- nombre "z_" para seguir después de autorizar_transicion_reserva.
drop trigger if exists z_reservas_fijar_expiracion_update on reservas;
create trigger z_reservas_fijar_expiracion_update
  before update on reservas
  for each row execute function fijar_expiracion_reserva_creada();

-- ====================================================================
-- 00000000000031_reglas_pago_y_reservas.sql
-- ====================================================================
-- Reglas de pago compartido, tope de reservas y datos que cada rol puede
-- escribir o ver. Decisión de Julián (23 dic). Ver DECISIONS.md.
--
-- 1. Pago entre varios: el último aporte paga solo lo que falta, un aporte
--    sin comprobante no ocupa lugar, y con comprobantes de por medio la
--    reserva no vence antes del partido ni se cancela.
-- 2. Reservas: tope por persona sin confirmar y comprobante que exista.
-- 3. Columnas de sistema en `usuarios` y `canchas`.
-- 4. El dueño ve de sus jugadores solo nombre y, si pagaron, teléfono.
-- 5. Borrar una reserva libera su horario.

insert into configuracion (clave, valor) values ('max_reservas_sin_confirmar', '3')
on conflict (clave) do nothing;

-- 1. Pago entre varios -------------------------------------------------------

-- ¿Alguien ya mandó plata por esta reserva? Un aporte rechazado no cuenta.
create function privado.reserva_con_pagos(p_reserva_id uuid)
returns boolean
language sql
volatile -- a propósito: tiene que ver lo que se confirmó mientras se esperaba el bloqueo
security definer
set search_path = public
as $$
  select exists (
    select 1 from aportes
    where reserva_id = p_reserva_id and estado in ('comprobante_subido', 'confirmado')
  );
$$;
revoke execute on function privado.reserva_con_pagos(uuid) from public, anon, authenticated;

-- Lo que le toca al próximo: su parte pareja, o lo que falte si es menos.
-- 0 = el monto ya está cubierto.
create function privado.monto_proximo_aporte(p_reserva_id uuid)
returns int
language sql
volatile
security definer
set search_path = public
as $$
  select greatest(0, least(
    ceil(r.monto / coalesce(r.cantidad_aportes, 1)),
    ceil(r.monto) - coalesce((
      select sum(a.monto) from aportes a
      where a.reserva_id = r.id and a.estado in ('comprobante_subido', 'confirmado')
    ), 0)
  ))::int
  from reservas r where r.id = p_reserva_id;
$$;
revoke execute on function privado.monto_proximo_aporte(uuid) from public, anon, authenticated;

-- Lo llaman las rutas públicas de /api/pago con el service role.
create function monto_proximo_aporte(p_token uuid)
returns int
language sql
volatile
security definer
set search_path = public, privado
as $$
  select privado.monto_proximo_aporte(r.id) from reservas r where r.token_cobro = p_token;
$$;
revoke execute on function monto_proximo_aporte(uuid) from public, anon, authenticated;
grant execute on function monto_proximo_aporte(uuid) to service_role;

create function crear_aporte(p_token uuid, p_nombre text, p_telefono text default null)
returns table (aporte_id uuid, monto int)
language plpgsql
security definer
set search_path = public, privado
as $$
#variable_conflict use_column
declare
  v_reserva reservas%rowtype;
  v_monto int;
begin
  select * into v_reserva from reservas where token_cobro = p_token and modo_cobro = 'grupal' for update;
  if not found then
    raise exception 'Link no encontrado' using errcode = 'DC404';
  end if;
  if v_reserva.estado <> 'creada' then
    raise exception 'Esta reserva ya no está aceptando pagos.' using errcode = 'DC409';
  end if;

  v_monto := privado.monto_proximo_aporte(v_reserva.id);
  if v_monto = 0 then
    raise exception 'Ya se completó el monto de esta reserva. Consultá con el organizador.' using errcode = 'DC409';
  end if;

  -- Los aportes sin comprobante no ocupan lugar, pero tampoco se acumulan
  -- sin límite: quedan los 60 más nuevos.
  delete from aportes where id in (
    select a.id from aportes a
    where a.reserva_id = v_reserva.id and a.estado = 'pendiente'
    order by a.created_at desc offset 59
    for update skip locked -- uno que está subiendo su comprobante se queda
  );

  return query
    insert into aportes (reserva_id, nombre, telefono, monto)
    values (v_reserva.id, p_nombre, p_telefono, v_monto)
    returning aportes.id, aportes.monto;
end;
$$;
revoke execute on function crear_aporte(uuid, text, text) from public, anon, authenticated;
grant execute on function crear_aporte(uuid, text, text) to service_role;

-- Un comprobante solo entra en una reserva abierta. El bloqueo de la reserva
-- ordena esto con el vencimiento y la cancelación.
create function proteger_aporte()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_estado estado_reserva;
begin
  if old.estado = 'confirmado' and new.estado <> 'confirmado' then
    raise exception 'Un aporte confirmado no cambia' using errcode = 'DC409';
  end if;
  if new.estado = 'comprobante_subido' and old.estado <> 'comprobante_subido' then
    select estado into v_estado from reservas where id = new.reserva_id for update;
    if v_estado <> 'creada' then
      raise exception 'Esta reserva ya no está aceptando pagos.' using errcode = 'DC409';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function proteger_aporte() from public, anon, authenticated;

create trigger aportes_proteger
  before update on aportes
  for each row execute function proteger_aporte();

-- Dos aportes confirmados a la vez: el bloqueo hace que el segundo espere y
-- sume con el primero ya guardado.
create or replace function confirmar_reserva_si_aportes_completos()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reserva reservas%rowtype;
  v_total_confirmado int;
begin
  if new.estado <> 'confirmado' or old.estado = 'confirmado' then
    return new;
  end if;

  select * into v_reserva from reservas where id = new.reserva_id for update;

  if v_reserva.estado <> 'creada' then
    return new;
  end if;

  select coalesce(sum(monto), 0) into v_total_confirmado
  from aportes
  where reserva_id = new.reserva_id and estado = 'confirmado';

  if v_total_confirmado >= v_reserva.monto then
    update reservas set estado = 'confirmada' where id = new.reserva_id;
  end if;

  return new;
end;
$$;

-- El vencimiento salta las reservas con pagos: con un comprobante en revisión
-- no vencen, y con pagos confirmados pero incompletos se cierran cuando empieza
-- el partido. Primero bloquea y después pregunta: así ve un comprobante que
-- entró justo antes.
create or replace function expirar_reservas_vencidas()
returns void
language plpgsql
security definer
set search_path = public, privado
as $$
declare
  v_ids uuid[];
begin
  perform set_config('app.operacion_sistema', 'on', true);

  select array_agg(id) into v_ids from (
    select id from reservas
    where estado = 'creada' and expira_at < now()
    order by id
    for update skip locked
  ) vencidas;

  update reservas
  set estado = 'expirada'
  where id = any (v_ids)
    and estado = 'creada'
    and (
      not privado.reserva_con_pagos(id)
      or (inicio_slot(slot_id) <= now() and not exists (
        select 1 from aportes a where a.reserva_id = reservas.id and a.estado = 'comprobante_subido'
      ))
    );

  perform set_config('app.operacion_sistema', '', true);
end;
$$;

-- 2. Reservas ----------------------------------------------------------------

create or replace function autorizar_transicion_reserva()
returns trigger
language plpgsql
security definer
set search_path = public, privado
as $$
begin
  if auth.uid() is null or es_operacion_de_sistema() then
    return new;
  end if;

  if new.futbolero_id is distinct from old.futbolero_id
    or new.slot_id <> old.slot_id
    or new.monto <> old.monto
    or new.origen <> old.origen
    or new.expira_at is distinct from old.expira_at
    or new.comprobante_subido_at is distinct from old.comprobante_subido_at
    or new.resuelta_at is distinct from old.resuelta_at
    or new.asistencia_marcada_at is distinct from old.asistencia_marcada_at
    or new.cliente_nombre is distinct from old.cliente_nombre
    or new.cliente_telefono is distinct from old.cliente_telefono
  then
    raise exception 'No se puede modificar este campo de la reserva';
  end if;

  if es_admin_de_slot(old.slot_id) then
    if new.estado <> old.estado and not (
      (old.estado = 'pendiente_validacion' and new.estado in ('confirmada', 'rechazada'))
      or (old.origen = 'manual' and old.estado = 'confirmada' and new.estado = 'cancelada')
    ) then
      raise exception 'Transición de estado no permitida';
    end if;
    if new.comprobante_url is distinct from old.comprobante_url
      or new.token_cobro is distinct from old.token_cobro
      or new.cantidad_aportes is distinct from old.cantidad_aportes
      or new.modo_cobro <> old.modo_cobro then
      raise exception 'No se puede modificar este campo de la reserva';
    end if;
    if new.motivo_rechazo is distinct from old.motivo_rechazo and new.estado <> 'rechazada' then
      raise exception 'El motivo solo se escribe al rechazar';
    end if;
    if new.asistencia is distinct from old.asistencia then
      if old.estado <> 'confirmada' or new.estado <> 'confirmada' or inicio_slot(old.slot_id) > now() then
        raise exception 'La asistencia se marca solo en reservas confirmadas que ya empezaron';
      end if;
      new.asistencia_marcada_at := now();
    end if;
    return new;
  end if;

  if old.futbolero_id = auth.uid() then
    if new.estado <> old.estado and not (old.estado = 'creada' and new.estado = 'cancelada') then
      raise exception 'Transición de estado no permitida';
    end if;
    if new.comprobante_url is distinct from old.comprobante_url then
      if not (old.estado = 'creada' and old.comprobante_url is null and new.comprobante_url is not null) then
        raise exception 'El comprobante se sube una sola vez, mientras la reserva espera el pago';
      end if;
      if new.comprobante_url not like old.id::text || '/%' or not exists (
        select 1 from storage.objects o where o.bucket_id = 'comprobantes' and o.name = new.comprobante_url
      ) then
        raise exception 'No encontramos la imagen del comprobante';
      end if;
    end if;
    if new.asistencia is distinct from old.asistencia or new.motivo_rechazo is distinct from old.motivo_rechazo then
      raise exception 'Solo la cancha marca la asistencia o el motivo';
    end if;
    if new.modo_cobro <> old.modo_cobro and old.estado <> 'creada' then
      raise exception 'El modo de cobro se elige antes de pagar';
    end if;
    if (new.estado <> old.estado
        or new.comprobante_url is distinct from old.comprobante_url
        or new.modo_cobro <> old.modo_cobro
        or new.token_cobro is distinct from old.token_cobro
        or new.cantidad_aportes is distinct from old.cantidad_aportes)
      and reserva_con_pagos(old.id) then
      raise exception 'Ya hay pagos de tus amigos en esta reserva' using errcode = 'DC409';
    end if;
    return new;
  end if;

  raise exception 'No autorizado';
end;
$$;

-- Tope de reservas por jugar y sin confirmar. El candado por persona evita
-- que varios pedidos a la vez pasen el tope.
create function limitar_reservas_sin_confirmar()
returns trigger
language plpgsql
security definer
set search_path = public, privado
as $$
declare
  v_max int;
  v_abiertas int;
begin
  if new.origen <> 'app' or auth.uid() is null or es_operacion_de_sistema() then
    return new;
  end if;

  -- El tope es de quien reserva para sí. A nombre de otro lo frena RLS, que
  -- corre después: acá no se responde nada sobre esa persona.
  if new.futbolero_id is distinct from auth.uid() then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('reservas_sin_confirmar:' || new.futbolero_id::text, 0));

  -- Las suyas ya vencidas se cierran acá: si solo no se contaran, podría
  -- pagarlas o dividirlas después y pasar el tope.
  perform set_config('app.operacion_sistema', 'on', true);
  update reservas r set estado = 'expirada'
  where r.futbolero_id = new.futbolero_id and r.estado = 'creada' and r.expira_at < now()
    and not reserva_con_pagos(r.id);
  perform set_config('app.operacion_sistema', '', true);

  select coalesce((select valor::int from configuracion where clave = 'max_reservas_sin_confirmar'), 3) into v_max;
  select count(*) into v_abiertas
  from reservas r
  where r.futbolero_id = new.futbolero_id
    and inicio_slot(r.slot_id) > now()
    and r.estado in ('creada', 'pendiente_validacion');

  if v_abiertas >= v_max then
    raise exception 'Ya tenés % reservas sin confirmar', v_max using errcode = 'DC429';
  end if;
  return new;
end;
$$;
revoke execute on function limitar_reservas_sin_confirmar() from public, anon, authenticated;

-- "a_": antes de retener el horario (los BEFORE corren en orden alfabético).
create trigger a_reservas_limitar
  before insert on reservas
  for each row execute function limitar_reservas_sin_confirmar();

-- 3. Columnas de sistema -----------------------------------------------------

create or replace function evitar_cambio_de_rol()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.rol <> old.rol then
    raise exception 'No se puede cambiar el rol de un usuario existente';
  end if;
  if current_user in ('authenticated', 'anon') and (
    new.id <> old.id or new.email <> old.email
    or new.auth_provider <> old.auth_provider or new.created_at <> old.created_at
  ) then
    raise exception 'No se puede cambiar este dato de la cuenta';
  end if;
  return new;
end;
$$;

-- El promedio sale de las reseñas (recalcular_rating_cancha).
create function proteger_cancha()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.rating_promedio := 0;
  elsif new.rating_promedio <> old.rating_promedio then
    raise exception 'La calificación sale de las reseñas';
  end if;
  return new;
end;
$$;
revoke execute on function proteger_cancha() from public, anon, authenticated;

create trigger canchas_proteger
  before insert or update on canchas
  for each row execute function proteger_cancha();

-- 4. Datos de jugadores para el dueño ----------------------------------------

drop policy usuarios_select on usuarios;
create policy usuarios_select on usuarios for select using (id = (select auth.uid()));

create function jugadores_de_mis_canchas(p_ids uuid[])
returns table (id uuid, nombre text, telefono text)
language sql
stable
security definer
set search_path = public
as $$
  select u.id, u.nombre,
    case when bool_or(r.comprobante_subido_at is not null or r.estado = 'confirmada') then u.telefono end
  from usuarios u
  join reservas r on r.futbolero_id = u.id
  join slots s on s.id = r.slot_id
  join canchas c on c.id = s.cancha_id
  where u.id = any (p_ids) and c.admin_id = (select auth.uid())
  group by u.id, u.nombre, u.telefono;
$$;
revoke execute on function jugadores_de_mis_canchas(uuid[]) from public, anon;
grant execute on function jugadores_de_mis_canchas(uuid[]) to authenticated, service_role;

-- 5. Borrar una reserva libera su horario ------------------------------------

alter table aportes drop constraint aportes_reserva_id_fkey;
alter table aportes add constraint aportes_reserva_id_fkey
  foreign key (reserva_id) references reservas (id) on delete cascade;

create function liberar_slot_al_borrar_reserva()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.estado in ('creada', 'pendiente_validacion', 'confirmada') then
    update slots set estado = 'disponible'
    where id = old.slot_id and estado in ('retenido', 'reservado');
  end if;
  return null;
end;
$$;
revoke execute on function liberar_slot_al_borrar_reserva() from public, anon, authenticated;

create trigger reservas_liberar_slot_al_borrar
  after delete on reservas
  for each row execute function liberar_slot_al_borrar_reserva();
