#!/usr/bin/env bash
# Applies all migrations to a throwaway local Postgres and runs the pgTAP tests.
# Needs PostgreSQL 16 server binaries and pgTAP (no Docker).
#   scripts/db-test.sh            run every test in supabase/tests/*.test.sql
#   scripts/db-test.sh --keep     leave the server running afterwards
#   scripts/db-test.sh --serve    only set up the database and leave it running (for worker tests);
#                                 prints the DATABASE_URL to use
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"
WORK="${DB_TEST_DIR:-$ROOT/.tmp/pg}"
PORT="${DB_TEST_PORT:-54329}"
KEEP=0
SERVE=0
[[ "${1:-}" == "--keep" ]] && KEEP=1
[[ "${1:-}" == "--serve" ]] && KEEP=1 && SERVE=1

RUN=()
if [[ "$(id -u)" == "0" ]]; then
  # initdb refuses to run as root.
  RUN=(runuser -u postgres --)
fi

stop() {
  if [[ $KEEP == 0 && -f "$WORK/data/postmaster.pid" ]]; then
    "${RUN[@]}" "$PGBIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true
  fi
}
trap stop EXIT

if [[ -f "$WORK/data/postmaster.pid" ]]; then
  "${RUN[@]}" "$PGBIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true
fi
rm -rf "$WORK"
mkdir -p "$WORK"
[[ ${#RUN[@]} -gt 0 ]] && chown -R postgres "$WORK"

"${RUN[@]}" "$PGBIN/initdb" -D "$WORK/data" -U postgres -A trust --no-sync -E UTF8 --locale=C.UTF-8 >/dev/null
"${RUN[@]}" "$PGBIN/pg_ctl" -D "$WORK/data" -l "$WORK/log" -w \
  -o "-p $PORT -k $WORK -c listen_addresses='' -c fsync=off" start >/dev/null

export PGHOST="$WORK" PGPORT="$PORT" PGUSER=postgres PGDATABASE=postgres
PSQL=(psql -X -q -v ON_ERROR_STOP=1)

# Newer Supabase projects do not grant the API roles anything on new tables by default, so neither
# does the bootstrap: migrations must grant what the app needs (see migration 015). Set
# DB_TEST_DEFAULT_GRANTS=1 to emulate the old default instead.
if [[ "${DB_TEST_DEFAULT_GRANTS:-0}" == "1" ]]; then
  "${PSQL[@]}" -f "$ROOT/supabase/tests/bootstrap.sql"
else
  grep -v "^alter default privileges in schema public grant all on tables" "$ROOT/supabase/tests/bootstrap.sql" | "${PSQL[@]}"
fi
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "migrate $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done
"${PSQL[@]}" -c "create extension if not exists pgtap"
"${PSQL[@]}" -f "$ROOT/supabase/tests/helpers.sql"

if [[ $SERVE == 1 ]]; then
  echo "TEST_DATABASE_URL=postgresql://postgres@/postgres?host=$WORK&port=$PORT"
  exit 0
fi

shopt -s nullglob
tests=("$ROOT"/supabase/tests/*.test.sql)
if [[ ${#tests[@]} -eq 0 ]]; then
  echo "no tests found"; exit 1
fi
pg_prove --host "$WORK" --port "$PORT" --username postgres --dbname postgres "${tests[@]}"
if [[ $KEEP == 1 ]]; then
  echo "server left running: PGHOST=$WORK PGPORT=$PORT psql -U postgres"
fi
