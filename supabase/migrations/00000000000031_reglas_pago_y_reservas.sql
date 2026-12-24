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
