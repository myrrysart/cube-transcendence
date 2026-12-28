#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$ROOT/.env"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing $ENV_FILE. Copy .env.example to .env and configure it first." >&2
  exit 1
fi

env_SITE_HOST=""
env_WEB_BIND_ADDRESS=""
env_WEB_PORT=""
env_APP_ORIGIN=""

while IFS= read -r line || [[ -n "$line" ]]; do
  line="${line%$'\r'}"
  [[ -z "$line" || "$line" == \#* ]] && continue
  [[ "$line" != *=* ]] && continue
  key="${line%%=*}"
  val="${line#*=}"
  key="${key#"${key%%[![:space:]]*}"}"
  key="${key%"${key##*[![:space:]]}"}"
  if [[ "$val" == \"*\" && ${#val} -ge 2 ]]; then
    val="${val:1:${#val}-2}"
  elif [[ "$val" == \'*\' && ${#val} -ge 2 ]]; then
    val="${val:1:${#val}-2}"
  fi
  case "$key" in
    SITE_HOST) env_SITE_HOST="$val" ;;
    WEB_BIND_ADDRESS) env_WEB_BIND_ADDRESS="$val" ;;
    WEB_PORT) env_WEB_PORT="$val" ;;
    APP_ORIGIN) env_APP_ORIGIN="$val" ;;
  esac
done < "$ENV_FILE"

SITE_HOST="${SITE_HOST:-${env_SITE_HOST:-localhost}}"
read -r SITE_HOST _ <<< "$SITE_HOST" || true
SITE_HOST="${SITE_HOST:-localhost}"

WEB_PORT="${WEB_PORT:-${env_WEB_PORT:-8443}}"
read -r WEB_PORT _ <<< "$WEB_PORT" || true
WEB_PORT="${WEB_PORT:-8443}"

WEB_BIND_ADDRESS="${WEB_BIND_ADDRESS:-${env_WEB_BIND_ADDRESS:-127.0.0.1}}"
read -r WEB_BIND_ADDRESS _ <<< "$WEB_BIND_ADDRESS" || true
WEB_BIND_ADDRESS="${WEB_BIND_ADDRESS:-127.0.0.1}"

APP_ORIGIN="${APP_ORIGIN:-${env_APP_ORIGIN:-https://localhost:${WEB_PORT}}}"
APP_ORIGIN="${APP_ORIGIN#"${APP_ORIGIN%%[![:space:]]*}"}"
APP_ORIGIN="${APP_ORIGIN%"${APP_ORIGIN##*[![:space:]]}"}"
APP_ORIGIN="${APP_ORIGIN:-https://localhost:${WEB_PORT}}"

if [[ "$SITE_HOST" != "localhost" && "$SITE_HOST" != "127.0.0.1" ]]; then
  if [[ "$WEB_BIND_ADDRESS" == "127.0.0.1" ]]; then
    WEB_BIND_ADDRESS="0.0.0.0"
  fi
  if [[ "$APP_ORIGIN" == "https://localhost:8443" || "$APP_ORIGIN" == "https://localhost:${WEB_PORT}" ]]; then
    APP_ORIGIN="https://${SITE_HOST}:${WEB_PORT}"
  fi
fi

export SITE_HOST WEB_BIND_ADDRESS WEB_PORT APP_ORIGIN

COMPOSE=(docker compose --env-file "$ENV_FILE" -f "$ROOT/setup/compose.yaml")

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
echo "Website: https://${SITE_HOST}:${WEB_PORT}"
echo
echo 'Services are running in the background.'
echo 'Stop them anytime with: ./stop.sh'
echo '======================================'
echo
"${COMPOSE[@]}" ps
