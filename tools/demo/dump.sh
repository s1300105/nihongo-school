#!/usr/bin/env bash
# Saves the demo database's rows back to data.sql (after changing the demo data).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
RUN=()
[[ "$(id -u)" == "0" ]] && RUN=(runuser -u postgres --)
"${RUN[@]}" pg_dump -h "$ROOT/.tmp/demo-pg" -p 54330 -U postgres -d postgres --data-only --schema=public --schema=auth \
  --no-owner --no-privileges --disable-triggers --exclude-table-data=public.login_links | sed '/^\\restrict\|^\\unrestrict/d' > "$HERE/data.sql"
