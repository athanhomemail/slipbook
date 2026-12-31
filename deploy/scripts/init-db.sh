#!/bin/sh
# Local development only. The VPS uses the db service in deploy/compose.yml.
set -eu
cd "$(dirname "$0")/../.."
. ./deploy/.env
case "$DB_PASSWORD" in ''|*[!a-f0-9]*) exit 1;; esac
[ "${#DB_PASSWORD}" -ge 32 ]
# Fail before any grant if this name already belongs to a different account.
existing=$(docker exec -i mysql-twiniiz sh -ec 'export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; exec mysql -uroot -Ns' <<'SQL'
SELECT (SELECT COUNT(*) FROM mysql.user WHERE User='slipbook') +
       (SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME='slipbook');
SQL
)
case "$existing" in
  0) ;;
  2) docker exec -e MYSQL_PWD="$DB_PASSWORD" mysql-twiniiz mysql -h127.0.0.1 -uslipbook slipbook -e 'SELECT 1' >/dev/null || {
    echo 'Existing slipbook credentials do not match. Stopping.' >&2
    exit 1
  };;
  *) echo 'Unexpected slipbook database or user already exists. Inspect before proceeding.' >&2; exit 1;;
esac
docker network inspect slipbook-database >/dev/null 2>&1 || docker network create slipbook-database
if ! docker inspect -f '{{range $name,$v := .NetworkSettings.Networks}}{{println $name}}{{end}}' mysql-twiniiz | grep -qx slipbook-database; then
 docker network connect slipbook-database mysql-twiniiz
fi
docker exec -i mysql-twiniiz sh -ec 'export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"; exec mysql -uroot' <<SQL
CREATE DATABASE IF NOT EXISTS slipbook CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'slipbook'@'%' IDENTIFIED BY '$DB_PASSWORD';
GRANT SELECT,INSERT,UPDATE,DELETE,CREATE ON slipbook.* TO 'slipbook'@'%';
SQL
docker exec -e MYSQL_PWD="$DB_PASSWORD" mysql-twiniiz mysql -h127.0.0.1 -uslipbook slipbook -e 'SELECT DATABASE()'
