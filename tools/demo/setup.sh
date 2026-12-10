#!/usr/bin/env bash
# Builds the local demo: a Postgres with every migration and the demo data (.tmp/demo-pg, port 54330),
# the gateway's packages, and tools/demo/web.env for the web app. Everything here is fake and local:
# demo-only keys, no real users, no network services.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
export DB_TEST_DIR="${DEMO_PG_DIR:-$ROOT/.tmp/demo-pg}" DB_TEST_PORT="${DEMO_PG_PORT:-54330}"

"$ROOT/scripts/db-test.sh" --serve >/dev/null
RUN=()
[[ "$(id -u)" == "0" ]] && RUN=(runuser -u postgres --)
# The migrations seed some rows (material types, units, ...); data.sql holds them all, so start empty.
{
  echo "do \$\$ begin execute (select 'truncate ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ' cascade'"
  echo "  from pg_tables where schemaname in ('public', 'auth')); end \$\$;"
  cat "$HERE/data.sql"
  # The game history (streaks, this week's league), fresh relative to today.
  cat "$HERE/game.sql"
} | "${RUN[@]}" psql -X -q -v ON_ERROR_STOP=1 --single-transaction -h "$DB_TEST_DIR" -p "$DB_TEST_PORT" -U postgres -d postgres >/dev/null

(cd "$HERE/gateway" && npm ci --silent --no-audit --no-fund)

eval "$(node "$HERE/keys.mjs" env)"
cat > "$HERE/web.env" <<ENV
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=$ANON
SUPABASE_SERVICE_ROLE_KEY=$SERVICE
ANTHROPIC_API_KEY=demo-key
ANTHROPIC_BASE_URL=http://localhost:54321/claude
ANTHROPIC_MODEL=demo-model
NEXT_TELEMETRY_DISABLED=1
ENV
echo "demo database: PGHOST=$DB_TEST_DIR PGPORT=$DB_TEST_PORT; web env: $HERE/web.env"
