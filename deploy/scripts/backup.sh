#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
umask 077
mkdir -p backups
base=backups/slipbook-$(date -u +%Y%m%dT%H%M%SZ)-$$
trap 'rm -f "$base.tmp" "$base.gz.tmp"' EXIT
sh deploy/scripts/compose.sh exec -T db sh -ec 'export MYSQL_PWD="$MYSQL_PASSWORD"; exec mysqldump -h127.0.0.1 -uslipbook --single-transaction --no-tablespaces --set-gtid-purged=OFF --hex-blob slipbook' > "$base.tmp"
test -s "$base.tmp"
gzip -c "$base.tmp" > "$base.gz.tmp"
mv "$base.gz.tmp" "$base.sql.gz"
echo "Saved $base.sql.gz"
