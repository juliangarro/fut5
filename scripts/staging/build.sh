#!/bin/bash
# Arma scripts/staging/schema.sql: todas las migraciones en orden, en un
# solo archivo para pegar en el SQL Editor de un proyecto de Supabase NUEVO
# (staging). No usar contra producción: producción ya tiene aplicadas las
# migraciones 1-11 y lleva solo las nuevas, una por una.
set -euo pipefail
cd "$(dirname "$0")/../.."
salida=scripts/staging/schema.sql
{
  echo "-- GENERADO por scripts/staging/build.sh — no editar a mano."
  echo "-- Esquema completo de Dale Cancha para un proyecto de Supabase NUEVO (staging)."
  echo "-- Migraciones incluidas: $(ls supabase/migrations | head -1) … $(ls supabase/migrations | tail -1)"
  for f in supabase/migrations/*.sql; do
    echo
    echo "-- ===================================================================="
    echo "-- $(basename "$f")"
    echo "-- ===================================================================="
    cat "$f"
  done
} > "$salida"
echo "$salida: $(wc -l < "$salida") líneas"
