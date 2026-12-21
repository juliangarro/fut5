-- S11 (odd/tasks/fase-1-2.md): base de notificaciones (jugador #N1).
--
-- `notificaciones` existe desde el slice inicial sin uso. Pasa a ser la
-- bandeja de avisos dentro de la app: cada aviso queda guardado aunque el
-- push o el correo fallen, y `canal` registra por dónde salió. Los avisos
-- los escribe el servidor con el service role (lib/notificaciones.ts),
-- nunca el cliente.
--
-- WhatsApp queda fuera (DECISIÓN D4).

alter type canal_notificacion add value if not exists 'in_app';

alter table notificaciones
  add column titulo text not null default '' check (char_length(titulo) <= 120),
  add column cuerpo text not null default '' check (char_length(cuerpo) <= 500),
  add column url text check (url ~ '^/'),
  add column leida_at timestamptz;

create index notificaciones_user_created_idx on notificaciones (user_id, created_at desc);

create policy notificaciones_select_propias on notificaciones
  for select using (user_id = auth.uid());

-- Solo marcar como leída: el trigger impide cambiar cualquier otra columna.
create policy notificaciones_update_propias on notificaciones
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create function proteger_notificacion()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') and (
    new.titulo <> old.titulo or new.cuerpo <> old.cuerpo or new.url is distinct from old.url
    or new.tipo <> old.tipo or new.canal <> old.canal or new.estado_envio <> old.estado_envio
  ) then
    raise exception 'Solo se puede marcar un aviso como leído';
  end if;
  return new;
end;
$$;

create trigger notificaciones_proteger
  before update on notificaciones
  for each row execute function proteger_notificacion();

-- Suscripciones de push web (un registro por navegador o teléfono).
create table push_suscripciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references usuarios (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://'),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index push_suscripciones_user_idx on push_suscripciones (user_id);

alter table push_suscripciones enable row level security;

create policy push_suscripciones_select_propias on push_suscripciones
  for select using (user_id = auth.uid());
create policy push_suscripciones_insert_propias on push_suscripciones
  for insert with check (user_id = auth.uid());
create policy push_suscripciones_delete_propias on push_suscripciones
  for delete using (user_id = auth.uid());

-- Preferencia de correo para avisos (los de la app siempre se guardan).
alter table usuarios add column avisos_por_correo boolean not null default true;
