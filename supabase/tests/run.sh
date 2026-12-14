#!/usr/bin/env bash
# Roda as migrações e os testes de isolamento num Postgres local descartável.
# Uso: PGHOST=/tmp PGPORT=5433 PGUSER=postgres ./supabase/tests/run.sh
set -euo pipefail
DB=escritorio_test_$$
cd "$(dirname "$0")/../.."
createdb "$DB"
trap 'dropdb --if-exists "$DB"' EXIT
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/_supabase_shim.sql
for f in supabase/migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"; done
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/isolation.sql
