-- S7 (odd/tasks/fase-1-2.md): perfil del dueño de cancha con los datos del
-- negocio.
--
-- `verificado` existe pero no bloquea nada todavía. DECISIÓN D8: quién
-- verifica que un dueño es real antes de recibir pagos SINPE. Solo
-- operaciones (service role) lo cambia: el dueño no puede autoverificarse.
create table perfiles_negocio (
  admin_id uuid primary key references usuarios (id) on delete cascade,
  nombre_negocio text not null check (char_length(nombre_negocio) between 2 and 100),
  telefono_contacto text check (telefono_contacto ~ '^(\+506)?[0-9]{8}$'),
  email_contacto text check (email_contacto ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  cedula text check (char_length(cedula) between 9 and 20),
  verificado boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table perfiles_negocio enable row level security;

create policy perfiles_negocio_select_propio on perfiles_negocio
  for select using (admin_id = auth.uid());

create policy perfiles_negocio_insert_propio on perfiles_negocio
  for insert with check (admin_id = auth.uid() and rol_actual() = 'admin_cancha');

create policy perfiles_negocio_update_propio on perfiles_negocio
  for update using (admin_id = auth.uid()) with check (admin_id = auth.uid());

create function proteger_verificacion_negocio()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.verificado := false;
    elsif new.verificado <> old.verificado then
      raise exception 'Solo operaciones puede cambiar la verificación';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger perfiles_negocio_proteger_verificacion
  before insert or update on perfiles_negocio
  for each row execute function proteger_verificacion_negocio();
