---
name: qa-exploratoria
description: Recorrido de QA exploratorio de Dale Cancha como usuario final (visitante, jugador y dueño, en teléfono y en escritorio) con agent-browser (skill dogfood) y webapp-testing. Usalo SIEMPRE antes de pedirle al humano que revise algo, al terminar una feature o un arreglo visible, y cuando pidan "probá el sitio", "QA", "dogfood", "revisá la UX" o "buscá bugs".
allowed-tools: Bash(agent-browser:*), Bash(node scripts/qa/*), Bash(bash scripts/qa/*), Bash(python3 .claude/skills/webapp-testing/scripts/with_server.py:*)
---

# QA exploratoria de Dale Cancha

Regla del humano (20 dic): **nunca se le pide una revisión sin antes haber probado el sitio completo como usuario**. Este skill es ese paso. Su ejemplo de lo que espera que notes: transiciones bruscas entre pantallas, textos con caracteres raros o HTML (`<script>`, emojis, tildes, nombres largos) que se rompen o se ejecutan, y enlaces que prometen algo que no existe (un "Ver política de cancelación" sin política definida).

## Herramientas

- **agent-browser** (dependencia de desarrollo, `node_modules/.bin/agent-browser`). Antes del primer uso, leé su guía y la del recorrido exploratorio, que salen de la versión instalada:
  ```bash
  export PATH="$PWD/node_modules/.bin:$PATH"
  agent-browser install            # una vez: descarga Chrome for Testing (en Linux: --with-deps)
  agent-browser skills get core
  agent-browser skills get dogfood # el método: explorar, documentar cada hallazgo con evidencia, reporte
  ```
  Para un preview protegido de Vercel: `agent-browser skills get vercel`.
- **webapp-testing** (`.claude/skills/webapp-testing/`): scripts de Playwright en Python contra la app local, con `scripts/with_server.py` para levantar el servidor. Sirve para chequeos repetibles (desbordes, errores de consola, 404) que no dependen del criterio del agente. Requiere `pip install playwright && python3 -m playwright install chromium`.
- **Humo automático:** `bash scripts/qa/humo.sh` (agent-browser) y `scripts/qa/humo_playwright.py` (webapp-testing) recorren todas las rutas en 390×844 y 1440×900 como visitante, jugadora y dueño. Corre también en CI (`.github/workflows/qa-exploratoria.yml`). El humo no reemplaza el recorrido exploratorio: solo encuentra lo que se ve sin criterio (errores, desbordes, rutas caídas).

## Dónde probar

1. **Staging** (preferido para la revisión del humano): el preview de `feat/fase-1-2-autonomo` contra `fut5-staging` (ver `scripts/staging/README.md`). El preview tiene Deployment Protection: entrá con el enlace temporal de Vercel o con `agent-browser skills get vercel`. En un entorno de Claude Code en la nube hace falta que la red permita `*.vercel.app`, `*.supabase.co`, `googlechromelabs.github.io` y `storage.googleapis.com`; si no, usá el ambiente local.
2. **Local:** `npx supabase start`, después `psql ... -f scripts/staging/seed.sql` (mismas cuentas que staging), `next build && next start`.
3. **Producción: nunca.**

## Entrar con una cuenta de prueba

Cuentas del seed: `dueno@staging.test` (dueño, 2 canchas), `ana@staging.test` (jugadora con equipo y amigos), `beto@staging.test`, `caro@staging.test`.

- **Local:** sin contraseñas. `node scripts/qa/sesion.mjs ana@staging.test /tmp/ana.json` canjea un acceso de un solo uso y guarda el estado; después `agent-browser --session ana --state /tmp/ana.json open http://localhost:3000/futbolero`.
- **Staging:** el agente no escribe contraseñas. Si el humano no dejó una sesión abierta (por ejemplo, un archivo de estado guardado con `agent-browser state save`), probá sin sesión lo que se pueda y reportá el resto como "no probado funcionalmente", con el motivo.

## El recorrido

Seguí el método de `dogfood` (explorar y documentar en la misma pasada, evidencia por hallazgo, reporte en `dogfood-output/`, que no se sube al repo). Cubrí, como mínimo, en **390×844 (o `set device "iPhone 14"`) y en 1440×900**:

- **Visitante:** inicio, login (errores y que el correo se mantenga), registro (solo validaciones; no se crean cuentas con contraseña), recuperar, legales, rutas protegidas, 404, `/pago/<token inválido>`.
- **Jugadora (Ana):** buscar canchas, ver una cancha, reservar un horario hasta subir el comprobante (`dale-cancha-pruebas/comprobante.png` en la carpeta del proyecto, si existe, o cualquier imagen chica), mis reservas, cancelar, equipos, amigos, perfil, avisos, pago grupal.
- **Dueño:** panel, validar o rechazar un comprobante, reservas (nueva manual), horarios, canchas (crear y editar con datos límite), clientes, reseñas, insights y exportación, perfil, avisos.
- **En cada pantalla:** `errors` y `console` del navegador; textos raros en cada campo libre (`<script>alert(1)</script>`, `Ñandú 🏟️ "comillas"`, 200 caracteres); doble clic en botones que envían; volver y recargar; estados vacíos y de carga; animaciones y transiciones (grabá un video corto si algo salta); que cada enlace lleve a algo real.

## Alineación y consistencia visual

Julián las nota primero (21 dic: la cabecera "En revisión" era más ancha que las tarjetas de abajo y la barra de pasos no llegaba al borde). Para encontrarlas antes que él:

- **web-design-reviewer** (`.claude/skills/web-design-reviewer/`, de github/awesome-copilot, MIT): el método de inspección visual, arreglo en el código y nueva revisión hasta que no quede nada.
- **frontend-design** (`.claude/skills/frontend-design/`, de anthropics/skills, Apache 2.0): criterio de diseño al proponer mejoras. Respetá el sistema que ya existe (`app/globals.css`, `design_handoff_dale_cancha/`): las mejoras siguen ese lenguaje, no lo reemplazan.
- En cada pantalla, en 375–390 px y en 1440 px: los bordes izquierdo y derecho de las tarjetas de una misma columna coinciden; una cabecera de borde a borde en el teléfono pasa a tarjeta con los mismos márgenes en escritorio; los indicadores de pasos y las barras llegan a los dos bordes y sus líneas quedan centradas con los círculos; nada pegado al borde superior ni a la barra fija de abajo; el contenido de una barra fija se alinea con la columna de contenido.
- Compará con la misma pantalla del otro rol y del otro tamaño: misma separación entre tarjetas, mismos radios, mismos tamaños de título.

Reglas: no leas el código mientras recorrés (el hallazgo sale de lo que se ve); no toques producción; los datos que crees en staging, borralos al terminar o dejalos anotados.

## Cerrar

1. Arreglá en la rama lo que encontraste (con test) y repetí el bloque afectado, o anotá por qué no.
2. Recién entonces pedí la revisión, con un resumen corto: qué se recorrió (roles × tamaños), qué se encontró y arregló, y qué quedó sin probar y por qué.
