# fase-1-2

Avance autónomo de las Fases 1 y 2 de `Dale_Cancha_Funcionalidades.xlsx`. Construye lo que no depende de una decisión de la stakeholder. Lo que sí depende queda marcado como **DECISIÓN** y no se implementa. El análisis de origen está en el doc de proyecto `claude/factibilidad-requerimientos-18dic.md`.

Mirror en Engram: no disponible en esta sesión (pendiente).

Reglas de esta entrega:
- Rama `feat/fase-1-2-autonomo`.
- Nada se publica a producción y no se corre ninguna migración contra Supabase real.
- Cada migración se verifica en un Postgres local con stub de `auth`/`storage` y con los tests pgTAP existentes.

## Specs

S1 · Registro real (jugador #1). "Crear una cuenta para entrar a la app." Reemplaza el flujo `entrar` (sin contraseña, sin verificación: cualquiera entra a una cuenta sabiendo el correo) por correo + contraseña, con recuperación de contraseña.
- Criterio: no se puede entrar a una cuenta sin su contraseña. El registro funciona tanto si Supabase exige confirmar el correo como si no.
- Check: tests de las server actions.
- Infra pendiente (no es código): SMTP propio en Supabase Auth para enviar correos de confirmación y recuperación.

S2 · Aviso legal y consentimiento (jugador #2b). "Botón o casilla al registrarse para aceptar los términos legales y autorizar el uso de sus datos. Conviene que una persona abogada revise el texto (Ley 8968)."
- Criterio: el registro exige la casilla. Queda constancia de qué versión aceptó cada persona y cuándo. Los textos se muestran marcados como BORRADOR.
- **DECISIÓN/tercero:** el texto definitivo lo redacta un abogado.

S3 · Perfil del jugador (jugador #2a). "Foto opcional, información básica y posición en la que juega."
- Criterio: el jugador edita nombre, teléfono, posición y foto, y los ve reflejados.

S4 · Localidad y filtros (jugador #7 + dueño #1). "Ver las canchas y filtrarlas por localidad, características y disponibilidad."
- Criterio: la cancha tiene provincia y cantón que carga el dueño. La lista filtra por provincia, características y día con horario disponible.

S5 · Reserva sin pago no retiene el horario para siempre (jugador #8).
- Criterio: una reserva `creada` vence después de una ventana configurable (default 30 min) y libera el horario. El vencimiento también se aplica "al vuelo" al leer horarios, porque el cron de Vercel Hobby corre 1 vez al día.

S6 · Reseña (jugador #12 + dueño #3). "Calificar la cancha y dejar un comentario después de jugar."
- Criterio: con una reserva confirmada cuyo horario ya terminó (hora de Costa Rica), el jugador deja 1–5 estrellas y un comentario. Se ven en el detalle de la cancha y el dueño las ve en su panel.

S7 · Perfil del dueño (dueño #0). "Registrarse en la app como dueño de cancha y crear su perfil (nombre, datos de contacto y del negocio)."
- Criterio: el dueño guarda los datos del negocio.
- **DECISIÓN D8:** quién verifica que un dueño es real antes de recibir pagos. Se agrega el campo `verificado` sin bloquear nada.

S8 · Agenda de reservas (dueño #12). "Ver todas las reservas y cuáles ya fueron confirmadas."
- Criterio: lista por fecha con estado y filtro por cancha.
- **DECISIÓN D1:** la columna "confirmación x horas antes" espera a que se defina qué significa confirmar.

S9 · Reservas hechas fuera de la app (dueño #N1). "Agregar a mano las reservas que llegan por teléfono o WhatsApp, para que la agenda esté completa y no haya choques."
- Criterio: el dueño reserva un horario libre a nombre de un cliente externo (nombre y teléfono). El horario queda ocupado y la reserva cuenta en ingresos y agenda.

S10 · Horarios fijos semanales y bloqueos (dueño #N2). "Definir el horario de la semana una sola vez y que se repita; bloquear horas por mantenimiento o eventos."
- Criterio: reglas por día y franja con precio que generan horarios hacia adelante (4 semanas) sin duplicar. Bloquear y desbloquear un horario libre. Editar el precio de un horario libre.

S11 · Notificaciones base (jugador #N1). "Canal de avisos de la app."
- Criterio: app instalable (manifest + service worker), avisos dentro de la app y push web con VAPID. El correo se envía solo si hay proveedor configurado. Eventos: comprobante subido (al dueño), reserva confirmada o rechazada (al jugador).
- **DECISIÓN D4:** WhatsApp y su presupuesto.

S12 · Amigos y privacidad (jugador #3 + #2c). "Buscar a sus amigos, enviar y aceptar solicitudes de amistad." / "Elegir si el perfil es público para todos o solo para sus amigos."
- Criterio: búsqueda por nombre, solicitud, aceptar o rechazar. El perfil de otro jugador muestra el detalle solo si es público o si son amigos.

S13 · Equipos + invitación por enlace (jugador #11a + #N3). "Nombre del equipo, descripción e imagen del equipo; agregar a los integrantes." / "Compartir el partido o el equipo con un enlace por WhatsApp para que la gente se una fácil."
- Criterio: crear equipo, invitar por enlace, unirse con el enlace, ver integrantes.

S14 · Confirmación del equipo para el partido (jugador #13). "Cada integrante confirma si va al partido; se ve quiénes van y cuántos faltan."
- Criterio: el organizador asocia su reserva a un equipo (crea el Partido) y cada integrante marca si va o no va.

S15 · Clientes del dueño (dueño #6 + #11 + #N3 + #5). Equipos y personas que más van, ficha del cliente, registro de ausencias, clientes que dejaron de venir.
- Criterio: ranking de clientes con nombre y ficha con historial. El dueño marca "no llegó" en reservas pasadas. Lista de clientes recurrentes sin reservas en las últimas 2 semanas.
- El aviso push de "dejó de ir" queda para cuando exista S11 en producción.

S16 · Pulir recursivamente las instrucciones del proyecto (`AGENTS.md`/`CLAUDE.md`) con los principios de gentle-ai/ODD y buenas prácticas de programación del proyecto.

### Marcado como DECISIÓN (no se implementa)

- D1 · Jugador #10 "Confirmar la cancha 2 horas antes" y la columna de confirmación del dueño #12.
- D2 · Dueño #13 pago en persona (contradice el SPEC: SINPE "no negociable").
- D3 · Dueño #2 contenido de los planes básico y premium, y cómo se cobra el premium.
- D4 · WhatsApp (canal y presupuesto).
- D5 · Jugador #14 pool comunitario, #15 pool red o público, #2d avisos de "faltan jugadores" (quién paga y qué pasa si no llega).
- D6 · Jugador #N2 reserva fija semanal (cobro de cada semana).
- D8 · Verificación de dueños; si una persona puede ser jugador y dueño.
- D9 · Dueño #4 aviso de cancha libre 2 h antes: necesita cron por minuto (Vercel Pro o pg_cron) + S11 en producción. El precio editable sí queda en S10.
- D10 · Dueño #8 promociones (¿descuento por día y hora, cupones o ambos?).

## Tasks

| ID | Spec | Ruta | Commit |
|---|---|---|---|
| T1 | S1, S2 | login/registro con contraseña + consentimientos | feat(auth) |
| T2 | S5 | vencimiento de `creada` + vencimiento al vuelo | fix(reservas) |
| T3 | S3 | perfil jugador (foto, posición, teléfono) | feat(perfil) |
| T4 | S4 | localidad + filtros | feat(canchas) |
| T5 | S6 | reseñas | feat(resenas) |
| T6 | S7, S8 | perfil negocio + agenda | feat(admin) |
| T7 | S9 | reservas manuales | feat(reservas) |
| T8 | S10 | reglas recurrentes + bloqueos + precio | feat(horarios) |
| T9 | S11 | PWA + notificaciones | feat(avisos) |
| T10 | S12 | amigos + privacidad | feat(amigos) |
| T11 | S13, S14 | equipos + partido + asistencia | feat(equipos) |
| T12 | S15 | clientes del dueño + ausencias | feat(clientes) |
| T13 | S16 | instrucciones del proyecto | docs(agentes) |

## Para publicar (lo hace o autoriza el humano)

1. Revisar y mergear la PR de `feat/fase-1-2-autonomo`.
2. Correr las migraciones 12 a 24 contra Supabase de producción, en orden. Antes, hacer un respaldo: el plan Free no tiene backups.
3. Configurar SMTP propio en Supabase Auth, para la confirmación de correo y la recuperación de contraseña.
4. Cargar las variables de `.env.example` (VAPID, Resend, `NEXT_PUBLIC_SITE_URL`) en Vercel.
5. Desplegar `vercel.json`, que trae el cron nuevo `generar-horarios`.
6. Avisar a las cuentas actuales que entren con "¿Olvidaste tu contraseña?", porque no tienen contraseña.
7. Revisar las pantallas nuevas en el preview de Vercel: **no están verificadas visualmente**. En esta sesión no hubo un Supabase con API para renderizarlas con datos.

## Log

L1: "Ok, empezar con lo que sea posible, em, sí, de la fase uno y 2 avanzar lo que se pueda, de forma autónoma, lo que requiere una decisión, dejarlo marcado."
L2: "Y puedes abrir un canvas aquí mismo si es más fácil para manipular Vercel o Supa. Quiero envolvimiento mínimo."
L3: "También deja una tarea de pulir recursivamente las instrucciones de este proyecto. Invocar skills de Gentle AI si se necesitan y recordar los principios y mejores prácticas de programación. Para este proyecto." (Confirmado vigente: "No, la tarea de pulir instrucciones sigue vigente".)
L4: El usuario aclaró por voz que el plan básico y el premium son planes de la app que la stakeholder quiere armar con funciones distintas, no planes de Supabase. D3 queda como decisión de contenido.
L5: Evidencia de entorno: no se puede levantar Supabase local en Docker (registros bloqueados por el proxy). Se usa Postgres 16 + PostGIS + pgTAP con stub de `auth`/`storage`. Las 11 migraciones existentes aplican y los 2 tests pgTAP pasan (14 + 10). El test de concurrencia de doble reserva pasa contra ese Postgres.
