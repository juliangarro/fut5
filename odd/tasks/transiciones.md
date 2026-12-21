# transiciones · Pasos entre pantallas rápidos y suaves

L1 (21 dic, Julián): "las transiciones entre pantallas se sienten un poco bruscas, que opciones hay para mejorarlas?"
L2 (21 dic, Julián): "explora la combinacion de las tres mejores opciones, explora otras que se puedan ver bien en el camino. El objetivo es proveer una experiencia rapida y gentil al usuario final. No te devuelvas con trabajos a medio palo. Completa el primer entregable y luego me ense;as"

Las tres opciones propuestas: (1) View Transitions de React/Next, (2) Motion, (3) quitar la sensación de salto (esqueletos de carga, prefetch, encabezado fijo).

## Specs
- **S1** "experiencia rapida": todo toque que cambia de pantalla responde en el acto (destino o su esqueleto), sin quedarse congelado esperando al servidor.
- **S2** "gentil": el cambio de pantalla se anima corto (≤ 300 ms) y con sentido (entrar, volver, cambiar de pestaña); las barras fijas no se mueven; respeta `prefers-reduced-motion`.
- **S3** "sin saltos": el esqueleto tiene la forma y el lugar del contenido real; lo que se sabe sin datos (título, volver) se dibuja de verdad.
- **S4** "combinacion de las tres mejores opciones": (1) y (3) se implementan; (2) solo si se gana su peso.
- **S5** "otras que se puedan ver bien": respuesta al toque (pestaña marcada al instante, tarjetas que se hunden, spinner tardío en "Continuar"), hoja de pago precargada.

## Medición
`npm run test:transiciones` (e2e-transiciones/, workflow `Transiciones`): teléfono 390×844, build de producción, Supabase local y 400 ms sumados a cada respuesta del servidor. Mide respuesta al toque, tiempo a contenido, desplazamientos de diseño (CLS) y si corrió una View Transition. Graba un video por recorrido.

Base (rama `claude/transiciones-medicion-base`, antes de los cambios): en el dueño, 6 de 7 pasos quedaban congelados ~450–510 ms antes de cambiar la pantalla (Horarios, Más, Clientes, Reservas, Panel). En el jugador la respuesta ya era rápida por los 3 loading.tsx existentes, pero ningún paso animaba y el detalle de cancha mostraba primero el esqueleto de la lista.

## Tasks
| ID | S | Ruta | Estado |
|---|---|---|---|
| T1 | S1–S3 | `e2e-transiciones/`, `playwright.transiciones.config.ts`, `.github/workflows/transiciones.yml` | hecho |
| T2 | S2 | `lib/transiciones.ts` (+ test), `components/shared/Enlace.tsx`, regla ESLint | hecho |
| T3 | S2 | `components/shared/TransicionPantalla.tsx`, layouts, `app/globals.css`, barras con `view-transition-name` | hecho |
| T4 | S1, S3 | `components/shared/Carga.tsx` y loading.tsx de cada pantalla; páginas con subrutas en grupos `(lista)`, `(panel)`, `(detalle)`, `(pago)` | hecho |
| T5 | S5 | `components/shared/EstadoEnlace.tsx`, `BarraInferior`, `CanchaCard`, `SlotPicker` (prefetch completo de la hoja de pago) | hecho |
| T6 | S4 | Motion: no se agrega (ver DECISIONS.md) | decidido |

## Log
- L3: con un loading.tsx en una carpeta que tiene subrutas, Next muestra ese esqueleto también al entrar a la subruta, y el prefetch se corta ahí. Por eso la página va en un grupo de rutas con su loading.tsx al lado (ver AGENTS.md).
