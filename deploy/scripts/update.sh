#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
[ "$(git branch --show-current)" = main ] || { echo 'Switch to main first.' >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo 'Review uncommitted changes before updating.' >&2; exit 1; }
[ -s deploy/.env ] || { echo 'Missing deploy/.env. Do not regenerate existing credentials.' >&2; exit 1; }
# Restrict the backup directory and lock, not the source files created by Git.
lock=backups/.update-lock
(umask 077; mkdir -p backups && mkdir "$lock") || { echo 'Update in progress. Check backups/.update-lock.' >&2; exit 1; }
trap 'rmdir "$lock"' EXIT
trap 'exit 1' HUP INT TERM
sh deploy/scripts/backup.sh
(umask 022; git pull --ff-only origin main)
sh deploy/scripts/compose.sh config -q
sh deploy/scripts/compose.sh build app
sh deploy/scripts/compose.sh up -d --no-build --no-deps --wait app
curl -fsS http://127.0.0.1:8087/api/health
printf '\nSlipBook updated to %s. Check https://slipbook.twiniiz.com\n' "$(git rev-parse --short HEAD)"
