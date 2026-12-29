#!/usr/bin/env bash
# To'liq sinov: toza baza, yig'ilgan ilova, API va brauzer testlari. Avval: npx next build
set -euo pipefail
cd "$(dirname "$0")/.."
export BRAND=${BRAND:-moloko}
mkdir -p .local/shots
if curl -s -o /dev/null http://localhost:3000; then echo "3000-port band: avval ishlab turgan serverni toʻxtating"; exit 1; fi
FRESH_DB=1 BOT_TOKEN= scripts/local.sh start >.local/server.log 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true; wait $SERVER 2>/dev/null || true' EXIT
for _ in $(seq 40); do curl -sf -o /dev/null http://localhost:3000/api/bootstrap && break; sleep 0.5; done
export PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres PGDATABASE=$BRAND
if [ "$BRAND" = moloko ]; then
  node --test tests/e2e/api.test.mjs
  psql -q -c "TRUNCATE admin_attempts"
  node tests/e2e/ui.mjs
else
  node "tests/e2e/$BRAND.mjs"
fi
