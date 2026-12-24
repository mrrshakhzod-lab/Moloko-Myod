#!/usr/bin/env bash
# To'liq sinov: toza baza, yig'ilgan ilova, API va brauzer testlari. Avval: npx next build
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .local/shots
if curl -s -o /dev/null http://localhost:3000; then echo "3000-port band: avval ishlab turgan serverni toʻxtating"; exit 1; fi
BOT_TOKEN= scripts/local.sh start >.local/server.log 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true; wait $SERVER 2>/dev/null || true' EXIT
for _ in $(seq 40); do curl -sf -o /dev/null http://localhost:3000/api/bootstrap && break; sleep 0.5; done
export PGHOST=127.0.0.1 PGPORT=5433 PGUSER=postgres PGDATABASE=moloko
psql -q -c "TRUNCATE users CASCADE" -c "TRUNCATE secrets" -c "UPDATE promos SET used_count = 0"
node --test tests/e2e/api.test.mjs
INVITE=admin_$(psql -qAt -c "INSERT INTO admin_invites SELECT 'ui-test', id, now() + interval '1 hour' FROM users WHERE is_admin LIMIT 1 ON CONFLICT DO NOTHING RETURNING token")
INVITE=$INVITE node tests/e2e/ui.mjs
