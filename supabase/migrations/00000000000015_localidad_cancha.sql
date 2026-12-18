-- S4 (odd/tasks/fase-1-2.md): localidad de la cancha para filtrar por
-- provincia y cantón. Texto simple, sin catálogo de cantones en la base:
-- la provincia sí se restringe a las 7, y el cantón lo escribe el dueño
-- (el filtro ofrece solo los cantones que ya existen en canchas reales).
-- La columna PostGIS `ubicacion` sigue sin uso (cercanía queda para cuando
-- se decida el proveedor de mapa).
alter table canchas
  add column provincia text
    check (provincia in ('San José', 'Alajuela', 'Cartago', 'Heredia', 'Guanacaste', 'Puntarenas', 'Limón')),
  add column canton text check (char_length(canton) between 2 and 60);

create index canchas_provincia_idx on canchas (provincia);
