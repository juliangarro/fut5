#!/usr/bin/env bash
# Humo de QA con agent-browser: recorre las rutas de Dale Cancha como
# visitante, jugadora (Ana) y dueño, en teléfono (390x844) y escritorio
# (1440x900). En cada pantalla guarda una captura y anota errores de la
# página, errores de consola, desborde horizontal y redirecciones a /login.
#
# No reemplaza el recorrido exploratorio (skill qa-exploratoria): encuentra
# solo lo que se ve sin criterio.
#
# Uso: bash scripts/qa/humo.sh [url-de-la-app] [carpeta-de-salida]
# - Local: app y Supabase locales con el seed de staging cargado.
# - Staging: la URL del preview, más QA_VERCEL_SHARE (enlace temporal de
#   Vercel para pasar la protección), QA_TOKEN_ANA y QA_TOKEN_DUENO (hashes de
#   scripts/qa/acceso-un-uso.sql). Ver scripts/qa/sesion.mjs.
set -u
cd "$(dirname "$0")/../.."
export PATH="$PWD/node_modules/.bin:$PATH"

APP="${1:-http://localhost:3000}"
OUT="${2:-qa-output/humo}"
mkdir -p "$OUT/capturas"
REPORTE="$OUT/reporte.md"
HALLAZGOS=0

CANCHA=5ea90000-0000-4000-8000-0000000000c1
RESERVA_ANA=5ea90000-0000-4000-8000-0000000000d1
EQUIPO=5ea90000-0000-4000-8000-0000000000e1
BETO=5ea90000-0000-4000-8000-000000000003

VISITANTE=(/ /login /register /recuperar /legal/terminos /legal/privacidad
  /pago/token-invalido /futbolero/unirse/token-invalido /ruta-que-no-existe)
JUGADORA=(/futbolero /futbolero/canchas "/futbolero/canchas/$CANCHA" /futbolero/reservas
  "/futbolero/reservas/$RESERVA_ANA" /futbolero/equipos "/futbolero/equipos/$EQUIPO"
  /futbolero/amigos "/futbolero/amigos?q=Be" "/futbolero/jugadores/$BETO" /futbolero/perfil /futbolero/avisos)
DUENO=(/admin /admin/validaciones /admin/reservas /admin/reservas/nueva /admin/horarios
  /admin/canchas /admin/canchas/nueva "/admin/canchas/$CANCHA/info" "/admin/canchas/$CANCHA/validacion"
  "/admin/canchas/$CANCHA/slots/nueva" /admin/clientes /admin/resenas /admin/insights
  /admin/perfil /admin/avisos /admin/mas)

hallazgo() { # $1 rol, $2 tamaño, $3 ruta, $4 qué pasó
  HALLAZGOS=$((HALLAZGOS + 1))
  echo "- **$1 · $2 · \`$3\`:** $4" >> "$REPORTE"
  if [ -n "${GITHUB_ACTIONS:-}" ]; then echo "::warning title=QA humo ($1 $2)::$3 — $4"; fi
}

recorrer() { # $1 rol, $2 archivo de estado o "", rutas...
  local rol="$1" estado="$2"; shift 2
  local rutas=("$@")
  for tam in "390 844 telefono" "1440 900 escritorio"; do
    set -- $tam
    local ancho=$1 alto=$2 nombre=$3 sesion="humo-$rol-$3"
    local flags=(--session "$sesion")
    [ -n "$estado" ] && flags+=(--state "$estado")
    agent-browser "${flags[@]}" open "about:blank" >/dev/null
    if [ -n "${QA_VERCEL_SHARE:-}" ]; then
      agent-browser --session "$sesion" open "$QA_VERCEL_SHARE" >/dev/null 2>&1
    fi
    agent-browser --session "$sesion" set viewport "$ancho" "$alto" >/dev/null
    for ruta in "${rutas[@]}"; do
      local archivo
      archivo="$OUT/capturas/$rol-$nombre-$(echo "$ruta" | tr '/?=' '__-' | sed 's/^_//;s/^$/inicio/').png"
      agent-browser --session "$sesion" errors --clear >/dev/null 2>&1
      agent-browser --session "$sesion" console --clear >/dev/null 2>&1
      if ! agent-browser --session "$sesion" open "$APP$ruta" >/dev/null 2>"$OUT/ultimo-error.txt"; then
        hallazgo "$rol" "$nombre" "$ruta" "no abrió: $(head -c 200 "$OUT/ultimo-error.txt")"
        continue
      fi
      agent-browser --session "$sesion" wait --load networkidle >/dev/null 2>&1
      agent-browser --session "$sesion" screenshot --full "$archivo" >/dev/null 2>&1
      local url desborde errores consola
      url=$(agent-browser --session "$sesion" get url 2>/dev/null)
      if [ -n "$estado" ] && [[ "$url" == *"/login"* ]]; then
        hallazgo "$rol" "$nombre" "$ruta" "mandó a login con sesión abierta"
      fi
      desborde=$(agent-browser --session "$sesion" eval "document.documentElement.scrollWidth - window.innerWidth" 2>/dev/null)
      if [[ "$desborde" =~ ^[0-9]+$ ]] && [ "$desborde" -gt 1 ]; then
        hallazgo "$rol" "$nombre" "$ruta" "desborde horizontal de ${desborde}px"
      fi
      errores=$(agent-browser --session "$sesion" errors 2>/dev/null | grep -v '^\s*$' | head -5)
      if [ -n "$errores" ]; then
        hallazgo "$rol" "$nombre" "$ruta" "error de la página: $(echo "$errores" | tr '\n' ' ' | head -c 300)"
      fi
      consola=$(agent-browser --session "$sesion" console 2>/dev/null | grep -iE '\[error\]|error' | grep -v '^\s*$' | head -5)
      if [ -n "$consola" ]; then
        hallazgo "$rol" "$nombre" "$ruta" "error de consola: $(echo "$consola" | tr '\n' ' ' | head -c 300)"
      fi
    done
    agent-browser --session "$sesion" close >/dev/null 2>&1
  done
}

{
  echo "# Humo de QA (agent-browser)"
  echo
  echo "App: $APP · $(date -u '+%Y-%m-%d %H:%M UTC') · agent-browser $(agent-browser --version | awk '{print $2}')"
  echo
  echo "## Hallazgos"
  echo
} > "$REPORTE"

node scripts/qa/sesion.mjs ana@staging.test "$OUT/estado-ana.json" "$APP" ${QA_TOKEN_ANA:-} || exit 1
node scripts/qa/sesion.mjs dueno@staging.test "$OUT/estado-dueno.json" "$APP" ${QA_TOKEN_DUENO:-} || exit 1

recorrer visitante "" "${VISITANTE[@]}"
recorrer jugadora "$OUT/estado-ana.json" "${JUGADORA[@]}"
recorrer dueno "$OUT/estado-dueno.json" "${DUENO[@]}"

# QA_CONSERVAR_ESTADO=1 deja las sesiones para que webapp-testing las reuse
# (en staging cada acceso sirve una sola vez).
[ "${QA_CONSERVAR_ESTADO:-}" = 1 ] || rm -f "$OUT"/estado-*.json
rm -f "$OUT/ultimo-error.txt"
TOTAL=$(( (${#VISITANTE[@]} + ${#JUGADORA[@]} + ${#DUENO[@]}) * 2 ))
[ "$HALLAZGOS" -eq 0 ] && echo "Sin hallazgos." >> "$REPORTE"
printf '\n%s pantallas recorridas, %s hallazgos. Capturas en %s/capturas.\n' "$TOTAL" "$HALLAZGOS" "$OUT" >> "$REPORTE"
cat "$REPORTE"
