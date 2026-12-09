#!/usr/bin/env bash
# Starts the demo gateway (a stand-in for Supabase and the Claude API) on port 54321.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
cd "$HERE/gateway"
JWT_SECRET=demo-secret-demo-secret-demo-secret-0123456789 STORAGE_DIR="$HERE/storage" \
  PGHOST="$ROOT/.tmp/demo-pg" PGPORT=54330 exec node gateway.mjs
