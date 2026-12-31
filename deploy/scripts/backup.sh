#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
. ./deploy/.env
umask 077
mkdir -p backups
base=backups/slipbook-$(date -u +%Y%m%dT%H%M%SZ)-$$
trap 'rm -f "$base.tmp" "$base.gz.tmp"' EXIT
docker exec -e MYSQL_PWD="$DB_PASSWORD" mysql-twiniiz mysqldump -h127.0.0.1 -uslipbook --single-transaction --no-tablespaces --set-gtid-purged=OFF --hex-blob slipbook > "$base.tmp"
gzip -c "$base.tmp" > "$base.gz.tmp"
mv "$base.gz.tmp" "$base.sql.gz"
echo "Saved $base.sql.gz"
