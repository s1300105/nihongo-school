#!/usr/bin/env bash
# Loads the syllabus and the place content as they are in content/syllabus now into the demo database (setup.sh puts in an
# older copy of N5 only). Run after setup.sh, with the ranks to load (both unless given):
#   tools/demo/load-syllabus.sh [n5] [n4]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
HOST="${DEMO_PG_DIR:-$ROOT/.tmp/demo-pg}" PORT="${DEMO_PG_PORT:-54330}"
RUN=()
[[ "$(id -u)" == "0" ]] && RUN=(runuser -u postgres --)
for rank in "${@:-n5 n4}"; do for r in $rank; do
  {
    python3 -I "$ROOT/tools/syllabus/syllabus_sql.py" --rank "$r"
    (cd "$ROOT/apps/web" && pnpm exec tsx scripts/syllabus-content.ts --rank "$r" --sql)
  } | "${RUN[@]}" psql -X -q -v ON_ERROR_STOP=1 -h "$HOST" -p "$PORT" -U postgres -d postgres >/dev/null
  echo "loaded $r"
done; done
