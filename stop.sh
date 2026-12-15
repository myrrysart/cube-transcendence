#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE=(docker compose --env-file "$ROOT/.env" -f "$ROOT/setup/compose.yaml")

cd "$ROOT"
echo 'Stopping Cube.Arena services...'
"${COMPOSE[@]}" down
echo 'Cube.Arena stopped. Database data is preserved.'
