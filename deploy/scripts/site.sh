#!/bin/sh
# Ubuntu/Debian with host Nginx and certbot's nginx plugin.
set -eu
cd "$(dirname "$0")/../.."
domain=slipbook.twiniiz.com
conf=/etc/nginx/sites-available/$domain
link=/etc/nginx/sites-enabled/$domain
[ "$(id -u)" = 0 ] || { echo 'Use sudo sh deploy/scripts/site.sh'; exit 1; }
command -v certbot >/dev/null
command -v nginx >/dev/null
[ -d /etc/nginx/sites-enabled ] && [ -d /etc/nginx/sites-available ] || exit 1
curl -fsS http://127.0.0.1:8087/api/health
nginx -t
config=$(nginx -T 2>/dev/null)
if [ -e "$conf" ] || [ -L "$conf" ] || [ -e "$link" ] || [ -L "$link" ] || printf '%s\n' "$config" | grep -Fq "$domain"; then
  echo 'SlipBook site already configured or name in use. Inspect nginx -T first.' >&2
  exit 1
fi
install -m 644 "deploy/nginx/$domain.conf" "$conf"
ln -s "$conf" "$link"
if ! nginx -t; then
  unlink "$link"
  unlink "$conf"
  exit 1
fi
systemctl reload nginx
curl -fsS -H "Host: $domain" http://127.0.0.1/api/health
certbot --nginx --cert-name "$domain" -d "$domain" --redirect
nginx -t
curl -fsS "https://$domain/api/health"
printf '\nReady: https://%s\n' "$domain"
