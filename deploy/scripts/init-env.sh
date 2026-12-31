#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
umask 077
if [ -e deploy/.env ]; then echo "Keeping deploy/.env"; exit 0; fi
db=$(openssl rand -hex 24)
owner=$(openssl rand -hex 10)
root_password=$(openssl rand -hex 32)
set -C
printf 'DB_PASSWORD=%s\nOWNER_PASSWORD=%s\nMYSQL_ROOT_PASSWORD=%s\n' "$db" "$owner" "$root_password" >deploy/.env
echo "Owner password saved in deploy/.env"
