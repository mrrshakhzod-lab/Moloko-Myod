#!/usr/bin/env bash
# Netlify'ga joylash. Foydalanish: scripts/netlify.sh <sayt-id> [--prod]
# --prod bo'lmasa, sinov manziliga (https://sinov--<sayt>.netlify.app) tushadi va bepul limitdan yemaydi.
set -euo pipefail
cd "$(dirname "$0")/.."
SITE=${1:?sayt ID kerak}; shift
NETLIFY=${NETLIFY:-npx --yes netlify-cli}
export NETLIFY_AUTH_TOKEN=${NETLIFY_AUTH_TOKEN:-proxy-injected} NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1
WHERE=(--alias sinov); [ "${1:-}" = --prod ] && WHERE=(--prod)
$NETLIFY link --id "$SITE" >/dev/null
$NETLIFY build --offline
# --dir shart: aks holda .next papkasining server fayllari ham ochiq saytga chiqib ketadi.
$NETLIFY deploy --no-build --dir .netlify/static "${WHERE[@]}"
