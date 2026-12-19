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
