#!/bin/sh
# First installation only. Regular updates use update.sh.
set -eu
cd "$(dirname "$0")/../.."
[ "$#" -eq 0 ] || { echo 'Usage: sh deploy/scripts/deploy.sh' >&2; exit 1; }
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
if docker volume inspect slipbook_mysql-data >/dev/null 2>&1 || [ -e deploy/.mysql.env ]; then
  echo 'Existing storage or legacy deployment found. Check data before installing.' >&2
  exit 1
fi
sh deploy/scripts/init-env.sh
sh deploy/scripts/compose.sh config -q
sh deploy/scripts/compose.sh build app
sh deploy/scripts/compose.sh up -d --no-build --wait db app
curl -fsS http://127.0.0.1:8087/api/health
printf '\nSlipBook is ready locally. Configure Nginx and TLS before signing in.\n'
