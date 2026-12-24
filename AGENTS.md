<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Dale Cancha — instrucciones para agentes

Reservas de canchas de fútbol 5 en Costa Rica, con pago por SINPE Móvil validado a mano. Next.js 16 (App Router) + Supabase (Postgres, Auth, Storage, Realtime) + Vercel.

Fuentes de verdad, en este orden:

1. Lo que el humano a cargo pida en la conversación.
2. `SPEC.md`: producto y arquitectura. La §10 aplica a todo.
3. `DECISIONS.md`: por qué el código es como es.
4. `odd/tasks/<feature>.md`: specs y tareas de la feature en curso.

Si el código contradice a SPEC.md y no hay una decisión registrada, preguntá antes de "arreglar" cualquiera de los dos.

## Cómo trabajar (Organic-Driven Development, gentle-ai)

Seguí el protocolo ODD de [gentle-ai](https://github.com/Gentleman-Programming/gentle-ai/blob/main/docs/usage.md):

1. **Autorizar.** Una pregunta, revisión o propuesta es solo lectura: no toques código ni crees tareas.
2. **Explorar.** Leé el código, las migraciones y las decisiones que toca el cambio antes de escribir.
3. **Resolver la incertidumbre.** Investigá solo una duda concreta. Una decisión de producto va al humano, una pregunta a la vez. Lo que no se pueda decidir sin él se marca como `DECISIÓN` y no se implementa.
4. **Clasificar.** Un trabajo es chico si se puede retomar con el pedido y el `git diff`. Si no, es grande. El tamaño no se mide por cantidad de archivos.
5. **Rastrear el trabajo grande** antes de la primera escritura: `odd/tasks/<feature>.md` con Specs (`S#`, citando las palabras exactas del pedido), Tasks (ID, `S#`, ruta, commit) y Log (`L1` es el pedido textual).
6. **Implementar tarea por tarea.** Escribí el test primero cuando haya un test determinista posible. Marcá una tarea como hecha solo con evidencia observada. Commits revisables de unas 400 líneas, en Conventional Commits, en una rama de feature.
7. **Cerrar.** Reportá lo verificado, lo que falló o quedó pendiente, y el paso siguiente.

Usá un subagente solo con una razón concreta: exploración amplia, escritores en paralelo o un verificador independiente. Una revisión de seguridad de migraciones la hace alguien que no escribió el código. En la Fase 1-2 encontró 2 críticos y 1 alto que los tests del autor no cubrían.

## Ciclo de trabajo

Todo cambio pasa por este ciclo completo antes de decir "listo" o pedirle algo a Julián. "Listo" es: integrado en `feat/fase-1-2-autonomo`, CI y despliegue de Vercel en verde, y probado en staging real. Una copia local, un seed o un CI verde solos no alcanzan.

1. **Alcance completo.** Antes de empezar, listá todos los flujos que toca el cambio, incluidos los de sesión (entrar, salir, sesión vencida, Atrás después de salir, cambio de rol) y los estados de carga y error. Lo que quede fuera, decilo.
2. **Probar donde vive el usuario.** En staging real, con sesión de cada rol que toca el cambio, en teléfono y escritorio (skill `qa-exploratoria`). Medí velocidad ahí, no en local.
3. **Probar como Julián.** Lentitud entre pantallas, transiciones bruscas, botones que no responden, textos cortados o desbordados, caracteres especiales y XSS, textos o enlaces que prometen algo que la app no hace. Revisá también que el flujo cumpla el requerimiento, no solo que no dé error.
4. **Arreglar y repetir.** Cada hallazgo: qué vio el usuario, causa, arreglo y la prueba repetida en staging que confirma que quedó. Si es rendimiento, números de antes y después.
5. **Integrar.** Con CI y Vercel en verde, mergeá el PR en `feat/fase-1-2-autonomo` sin consultar y verificá el redespliegue de staging. Solo `main` y producción esperan la orden de Julián.
6. **Vigilar después.** Revisá las fallas de GitHub y Vercel después de cada merge; una falla posterior reabre el ciclo.
7. **Reportar.** Progreso específico por frente (hecho, falta, números), corto. Al terminar, un solo reporte. Preguntá solo decisiones que únicamente él puede tomar.
8. **Producción.** Cuando Julián dé la orden de promover, el mismo ciclo en producción: plan de migraciones y respaldo antes, verificación de cada flujo después y plan para revertir.
9. **Aprender.** Cada vez que Julián encuentre algo que se pasó, agregá acá la regla que lo habría evitado.

## Reglas que no se negocian

- **Nunca** corras una migración ni escribas datos en el Supabase de producción sin que el humano lo pida en ese momento. Producción y `.env.local` apuntan al único proyecto real. Revisá TESTING.md §0.
- **Nunca** hagas push ni merge a `main`: cada push a `main` despliega a producción. Trabajá en ramas que salen de `feat/fase-1-2-autonomo` y vuelven ahí por PR (paso 5 del ciclo); el PR a `main` lo revisa y mergea el humano.
- La autorización vive en Postgres: RLS para saber de quién es la fila y triggers para saber qué transición es válida. Una validación en una route o en la UI es una segunda capa, nunca la única. Cualquier cosa que el cliente de Supabase pueda hacer desde el navegador, asumí que alguien la va a hacer.
- Los comprobantes son datos financieros. Van en un bucket privado y se leen con URLs firmadas. No se loguean.
- No metas secretos al repo. Toda variable nueva va a `.env.example`, sin valor, con una línea que diga para qué sirve.

## Patrones de base de datos (aprendidos, no teóricos)

- **Cada migración nueva** trae su test pgTAP en `supabase/tests/<tema>_test.sql`. El test prueba lo que un usuario *no* puede hacer, no solo el camino feliz.
- **Una policy de INSERT** restringe también el estado inicial y los montos. Ya pasó que un futbolero podía insertar una reserva `confirmada` (cerrado en la migración 18). Las columnas de sistema (`expira_at`, `*_at`, tokens) las fija un trigger y se protegen en el update: un `expira_at` puesto por el cliente retenía horarios para siempre (cerrado en la migración 25).
- **Toda tabla nueva de `public` lleva RLS**, aunque sea de configuración. `configuracion` se podía reescribir sin sesión.
- **Una policy de UPDATE solo dice de quién es la fila.** Las columnas y transiciones válidas las controla un trigger BEFORE UPDATE. Ver `autorizar_transicion_reserva`, `proteger_slot` y `proteger_notificacion`.
- **Escritura directa contra escritura del sistema.** Un trigger que distingue las dos usa `current_user in ('authenticated', 'anon')`. Las funciones `security definer` corren como su dueño, no como `authenticated`.
- **Una policy no puede leer otra tabla protegida por RLS.** Si la necesita, va un helper `security definer` chico, como `es_admin_de_slot`, `es_futbolero` o `es_miembro_de`.
- **Funciones RPC `security definer`.** Validan `auth.uid()` adentro, devuelven solo las columnas que la pantalla necesita y llevan `set search_path = public`.
- **Permisos de toda función nueva.** Postgres la deja ejecutable por PUBLIC, y Supabase además la expone a `anon` por PostgREST. Siempre `revoke execute ... from public, anon` y `grant` solo a quien la usa. "Sin `auth.uid()`" **no** significa "es el cron": un visitante anónimo podía borrar horarios ajenos (cerrado en la migración 24).
- **Orden de los triggers.** Los BEFORE corren en orden alfabético por nombre. Si el orden importa, ponelo en el nombre y comentalo.
- **Fechas.** `slots.fecha` y `hora_*` están en hora de Costa Rica. En SQL usá `(fecha + hora) at time zone 'America/Costa_Rica'` y en TS `lib/fecha.ts`. Nunca `current_date` (es UTC).
- **Tipos.** `lib/types/database.ts` está escrito a mano. Actualizalo en el mismo commit que la migración. Sin embeds de PostgREST: se hacen consultas separadas y se unen en TS.

## Navegación y carga

- **Enlaces:** `import Link from "@/components/shared/Enlace"`, nunca `next/link` (ESLint lo frena). Así cada paso entre pantallas anima con la dirección correcta (`lib/transiciones.ts`). Un `router.push` pasa `transitionTypes` a mano.
- **loading.tsx va al lado de su page.tsx, y si la carpeta tiene subrutas, los dos van en un grupo de rutas** (`clientes/(lista)/page.tsx` + `loading.tsx`). Un loading.tsx en una carpeta con subrutas también se muestra al entrar a cada subruta y corta el prefetch ahí: el detalle de un cliente mostraba primero el esqueleto de la lista.
- **Una pestaña abierta antes de un despliegue llama a acciones que ya no existen.** Si un `catch` de una server action muestra "revisá tu conexión", antes mirá `unstable_isUnrecognizedActionError` y recargá: reintentar nunca funciona. Le pasó a "Cerrar sesión" (24 dic).
- Una barra fija nueva lleva `view-transition-name` propio y su regla en `app/globals.css`. Dos elementos con el mismo nombre en la misma pantalla cancelan la animación.

## Verificar antes de decir "listo"

- `npx tsc --noEmit`, `npx eslint .` y `npx vitest run`. Si falta el tipo `LayoutProps`, corré antes `npx next typegen`.
- Tests de base de datos: con Docker y Supabase CLI, `npm run test:db`. Sin Docker, `scripts/db-local/test.sh` corre las migraciones y los tests pgTAP sobre un Postgres local con un stub de `auth`/`storage` (requisitos en el encabezado del script).
- `tests/integration/` necesita `SUPABASE_DB_URL` apuntando a una base **local** ya migrada. Los E2E (`npm run test:e2e`) necesitan el Supabase local completo (TESTING.md).
- **Que el código pase los tests no significa que la función ande.** Antes de dar algo por terminado, cada función se usa de punta a punta en el ambiente de staging (`scripts/staging/README.md`) con las cuentas de prueba, y se marca en el plan de pruebas de la feature solo con evidencia observada. Lo que no se pudo probar así se reporta como "no probado funcionalmente", con el motivo.
- **Antes de pedirle una revisión al humano, recorré el sitio completo como usuario** con el skill `qa-exploratoria` (`.claude/skills/qa-exploratoria/`): agent-browser con su método `dogfood` y webapp-testing, como visitante, jugador y dueño, en teléfono y escritorio, contra staging o, si no se llega, contra el ambiente local con el seed de staging. Arreglá lo que encuentres y recién después pedí la revisión, diciendo qué se recorrió y qué quedó sin probar. Regla de Julián (20 dic): "No quiero que vuelvas a solicitarme una revisión sin antes tu haber probado el sitio completamente."
- Staging es el *lower environment* donde el humano revisa antes de producción. Lo nuevo llega primero ahí. A producción, solo lo que se probó en staging y él aprobó.

## Convenciones

- El dominio va en español (`Reserva`, `Slot`, `Comprobante`, `Cancha`) y el código genérico puede ir en inglés. Los textos de la UI van en español con voseo ("Reservá", "Elegí"), sin prometer tiempos que la app no controla.
- La lógica pura va en `lib/` con test unitario. Las páginas y las actions solo orquestan.
- Las server actions devuelven `{ error }` para errores esperados y lanzan solo cuando la UI muestra un toast.
- Los avisos a usuarios pasan por `lib/notificaciones.ts` dentro de `despuesDeResponder()`, para que un canal caído no rompa la acción.
- Cada decisión que no está en SPEC.md lleva una entrada en `DECISIONS.md` (las más nuevas arriba) con qué se decidió, por qué y qué quedó pendiente.

## Mejorar estas instrucciones

Al cerrar cada feature grande, releé este archivo contra lo que pasó. Si algo te hizo perder tiempo o casi rompe producción, agregá la regla en la sección que corresponda, con el caso concreto. Si una regla ya no aplica, borrala. Mantené el archivo corto: lo que es historia va a DECISIONS.md, y acá solo queda lo que cambia cómo se trabaja.
