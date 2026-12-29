#!/usr/bin/env bash
# Tabriknoma saytini Netlify'ga joylash: tabrik/scripts/deploy.sh <sayt-id> [--prod]
# Repozitoriy ildizidagi netlify.toml (kafe ilovasi) aralashmasligi uchun vaqtinchalik papkadan joylanadi.
set -euo pipefail
cd "$(dirname "$0")/.."
SITE=${1:?sayt ID kerak}; shift
NETLIFY=${NETLIFY:-npx --yes netlify-cli}
export NETLIFY_AUTH_TOKEN=${NETLIFY_AUTH_TOKEN:-proxy-injected} NODE_USE_ENV_PROXY=1 NODE_NO_WARNINGS=1
WHERE=(--alias sinov); [ "${1:-}" = --prod ] && WHERE=(--prod)
DIR=$(mktemp -d); trap 'rm -rf "$DIR"' EXIT
cp -r netlify netlify.toml package.json package-lock.json public src "$DIR"
cd "$DIR"
npm ci --omit=dev --silent
$NETLIFY link --id "$SITE" >/dev/null
$NETLIFY deploy --no-build --dir public --functions netlify/functions "${WHERE[@]}"
