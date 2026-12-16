#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE=(docker compose --env-file "$ROOT/.env" -f "$ROOT/setup/compose.yaml")

cd "$ROOT"
echo
echo '======================================'
echo '          CUBE.ARENA STARTUP'
echo '======================================'
echo 'Building and starting services...'

"${COMPOSE[@]}" up --build --wait --wait-timeout 180 -d

echo
echo '======================================'
echo '        CUBE.ARENA IS READY'
echo '======================================'
echo 'Website: https://localhost:8443'
echo
echo 'Services are running in the background.'
echo 'Stop them anytime with: ./stop.sh'
echo '======================================'
echo
"${COMPOSE[@]}" ps
