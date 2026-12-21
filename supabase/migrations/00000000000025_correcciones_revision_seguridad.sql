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
