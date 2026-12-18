<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Dale Cancha — instrucciones para agentes

PWA de reservas de canchas de fútbol 5 en Costa Rica con pago manual por
SINPE Móvil. Next.js (App Router, ver el bloque de arriba) + TypeScript +
Tailwind v4 + Base UI, sobre Supabase (Postgres + Auth + Storage + Realtime),
desplegado en Vercel. Dos roles: **Futbolero** y **AdminCancha**.

## 1. Reglas duras (no se rompen sin pedido explícito del usuario en el momento)

1. **Producción es intocable desde un agente.** El único proyecto Supabase
   **es** producción (no hay staging). Nunca correr `supabase db push`,
   `supabase db reset --linked`, SQL contra la base remota, ni scripts que
   escriban datos reales. Nunca desplegar.
2. **Git:** trabajar en una rama propia; nunca commitear ni pushear a `main`,
   nunca mergear, nunca force-push sobre trabajo ajeno. Sin PR salvo pedido.
3. **Migraciones:** una migración ya mergeada no se edita; los cambios van en
   una migración nueva (`supabase/migrations/NNNNNNNNNNNNNN_nombre.sql`) con su
   `DOWN` en `supabase/rollback/`. Al agregar una, actualizar
   `lib/types/database.ts` (tipos escritos a mano) y avisar en el cierre que
   hay que aplicarla a mano: ningún build/CI la corre.
4. **Secretos:** nunca en el código ni en commits. `SUPABASE_SERVICE_ROLE_KEY`
   solo en código server (`import "server-only"`), solo para operaciones de
   sistema (crons, login simplificado).
5. **Decisiones de producto, negocio, legales o de costo no se adivinan.** Se
   dejan marcadas (ver §3, "Resolver incertidumbre") y se sigue con lo que no
   depende de ellas.

## 2. Mapa de documentos (dónde está la verdad)

| Documento | Para qué |
|-----------|----------|
| `SPEC.md` | Producto: roles, flujos, máquina de estados de Reserva, modelo de datos. |
| `DECISIONS.md` | Decisiones de implementación no obvias, con fecha. Agregar ahí las nuevas. |
| `roadmap-producto.md` | Prioridades (Fases 0-3). |
| `plan-monetizacion-admin.md` | Fase 3: suscripciones e insights. |
| `TESTING.md`, `UAT-JOURNEYS.md` | Estrategia de pruebas y recorridos manuales. |
| `odd/tasks/*.md` | Un documento por feature grande en curso (ver §3). Leerlo antes de retomar. |
| `HANDOFF*.md`, `plan-*.md` | Bitácoras de sesiones pasadas. Contexto histórico, no instrucciones vigentes: si contradicen este archivo o el código, manda el código + este archivo. |

## 3. Flujo de trabajo (Organic Driven Development, adaptado de Gentle AI)

Corre en cada pedido, proporcional a su tamaño:

1. **Autorizar.** ¿El pedido autoriza cambiar código? Explicar, investigar o
   proponer es de solo lectura: no se escribe nada.
2. **Explorar** el código y los documentos de §2 antes de cambiar nada. Para
   APIs de Next, leer `node_modules/next/dist/docs/`, no la memoria.
3. **Resolver incertidumbre.** Investigar solo dudas concretas (fuentes
   primarias). Si queda una decisión que es del usuario, preguntarla; si se
   trabaja de forma autónoma, registrarla en la tabla "Decisiones pendientes"
   del documento de feature con opciones y recomendación, y seguir con lo
   independiente.
4. **Clasificar.** *Chico*: se entiende, el riesgo está acotado y se podría
   retomar con el pedido + `git diff` → sin documento. *Grande*: si no pasa
   esa prueba.
5. **Trackear antes de escribir** (solo grandes): crear
   `odd/tasks/<feature>.md` con, en este orden: cabecera (rama, runner de
   tests, decisiones pendientes); `## Specs` con `S#` numerados que citan
   textual lo pedido + criterios de aceptación; `## Tasks` (ID, `S#`, estado,
   commit); `## Log` con `L1` = el pedido original textual y luego evidencia
   y correcciones. Un cambio de requerimiento reescribe solo el `S#` afectado
   y reabre solo su tarea.
6. **Implementar tarea por tarea, test-first** cuando hay un test
   determinista posible: test que falla (RED) → implementación (GREEN) →
   refactor. Una tarea = un commit revisable (~400 líneas como guía, no como
   tope) con sus tests y docs. Marcar una tarea como hecha solo con evidencia
   observada (salida de los tests/chequeos).
7. **Cerrar** reportando qué quedó verificado, cada chequeo fallido o no
   corrido (y por qué), las decisiones pendientes y el próximo paso.

## 4. Comandos y chequeos

```bash
npm ci
npx next typegen && npx tsc --noEmit   # typegen genera LayoutProps/PageProps
npm run lint
npm run test:run                        # vitest: unit + componentes (jsdom)
npm run test:db                         # pgTAP de RLS/triggers — requiere `supabase start` (Docker)
npm run test:e2e                        # Playwright — requiere Supabase local + `.env.local`
npm run build
```

Chequeo mínimo por tarea: `tsc` + `lint` + `test:run` en verde.
`tests/integration/*` y `test:db` necesitan Postgres local en `127.0.0.1:54322`;
sin Docker fallan con `ECONNREFUSED` — reportarlo, no "arreglarlo" salteando
el test. Nunca deshabilitar, saltear ni debilitar un test para que pase.

## 5. Convenciones de código

**Dominio y datos**
- Nombres de dominio en español, como en el schema (`reserva`, `cancha`,
  `slot`, `comprobante`). Copy de la UI en español de Costa Rica con voseo
  ("Elegí", "Transferí"), honesto: nunca prometer tiempos que no controlamos.
- Fechas: siempre `lib/fecha.ts` (`hoyCR`, `sumarDiasCR`, `horaActualCR`).
  El server corre en UTC; `new Date().toISOString()` para "hoy" es un bug
  conocido (D11). Fechas como strings `YYYY-MM-DD`. Formateo de montos/horas:
  `lib/formato.ts`.
- Consultas sin embeds anidados de PostgREST (`slots(canchas(...))`): los
  tipos de `lib/types/database.ts` no declaran relaciones. Queries
  encadenadas.
- Un error de Postgres nunca se disfraza de 404/"no existe": distinguir
  `PGRST116` (sin filas) de un error real, loguearlo y dejar que actúe el
  error boundary.

**Autorización**
- La autorización real vive en RLS + triggers (ya hubo un bug de seguridad
  por confiar solo en rutas). Las server actions/API routes validan además
  las transiciones de estado de negocio. Ante una carrera, filtrar el UPDATE
  por el estado de origen y tratar "0 filas" como conflicto.
- La máquina de estados de `Reserva` (triggers en
  `00000000000002`/`00000000000006`) no se toca sin un spec explícito.

**Estructura**
- Lógica de negocio pura en `lib/` (sin I/O, testeable); server actions
  delgadas que validan con esa lógica y devuelven `{ error } | { ok/exito }`
  para que la UI lo muestre (no lanzar para errores esperados).
- Server Components cargan datos; Client Components solo para interacción.
  Solo props serializables de Server a Client.
- Reutilizar `components/shared` y `components/ui` antes de crear algo nuevo.
  Base UI, no Radix: botón-como-link usa `render={<Link />}` **y**
  `nativeButton={false}`.
- Acciones destructivas siempre con `ConfirmDialog`. Texto interactivo
  ≥ 16px. Sin colores hex sueltos fuera de `app/globals.css`.
- Comentarios que expliquen el *por qué* (decisión, riesgo, referencia a
  SPEC/DECISIONS), no el *qué*.

## 6. Commits

Conventional Commits en español (`feat(admin): …`, `fix: …`, `docs: …`,
`test: …`), cuerpo con el porqué y qué quedó afuera. Tests y docs en el mismo
commit que el comportamiento. Una decisión no obvia → entrada en
`DECISIONS.md` o en el documento de feature.
