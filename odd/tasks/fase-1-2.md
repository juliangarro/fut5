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
| T14 | S1–S15 | pruebas funcionales en staging | pending (espera staging) |

## Pruebas funcionales en staging (T14, pendiente)

Lo de arriba está verificado en código: tipos, lint, 190 tests unitarios y de integración, 15 archivos pgTAP y build. **Ninguna función se probó todavía usándola en un navegador con datos.** Este plan se corre de punta a punta en el preview de staging (`scripts/staging/README.md`). Cada ítem se marca solo con evidencia observada, una captura o el estado de la base. Si un ítem falla, se arregla y se vuelve a correr el bloque entero.

### Cuentas (S1, S2, S3)
- [ ] Registro nuevo sin marcar la casilla: lo bloquea. Marcándola: entra, y en la base queda la fila en `consentimientos`.
- [x] Login con contraseña incorrecta: error genérico. Con la correcta: entra al panel del rol. (Arreglado: el correo se borraba tras el error.)
- [x] `?next=//evil.com` en el login: termina en el panel, no en otro sitio.
- [ ] "Olvidé mi contraseña" con un correo del equipo de Supabase: llega el enlace y permite fijar una contraseña nueva.
- [ ] Perfil: cambiar nombre, teléfono, posición y privacidad, recargar y ver que quedó. Subir una foto y verla en el avatar.

### Buscar y reservar (S4, S5)
- [x] Filtro por provincia y por cantón, por un día con horario libre, por franja y por características. Cada filtro cambia el resultado como corresponde.
- [ ] Reservar un horario: aparece el aviso "antes de las HH:MM". Sin pagar, después de 30 min el horario vuelve a estar libre al recargar el detalle de la cancha, sin esperar al cron.
- [x] Subir el comprobante y que el dueño lo confirme: el estado cambia en vivo, o al recargar si Realtime no está.

### Reseñas (S6)
- [x] Ana abre su partido jugado: califica 4★ con comentario. La reseña aparece en el detalle de la cancha, solo con su nombre de pila. El dueño la ve en Reseñas.
- [ ] En un partido futuro no aparece el formulario.

### Dueño (S7, S8, S9, S10, S15)
- [ ] Mi negocio: guardar datos. Aparece "sin verificar".
- [x] Agenda: próximos 14 días y últimos 14 días, filtro por cancha.
- [x] Agregar una reserva manual: el horario deja de estar disponible para Ana. Cancelarla: vuelve a estar libre.
- [ ] Horario semanal nuevo: publica los horarios. Borrarlo: se van los libres y quedan los reservados.
- [ ] Bloquear y desbloquear un horario. Cambiar el precio y verlo del lado del jugador.
- [ ] Crear un horario suelto que se pise con otro: muestra el error y no lo crea.
- [~] Reservas pasadas: marcar "No llegó". Clientes muestra la ausencia y Beto aparece en "Dejaron de venir".

### Avisos (S11)
- [ ] El comprobante subido aparece en la bandeja del dueño, y la confirmación o el rechazo en la del jugador. El contador de la barra baja al abrirla.
- [ ] Instalar la app en Android o en el escritorio. En iPhone, sin instalar, se ve la explicación para agregarla a la pantalla de inicio.
- [ ] Con las llaves VAPID cargadas: activar los avisos y recibir un push real al confirmar una reserva.

### Amigos y equipos (S12, S13, S14)
- [ ] Ana busca "ramirez" sin tilde y encuentra a Beto. Acepta la solicitud de Caro.
- [ ] Caro ve el perfil de Beto cerrado (sin posición). Ana lo ve completo.
- [ ] Ana copia el enlace de "Los Pibes". Caro lo abre, entra y aparece en Integrantes. "Invitar por WhatsApp" abre wa.me con el texto.
- [ ] Ana asocia una reserva futura a "Los Pibes". Beto marca "Voy" desde el equipo y Ana ve "Van 1 de 10 · faltan 9" en la reserva.

### Seguridad, desde el navegador con la sesión de Caro
- [ ] Con la consola y el cliente de Supabase: insertar una reserva `confirmada`, cambiar `expira_at`, cambiar `configuracion`, llamar a `retirar_slots_de_regla`. Todo tiene que fallar.

## Para publicar (lo hace o autoriza el humano)

1. Revisar y mergear la PR de `feat/fase-1-2-autonomo`.
2. Correr las migraciones 12 a 25 contra Supabase de producción, en orden. Antes, hacer un respaldo: el plan Free no tiene backups.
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
L6: "Revisaste no solo el codigo, pero sino la funcionalidad? Es decir, para la siguiente sesión, asegurate de probar cada cosa que hiciste hasta darnos cuenta que funciona realmente"
L7: "Mantener esto en un lower environment para yo revisar cuando esté list" — prefiere crear él el proyecto de staging ("No, lo hago yo después").
L5: Evidencia de entorno: no se puede levantar Supabase local en Docker (registros bloqueados por el proxy). Se usa Postgres 16 + PostGIS + pgTAP con stub de `auth`/`storage`. Las 11 migraciones existentes aplican y los 2 tests pgTAP pasan (14 + 10). El test de concurrencia de doble reserva pasa contra ese Postgres.
L8: "una pestaña de supabase está abierta, completa la base de datos". Hecho el 2026-12-18 en el proyecto `fut5-staging` (ref `acbcakqdlsguhktzbqin`, nunca el de producción). Corrió `scripts/staging/schema.sql` sin errores. `seed.sql` devolvió `seed ok`, con 198 horarios, 4 reservas y 4 usuarios. En Auth quedó apagado "Confirm email", la Site URL es el preview de la rama y la redirect URL es `https://*-juliangarro26-4741s-projects.vercel.app/**`. Evidencia observada contra la API real de staging: las 4 cuentas entran con contraseña y cada una lee su perfil con el rol correcto. El dueño ve además a Ana y Beto porque reservaron en sus canchas (`usuarios_select_admin_de_sus_futboleros`). `anon` lee las 2 canchas y `configuracion` (solo lectura, como define la migración 25). Pendiente: variables de entorno de Preview en Vercel limitadas a la rama, redeploy y T14.
L9: "prueba cada flujo como usuario final, reporta en errores, como fueron arreglados, el foco es el usuario final". Hallazgo en Vercel: las 3 variables de Supabase eran "All Environments", así que todo preview, incluido el de esta rama, hablaba con la base de **producción**. Se agregaron `NEXT_PUBLIC_SUPABASE_URL` (staging) y `NEXT_PUBLIC_SITE_URL` solo para Preview en `feat/fase-1-2-autonomo`. Faltan las dos llaves de staging (`NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`, Secret, mismo alcance). Las pega el humano: el agente no escribe llaves de API en formularios. Hasta que estén, no se redespliega el preview.
L10: Pruebas como usuario final en `dale-cancha-staging.vercel.app` (18 dic, 22:12–22:50). Errores encontrados y arreglados:
- A las 22:12 se ofrecían y se podían reservar horarios de ese día que ya habían pasado. Migración 26 (la base los rechaza) y filtro en listado, detalle y reserva. Verificado en pantalla.
- El selector abría en "Hoy" vacío aunque mañana hubiera lugar. Ahora abre en el primer día con horarios libres. Verificado.
- Al adjuntar el comprobante no se veía el plazo de pago. Agregado. Desplegado, falta verlo en pantalla.
- El login borraba el correo tras un error. Arreglado, falta verlo en pantalla.
- El precio del horario semanal y del editor de precio rechazaba montos redondos (15.000). Arreglado, falta verlo en pantalla.
- Partido jugado decía "Te esperamos en la cancha"; el detalle de la cancha no mostraba la ubicación; "Próximos partidos" del dueño no decía el día e incluía pasados; "1 calificaciones"; tras cancelar quedaba "Reserva agregada"; el dueño veía horarios ya pasados para reservar a mano. Arreglados, falta verlos en pantalla.
- "Dejaron de venir": la regla está bien, pero con los datos de prueba nadie cumple más de 14 días sin venir.
Pendiente de probar: perfil y foto, registro con consentimiento, recuperar contraseña, horario semanal, bloquear y precio, horario suelto superpuesto, Mi negocio, reseñas del dueño, avisos del jugador, amigos, equipos con enlace, seguridad desde la consola, rechazo de comprobante y vencimiento a los 30 min.
DECISIÓN (stakeholder): con la SPEC §5.9, si el dueño no revisa el comprobante en 30 min, la reserva vence aunque el jugador ya pagó. De noche eso es probable. Opciones: ventana más larga, o que venza solo si el dueño rechaza.
Bloqueo: se cortó Claude in Chrome. El navegador en la nube no entra porque Vercel protege los previews con login.
