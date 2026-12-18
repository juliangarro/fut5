-- S12 (odd/tasks/fase-1-2.md): amigos tipo red social (jugador #3) y
-- privacidad del perfil (jugador #2c, columna visibilidad_perfil de la
-- migración 14).
--
-- Nombre y foto de un jugador se pueden encontrar siempre (si no, nadie
-- podría mandar una solicitud a un perfil cerrado). Posición, equipos y
-- demás detalles se ven solo si el perfil es público o si son amigos.

create table amistades (
  id uuid primary key default gen_random_uuid(),
  solicitante_id uuid not null references usuarios (id) on delete cascade,
  receptor_id uuid not null references usuarios (id) on delete cascade,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aceptada')),
  created_at timestamptz not null default now(),
  respondida_at timestamptz,
  constraint amistades_no_consigo_mismo check (solicitante_id <> receptor_id)
);

-- Una sola relación por par, sin importar quién la pidió.
create unique index amistades_par_unico
  on amistades (least(solicitante_id, receptor_id), greatest(solicitante_id, receptor_id));
create index amistades_receptor_idx on amistades (receptor_id, estado);
create index amistades_solicitante_idx on amistades (solicitante_id, estado);

alter table amistades enable row level security;

-- security definer: RLS de `usuarios` no deja leer filas ajenas, y la
-- policy de insert necesita saber si el receptor es jugador.
create or replace function es_futbolero(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from usuarios where id = p_id and rol = 'futbolero');
$$;

create policy amistades_select_propias on amistades
  for select using (auth.uid() in (solicitante_id, receptor_id));

create policy amistades_insert_solicitud on amistades
  for insert with check (
    solicitante_id = auth.uid()
    and estado = 'pendiente'
    and rol_actual() = 'futbolero'
    and es_futbolero(receptor_id)
  );

-- Solo quien recibe acepta.
create policy amistades_update_receptor on amistades
  for update using (receptor_id = auth.uid()) with check (receptor_id = auth.uid() and estado = 'aceptada');

-- Cualquiera de los dos borra: rechazar, cancelar la solicitud o dejar de ser amigos.
create policy amistades_delete_propias on amistades
  for delete using (auth.uid() in (solicitante_id, receptor_id));

create function marcar_respuesta_amistad()
returns trigger
language plpgsql
as $$
begin
  if new.solicitante_id <> old.solicitante_id or new.receptor_id <> old.receptor_id then
    raise exception 'No se puede cambiar quiénes son amigos';
  end if;
  if new.estado = 'aceptada' and old.estado = 'pendiente' then
    new.respondida_at := now();
  end if;
  return new;
end;
$$;

create trigger amistades_marcar_respuesta
  before update on amistades
  for each row execute function marcar_respuesta_amistad();

create or replace function son_amigos(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from amistades
    where estado = 'aceptada'
      and least(solicitante_id, receptor_id) = least(a, b)
      and greatest(solicitante_id, receptor_id) = greatest(a, b)
  );
$$;

-- ¿Puede `observador` ver el detalle del perfil de `jugador`?
create or replace function puede_ver_perfil(observador uuid, jugador uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select observador = jugador
    or exists (select 1 from usuarios where id = jugador and visibilidad_perfil = 'publico')
    or son_amigos(observador, jugador);
$$;

-- Búsqueda por nombre (sin tildes ni mayúsculas). Solo jugadores, solo
-- nombre y foto, máximo 20, mínimo 2 letras.
create extension if not exists unaccent with schema extensions;

create or replace function buscar_jugadores(p_q text)
returns table (id uuid, nombre text, foto_path text)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select u.id, u.nombre, u.foto_path
  from usuarios u
  where auth.uid() is not null
    and char_length(trim(p_q)) >= 2
    and u.rol = 'futbolero'
    and u.id <> auth.uid()
    and unaccent(lower(u.nombre)) like '%' || unaccent(lower(trim(p_q))) || '%'
  order by u.nombre
  limit 20;
$$;

grant execute on function buscar_jugadores(text) to authenticated;

-- Perfil de otro jugador, respetando su privacidad. `detalle_visible`
-- indica si se devolvieron los campos privados.
create or replace function perfil_de_jugador(p_id uuid)
returns table (id uuid, nombre text, foto_path text, posicion text, detalle_visible boolean)
language sql
stable
security definer
set search_path = public
as $$
  select u.id, u.nombre, u.foto_path,
    case when puede_ver_perfil(auth.uid(), u.id) then u.posicion end,
    puede_ver_perfil(auth.uid(), u.id)
  from usuarios u
  where u.id = p_id and u.rol = 'futbolero' and auth.uid() is not null;
$$;

grant execute on function perfil_de_jugador(uuid) to authenticated;

-- Nombres y fotos de quienes tienen una relación conmigo (amigos o
-- solicitudes), para listar sin abrir `usuarios` entero.
create or replace function mis_contactos()
returns table (amistad_id uuid, otro_id uuid, nombre text, foto_path text, estado text, la_pedi_yo boolean)
language sql
stable
security definer
set search_path = public
as $$
  select a.id,
    case when a.solicitante_id = auth.uid() then a.receptor_id else a.solicitante_id end,
    u.nombre, u.foto_path, a.estado, a.solicitante_id = auth.uid()
  from amistades a
  join usuarios u on u.id = case when a.solicitante_id = auth.uid() then a.receptor_id else a.solicitante_id end
  where auth.uid() in (a.solicitante_id, a.receptor_id)
  order by a.estado desc, u.nombre;
$$;

grant execute on function mis_contactos() to authenticated;
