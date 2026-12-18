# Feature: Fases 1 y 2 del roadmap (avance autónomo)

- **Rama:** `claude/peaceful-fermi-h6yf98` (desde `main` @ `efbbd3b`). Nada de
  esto toca producción: no se corre `supabase db push`, no se mergea, no se
  despliega.
- **Fuente de requerimientos:** `roadmap-producto.md` (Fases 1 y 2) y el doc
  "Requerimientos v2" (claude.ai, 2026-09-18). El archivo pedido en L1,
  `claude/factibilidad-requerimientos-18dic.md`, **no existe** en el repo, en
  ninguna rama remota ni en los artefactos del usuario — ver L2. Si aparece,
  reconciliar este documento contra él antes de seguir.
- **Runner de tests:** `npx vitest run` (unit + componentes, jsdom).
  Chequeos por tarea: `npx next typegen && npx tsc --noEmit`, `npm run lint`.
  `tests/integration/*` y `npm run test:db` necesitan Supabase local (Docker)
  — no disponibles en el sandbox; ya fallaban antes de este trabajo.
- **Estrategia de entrega:** commits por tarea en esta rama, push a la rama.
  Sin PR hasta que el usuario lo pida.

### Decisiones pendientes (no se avanzan sin el usuario)

| ID | Decisión | Por qué bloquea | Recomendación |
|----|----------|-----------------|---------------|
| P1 | **Login real (F1 #3).** ¿Magic link por email (Supabase OTP) o email + contraseña? ¿Qué proveedor SMTP (el SMTP de Supabase por defecto tiene un límite muy bajo de emails por hora)? | Cambia auth de producción y requiere configurar SMTP/plantillas en el dashboard de Supabase; la decisión de usar el login simplificado fue explícita del usuario (DECISIONS.md). Además bloquea Requerimientos v2 (sustitutos, comentarios). | Magic link (ya es el mecanismo que usa `entrar` por debajo, solo falta mandar el email en vez de canjearlo en el server) + SMTP propio (Resend/Postmark). Migrar cuentas existentes no hace falta: el email ya es la identidad. |
| P2 | **Notificaciones (F2 #1).** ¿Email, Web Push o WhatsApp? ¿Qué proveedor? | Requiere cuenta y API key de un servicio externo y un costo mensual. | Empezar por email transaccional con el mismo proveedor SMTP de P1 (reserva confirmada/rechazada), usando la tabla `notificaciones` que ya existe. Web Push después. |
| P3 | **Comentarios de texto en calificaciones.** Requerimientos v2 los pide, pero exige filtro de lenguaje ofensivo (lista propia vs. servicio externo) y revisar consentimiento Ley 8968. | Publicar texto sin moderar es el riesgo que el propio doc marca. | Esta rama implementa solo el puntaje (1-5). Comentario queda para cuando se decida el filtro. |
| P4 | **Borrar cancha.** `reservas.slot_id` es `on delete restrict`: una cancha con historial de reservas no se puede borrar sin perder trazabilidad de pagos. | Decisión de producto/datos: ¿borrado lógico ("archivar", oculta de búsquedas) o borrado físico solo si nunca tuvo reservas? | Archivar (columna `archivada_at`), requiere migración. No implementado. |
| P5 | **Preferencias de notificación en el perfil (F2 #3).** | Depende de P2. | Se agrega cuando exista el canal. |

## Specs

- **S1 — Reglas de horario recurrentes (F1 #1).** Cita: "Hoy un AdminCancha
  crea cada horario uno por uno, a mano, semana por semana. Para una cancha
  con horario fijo (ej. todos los días 18-22h) esto es horas de trabajo
  tedioso antes de poder recibir la primera reserva."
  - El AdminCancha crea una regla: días de la semana, hora inicio, hora fin,
    duración del bloque (60/90/120 min), precio.
  - Al crearla se generan Slots para los próximos 14 días (mismo horizonte
    que ve el Futbolero). Bloques que no entran completos antes de la hora
    fin no se generan. Horarios de hoy que ya empezaron no se generan.
  - Si ya existe un Slot en esa fecha y hora (`slots_unicidad`), se respeta
    el existente y no se duplica ni se pisa.
  - Puede pausar/reanudar la regla y eliminarla. Eliminarla borra solo los
    Slots futuros generados por ella que estén `disponible` y sin ninguna
    reserva en su historial; el resto queda intacto.
  - Un cron diario extiende el horizonte de todas las reglas activas.
  - Criterios: `lib/reglasHorario.ts` con tests (bloques, días, corte de
    hoy, validación); cron con tests de auth (401) y éxito.
- **S2 — Editar/borrar horarios (F1 #2).** Cita: "No hay forma de corregir un
  error de tipeo en el nombre, el número SINPE o un horario mal cargado sin
  tocar la base a mano."
  - Editar nombre/SINPE de la cancha **ya existe** (`/admin/canchas/[id]/info`).
  - Cada Slot futuro de la lista se puede **eliminar** si está `disponible` o
    `bloqueado` y nunca tuvo reservas; si tuvo, el mensaje sugiere
    bloquearlo. Se puede **bloquear** (`disponible → bloqueado`) y
    **desbloquear** (`bloqueado → disponible`). Un horario mal cargado se
    corrige borrándolo y creándolo de nuevo.
  - Criterios: reglas de qué acción aplica a cada estado en una función
    pura testeada; confirmación antes de eliminar.
- **S3 — Calificar cancha (F2 #2).** Cita: "La pantalla no existe todavía,
  así que el rating nunca se llena."
  - En el detalle de una reserva `confirmada` cuya fecha ya pasó (hora CR),
    el Futbolero ve "¿Cómo estuvo la cancha?" con 1-5 estrellas. Una vez por
    reserva. Después ve su calificación. El promedio lo recalcula el trigger
    existente `recalcular_rating_cancha`.
  - Sin comentario de texto (P3).
  - Criterios: elegibilidad y validación del puntaje en función pura
    testeada; componente testeado (envía puntaje, muestra error).
- **S4 — Perfil editable (F2 #3).** Cita: "No hay dónde ver/editar el propio
  nombre o teléfono."
  - El Futbolero edita nombre (requerido, ≤ 80) y teléfono (opcional; 8
    dígitos de Costa Rica, acepta `+506`, espacios y guiones; se guarda
    normalizado a 8 dígitos).
  - Criterios: validador puro testeado.
- **S5 — Instrucciones del proyecto.** Pulir `AGENTS.md` siguiendo los
  principios de Gentle AI (ODD: autorizar → explorar → resolver
  incertidumbre → clasificar → trackear → implementar test-first por tarea →
  cerrar con evidencia) y buenas prácticas, conservando intacto el bloque
  administrado por `next dev`.

## Tasks

| ID | Spec | Estado | Commit |
|----|------|--------|--------|
| T1 | S1 | hecho (13+2 tests reglas, 5 tests cron, 2 tests horaActualCR) | ver `git log --grep "reglas de horario"` |
| T2 | S2 | hecho (3 tests reglas de estado, 5 tests de actions) | ver `git log --grep "bloquear y eliminar"` |
| T3 | S3 | hecho (7 tests lógica, 3 tests componente, 4 tests action) | ver `git log --grep "calificar la cancha"` |
| T4 | S4 | hecho (5 tests validador, 2 tests action) | ver `git log --grep "editar nombre"` |
| T5 | S5 | hecho (`hasCurrentAgentRules` de Next = true: bloque administrado intacto) | ver `git log --grep "instrucciones"` |

## Log

- **L1 (pedido original, textual):** "Continuar Dale Cancha desde
  claude/factibilidad-requerimientos-18dic.md: avanzar de forma autónoma lo
  posible de la fase 1 y 2 en una rama aparte, sin tocar producción; lo que
  requiere una decisión, dejarlo marcado. Además, pulir las instrucciones
  del proyecto siguiendo los principios de Gentle AI (ODD) y buenas
  prácticas de programación."
- **L2 (2026-12-18):** `claude/factibilidad-requerimientos-18dic.md` no
  encontrado: buscado en el working tree, en el historial de todas las ramas
  (`git log --all --name-only`), en el disco del contenedor y en los
  artefactos del usuario. No hay computadora del usuario conectada a la
  sesión. Se usan `roadmap-producto.md` + "Requerimientos v2" como fuente.
- **L3:** Estado previo verificado en código: F1 #2 edición de cancha ya
  existe; `reglas_horario` y `calificaciones` existen en el schema con RLS
  pero sin UI; el perfil es solo lectura; login sigue simplificado.
- **L4:** Línea base antes de tocar código: `tsc` limpio (tras
  `next typegen`), lint limpio, 109 tests unitarios pasan, 1 archivo de
  integración falla por falta de Postgres local (preexistente).
- **L5 (cierre de T1-T4):** suite completa `npx vitest run`: 158 tests
  pasan, 1 skip; el único archivo que falla es
  `tests/integration/concurrencia-doble-reserva.test.ts` (ECONNREFUSED
  127.0.0.1:54322, preexistente — L4). `tsc` y `lint` limpios.
  `npm run build` completa (ahora el proxy permite `*.googleapis.com`, así
  que la limitación de fuentes que cuenta HANDOFF.md ya no aplica en este
  sandbox).
- **L6 (no verificado acá):** no hubo Supabase local ni proyecto de prueba,
  así que nada de esto se ejecutó contra una base real: falta recorrer en un
  entorno con datos (1) crear una regla y ver los slots en el picker del
  Futbolero, (2) pausar/eliminar regla, (3) bloquear/eliminar un slot,
  (4) calificar una reserva confirmada de ayer y ver el promedio en la
  cancha, (5) editar perfil. El cron nuevo necesita `CRON_SECRET` (ya
  existe para los otros crons) y queda programado en `vercel.json` a las
  10:00 UTC (04:00 CR).
- **L7:** la regla "no tocar `app/**/actions.ts`, `app/api/**`" de
  HANDOFF.md era del plan de rediseño (solo UI). Este trabajo agrega
  actions y una ruta cron nuevas, pero no modifica la máquina de estados de
  Reserva, ni migraciones, ni `lib/supabase/**`, ni `proxy.ts`.
