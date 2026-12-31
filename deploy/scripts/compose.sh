#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
unset DB_PASSWORD OWNER_PASSWORD MYSQL_ROOT_PASSWORD
exec docker compose -p slipbook --env-file deploy/.env -f deploy/compose.yml "$@"
