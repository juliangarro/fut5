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
