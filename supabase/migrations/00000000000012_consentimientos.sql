-- Consentimiento informado (Ley 8968, art. 5) — ver odd/tasks/fase-1-2.md S2.
--
-- Una fila por documento aceptado (términos y aviso de privacidad), con la
-- versión exacta del texto. Si el texto cambia, se sube la versión en
-- lib/legal.ts y la aceptación nueva queda como otra fila: no se pisa la
-- constancia anterior.
--
-- Se escribe desde handle_new_user (abajo) leyendo la versión que el
-- formulario de registro manda en raw_user_meta_data. Así la constancia
-- queda en la misma transacción que crea la cuenta, aunque Supabase exija
-- confirmar el correo y todavía no haya sesión.

create table consentimientos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references usuarios (id) on delete cascade,
  documento text not null check (documento in ('terminos', 'privacidad')),
  version text not null check (char_length(version) between 1 and 40),
  aceptado_at timestamptz not null default now(),
  constraint consentimientos_unico unique (user_id, documento, version)
);

create index consentimientos_user_idx on consentimientos (user_id);

alter table consentimientos enable row level security;

create policy consentimientos_select_propio on consentimientos
  for select using (user_id = auth.uid());

-- Aceptar una versión nueva desde la app (re-consentimiento). Sin update ni
-- delete: la constancia es inmutable.
create policy consentimientos_insert_propio on consentimientos
  for insert with check (user_id = auth.uid());

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_version text;
begin
  insert into public.usuarios (id, rol, nombre, email, auth_provider)
  values (
    new.id,
    coalesce((new.raw_user_meta_data ->> 'rol')::rol_usuario, 'futbolero'),
    coalesce(new.raw_user_meta_data ->> 'nombre', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_app_meta_data ->> 'provider', 'email')
  );

  v_version := nullif(new.raw_user_meta_data ->> 'consentimiento_version', '');
  if v_version is not null then
    insert into public.consentimientos (user_id, documento, version)
    values (new.id, 'terminos', v_version), (new.id, 'privacidad', v_version);
  end if;

  return new;
end;
$$;
