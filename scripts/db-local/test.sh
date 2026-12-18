#!/bin/bash
# Tests pgTAP sin Docker: aplica todas las migraciones sobre una base nueva
# por cada archivo de supabase/tests y corre el archivo.
#
# Requiere un Postgres 16 local con PostGIS y pgTAP (en Ubuntu:
# postgresql-16-postgis-3 y postgresql-16-pgtap), corriendo y accesible
# como superusuario con PGHOST/PGPORT/PGUSER. Usa la base "dalecancha_test",
# que borra y recrea. Nunca apuntarlo a producción.
set -u
cd "$(dirname "$0")/../.."
DB=dalecancha_test
fallos=0

reset_db() {
  dropdb --if-exists "$DB" && createdb "$DB" || return 1
  psql -q -d "$DB" -c "alter database $DB set search_path = \"\$user\", public, extensions" >/dev/null
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f scripts/db-local/stub.sql >/dev/null 2>&1 || return 1
  for f in supabase/migrations/*.sql; do
    psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f" >/dev/null 2>/tmp/dalecancha-mig.err || { echo "FALLA migración $f"; cat /tmp/dalecancha-mig.err; return 1; }
  done
}

for t in supabase/tests/*.sql; do
  reset_db || exit 1
  salida=$(psql -X -d "$DB" -v ON_ERROR_STOP=1 -f "$t" 2>&1)
  if echo "$salida" | grep -qE "not ok|ERROR|Looks like"; then
    echo "FALLA $(basename "$t")"; echo "$salida" | grep -E "not ok|ERROR|#" | head -20; fallos=1
  else
    echo "ok    $(basename "$t") ($(echo "$salida" | grep -cE ' ?ok [0-9]+'))"
  fi
done
exit $fallos
