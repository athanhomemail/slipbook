#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
umask 077
if [ -e deploy/.env ]; then echo "Keeping deploy/.env"; exit 0; fi
db=$(openssl rand -hex 24)
owner=$(openssl rand -hex 10)
set -C
printf 'DB_PASSWORD=%s\nOWNER_PASSWORD=%s\n' "$db" "$owner" >deploy/.env
echo "Owner password saved in deploy/.env"
