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
