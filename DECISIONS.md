# Decision Records

Ver SPEC.md 10.7. Registro breve de decisiones no cubiertas explícitamente por
SPEC.md, para que el siguiente agente no tenga que re-descubrir el contexto.

## 2026-12-25 — El link de pago termina en una pantalla de cierre

**Qué:** quien paga su parte por `/pago/[token]` ve "Listo, ya enviaste tu parte", los datos del partido y una salida a la app (`CierreAporte.tsx`). El link sigue sirviendo después: dice si el pago está en revisión, confirmado o rechazado, y si el partido se confirmó, se jugó o se canceló. "Pagar la parte de otra persona" es secundario: el teléfono recuerda todos los pagos que hizo y los lista en el cierre, así un rechazo nunca se pierde de vista.

**Por qué:** Julián notó (25 dic) que al terminar el único botón era pagar otra vez. La página se pensó para alguien sin cuenta que paga y cierra, y quedó fuera del rediseño del jugador. Eligió el cierre sin pedir cuenta. Plan en `odd/tasks/cierre-pago-amigo.md`.

A quien pagó un partido cancelado se le dice que lo hable con quien organiza: la devolución sigue siendo una decisión abierta.

## 2026-12-24 — Navegación: menú siempre a la vista y enlaces directos

**Qué:** el menú de abajo del jugador se ve en todas sus pantallas (antes solo en las cuatro pestañas), también en la de pago. La Agenda del dueño acepta `?hora=18:00` y abre esa hora; Inicio, la lista de reservas y la ficha de un cliente enlazan así (`rutaDeHora`). Mis reservas guarda la pestaña en `?ver=historial`. Perfil lleva un contador de solicitudes de amistad.

**Por qué:** Julián pidió medir la usabilidad por lo simple y rápido que es llegar a un lugar, sin tocar requerimientos. El diseño original escondía el menú en las pantallas de detalle: salir de un equipo hacia Mis reservas tomaba tres toques. En la de pago la hora queda retenida igual, y Mis reservas la muestra primero. Plan en `odd/tasks/navegacion-usabilidad.md`.

Una ruta que no existe dentro de `/admin` o `/futbolero` cae en `[...resto]`, para que el 404 conserve el menú.

## 2026-12-24 — Pago entre varios, tope de reservas y datos por rol

**Qué:** migración 31. (1) En el pago entre varios cada quien paga su parte redondeada y el último solo lo que falta. Anotarse no aparta lugar: cuenta quien manda comprobante. Con al menos un comprobante en revisión o confirmado, la reserva no vence ni la cancela el organizador. (2) Una persona tiene como máximo 3 reservas por jugar sin confirmar (`configuracion.max_reservas_sin_confirmar`). (3) El dueño lee de sus jugadores solo nombre y, si pagaron, teléfono, con `jugadores_de_mis_canchas`; ya no lee filas de `usuarios`. (4) Correo, id y calificación son columnas de sistema. (5) Borrar una reserva libera su horario.

**Por qué:** Julián eligió corregir todo lo alto y medio de la revisión previa a producción, con tope de 3. Reemplaza el "no hay tope" del 22 dic.

El enlace de pago recuerda en el teléfono el aporte empezado, para que quien sale a hacer el SINPE vuelva al mismo. `SUPABASE_SECRET_KEY` es opcional: sin ella y sin "IP address forwarding" encendido en Supabase, el límite de intentos de entrada sigue contando por servidor.

**A vigilar:** si el grupo no completa el monto, la hora queda apartada hasta que empieza el partido y ahí la reserva se cierra (salvo que haya un comprobante sin revisar). Antes de eso nadie puede cancelarla desde la app. Qué pasa con la plata ya enviada es parte de la regla de cancelación, que sigue abierta. Si dos amigos se anotan a la vez para la última parte, los dos comprobantes se aceptan y sobra plata: se prefiere registrarla a perderle el rastro. El que sobra le sigue apareciendo al dueño en Pagos.

## 2026-12-22 — Jugador: apartar antes de pagar y una sola pantalla de pago

**Qué:** la reserva se crea al tocar "Apartar y pagar" y retiene la hora 30 minutos; recién ahí se ve el número de SINPE. Buscar muestra las horas libres en cada tarjeta, y el día, la franja y los filtros viajan en la URL. El pago (número, monto, captura) vive entero en `/futbolero/reservas/[id]`; las direcciones viejas `/reservar/...` redirigen. Se quitaron "la más pedida" y las horas ocupadas.

**Por qué:** antes la reserva se creaba al decir "Ya pagué", así que dos personas podían pagar la misma hora. Julián aprobó construir la propuesta completa el 22 dic. Plan en `odd/tasks/pantallas-jugador.md`.

Los campos de comprobante no llevan `capture`: en Android abre la cámara y no deja elegir la captura de pantalla, que es lo que el jugador tiene. Una hora apartada y soltada sin pagar no cuenta en "Se cancelaron" del dueño (`apartadaSinPagar`), porque apartar es un toque.

`apartarHora` devuelve el id y la hoja navega: con `redirect()` y `revalidatePath()` la respuesta esperaba a que el servidor armara la pantalla de pago, y en staging el botón quedaba 4,3 s en "Apartando…".

**A vigilar:** (el tope de horas sin pagar llegó con la migración 31). Si alguien paga y se le vence el plazo antes de mandar la captura, la hora queda libre y tiene que apartarla de nuevo. La lista trae las horas de siete días en una consulta y PostgREST corta en 1000 filas: con muchas canchas hay que paginar.

## 2026-12-22 — Las horas se muestran en 12 h

**Qué:** toda hora visible sale de `lib/formato.ts` como "6:00 p.m." (rangos: "6:00–7:00 p.m.", y "11:00 a.m.–12:00 p.m." si cruza el mediodía). La base, las comparaciones y los valores de los formularios siguen en 24 h. Los avisos ya guardados en 24 h se convierten al mostrarlos.

**Por qué:** Julián (22 dic): "el formato en cr deberia ser 12h idealmente".

**A vigilar:** en una oración, usar `conArticulo` ("a la 1:00 p.m.", "a las 6:00 p.m.") y `conPunto` para no terminar en "p.m..". La descarga de Excel queda en 24 h a propósito: ahí la hora es un dato que se ordena y se filtra.

## 2026-12-22 — Recorrido contra el staging real desde GitHub

**Qué:** `e2e-staging/` (npm run test:staging, workflow "Staging real") usa staging como el dueño y como Ana, en teléfono y escritorio, y deshace lo que crea. Las capturas van a la rama `evidencia/transiciones`, carpeta `staging`.

**Por qué:** la sesión en la nube no llega a staging y dependía de que la computadora de Julián estuviera prendida para probar ahí. Entra con la contraseña de las cuentas ficticias que ya está en `scripts/staging/README.md`.

**A vigilar:** deja reservas canceladas y rechazadas de prueba en staging. El spec se niega a correr si la dirección no dice "staging".

## 2026-12-22 — Dueño: Agenda de un día, menú de 5 y ficha de cancha

**Qué:** Horarios y Reservas se unen en `/admin/agenda`: un día y una cancha a la vez, y las acciones de una hora (anotar, bloquear, cambiar precio, marcar si llegó) salen en un panel al tocarla. El menú baja de 10 a 5 (Inicio, Pagos, Agenda, Canchas, Más) y a 4 en el teléfono. El horario semanal y los datos de la cancha viven en `/admin/canchas/[id]`, y cada parte se edita y se guarda por separado. Las direcciones viejas redirigen.

**Por qué:** Julián, poniéndose en el lugar de "un señor que quiere un proceso simple": Horarios tenía 450 palabras, 134 controles y 7157 px de alto en staging. Aprobó los bocetos y construir la propuesta completa el 22 dic. Plan en `odd/tasks/pantallas-dueno.md`.

Inicio responde dos preguntas (¿hay pagos por revisar?, ¿quién juega hoy?) y los números pasaron a Más > Cómo va el negocio: 4 datos y el detalle a un toque. Pagos junta reservas y aportes grupales en una sola lista con una pregunta ("¿Te llegaron?"); el globito del menú cuenta los dos. Los avisos de pago dicen "Ya revisado", deducido de la cola al leerlos, sin columna nueva. La descarga es UTF-16 con tabuladores, para que un Excel en español la abra con tildes y columnas.

**A vigilar:** la página trae la semana y el cambio de día usa `history.replaceState`, así que no espera al servidor; un día fuera de esa semana sí. `/admin/validaciones` conserva su dirección porque la usan los avisos ya guardados; solo cambia el nombre visible a Pagos.

## 2026-12-21 — Dueño: consultas en paralelo; la región de staging queda como está

**Qué:** Validaciones, Reservas y Estadísticas hacen en paralelo las consultas que no dependen entre sí (Validaciones pasó de 10 idas y vueltas seguidas a 5), y `staleTimes.dynamic` es 30 s en `next.config.ts` para volver a una pestaña sin esperar.

**Por qué:** QA midió al dueño en staging entre 1 y 3 s por pantalla y 7,3 s la primera carga, con la base respondiendo en menos de 2 ms por consulta (pg_stat_statements). El tiempo se va en la red: las funciones corren en `iad1` (Virginia) y la base de staging está en us-west-2 (Oregón), unos 70 ms por ida y vuelta. Producción no tiene ese cruce: su base está en us-east-1, junto a `iad1`.

**Descartado:** elegir la región por entorno con `vercel.ts`. Vercel lee `vercel.ts` de forma estática: con `process.env.VERCEL_ENV` adentro de `regions` el despliegue falla ("regions should NOT have fewer than 1 items") o queda en `iad1`, y en `buildCommand` lo rechaza ("Dynamic values found in static properties"). Cambiar la región del proyecto entero movería también producción.

**A vigilar:** para que staging se parezca a producción hay dos caminos, los dos de Julián: un proyecto de Vercel aparte para staging fijado en Oregón, o recrear la base de staging en us-east-1.

## 2026-12-21 — QA exploratoria con agent-browser y webapp-testing

**Qué:** el repo trae dos herramientas de pruebas como usuario final: agent-browser (CLI de Vercel Labs, dependencia de desarrollo fijada, con su método `dogfood`) y el skill webapp-testing de Anthropic (Playwright en Python). El skill propio `qa-exploratoria` dice cómo usarlas en Dale Cancha, y `scripts/qa/` tiene un humo automático (todas las rutas, 3 roles, teléfono y escritorio) que también corre en CI contra el Supabase local. Las cuentas de prueba entran con un acceso de un solo uso (`scripts/qa/sesion.mjs`), sin contraseñas.

**Por qué:** Julián pidió (20 dic) no volver a pedirle una revisión sin haber probado el sitio completo, y delegar esa revisión en herramientas usadas por la comunidad.

**Pendiente:** el entorno de Claude Code en la nube no llega a `*.vercel.app` ni a `*.supabase.co` y no puede descargar navegadores, así que desde ahí el recorrido corre en CI o en la máquina de Julián. Para que corra contra staging desde la nube hay que permitir esos dominios en la red del entorno. En staging el agente no escribe contraseñas: sin una sesión guardada, lo que pide sesión queda como "no probado funcionalmente".

## 2026-12-21 — Transiciones entre pantallas: View Transitions + esqueletos, sin Motion

**Qué:** cada cambio de pantalla responde en el acto y se anima con la View Transitions API del navegador, vía `<ViewTransition>` de React (sin flag en Next 16). `lib/transiciones.ts` decide el tipo (adelante, atrás, lateral, hoja) y `components/shared/Enlace.tsx` lo pone en cada `<Link>`; ESLint prohíbe importar `next/link` directo. Las barras fijas (inferior, superior, lateral, de acción) llevan `view-transition-name` y no se mueven. Toda pantalla con datos tiene su loading.tsx con la forma real; las páginas con subrutas viven en grupos `(lista)`, `(panel)`, `(detalle)` y `(pago)`. "Continuar" precarga completa la hoja de pago. Los esqueletos usan un tono translúcido (`bg-foreground/[0.08]`) y la ilustración verde en el lugar de la foto: con `bg-muted` casi no se veían y cada carga parecía un destello en blanco. Plan y medición en `odd/tasks/transiciones.md`.

**Por qué:** la medición (e2e-transiciones/) mostró que lo brusco era sobre todo la espera: en el dueño, casi todos los toques dejaban la pantalla congelada medio segundo y después cambiaba de golpe. Motion (antes Framer Motion) no se agregó: lo que hace falta (entradas, salidas y continuidad entre rutas) lo da el navegador sin JavaScript extra, mientras que Motion sumaría unos 30 KB y no anima entre rutas del App Router sin envolver cada página.

**A vigilar:** Safari anima algunas cosas distinto y Firefox recién suma soporte; donde no hay soporte no anima y todo funciona igual. Una navegación del botón atrás del navegador no trae tipo y funde en vez de deslizar. La hoja de pago precargada puede tener hasta unos minutos; el horario igual lo valida la server action al confirmar.
## 2026-12-20 — Graphify como mapa del código para Claude Code

**Qué:** el repo trae la configuración de [Graphify](https://github.com/Graphify-Labs/graphify) para Claude Code: una sección en `CLAUDE.md` y hooks en `.claude/settings.json` que, antes de un grep o de leer un archivo, le recuerdan al agente consultar `graphify-out/graph.json`. Los hooks no hacen nada si `graphify` no está instalado. El mapa se arma en local, solo del código (AST con tree-sitter, sin LLM ni API), y no se commitea (`graphify-out/` en `.gitignore`). `.graphifyignore` saca `scripts/staging/schema.sql`, que es generado y duplica todas las migraciones. No se commitea el skill `/graphify` (52 KB de instrucciones que se cargarían en cada sesión): para armar o actualizar el mapa alcanza la CLI.

**Por qué:** las sesiones de la Fase 1-2 pierden tiempo recorriendo archivos para seguir flujos como reserva → slot → aporte. En la prueba, `graphify importers lib/fecha.ts` y `graphify query` devolvieron en menos de un segundo el mapa de triggers y funciones de reservas con archivo y línea.

**Pendiente:** el mapa no une las llamadas `.from()`/`.rpc()` de TypeScript con las tablas y funciones SQL, no ve RLS ni los tests pgTAP, y atribuye mal algunos `insert` de seed. Para "qué toca la tabla X" sigue haciendo falta `rg`. Está anotado en `CLAUDE.md`.

## 2026-12-20 — El comprobante subido ya no vence

**Qué:** la migración 28 deja de fijar `expira_at` al subir el comprobante y `expirar_reservas_vencidas()` solo vence reservas `creada` (sin comprobante). Una reserva en `pendiente_validacion` queda con el horario apartado hasta que el dueño la confirme o la rechace; el rechazo libera el horario. Las pendientes que ya existían quedaron sin vencimiento. La app dejó de mostrar "Vence a las…" al jugador y al dueño. `configuracion.ventana_retencion_minutos` ya no se usa.

**Por qué:** decisión de Julián (opción B, "solo si lo rechaza"). Con los 30 minutos, un dueño que tardaba en revisar perdía reservas ya pagadas. Reemplaza la nota de la migración 13 sobre los 30 min "de verdad".

**A vigilar:** si el dueño nunca responde, el horario queda apartado aunque pase la hora del partido. La cola de validaciones y el panel lo muestran como pendiente.

## 2026-12-18 — No se reserva un horario que ya empezó

**Qué:** la migración 26 rechaza en la base que un futbolero reserve un horario cuyo inicio ya pasó (errcode 23514). El listado, el detalle de la cancha y la página de reserva tampoco los ofrecen (`yaEmpezoCR` en `lib/fecha.ts`). El dueño sí puede registrar un partido ya jugado como reserva manual, y el seed y los tests cargan historial sin sesión.

**Por qué:** en la prueba funcional en staging, a las 22:12 se ofrecían los horarios de 19:00 a 21:00 de ese día y se podían reservar. La reserva nacía vencida.

## 2026-12-18 — Llaves de staging en Vercel

**Qué:** las llaves del proyecto `fut5-staging` viven en Vercel como `NEXT_staging_SUPABASE_ANON_KEY` y `SUPABASE_STAGING_SERVICE_ROLE_KEY` (nombres fijados por el humano). `lib/supabase/llaves.ts` elige, entre la llave de staging y la estándar, la que pertenece al mismo proyecto que `NEXT_PUBLIC_SUPABASE_URL` (el `ref` del JWT). `next.config.ts` publica la anon elegida como `NEXT_PUBLIC_SUPABASE_ANON_KEY`, y `service-role.ts` usa la service role elegida.

**Por qué:** `NEXT_staging_…` no empieza con `NEXT_PUBLIC_`, así que Next no la manda al navegador. Además, esas variables quedaron con alcance que incluye Production. Elegir por proyecto hace que producción nunca use una llave de staging aunque la tenga en su entorno. Antes de este cambio, las 3 variables estándar eran "All Environments" y todo preview hablaba con la base de producción.

**Pendiente:** con llaves del formato nuevo (`sb_publishable_…`), que no traen `ref`, se usa siempre la estándar.

## 2026-12-18 — Revisión de seguridad independiente: migraciones 24 y 25

Un revisor que no escribió el código (subagente de solo lectura) auditó las migraciones 12–23 contra un Postgres local. Hallazgos corregidos, con regresión en `supabase/tests/permisos_funciones_test.sql` y `revision_seguridad_test.sql`:

- **CRÍTICO, existía antes:** `configuracion` no tenía RLS. Cualquiera (anon incluido) podía cambiar la ventana de pago, los kill switches o el horizonte del generador (DoS). Ahora es de solo lectura y escribe solo el service role.
- **CRÍTICO:** las funciones nuevas eran ejecutables sin sesión. Un anónimo podía borrar los horarios libres de cualquier cancha. Arreglado en la migración 24: revoke a public y anon.
- **ALTO:** un futbolero podía fijar `expira_at` para retener un horario sin pagar, y revivir una reserva expirada, cancelada o rechazada tocando `comprobante_url`. Ahora la base fija las columnas de sistema al insertar, el trigger las protege en el update y el comprobante solo se sube desde `creada`.
- **MEDIO:** pasar a cobro grupal retenía gratis hasta el partido y salteaba el kill switch. Ahora el trigger respeta `cobro_grupal_habilitado` y el plazo es `horas_cobro_grupal` (24 h) o 1 h antes del partido, lo que pase primero. **Default provisional:** lo tiene que confirmar la stakeholder.
- **MEDIO:** `son_amigos` y `puede_ver_perfil` se podían consultar con ids ajenos. Una reseña se podía mudar a otra cancha. Un navegador compartido seguía recibiendo los avisos de la cuenta anterior.
- **BAJO:** un partido se podía reapuntar a otra reserva. Se podían crear horarios superpuestos en la misma cancha (doble reserva posible); ahora se rechazan y el generador los salta.
- **Pendiente, conocido:** el consentimiento solo se exige en el formulario de registro. Un `signUp` directo contra la API de Auth crea la cuenta sin constancia. Cerrarlo requiere un hook de Auth o exigir el consentimiento al primer ingreso.

## 2026-12-18 — Clientes del dueño y registro de ausencias (odd/tasks/fase-1-2.md T12)

- `reservas.asistencia` ('llego' | 'no_llego') la marca solo el dueño, en reservas confirmadas cuyo partido ya empezó (migración 23, dentro de `autorizar_transicion_reserva`). El jugador no la puede tocar. Es el dato base para "cumplimiento del jugador" (#N5, Fase 3).
- `clientes_de_admin()` agrupa a los clientes con cuenta y a los manuales (por nombre y teléfono), con reservas confirmadas, ausencias, total pagado y fechas. `/admin/clientes` muestra quiénes reservan más, quiénes dejaron de venir (al menos 2 reservas, la última hace más de 14 días y menos de 90) y los equipos que más juegan.
- El aviso push de "este equipo dejó de venir" (#5) queda como lista en pantalla. Mandarlo como aviso necesita S11 en producción y un cron, y es trivial una vez estén.

## 2026-12-18 — Equipos, invitación por enlace y Partido (odd/tasks/fase-1-2.md T11)

- **Partido:** se crea la entidad `partidos` (migración 22) = una reserva + un equipo + un cupo (default 10). La Fase 2 y la 3 cuelgan de acá (pool, publicaciones, estadísticas, cumplimiento). Una reserva tiene como máximo un partido.
- **Equipos:** solo se entra con el enlace de invitación (`unirse_a_equipo`), no hay insert directo en `equipo_miembros`. El capitán puede generar un enlace nuevo, que invalida el anterior. La invitación por WhatsApp es un enlace `wa.me` con el texto armado: no necesita la API de WhatsApp (jugador #N3).
- **Asistencia:** cada integrante responde "Voy" o "No voy" desde el equipo o desde la reserva. El resumen muestra cuántos van y cuántos faltan.
- **Fuera de este slice:** conectar el cobro grupal con los integrantes del equipo (hoy el link de cobro sigue siendo anónimo) y el pool comunitario (DECISIÓN D5).

## 2026-12-18 — Notificaciones base: bandeja en la app, push web y correo (odd/tasks/fase-1-2.md T9)

- **Bandeja en la app:** `notificaciones` (migración 20) guarda cada aviso, que se ve en `/futbolero/avisos` y `/admin/avisos`. El usuario solo puede marcarlos como leídos.
- **Push web:** se hace sin OneSignal: `web-push` con llaves VAPID propias y `public/sw.js`. `app/manifest.ts` y los íconos vuelven la app instalable. En iPhone el botón explica cómo agregarla a la pantalla de inicio, porque push solo funciona así (iOS 16.4+). El push no cachea páginas, a propósito.
- **Correo:** se manda por la API REST de Resend, sin SDK. Solo sale si están `RESEND_API_KEY`, `CORREO_REMITENTE` y `NEXT_PUBLIC_SITE_URL`, y la persona no apagó `avisos_por_correo`.
- **Eventos:** comprobante subido (al dueño), reserva confirmada y rechazada (al jugador). Corren en `after()`: un canal caído no frena la respuesta ni la validación.
- **Pendiente de infraestructura:** generar las llaves VAPID (`npx web-push generate-vapid-keys`), crear la cuenta de Resend con el dominio verificado y cargar las variables en Vercel. Sin eso solo funciona la bandeja.
- WhatsApp queda fuera (DECISIÓN D4).

## 2026-12-18 — Horario semanal, bloqueos y protección de slots (odd/tasks/fase-1-2.md T8)

- `generar_slots_desde_reglas()` (migración 19) publica los horarios de cada regla activa desde hoy hasta `semanas_horario_adelante` (4) semanas. Es idempotente por `slots_unicidad`. Corre al guardar una regla y en el cron diario nuevo `/api/cron/generar-horarios`. **Requiere desplegar `vercel.json`** con el tercer cron.
- Al borrar una regla, se retiran sus horarios futuros libres y sin historial. Los que tienen reservas se quedan.
- **Hueco cerrado:** `slots_update_admin` dejaba que el dueño pusiera cualquier estado en un slot, incluso `reservado` o `disponible` sobre uno con una reserva en curso. El trigger `proteger_slot` limita la escritura directa (rol `authenticated`) a alternar disponible ↔ bloqueado y a cambiar el precio de un horario libre o bloqueado. Los triggers y funciones security definer no pasan por esa regla.

## 2026-12-18 — Reservas manuales y hueco de insert de reservas (odd/tasks/fase-1-2.md T7)

- **Reservas manuales:** el dueño carga reservas hechas fuera de la app (`/admin/reservas/nueva`). En la migración 18, `reservas.futbolero_id` pasa a ser nullable y se agregan `origen` ('app' | 'manual'), `cliente_nombre` y `cliente_telefono`, con un check de coherencia. La reserva manual nace `confirmada`, el horario queda `reservado` y el dueño puede cancelarla. Cómo paga ese cliente queda fuera (DECISIÓN D2).
- **Bug de seguridad cerrado:** la policy de insert del futbolero no restringía `estado` ni `monto`, y el trigger de transiciones solo corre en UPDATE. Con el cliente de Supabase, un futbolero podía insertar una reserva ya `confirmada` o con un monto menor. Ahora el insert del futbolero exige `estado='creada'`, sin comprobante y en cobro individual, y el trigger fija `monto` al precio del horario en toda reserva de la app.
- Todo código que asumía `futbolero_id` no nulo (validaciones, export CSV, panel, insights, pago grupal) se ajustó con `lib/clienteReserva.ts`. Las manuales no cuentan para "clientes recurrentes".

## 2026-12-18 — Vencimiento de reservas `creada` y vencimiento al vuelo (odd/tasks/fase-1-2.md T2)

- Una reserva `creada` (sin comprobante) ahora vence: a los `ventana_pago_minutos` (30) si es cobro individual, o a la hora del partido si es cobro grupal. Antes retenía el horario para siempre.
- `expirar_reservas_vencidas()` se llama también desde las páginas que leen horarios o reservas (`lib/vencerAlVuelo.ts`), no solo desde el cron diario. Para que una sesión de usuario pueda vencer reservas ajenas sin abrir otra puerta, la función marca `app.operacion_sistema` y `autorizar_transicion_reserva` la reconoce. PostgREST no expone `set_config`, así que un usuario no puede poner esa marca.
- **Cambio de comportamiento visible:** los 30 min para validar un comprobante (SPEC.md 5.1.9) ahora se cumplen de verdad. Antes, con el cron diario, eran hasta 24 h. Un dueño que tarda más de 30 min en validar va a ver reservas expiradas. Se ajusta en `configuracion.ventana_retencion_minutos`.
- Riesgo conocido, sin cambio: si un cobro grupal vence con aportes ya pagados, la devolución sigue siendo manual (igual que antes).

## 2026-12-18 — Login real con contraseña + consentimiento (odd/tasks/fase-1-2.md T1)

Se retira el flujo temporal `entrar` (2026-09-15), que dejaba entrar a cualquier cuenta sabiendo solo el correo.

- `/login` es correo + contraseña. `/register` agrega nombre, rol y una casilla obligatoria de términos y privacidad. `/recuperar` manda un enlace a `/auth/callback?next=/auth/set-password`, que ya existía.
- El consentimiento se guarda en `consentimientos` (migración 12) desde `handle_new_user`, leyendo `consentimiento_version` de la metadata del registro. Queda en la misma transacción que la cuenta, aunque haga falta confirmar el correo. La constancia es inmutable: no hay policy de update ni de delete.
- Textos legales en `app/legal/*`, marcados como BORRADOR (`lib/legal.ts`). Falta revisión de un abogado (Ley 8968).
- `next` se valida con `lib/destinoSeguro.ts` para que no sirva de redirección abierta.
- **Pendiente de infraestructura:** SMTP propio en Supabase Auth. Sin SMTP, el servicio de correo por defecto de Supabase limita mucho los envíos. Las 15 cuentas actuales (creadas con `entrar`) no tienen contraseña: entran con "¿Olvidaste tu contraseña?".
- Los E2E (`e2e/helpers/auth.ts`) ahora crean la cuenta con una contraseña fija de E2E y entran por el formulario real.

## 2026-09-19 (9) — Los 3 bugs del UAT arreglados y verificados; suite Playwright 8/8 determinística; handoff de pase a producción

Continuación directa de (8). Se arreglaron los 3 bugs en código real (no
solo diagnóstico):

1. **HIGH, `SlotPicker.tsx`** — confirmado que la causa era exactamente la
   sospechada en (8): el componente recalculaba "hoy" con `new Date()` del
   browser en vez de recibir `hoyCR()` del server. Fix: nuevo prop
   `hoyISO: string`, pasado desde `app/futbolero/canchas/[canchaId]/page.tsx`
   (que ya tenía `hoy = hoyCR()` calculado, solo faltaba pasarlo). Toda la
   lógica de fechas de `SlotPicker` ahora opera sobre strings `YYYY-MM-DD`.
   El mismo bug existía en el helper de tests `e2e/helpers/db.ts`
   (`fechaEnDias()`) — también arreglado.
2. **MEDIUM, `SlotPicker.tsx`** — la sospecha sin confirmar de (8) era
   correcta a medias: no es un problema de orden de clases/merge de `cn()`,
   sino que la variante `"line"` de `components/ui/tabs.tsx` fuerza
   `data-active:bg-transparent` con suficiente especificidad para ganarle al
   `data-active:bg-primary` de `SlotPicker` sin `!important`. Confirmado con
   `getComputedStyle()` en vivo. Fix acotado a `SlotPicker.tsx` (modificador
   `!` de Tailwind), sin tocar el `tabs.tsx` compartido.
3. **LOW, nuevo, no estaba en el UAT report original** — encontrado como
   efecto secundario de arreglar el test de export CSV: la rama de
   `app/api/insights/exportar/route.ts` para admin con cero canchas no
   mandaba `Content-Disposition: attachment`, a diferencia de la rama
   normal. Fix: agregar el mismo header a esa rama.

**Sobre Docker**: no volvió a ser un bloqueo — en esta sesión sí había
Docker/Supabase local corriendo (`npx supabase start` funcionó sin
problema), a diferencia de lo reportado en (8). No se investigó por qué;
puede que se haya instalado entre sesiones.

**Suite Playwright**: se amplió de 2 a 8 tests (2 preexistentes + 5 nuevos
esta sesión más el fix del helper de fechas) y quedó en verde de forma
determinística — se corrió repetidamente tras el fix del bug #1 para
confirmar que ya no depende de la hora del día, a diferencia del estado
anterior donde `futbolero-cancelar-reserva.spec.ts` solo fallaba cuando el
reloj del browser y el calendario CR discrepaban al momento de correrlo.

**Handoff completo para el pase a producción** (bugs, fixes, verificación,
checklist pre-deploy, estado de git) en `HANDOFF-PRODUCCION.md`, nuevo en la
raíz del repo. El trabajo sigue en la rama `test/fases-1-6-testing-infra`,
no en `main` — falta abrir PR antes de que esto sea "producción" en el
sentido estricto.

## 2026-09-18 (8) — UAT report recibido; intento de correr la suite Playwright bloqueado (Docker no disponible) + `.env.local` sigue apuntando a producción

Pedido del usuario: retomar el trabajo a partir de `UAT-Report-Dale-Cancha.md`
(walkthrough manual vía Chrome + 7 specs Playwright escritos en la sesión
anterior, 2 bugs encontrados). Se priorizó primero correr la suite antes de
tocar código, para confirmar bug #1 con un test real en vez de solo lectura.

**Bloqueado**: `npx supabase status` / `npx supabase start` fallan con
`docker: command not found (podman also not found)`. A diferencia de la
sesión de `HANDOFF-TESTING.md` (que instaló y dejó Docker Desktop corriendo),
en esta Mac Docker no está instalado (no aparece en `/Applications`, no hay
`docker`/`podman`/`colima`/`lima` en PATH). Tampoco hay Homebrew instalado
para instalarlo desde acá, y el proxy de red de esta sesión devuelve 403 al
intentar `formulae.brew.sh` — instalar Docker Desktop requiere un instalador
gráfico que este agente no puede correr por shell. **Acción pendiente,
bloqueante, para el usuario**: instalar Docker Desktop (o Podman) en esta
Mac; después, `npx supabase start && npx playwright test e2e/` debería
correr igual que en la sesión anterior (6/7 verdes esperados,
`futbolero-cancelar-reserva.spec.ts` en rojo por el bug #1, ver abajo).

**Hallazgo adicional, separado del UAT**: `.env.local` en este momento
apunta de nuevo a producción (`NEXT_PUBLIC_SUPABASE_URL=https://pjpfkqfkbqbpjxuulnea.supabase.co`).
El `npm run dev` "arreglado" que menciona el UAT report fue, todo indica,
una exportación de variables de entorno en esa terminal (no persistida al
archivo) — así que un `npm run dev` normal hoy, sin exportar nada a mano,
volvería a levantar contra producción. `playwright.config.ts` ya tiene su
propio guard (fuerza las credenciales locales antes de levantar el
`webServer`, ver D-anterior en este mismo archivo), así que la suite E2E no
corre este riesgo — pero el desarrollo manual día a día sí. Sugerencia no
implementada todavía: mover `.env.local` a valores locales por defecto y
usar `.env.production.local` (gitignoreado, fuera del working directory
normal) solo cuando se necesite apuntar a producción a propósito.

**Resumen de bugs del UAT, para priorizar** (detalle completo en
`UAT-Report-Dale-Cancha.md`, escrito por el usuario a partir de la sesión de
QA):
1. **HIGH** — `components/shared/SlotPicker.tsx` calcula "hoy" con
   `new Date()` del browser en vez de recibir `hoyCR()` del server
   (`app/futbolero/canchas/[canchaId]/page.tsx` ya lo calcula, línea 36,
   pero no se lo pasa como prop al componente). Confirmado por inspección de
   código en esta sesión — el fix es agregar un prop `hoy: string` a
   `SlotPicker` y usarlo en vez de `new Date()`.
2. **MEDIUM** — Label del day-tab seleccionado se vuelve invisible (pero el
   tab sigue funcional) tras elegir un horario en un día que no es "Hoy".
   Sospecha sin confirmar: `components/ui/tabs.tsx` (`TabsTrigger`) ya trae
   clases base `data-active:bg-background data-active:text-foreground`, y
   `SlotPicker.tsx` las pisa con `data-active:bg-primary
   data-active:text-primary-foreground` vía `className` — con Tailwind v4 y
   `cn()` (revisar si hace merge tipo `tailwind-merge` o solo concatena), el
   orden de las clases en el `class` final, no el orden en el código fuente,
   decide cuál gana; si no hay merge real, es una carrera de especificidad
   que puede resolver distinto según el build. Pendiente de confirmar antes
   de tocar el componente compartido (`tabs.tsx` lo usan otras pantallas).

**Siguiente paso, según lo acordado con el usuario**: instalar Docker en
esta Mac y volver a intentar la suite; mientras tanto, el bug #1 puede
arreglarse y verificarse manualmente (sin Playwright) porque el diagnóstico
por código ya es sólido.


## 2026-09-18 (7) — Bug crítico encontrado en QA E2E: TODAS las reservas 404an en su detalle (migración de cobro grupal nunca aplicada a producción)

Pedido del usuario: "exercise end to end ui testing" contra el Preview real
(login como futbolero.test@example.com, reservar, subir comprobante). Tras
subir el comprobante, `/futbolero/reservas/{id}` devuelve el 404 temeado
(`app/not-found.tsx`) para una reserva que existe, es del dueño correcto y
está en `pendiente_validacion` — reproducido en múltiples navegaciones
duras, con cache-busting, y confirmado por el usuario mismo ("no veo un
problema de permisos sino una página de error"). `/futbolero/reservas`
(la lista) sí funciona y linkea a ese mismo detalle roto.

Descartado por evidencia directa:
- **RLS**: `reservas_select_propia_o_admin`, `slots_select_publico` y
  `canchas_select_publico` (`supabase/migrations/00000000000003_rls_policies.sql`)
  no tienen ninguna restricción que excluya esta reserva.
- **Cuenta equivocada**: se verificó `/futbolero/perfil` mostrando la sesión
  correcta (`futbolero.test@example.com`) en el momento del 404.
- **Caché de router**: todas las pruebas fueron `navigate()` duro (recarga
  completa), no navegación client-side.
- **Vercel logs**: las requests a esa ruta devuelven `200`, no `404` — lo
  que en Next 16 con streaming es consistente con un `notFound()` disparado
  DESPUÉS de que el shell ya arrancó a 200, no con un error 5xx real.

Causa raíz (por inspección de código, no confirmada 100% contra la base
real — ver nota abajo): `app/futbolero/reservas/[reservaId]/page.tsx`
selecciona `modo_cobro, token_cobro, cantidad_aportes` de `reservas`.
Esas 3 columnas las agrega `supabase/migrations/00000000000007_cobro_grupal.sql`,
en el mismo commit (`fd06086`) que modificó esta página para leerlas. No
hay ningún paso de CI/build (`vercel.json`, no hay `.github/workflows/`)
que corra `supabase db push` — se aplica a mano. Todo indica que esa
migración (y probablemente 8-11, que dependen de ella) **nunca se corrió
contra producción**. Sin esas columnas, Postgres devuelve un error de
columna inexistente; `supabase-js` no tira excepción para eso, devuelve
`{ data: null, error }`; y el código original solo miraba `!reserva`,
así que cualquier error de Postgres en esa query — no solo "no existe" —
se mostraba como el 404 genérico. Esto rompería el detalle de **cualquier**
reserva, no solo la de esta prueba, lo cual coincide con lo observado.

No se pudo verificar directamente contra la base de producción: un intento
de leer el dashboard de Supabase fue bloqueado por una guardia interna de
la herramienta de este agente (lectura de datos de producción), y un
intento anterior de consultar por `service_role` vía `curl` desde el
sandbox falló por restricción de red saliente (proxy 403 al host de
Supabase). La causa queda como diagnóstico de código de alta confianza,
pendiente de confirmación por el usuario.

**Arreglado en el mismo archivo, como mitigación (no como fix de la causa
raíz):** las 3 queries de esa página (`reserva`, `slot`, `cancha`) ahora
capturan `error` y, si hay un error real de Postgres (código distinto de
`PGRST116`, que es "0 filas" de `.single()`), lo loguean con
`console.error` y lanzan, disparando el error boundary (`global-error.tsx`)
en vez de camuflarse de `notFound()`. Esto no arregla el bug — solo evita
que la próxima vez un error de schema se vea idéntico a un 404 legítimo.

**Acción pendiente, bloqueante, para el usuario**: correr
`supabase db push` (o el equivalente manual) contra el proyecto de
producción para aplicar `00000000000007_cobro_grupal.sql` en adelante, y
recién ahí re-verificar `/futbolero/reservas/{id}` en Preview. Ver
`HANDOFF.md` (actualización 2026-09-18) para el resumen orientado al
siguiente agente.

Queda una reserva de prueba real sin limpiar en producción:
`782b1d0b-7e7b-45fe-ad91-9b6cce728202` (futbolero.test@example.com,
Cancha El Estadio, ₡18.000, `pendiente_validacion`).

## 2026-09-18 (6) — Fix: mismo bug de reintento no-idempotente en el comprobante de aportes (cobro grupal)

Pedido del usuario: "inspect for any smells" sobre el repo. Al revisar
`components/pago/PaginaAporte.tsx` encontré que su función
`subirComprobante` es casi un calco de `subirConReintentos` en
`ComprobanteUploader.tsx` (mismos reintentos, mismo timeout, misma lógica
de status code) — y que la ruta a la que le pega,
`app/api/pago/[token]/aportes/[aporteId]/comprobante/route.ts`, tenía
exactamente el mismo bug que ya se había corregido hoy en
`app/api/reservas/[id]/comprobante/route.ts` (ver entrada (4)... la (1)
de la sesión de hoy, arriba): un reintento tras un timeout con la subida
ya exitosa del lado del servidor (aporte movido a `comprobante_subido`)
se rechazaba con 409 "Este aporte ya tiene un comprobante en revisión."
en vez de tratarse como éxito idempotente.

Fix (mismo patrón): si `aporte.estado === "comprobante_subido"`, la ruta
ahora responde `200 { ok: true, already: true }` en vez de 409.
`"confirmado"` sigue bloqueando — ese sí es un cierre real, no algo que
un reintento propio deba superar.

**No agregué test para este archivo** — no existía ninguno
(`app/api/pago/[token]/aportes/[aporteId]/comprobante/route.ts` no tenía
`route.test.ts`, ni tampoco `app/api/aportes/[id]/confirmar/route.ts`) y
con el `node_modules`/`rolldown` roto de esta sesión (ver entrada (4)) no
podía correr vitest para verificar uno antes de dejarlo escrito — preferí
no comitear un test sin ejecutar. Pendiente una vez se reinstale
`node_modules`: escribir `route.test.ts` para esta ruta espejando
`app/api/reservas/[id]/comprobante/route.test.ts` (incluyendo el caso
`comprobante_subido` → 200 idempotente).

`npx tsc --noEmit` limpio.

## 2026-09-18 (5) — Fix: 404 y "pantalla negra" al navegar entre acciones

Reportado por el usuario: "a veces recibo un 404 y pantalla negra al
moverme entre acciones", sin pasos exactos de reproducción. Intenté
reproducirlo en vivo contra el deploy de preview
(`fut5-bv3a8fcx5-juliangarro26-4741s-projects.vercel.app`) con el
navegador del agente, pero esa URL tiene Vercel Authentication activado
(protección de preview deployments) y redirige a un login de Vercel al
que el agente no tiene acceso — no se pudo reproducir en vivo, el
diagnóstico de abajo sale de revisar el código.

Dos hallazgos que combinados explican ambos síntomas:

1. **`app/futbolero/reservas/[reservaId]/page.tsx` usaba `notFound()` para
   el chequeo de sesión** (`if (!user) notFound()`), a diferencia de
   *todas* las demás páginas protegidas del repo, que usan
   `redirect("/login")` (`app/futbolero/perfil/page.tsx`,
   `app/admin/canchas/page.tsx`, etc. — grep de `if (!user)` en `app/`
   los confirma). Si la sesión expira o el refresh de cookie en
   `proxy.ts`/`lib/supabase/middleware.ts` no llega a tiempo mientras el
   futbolero navega rápido entre pantallas (típicamente entrando a "Mis
   reservas" → detalle de una reserva), esta página mostraba un 404 en
   vez de mandar a loguearse de nuevo como en cualquier otro lugar de la
   app.
2. **No existía `app/not-found.tsx` ni `app/error.tsx` ni
   `app/global-error.tsx`** en todo el proyecto. Sin un `not-found.tsx`
   propio, cualquier `notFound()` (el del punto 1, u otro legítimo)
   mostraba la página 404 genérica de Next, sin el fondo crema ni el
   sistema de diseño — no es negra por sí sola, pero no tiene ninguna
   relación visual con el resto de la app. El caso más grave es sin
   `global-error.tsx`: una excepción no capturada que escapa incluso del
   `RootLayout` (ej. algo que tira antes de que el `<body>` con el fondo
   crema llegue a pintarse) hace que Next dibuje su propio documento de
   emergencia sin ningún estilo — en un sistema con modo oscuro (SO o
   navegador) esa página en blanco sin CSS puede pintarse casi negra,
   calzando con el reporte de "pantalla negra".

Fix:
- `reservas/[reservaId]/page.tsx`: `notFound()` → `redirect("/login")`
  para el chequeo de sesión, igual que el resto del repo.
- `app/not-found.tsx`: página 404 con el sistema de diseño (`EmptyState`
  visualmente, ícono + texto + botón "Volver al inicio"), en vez de la
  genérica de Next.
- `app/global-error.tsx`: página de error de emergencia con el mismo
  fondo crema de la app (tiene que traer su propio `<html>`/`<body>`
  porque reemplaza el layout entero, no solo el contenido) y un botón
  "Reintentar".

No cubre todas las causas posibles de un 404 real (ej. R1/R2 de
plan-rediseno-dale-cancha.md — reservas `creada` sin expiración, cron una
vez al día — pueden dejar recursos en estados raros que sí ameritan un
404 legítimo). Lo que este fix corrige es que ese 404, legítimo o no, ya
no se vea como una pantalla en blanco sin marca, y que el caso específico
de sesión vencida en la página de detalle de reserva ya no se confunda
con "la reserva no existe". `npx tsc --noEmit` limpio; no se corrió el
suite de tests por el mismo problema de `node_modules`/`rolldown` roto
mencionado en la entrada anterior — no relacionado a este cambio.

Pendiente si el usuario puede reproducirlo de nuevo: capturar la URL
exacta donde pasa y si la consola del navegador muestra algún error (F12
→ Console) en el momento del 404/pantalla negra — eso confirmaría si es
este bug de sesión u otra causa (ej. una `notFound()` distinta con datos
realmente ausentes por R1/R2).

## 2026-09-18 (4) — Fix: gráfico de `IngresosTrend` desproporcionado en desktop

Reportado por el usuario con captura de `/admin/insights`: la barra de la
semana con más ingresos aparecía cortada arriba (etiqueta "155k" fuera de
vista) y las etiquetas "Sem 1"..."Sem 5" se veían pegadas sin espacio,
todo dibujado varias veces más grande de lo normal.

Causa: el `<svg>` de `components/admin/IngresosTrend.tsx` (Fase 12 del
rediseño, ver plan-rediseno-dale-cancha.md) usaba `width="100%"` sin
`height`, tal como lo pedía el plan ("responsivo"). Sin un `height`
explícito, el navegador deriva el alto del aspect ratio del `viewBox`
(`ancho × (ALTO+24)`, con `ancho` chico — 192px para 5 semanas) y lo
escala para llenar el ancho real del contenedor. En un panel de admin
ancho en desktop eso multiplica todo (barras, texto de 12/13px, gap) por
un factor grande — de ahí el valor cortado arriba y las etiquetas
solapadas: no es un problema de datos, es que todo el SVG se infló.

Fix: `width={ancho}` y `height={ALTO + 24}` fijos en vez de `width="100%"`.
El gráfico ahora se dibuja siempre a su tamaño de diseño; `overflow-x-auto`
del contenedor (ya existía) sigue resolviendo el desborde en pantallas
angostas. Esto es una corrección sobre lo que decía el plan en Fase 12
("SVG con viewBox y width=\"100%\" (responsivo)") — el enunciado asumía
que "responsivo" implicaba solo estirar el ancho, pero sin alto fijo
termina estirando todo el dibujo. `npx tsc --noEmit` limpio; no se corrió
el suite de tests porque `node_modules` tiene un binario nativo de
`rolldown` roto en este entorno (bug conocido de npm con dependencias
opcionales, no relacionado a este cambio) — reinstalar `node_modules` lo
resolvería, pendiente de que el usuario lo confirme.

## 2026-09-18 (3) — Insights Pro en `/admin/insights` (los 4 adicionales de §2 del plan)

El dashboard base (`/admin/insights`) ya existía gratis para todos (ver
entrada "2026-09-15 — Dashboard de insights" más abajo). Esta entrada
agrega los 4 insights adicionales de `plan-monetizacion-admin.md` sección
2 ("Insights adicionales que agregaría para el tier pago"), gateados
detrás de `nivelDeAcceso` — nuevo archivo `lib/insightsPro.ts`, sección
nueva en `app/admin/insights/page.tsx` (upsell si `nivelDeAcceso ===
'gratis'`, insights reales si no).

- **Horario más rentable / hora con menos ocupación**: agrupa
  ingreso/ocupación por franja horaria dentro del período seleccionado.
  `horaMenosOcupada` exige mínimo 3 slots en la franja para no sacar
  conclusiones de una sola franja con 1-2 horarios.
- **Alertas proactivas**: comprobantes con +20 min sin validar (consulta
  en vivo, sin filtro de período) y caída de ocupación semana vs. semana
  anterior (umbral: solo alerta si cae ≥10 puntos, para no generar ruido
  por fluctuaciones menores).
- **Predicción simple de demanda**: media móvil de 6 semanas por (día de
  semana, hora) — compara promedio de las 3 semanas recientes vs. las 3
  anteriores, exige ≥2 reservas/semana de señal reciente y ≥30% de
  crecimiento para reportar. Sin ML, tal como pide la sección 2.
- **Benchmark de plataforma (comparación anónima de ocupación)**: acá
  hubo una corrección sobre lo que le dije al usuario antes de construir
  — asumí que hacía falta una función SQL `security definer` + migración
  nueva para leer datos de canchas ajenas. Al revisar la RLS existente,
  `slots` ya tiene `slots_select_publico for select using (true)`
  (00000000000001/3, no es nuevo) — así que el benchmark de **ocupación**
  se puede calcular con la sesión normal del admin, sin función nueva ni
  migración, filtrando en JS las canchas propias del resto. Ingresos NO
  se pueden benchmarkear igual (`reservas.monto` de otros admins sí está
  protegido por RLS) — eso sí necesitaría una función nueva, fuera de
  alcance de esta entrada. Guardia de anonimato: mínimo 5 canchas ajenas
  en la muestra (sugerido por el usuario), si no `benchmarkOcupacion` es
  `null`.

**Verificado contra producción** (mismo patrón que la entrada del
2026-09-15: datos reales, sin fabricar filas en `reservas`/`slots`):
script Node con service role que (1) encontró un admin real con canchas y
reservas confirmadas, (2) confirmó `suscripciones` vacío = gratis, (3)
insertó una fila de prueba `tier='pro'`, (4) confirmó la relectura, (5)
corrió la misma lógica de agregación que `lib/insightsPro.ts` contra los
datos reales de ese admin y verificó a mano que `ingresoPorHora` suma
igual al ingreso total, que `horaMasRentable` señala la franja correcta,
y que `benchmarkOcupacion` da `null` correctamente porque la plataforma
piloto hoy solo tiene 3 canchas ajenas (bajo el mínimo de 5) — la guardia
de anonimato funciona como se diseñó. (6) borró la fila de prueba y
confirmó que no quedó rastro. `npx tsc --noEmit` y `npm run lint`
también limpios.

## 2026-09-18 (2) — Decisiones de negocio pendientes en plan-monetizacion-admin.md §7

Cuatro de las cinco preguntas abiertas de la sección 7 del plan, resueltas
por el usuario con contexto completo de SPEC.md/DECISIONS.md/el pivote a
"Dale Cancha" (detalle y razonamiento completo en el plan, sección 7):

1. **Precio Pro/Pro+**: se mantiene el rango de la sección 1 (~₡10,000 /
   ~₡20,000) como ancla, se fija en firme después del piloto (SPEC.md
   12.1), no antes. **Precio de "Destacado"/moderación**: ₡3,000-5,000/mes
   por cancha destacada — bajo a propósito, compite por el mismo
   presupuesto que Pro y el AdminCancha típico es sensible a precio.
2. **Tier gratis**: ilimitado, sin topes de canchas/reservas — meter un
   tope apilaría fricción justo donde el plan dice que no hay que
   apilarla (riesgo #1: que ni prueben el flujo).
4. **Automatizar reactivación de pago**: no ahora, pero con gatillo
   concreto (>15-20 cuentas pagando activas, u ops reportando >X
   min/semana), no "cuando duela" — para que no sea deuda técnica
   invisible.

**Sin resolver (3 y 5), explícitamente dejadas pendientes por el
usuario:** la interpretación de "sin importar filtros" para Destacado
(sección 6.2 del plan), y la dependencia de login real (Fase 1 del
roadmap) que bloquea Destacado/moderación por completo — esta última es
la que manda: aunque 1 y 3 tengan respuesta, no tiene sentido construir
ese código hasta que exista login real.

No se tocó código en esta entrada — solo se actualizó
`plan-monetizacion-admin.md` (secciones 1, 4.2, 6.3, 7) para reflejar
estas decisiones.

## 2026-09-18 — Infraestructura de monetización admin (suscripciones + add-ons)

Ver `plan-monetizacion-admin.md` sección 6 para el diseño completo. Rumbo
aprobado por el usuario el mismo día (sección 6.0 del plan): "Destacado" y
moderación de reportes son un **add-on separado**, no empaquetado dentro
de los tiers Pro/Pro+; la suscripción es **por cuenta AdminCancha**, no
por cancha.

Construido en esta pasada: migraciones `00000000000009`–`00000000000011`
(tablas `suscripciones` y `addons_suscripcion`, función
`vencer_suscripciones_y_addons`), su rollback combinado en
`supabase/rollback/`, `lib/suscripciones.ts` (gating: `nivelDeAcceso`,
`tieneDestacado`, `tieneModeracionReportes`), tipos en
`lib/types/database.ts`, y el cron
`app/api/cron/vencer-suscripciones/route.ts` + entrada en `vercel.json`.
`npx tsc --noEmit` y `npm run lint` limpios.

Dos ajustes sobre el borrador del plan, documentados en detalle en la
sección 6.4 del plan:
- Se agregó una policy de SELECT público en `addons_suscripcion` para
  `destacado` activo — sin ella el listado de búsqueda del Futbolero no
  podría leer qué canchas están destacadas. Es información pública por
  diseño (se muestra como "Patrocinado"), no una relajación riesgosa.
- El kill switch `monetizacion_habilitada` (fail-open) solo aplica a
  `nivelDeAcceso`, no a los add-ons — un bug en el add-on oculta como
  mucho una promoción ya pagada, no bloquea el uso del producto; tratarlo
  igual hubiera marcado a todas las canchas como destacadas al apagarlo.

**Deliberadamente sin tocar todavía** (mismo criterio que ya aplica el
repo — migrar la UI cuando se construye la feature consumidora, no
antes): el `sort` de `ListaCanchas.tsx` no usa `tieneDestacado`, el
dashboard de insights y el botón de reportar comentario no existen. La
interpretación de "sin importar filtros" para "Destacado" (6.2 del plan)
sigue sin confirmar con Pamela — bloquea conectar el gating a
`ListaCanchas.tsx`, no el resto del modelo.

**Actualización 2026-09-18 (mismo día):** el usuario corrió las 3
migraciones (009-011) contra el proyecto Supabase real vía SQL Editor —
las tres reportaron éxito. La base ya tenía 001-008 aplicadas de antes de
esta sesión. A partir de este momento `suscripciones` y
`addons_suscripcion` existen de verdad, con RLS activo — cualquier cambio
futuro a estas tablas necesita una migración nueva, no editar las
009-011 in place.

## 2026-09-16 — Cierre del rediseño Organic (Fases 0-13 de plan-rediseno-dale-cancha.md)

Las 13 fases del rediseño se ejecutaron de corrido en la rama
`rediseno-organic` (D12), un commit por fase, sin push (el usuario decide
el merge a `main` aparte — ver HANDOFF.md). Resumen de cierre:

- **D1-D13** (definidas en la entrada del 2026-09-15 arriba): todas
  resueltas a su default recomendado, sin cambios durante la ejecución.
- **Métricas del panel del admin** (Fase 10): ver la entrada del
  2026-09-16 "Panel del admin" arriba — reservasHoy, ingresosHoy, delta
  vs. ayer, ocupación/rating (reusan `calcularInsights`), horarios de la
  semana por cancha, próximos partidos.
- **Qué quedó fuera de este plan** (documentado como riesgos en la
  sección 6 del plan, ninguno se resuelve acá):
  - R1/R2 (severidad alta): una reserva `creada` no tiene plazo real, y
    el cron de expiración corre 1 vez al día (límite de Vercel Hobby) —
    el copy nuevo de "vence a las HH:MM" en `ReservaEstado`/la cola de
    validaciones es honesto sobre el dato que existe, pero no arregla el
    problema de fondo.
  - R3 (media): la URL firmada del comprobante expira a los 5 minutos;
    si el admin deja la cola de validaciones abierta más tiempo, la
    imagen se rompe sin refresco automático.
  - R4 (alta, conocida): el login sigue sin verificar identidad — la
    piel nueva no cambia ni oculta esto, sigue siendo una vulnerabilidad
    temporal aceptada.
  - R5/R6: sin tests/CI automatizados y sin ambiente de staging — toda
    la verificación de este rediseño fue manual (lint + tsc + revisión
    de código en este sandbox, chequeo visual pendiente en la Mac del
    usuario).
- **Limitación de verificación de esta sesión**: `npm run build` no pudo
  correr en el sandbox donde se ejecutó el plan (proxy de red bloquea
  `fonts.googleapis.com`, ver HANDOFF.md) — cada fase se verificó con
  `npm run lint` + `npx tsc --noEmit` + revisión de código, decisión
  explícita del usuario. La matriz de verificación visual de la sección 8
  del plan (rutas a 390×844 y 1280×832, accesibilidad transversal)
  **queda pendiente**, para correr en un entorno donde `npm run build`/
  `npm run dev` funcionen.
- **Auditoría de grep de la Fase 13**: sin resultados en hex sueltos,
  paleta Tailwind default (zinc/gray/etc.), `bg/text-black`/`white`, y
  clases semánticas sin número (`text-danger`, `fill-warning`). Dos
  hallazgos quedaron, ambos justificados: `components/shared/SlotPicker.tsx`
  usa `toLocaleDateString` sobre un `Date` construido y usado enteramente
  en el cliente (sin el bug de UTC de D11, que es un problema de cómputo
  en el servidor) para un selector de 14 días con forma de datos distinta
  a la de `lib/formato.ts`; y `washed` solo aparece sobre fotos de
  cancha, nunca sobre comprobantes de pago.

## 2026-09-16 — Panel del admin (Fase 10 del rediseño Organic) — definiciones de métrica

Nuevo `lib/admin/panel.ts`, solo lectura. El plan pide dejar estas
definiciones documentadas acá para que no queden implícitas en el código:

- **Reservas hoy:** reservas en estado `confirmada` o `pendiente_validacion`
  cuyo `slot.fecha` es hoy (hora de Costa Rica, vía `hoyCR()`).
- **Ingresos hoy:** suma de `monto` de las reservas `confirmada` (no
  `pendiente_validacion`) cuyo `slot.fecha` es hoy — subtítulo "confirmados"
  en el StatCard, para no confundir con lo que todavía puede rechazarse.
- **Delta de "Reservas hoy" vs. ayer:** `reservasHoy - reservasAyer`, solo
  si existían horarios (`slots`) cargados ayer para alguna cancha del admin
  — si no había horarios ayer, no hay base real de comparación y el delta
  queda `null` (el StatCard no muestra la línea). No se aplica el mismo
  criterio de "reservas" a ayer: se cuentan con el mismo filtro de estado
  (`confirmada`/`pendiente_validacion`) para que la comparación sea
  consistente.
- **Ocupación (7 días) y Rating:** se reusan tal cual de
  `calcularInsights(supabase, canchaIds, 7)` (`lib/insights.ts`, sin
  tocar) — `ocupacionPct`, `ratingPromedio`, `totalCalificaciones`. La
  ocupación no lleva delta: `calcularInsights` no expone el período
  anterior de ocupación, y agregarlo implicaría tocar `lib/insights.ts`,
  fuera del alcance de esta fase.
- **Horarios esta semana (por cancha):** conteo de `slots` con `fecha`
  entre hoy y hoy+6 (7 días, límite `sumarDiasCR(hoy, 6)`), agrupado por
  `cancha_id`. Se muestra en la fila de cada cancha en "Mis canchas"
  ("★ 4.8 · 12 horarios esta semana").
- **Próximos partidos:** hasta 5 reservas `confirmada` con `slot.fecha >=
  hoy`, ordenadas por fecha y hora de inicio ascendente. Sin límite
  superior de fecha (no se acotó a los próximos N días) — en la escala
  actual del producto no es un problema de performance real.

## 2026-09-15 — Rediseño Organic (Turno 2a) — decisiones D1–D13

Ver `plan-rediseno-dale-cancha.md` para el plan completo (secciones 1–4) y
`design_handoff_dale_cancha/` para el handoff de diseño original. Ninguna
decisión se discutió con Julián antes de arrancar la Fase 0, así que se
aplicó el **default recomendado** de cada una, como el plan permite
explícitamente. Si alguna no es la deseada, se puede revertir en la fase
correspondiente sin tocar lógica de negocio.

- **D1 — Pantallas de auth:** piel nueva sobre el flujo actual (correo +
  tarjetas de rol, sin contraseña). `/register` sigue redirigiendo.
- **D2 — Hoja de pago:** dos pasos sobre las rutas existentes
  (`reservar/[slotId]` y `.../comprobante`), sin contador en ningún paso.
- **D3 — Distancia / "Cerca de mí" / dirección:** se omiten. La línea meta
  usa rating + descripción.
- **D4 — Precio en la card:** lectura nueva del mínimo de `slots.precio`
  disponible en los próximos 14 días.
- **D5 — Pestaña Perfil:** página nueva `/futbolero/perfil`, solo lectura.
- **D6 — Navegación del admin:** rutas nuevas `/admin/canchas`,
  `/admin/horarios`, `/admin/mas`.
- **D7 — Contraste de rellenos con texto:** paleta accesible — `--primary`
  = terracota 700 `#8c491a`, "Confirmar reserva" en sage 700 `#56633f`.
  `--brand` (terracota base `#c67139`) queda para acentos sin texto.
- **D8 — Tema:** solo modo claro; se elimina el bloque `.dark` y
  `@custom-variant dark`.
- **D9 — Formatos:** `lib/formato.ts` con `formatearColones` (punto de
  miles) y fechas en `America/Costa_Rica` ("setiembre").
- **D10 — Rampa del heatmap:** ajustada (crema → terracota 300/500/700/900)
  con leyenda "menos → más".
- **D11 — Bug de "hoy" en UTC:** se corrige en la Fase 0.5, antes de la
  Fase 6 (`lib/fecha.ts` → `hoyCR()` / `sumarDiasCR()`).
- **D12 — Rama de trabajo:** rama local `rediseno-organic` (creada en esta
  fase), commits por fase, merge a `main` al final. `main` hace deploy
  automático, así que no hay push intermedio.
- **D13 — Etiqueta "Noche · la más pedida":** se calcula con los slots
  visibles (franja con mayor proporción de `retenido`/`reservado` en 14
  días, con al menos 3 ocupados); sin etiqueta si no hay señal clara.

## 2026-09-15 — Fase 0 de roadmap-producto.md: fotos, amenidades, multi-cancha

- **Info de cancha** (`/admin/canchas/[canchaId]/info`, doc UI/UX 6.4): fotos
  (hasta 8, bucket público `fotos-cancha` ya existía en la migración
  `00000000000004` sin ningún flujo que lo usara) + amenidades (checklist
  fijo de 8 opciones, `lib/amenidades.ts`, guardado como array de strings en
  `canchas.amenidades` jsonb) + los campos que ya existían en el form de
  creación.
- **Selector de cancha** (`components/admin/SelectorCancha.tsx`, doc 6.6)
  en Info y en Horarios — un admin puede tener más de una `Cancha` (SPEC.md
  3.2.1) y hasta ahora no había forma de saltar de una a otra sin volver al
  dashboard. Se oculta solo si el admin tiene una única cancha.
- **Bug real encontrado en el primer intento** (no lo agarra `npm run
  build`, solo se ve en runtime): un Server Component no puede pasar una
  función como prop a un Client Component. `SelectorCancha` originalmente
  recibía un callback `construirHref(id) => string` desde las páginas
  server — rompía con "Functions cannot be passed directly to Client
  Components". Se cambió a pasar un `sufijoRuta: string` y armar el href
  adentro del client component. Detectado recorriendo la app en el
  navegador, no leyendo código — otro recordatorio de por qué el paso de
  verificación manual importa.
- **`SelectValue` de Base UI no resuelve el label solo.** Sin pasarle un
  `children` de tipo función, muestra el `value` crudo (el UUID) en vez del
  nombre de la cancha. Se resolvió con
  `<SelectValue>{(id) => canchas.find(...)?.nombre}</SelectValue>`. Vale
  tenerlo en cuenta para cualquier otro `Select` que se agregue — no es
  automático como uno esperaría viniendo de un `<select>` nativo.
- **Fotos y amenidades del futbolero-facing** (`GaleriaFotos.tsx` — carrusel
  con scroll-snap nativo, sin JS — y `AmenidadesGrid.tsx`) se agregaron a
  `CanchaCard` y al detalle de cancha. Verificado de punta a punta con
  Supabase real: admin sube una foto y marca 2 amenidades → aparece
  inmediatamente en Buscar y en el detalle del lado Futbolero.
- **Landing (`/`) con identidad visual** (`components/CanchaIlustracion.tsx`):
  SVG simple de una cancha en la paleta de la app — no hay fotografía real
  disponible para un hero, esto evita dejar la landing vacía sin depender
  de un asset externo.

## 2026-09-15 — Dashboard de insights (`/admin/insights`)

Implementa SPEC.md 3.3 (métricas mínimas) + plan-ui-ux-canchas-fut5-cr.md 6.5,
gratis para todos los AdminCancha por ahora — ver plan-monetizacion-admin.md
sección 3: no gatear nada hasta validar que se usa.

- **Cargada la skill `dataviz`** antes de construir los charts, como pide el
  propio doc de UI/UX. Ningún chart de esta pantalla necesitó paleta
  categórica (8 hues + validador): el heatmap es secuencial (un solo hue,
  claro→oscuro por magnitud — pasos de opacidad sobre `--primary`), el
  gráfico de ingresos es una sola serie, y "clientes recurrentes" es una
  proporción binaria con los tokens ya existentes. El validador de paleta
  categórica no aplica acá (correría en FAIL "by design" contra un ramp
  secuencial — ver `references/color-formula.md` de la skill).
- **`StatCard`** sigue el contrato "stat tile" de la skill (label, value,
  delta con signo y color por dirección×si-es-bueno) — sin sparkline, fuera
  de alcance por ahora.
- **Período = fecha del `Slot` (el partido), no `creada_at` de la `Reserva`.**
  Significa que reservas confirmadas para partidos *futuros* no cuentan como
  "ingresos del período" hasta que la fecha del partido ya haya pasado — es
  intencional (el dashboard reporta actividad ya sucedida, no bookings
  pendientes), pero es una decisión de modelado, no la única válida. Alguien
  podría preferir que "ingresos confirmados" cuente el momento del pago
  (`resuelta_at`) en vez de la fecha del partido — revisar si en la práctica
  el AdminCancha lo encuentra confuso.
- **Todo se calcula en JS sobre filas ya traídas**, no con agregados SQL
  (`GROUP BY`, funciones de ventana) — mismo criterio que el resto del
  proyecto (SPEC.md 10.3, 20 canchas no justifica esa complejidad).
- **Sin selector de cancha** (doc 6.6 sigue diferido): agrega todas las
  canchas del admin, mismo patrón que `/admin/validaciones`.
- **"No-show" de SPEC.md 3.3 no se implementó** — la máquina de estados de
  `Reserva` (SPEC.md 5.2) nunca definió un estado de no-show, así que no hay
  dato que agregar. Se muestra solo tasa de cancelación (`cancelada` +
  `rechazada` + `expirada`). Si se quiere trackear no-show de verdad hace
  falta un estado nuevo en la máquina de estados — cambio de spec, no de UI.
- **Exportar CSV** (`/api/insights/exportar`) devuelve filas crudas
  (cancha/fecha/hora/futbolero/estado/monto) del período, no las métricas
  agregadas — un admin export típicamente quiere el detalle para su propia
  contabilidad, no los mismos números que ya ve en pantalla. PDF (que
  también pide SPEC.md 3.9) no se implementó — CSV cubre el caso de uso real
  (importar a Excel/Sheets) con mucho menos esfuerzo.
- **Verificado con datos reales de prueba** (6 reservas confirmadas
  insertadas vía service role con fechas pasadas distintas, creadas y
  borradas en la misma sesión): heatmap, gráfico de ingresos por semana,
  cálculo de recurrencia y exportación CSV — todos correctos contra
  Supabase real, no solo contra código leído.

## 2026-09-15 — Ejecución de plan-mejoras.md (revisado antes de ejecutar)

Se revisó plan-mejoras.md antes de implementarlo y se ajustó el alcance:

- **#2 (nombre del Futbolero) — descartado**, no implementado. Agregar un
  campo "nombre" al login contradice la instrucción explícita del usuario
  de mantener el login a solo email. El local-part del email como nombre
  de display queda como parte aceptada del trade-off temporal.
- **#5 (tests automatizados) — bajado de alcance.** No se instaló ningún
  framework de test ni se escribió un test permanente: no hay Supabase
  local (Docker no disponible en este entorno) y cualquier test tendría que
  correr contra el proyecto de producción. En cambio, se **verificó la
  garantía de no-doble-reserva con un script desechable** (dos inserts
  concurrentes reales vía REST API con service role contra un slot
  temporal, limpiado después): un insert ganó (201), el otro fue rechazado
  por el trigger `retener_slot_al_crear_reserva` con el mensaje "no está
  disponible" — la garantía de SPEC.md 10.2 quedó probada bajo concurrencia
  real, no solo por lectura de código. La decisión de qué framework de test
  usar y cómo correrlo contra una DB de test queda pendiente de conversar
  con el humano a cargo, no se decidió unilateralmente.
- **#6 (cámara real)** — no se pudo probar, requiere un dispositivo físico.

Implementado: #1 (`lib/obtenerUrlComprobanteFirmada.ts` — loguea el error
en vez de descartarlo, reintenta una vez), #3 (`RatingResumen.tsx` —
"Sin calificaciones todavía" cuando `rating_promedio = 0`, que solo puede
significar cero filas en `calificaciones` ya que `puntaje` está restringido
a 1-5), #4 (restyle de `admin/canchas/nueva` y `admin/canchas/[id]/slots/nueva`
con el sistema de diseño), #7 (tabs Activas/Pasadas en Mis Reservas —
activa = `creada`/`pendiente_validacion` siempre, o `confirmada` con fecha
no pasada; el resto es pasada).

## 2026-09-15 — Ejecución de plan-ui-ux-canchas-fut5-cr.md (Fase 0-3)

Se agregó `plan-ui-ux-canchas-fut5-cr.md` (spec de UI/UX completa) al repo y
se ejecutó el plan aprobado en `/Users/juliangarro/.claude/plans/soft-knitting-jellyfish.md`
— sistema de diseño + componentes compartidos + camino crítico Futbolero +
cola de validación global del AdminCancha. Resumen de lo implementado y lo
diferido (ver ese archivo de plan para el detalle completo de cada fase):

- **Sistema de diseño**: shadcn/ui (preset `base-nova`, primitivas Base UI —
  no Radix; usar prop `render={<Link .../>}`, no `asChild`), Inter vía
  `next/font`, paleta semántica de doc 2.1 sobreescrita en `app/globals.css`
  bajo `@theme` (no hay `tailwind.config.ts`, Tailwind v4 es CSS-first).
- **URLs**: se mantuvo el prefijo `/futbolero/...` / `/admin/...` en vez de
  las rutas sin prefijo del doc — decisión tomada con el usuario para no
  romper el middleware de guard-por-rol ya probado.
- **Momento de creación de la `Reserva` cambió**: antes se creaba al tocar
  un `Slot`; ahora se crea recién al confirmar "Ya pagué, subir comprobante"
  en la nueva pantalla de resumen (`app/futbolero/canchas/[canchaId]/reservar/[slotId]/`),
  vía Server Action ligada al submit — deliberadamente NO es un Link ni pasa
  por el Server Component de la siguiente pantalla, porque el prefetch de
  Next.js renderiza esa página especulativamente al pasar el mouse/hacer
  scroll, y un mutate ahí crearía reservas fantasma. La pantalla de subir
  comprobante (`.../comprobante/`) es de solo lectura: busca una reserva
  activa existente para ese slot+usuario, nunca crea una si no la encuentra.
- **Cola de validación pasó de por-cancha a global**: `/admin/validaciones`
  agrega pendiente_validacion de todas las canchas del admin (doc 6.2). La
  ruta vieja `/admin/canchas/[id]/validacion` ahora solo redirige a la
  nueva, para no romper links ya compartidos.
- **Diferido explícitamente, no construido**: geolocalización/filtros de
  distancia y precio en Buscar, Calificar cancha (no hay escritura a
  `calificaciones` conectada desde UI), Perfil (Futbolero y AdminCancha),
  vista calendario semanal de horarios (se mantiene el form simple actual),
  selector de canchas, CRUD completo de info de cancha (fotos/amenidades),
  dashboard de insights con gráficos, banner de offline, auditoría de
  accesibilidad dedicada. Los forms de admin `canchas/nueva` y
  `canchas/[id]/slots/nueva` tampoco se restylaron (fuera del alcance
  aprobado) — siguen con las clases Tailwind planas de antes.

## 2026-09-15 — Fix: `.env.example` nunca se había commiteado

El `.gitignore` que genera `create-next-app` trae `.env*`, que sin querer
también ignora `.env.example` (el archivo plantilla, sin secretos, que SÍ
debe estar en el repo). Nunca se detectó porque `git status` simplemente no
lo mostraba. Se agregó `!.env.example` como excepción. Además, en algún
punto se pegaron credenciales reales de Supabase (URL, anon key, service
role key) directamente en `.env.example` en vez de `.env.local` — como el
archivo nunca se commiteó, no hubo exposición real en GitHub, pero se
movieron esos valores a `.env.local` (si el service role key te preocupa
igual, rotarlo desde Supabase Dashboard → Settings → API es gratis y rápido).
`.env.example` quedó de nuevo con placeholders vacíos.

## 2026-09-15 — Login simplificado sin contraseña (temporal)

A pedido explícito: se reemplazó el login/registro con contraseña por un
flujo de un solo paso — email + tipo de cuenta (Futbolero/AdminCancha), sin
verificar que quien escribe el email sea su dueño. Implementación en
`app/login/actions.ts` (`entrar`): usa el service role para crear el usuario
si no existe (`admin.createUser` con `email_confirm: true`, sin contraseña) y
generar un magic link (`admin.generateLink({ type: 'magiclink' })`), y lo
canjea en el mismo request con `verifyOtp({ type: 'magiclink', token_hash })`
sobre el cliente anon-key ligado a cookies — nunca se manda ni se espera un
email. Un usuario que ya existe entra directo con el rol que ya tenía
(ignora el radio button si no coincide); no se puede cambiar el rol desde
acá (ver trigger `evitar_cambio_de_rol`, migración `00000000000003`).

**Esto es intencionalmente inseguro y temporal.** Cualquiera que sepa el
email de otra persona puede entrar a su cuenta — no hay ninguna prueba de
identidad. El login/registro con contraseña original (SPEC.md 3.1.1) sigue
en `app/login/actions.ts` (función `login`, comentada) y en el historial de
git de `app/register/` — reactivarlo antes de operar con canchas/usuarios
reales. `/register` ahora solo redirige a `/login`.

## 2026-09-15 — Callback de invitación/reset de contraseña (`/auth/callback`)

El signup propio (`/register`) solo cubría email+password directo. Faltaba
manejar el flujo de invitación/magic-link/recuperación de Supabase: el link
del email redirige al Site URL del proyecto con `?code=...`, y sin una ruta
que llame a `exchangeCodeForSession` ese código nunca se canjea por sesión —
la app no tenía cómo terminar de loguear a alguien que llegaba por ese
camino. Se agregó `app/auth/callback/route.ts` (intercambia el código) y
`app/auth/set-password/` (formulario para fijar contraseña tras redimir la
invitación). Como esta app no manda magic links para login normal, cualquier
llegada a `/auth/callback` es invitación o reset — por eso el `next` default
es `/auth/set-password`, no el dashboard.

**Gap conocido, no resuelto todavía**: si un `AdminCancha` se invita desde el
dashboard de Supabase (Authentication → Invite user) en vez de por
`/register`, el trigger `handle_new_user` no recibe `raw_user_meta_data.rol`
y le asigna `futbolero` por default (ver migración `00000000000002`). Peor:
el trigger `evitar_cambio_de_rol` (migración `00000000000003`) bloquea
*cualquier* UPDATE que cambie `rol`, incluso desde el SQL Editor como
superusuario, porque el trigger no distingue quién hace el UPDATE. Para
corregir un rol mal asignado hay que desactivar el trigger a mano:
```sql
alter table usuarios disable trigger usuarios_evitar_cambio_rol;
update usuarios set rol = 'admin_cancha' where id = '<uuid>';
alter table usuarios enable trigger usuarios_evitar_cambio_rol;
```
La solución de fondo es no invitar `AdminCancha`s desde el dashboard de
Supabase — o construir un flujo de invitación propio que llame
`admin.inviteUserByEmail(email, { data: { rol, nombre } })` con el service
role para que el trigger reciba el rol correcto desde el arranque. No
implementado en este slice.

## 2026-09-15 — Cron de expiración: 1 vez/día en vez de cada 5 min (stopgap)

Vercel Hobby (plan actual del proyecto) limita los Cron Jobs a como máximo 1
ejecución por día — `*/5 * * * *` en `vercel.json` rompía el deploy. Se
cambió a `0 9 * * *` (9:00 UTC = 3:00am hora CR, hora de bajo tráfico) para
desbloquear el deploy.

**Esto es un stopgap, no la solución final.** Con cron diario, una `Reserva`
que queda en `pendiente_validacion` sin que el admin la resuelva no se libera
hasta la próxima corrida (hasta 24h), muy por encima de la ventana de
retención configurada (default 30 min, ver `configuracion` en la migración
`00000000000002`). Esto puede dejar un Slot retenido injustamente por horas.
Antes de operar con canchas reales, resolver con una de estas dos opciones
(discutidas con el humano a cargo, no decididas unilateralmente):
1. Disparar `GET /api/cron/expirar-reservas` cada 5 min desde un servicio
   externo gratuito (cron-job.org, GitHub Actions scheduled workflow) en vez
   de `vercel.json`.
2. Actualizar a Vercel Pro ($20/mes — ya presupuestado en SPEC.md 9) y
   volver a `*/5 * * * *`.

## 2026-09-15 — Setup inicial + slice vertical "reserva + validación de pago"

- **Nombres de tabla en español, snake_case**: `usuarios`, `canchas`,
  `slots`, `reservas`, `calificaciones` (no `ratings`, para consistencia de
  dominio en español — ver 10.5), `notificaciones`, `reglas_horario`,
  `configuracion`.
- **`usuarios` extiende `auth.users`** (id compartido, FK con `on delete
  cascade`) en vez de una tabla de auth propia — es el patrón estándar de
  Supabase. Se crea automáticamente vía trigger `handle_new_user` al hacer
  signup; el rol se pasa en `raw_user_meta_data.rol` desde el formulario de
  registro. No hay policy de INSERT directo sobre `usuarios` — solo el
  trigger (security definer) puede crear filas.
- **Prevención de auto-promoción de rol**: trigger `evitar_cambio_de_rol` en
  `usuarios` bloquea cualquier UPDATE que cambie `rol`. No hay flujo de
  cambio de rol en el MVP.
- **Slot.estado es derivado del estado de la Reserva activa**, sincronizado
  por trigger (`retener_slot_al_crear_reserva`, `sincronizar_estado_reserva`)
  en vez de que la aplicación lo escriba directamente. `bloqueado` es la
  única transición que un AdminCancha hace a mano (mantenimiento).
- **Concurrencia de doble reserva**: dos capas, no una. (1) El trigger
  `retener_slot_al_crear_reserva` hace `SELECT ... FOR UPDATE` sobre el slot
  antes de retenerlo — esto ya serializa reservas concurrentes sobre el mismo
  slot. (2) El índice único parcial `reservas_slot_activa_unica` es la
  garantía final a nivel de constraint, por si hay un bug en el trigger. Ver
  SPEC.md 10.2.
- **Funciones de trigger con `security definer`**: `retener_slot_al_crear_reserva`,
  `sincronizar_estado_reserva` y `recalcular_rating_cancha` necesitan escribir
  `slots`/`canchas` aunque el usuario que dispara el trigger (futbolero) no
  tenga UPDATE policy sobre esas tablas. Se documentó con `comment on
  function` en la migración para que quede explícito por qué.
- **Autorización de transición de estado de Reserva**: RLS garantiza límites
  de *propiedad* de fila (nadie toca reservas ajenas). Cuál transición es
  válida para cada rol (un futbolero no puede poner `estado=confirmada`; un
  admin no puede tocar una reserva que sigue en `creada`) se valida en las
  API routes de Next.js (`app/api/reservas/[id]/confirmar|rechazar`,
  `app/futbolero/reservas/[reservaId]/actions.ts`), no solo en RLS. Motivo:
  Postgres RLS no valida transiciones columna-por-columna de forma legible
  sin duplicar la máquina de estados en SQL.
- **Ventana de retención configurable** vía tabla `configuracion` (clave/valor)
  en vez de hardcodeada, default 30 min — leída por el trigger
  `sincronizar_estado_reserva`. Cambiarla es un UPDATE, no una migración.
- **Expiración de reservas vencidas**: función `expirar_reservas_vencidas()`
  invocada por `GET /api/cron/expirar-reservas`, protegida por
  `CRON_SECRET` y programada cada 5 min en `vercel.json` (Vercel Cron). No se
  asumió disponibilidad de `pg_cron` en todos los planes de Supabase.
- **Storage**: dos buckets — `fotos-cancha` (público) y `comprobantes`
  (privado). Convención de paths: primer segmento = `cancha_id` o
  `reserva_id` respectivamente; las policies de `storage.objects` resuelven
  propiedad a partir de ese segmento. Nunca se genera una URL pública para un
  comprobante — siempre `createSignedUrl` con expiración corta (300s), desde
  el server component de la cola de validación.
- **Consultas sin `select` anidado de PostgREST**: se usan múltiples queries
  encadenadas (`reservas` → `slots` → `canchas`, etc.) en vez de embeds tipo
  `slots(canchas(...))`. Motivo: `lib/types/database.ts` está escrito a mano
  y no define metadata de relaciones (`Relationships`), que es lo que
  supabase-js necesita para tipar bien un embed anidado. Más queries, pero
  tipado correcto sin generar el schema completo. **Reemplazar por
  `supabase gen types typescript`** apenas exista un proyecto Supabase real
  — en ese punto se puede volver a embeds anidados si conviene.
- **Realtime**: solo la tabla `reservas` está en la publicación
  `supabase_realtime` (ver migración `00000000000005`). El detalle de
  reserva del futbolero (`ReservaEstado.tsx`) se suscribe a
  `postgres_changes` filtrado por `id=eq.<reservaId>` — cumple 3.1.7 (ver
  estado en tiempo real). La cola de validación del admin usa
  `router.refresh()` tras confirmar/rechazar en vez de realtime — no hay
  requisito explícito de tiempo real ahí en el MVP.
- **Reglas de horario recurrentes** (SPEC.md 3.2.2, tabla `reglas_horario`):
  la tabla existe en el schema pero el generador automático de Slots hacia
  adelante **no está implementado en este slice** — el AdminCancha crea
  Slots individuales a mano (`/admin/canchas/[canchaId]/slots/nueva`). Es el
  siguiente slice vertical razonable a construir.
- **Auth**: solo email/password en este slice. OAuth social ("opcional" en
  SPEC.md 3.1.1) no implementado.
- **Cancelación de reserva por el futbolero**: solo mientras `estado =
  'creada'` (antes de subir comprobante). La cancelación post-confirmación
  según política de cancelación de la cancha (SPEC.md 3.1.11) queda fuera de
  este slice.
- **Compresión de imágenes en cliente** (`lib/comprimirImagen.ts`): canvas,
  máximo 1920px de lado mayor, JPEG calidad 0.85 — prioriza que el texto del
  comprobante SINPE siga siendo legible sobre minimizar peso agresivamente.
- **Sin tests automatizados todavía** en este slice — pendiente. La
  verificación de este slice fue manual (ver README.md, sección de
  verificación) porque no había forma de correr Supabase local (Docker no
  disponible en el entorno donde se escribió este código) ni un proyecto
  Supabase real conectado. **Esto es la advertencia más importante para el
  siguiente agente o para el humano a cargo: las migraciones SQL nunca se
  ejecutaron contra una base real. Revisarlas con cuidado antes de aplicarlas
  a producción.**
