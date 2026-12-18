-- S3 (odd/tasks/fase-1-2.md): perfil del jugador — foto opcional,
-- posición y privacidad del perfil.
--
-- `visibilidad_perfil` se usa en S12 (amigos). El default es 'amigos':
-- privacidad por defecto, la persona decide abrirlo.

alter table usuarios
  add column posicion text
    check (posicion in ('portero', 'defensa', 'medio', 'delantero', 'cualquiera')),
  add column foto_path text,
  add column visibilidad_perfil text not null default 'amigos'
    check (visibilidad_perfil in ('publico', 'amigos'));

-- Avatares: lectura pública (una foto de perfil se muestra a otros
-- jugadores según la privacidad que se aplica en las consultas, no en el
-- archivo). La escritura es solo dentro de la carpeta propia:
-- avatares/{user_id}/{archivo}.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy avatares_select_publico on storage.objects
  for select using (bucket_id = 'avatares');

create policy avatares_insert_propio on storage.objects
  for insert with check (
    bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy avatares_delete_propio on storage.objects
  for delete using (
    bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text
  );
