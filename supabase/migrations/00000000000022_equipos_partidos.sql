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
