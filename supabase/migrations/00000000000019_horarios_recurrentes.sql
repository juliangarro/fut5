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
