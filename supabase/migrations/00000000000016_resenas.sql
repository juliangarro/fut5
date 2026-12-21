-- S6 (odd/tasks/fase-1-2.md): reseñas de la cancha.
--
-- La tabla `calificaciones` y su RLS existen desde el slice inicial, pero
-- no había pantalla para escribir una. Además, la policy de insert usaba
-- `s.fecha < current_date`. current_date está en UTC, así que desde las
-- 18:00 de Costa Rica permitía calificar un partido que todavía no se
-- jugó, y el mismo día del partido no dejaba calificar aunque ya se
-- hubiera jugado. Ahora la regla es: el horario ya terminó, en hora de
-- Costa Rica.

alter table calificaciones
  add constraint calificaciones_comentario_largo check (comentario is null or char_length(comentario) <= 500);

drop policy calificaciones_insert_propia on calificaciones;

create policy calificaciones_insert_propia on calificaciones
  for insert with check (
    futbolero_id = auth.uid()
    and exists (
      select 1 from reservas r
      join slots s on s.id = r.slot_id
      where r.id = reserva_id
        and r.futbolero_id = auth.uid()
        and r.estado = 'confirmada'
        and s.cancha_id = calificaciones.cancha_id
        and ((s.fecha + s.hora_fin) at time zone 'America/Costa_Rica') < now()
    )
  );

-- Reseñas públicas de una cancha con el nombre de pila del autor.
-- `usuarios` no es legible por otros jugadores (RLS), y no hace falta
-- exponer más que el primer nombre.
create or replace function resenas_de_cancha(p_cancha_id uuid, p_limite int default 20)
returns table (id uuid, puntaje int, comentario text, created_at timestamptz, autor text)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.puntaje, c.comentario, c.created_at, split_part(u.nombre, ' ', 1)
  from calificaciones c
  join usuarios u on u.id = c.futbolero_id
  where c.cancha_id = p_cancha_id
  order by c.created_at desc
  limit least(greatest(p_limite, 1), 100);
$$;

grant execute on function resenas_de_cancha(uuid, int) to anon, authenticated;
