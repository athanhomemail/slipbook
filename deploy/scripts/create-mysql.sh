#!/bin/sh
# Only for a VPS without an existing mysql-twiniiz.
set -eu
cd "$(dirname "$0")/../.."
umask 077
if docker container inspect mysql-twiniiz >/dev/null 2>&1 || docker volume inspect slipbook-mysql-data >/dev/null 2>&1; then
  echo 'Existing MySQL container or storage detected. Inspect before proceeding.' >&2
  exit 1
fi
if [ ! -f deploy/.mysql.env ]; then
  secret=$(openssl rand -hex 32)
  (set -C; printf 'MYSQL_ROOT_PASSWORD=%s\n' "$secret" > deploy/.mysql.env)
fi
docker network inspect slipbook-database >/dev/null 2>&1 || docker network create slipbook-database
docker run -d --name mysql-twiniiz --restart unless-stopped \
  --network slipbook-database --env-file deploy/.mysql.env \
  -v slipbook-mysql-data:/var/lib/mysql \
  --log-opt max-size=10m --log-opt max-file=3 mysql:8.4
for attempt in $(seq 1 90); do
  if docker exec mysql-twiniiz sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -h127.0.0.1 -uroot -e "SELECT 1"' >/dev/null 2>&1; then exit 0; fi
  sleep 2
done
echo 'MySQL not ready. Check docker logs mysql-twiniiz. Do not recreate the volume.' >&2
exit 1
