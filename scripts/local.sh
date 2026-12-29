#!/usr/bin/env bash
# Ilovani deploy qilmasdan, vaqtinchalik baza va soxta Telegram bilan ishga tushiradi.
# Foydalanish: npm run local   (keyin http://localhost:3000). Boshqa restoran: BRAND=demood npm run local
set -euo pipefail
cd "$(dirname "$0")/.."
export BRAND=${BRAND:-moloko}
PG_BIN=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1)}
DATA=$PWD/.local/pg
RUN=(env)
if [ "$(id -u)" = 0 ]; then RUN=(runuser -u postgres --); DATA=/var/lib/postgresql/moloko-local; fi
export PGHOST=127.0.0.1
if ! "${RUN[@]}" "$PG_BIN/pg_ctl" -D "$DATA" status >/dev/null 2>&1; then
  "${RUN[@]}" test -d "$DATA" || "${RUN[@]}" "$PG_BIN/initdb" -D "$DATA" -U postgres -A trust >/dev/null
  "${RUN[@]}" "$PG_BIN/pg_ctl" -D "$DATA" -o "-p 5433 -k /tmp -c listen_addresses=127.0.0.1" -l /tmp/moloko-pg.log -w start >/dev/null
fi
if [ -n "${FRESH_DB:-}" ]; then "$PG_BIN/dropdb" -U postgres -p 5433 --if-exists "$BRAND"; fi
"$PG_BIN/psql" -U postgres -p 5433 -tc "SELECT 1 FROM pg_database WHERE datname='$BRAND'" | grep -q 1 ||
  "$PG_BIN/createdb" -U postgres -p 5433 "$BRAND"
export DATABASE_URL=postgres://postgres@127.0.0.1:5433/$BRAND
export BOT_TOKEN=${BOT_TOKEN-100:LOCAL_TEST_TOKEN_000000} SETUP_SECRET=local-secret APP_URL=https://local.test TELEGRAM_API=http://127.0.0.1:4010
node scripts/brand.mjs
node scripts/mock-telegram.mjs &
MOCK=$!
node node_modules/next/dist/bin/next "${1:-dev}" -p "${PORT:-3000}" &
APP=$!
trap 'kill $MOCK $APP 2>/dev/null || true' EXIT
trap 'exit 0' INT TERM
wait $APP
