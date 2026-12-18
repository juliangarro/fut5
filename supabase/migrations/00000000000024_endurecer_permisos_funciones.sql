-- Endurecimiento de permisos sobre las funciones de las migraciones 12–23
-- (odd/tasks/fase-1-2.md, revisión de seguridad).
--
-- En Postgres toda función nueva se puede ejecutar por PUBLIC. Supabase
-- además da EXECUTE a anon, authenticated y service_role por default
-- privileges, así que cualquier función de `public` queda expuesta por
-- PostgREST como RPC, incluso sin sesión.
--
-- Hueco reproducido: `retirar_slots_de_regla` y `generar_slots_desde_reglas`
-- tratan "sin auth.uid()" como el cron con service role. Un visitante
-- anónimo podía llamarlas: ver los ids de regla en `slots`, que es de
-- lectura pública, y borrar los horarios libres de cualquier cancha.
--
-- Regla desde acá: se revoca a PUBLIC y anon, y se concede solo a quien
-- la usa.

do $$
declare
  f text;
begin
  foreach f in array array[
    'inicio_slot(uuid)',
    'es_operacion_de_sistema()',
    'generar_slots_desde_reglas(uuid)',
    'retirar_slots_de_regla(uuid)',
    'es_futbolero(uuid)',
    'son_amigos(uuid, uuid)',
    'puede_ver_perfil(uuid, uuid)',
    'buscar_jugadores(text)',
    'perfil_de_jugador(uuid)',
    'mis_contactos()',
    'es_miembro_de(uuid)',
    'es_capitan_de(uuid)',
    'equipo_por_invitacion(uuid)',
    'unirse_a_equipo(uuid)',
    'miembros_de_equipo(uuid)',
    'renovar_invitacion(uuid)',
    'equipo_de_partido(uuid)',
    'partidos_de_equipo(uuid)',
    'asistencia_de_partido(uuid)',
    'clientes_de_admin()',
    'equipos_frecuentes_de_admin()'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end;
$$;

-- Reseñas públicas y vencimiento al vuelo siguen abiertas a anon a
-- propósito: no exponen nada privado y son idempotentes.
grant execute on function resenas_de_cancha(uuid, int) to anon, authenticated, service_role;
grant execute on function expirar_reservas_vencidas() to anon, authenticated, service_role;
