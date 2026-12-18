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
