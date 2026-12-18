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
