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
