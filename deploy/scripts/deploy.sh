#!/bin/sh
# First installation only. Regular updates use update.sh.
set -eu
cd "$(dirname "$0")/../.."
case "${1:-}" in ''|--create-mysql) ;; *) echo 'Usage: deploy.sh [--create-mysql]' >&2; exit 1;; esac
docker info >/dev/null
docker compose version >/dev/null
command -v curl >/dev/null
command -v ss >/dev/null || { echo 'Install iproute2 for ss on the VPS.' >&2; exit 1; }
ports=$(ss -H -ltn 'sport = :8087')
mapped=$(docker ps --filter publish=8087 -q)
project=$(docker ps -aq --filter label=com.docker.compose.project=slipbook)
if [ -n "$ports$mapped$project" ]; then
  echo 'Port 8087 or Compose project slipbook in use. For an installed site run update.sh.' >&2
  exit 1
fi
if [ "${1:-}" = --create-mysql ]; then
  sh deploy/scripts/create-mysql.sh
elif [ "$(docker inspect -f '{{.State.Running}}' mysql-twiniiz 2>/dev/null || true)" != true ]; then
  echo 'mysql-twiniiz is not running. Check docker ps -a. Use --create-mysql only if absent.' >&2
  exit 1
fi
sh deploy/scripts/init-env.sh
sh deploy/scripts/compose.sh config -q
sh deploy/scripts/compose.sh build app
sh deploy/scripts/init-db.sh
sh deploy/scripts/compose.sh up -d --no-build --wait app
curl -fsS http://127.0.0.1:8087/api/health
printf '\nSlipBook is ready locally. Configure Nginx and TLS before signing in.\n'
