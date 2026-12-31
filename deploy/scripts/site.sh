#!/bin/sh
# Ubuntu/Debian with host Nginx and certbot's nginx plugin.
set -eu
cd "$(dirname "$0")/../.."
domain=slipbook.twiniiz.com
template=deploy/nginx/$domain.conf
conf=/etc/nginx/sites-available/$domain
link=/etc/nginx/sites-enabled/$domain
[ "$(id -u)" = 0 ] || { echo 'Use sudo sh deploy/scripts/site.sh'; exit 1; }
command -v certbot >/dev/null
command -v nginx >/dev/null
[ -d /etc/nginx/sites-enabled ] && [ -d /etc/nginx/sites-available ] || exit 1

# A redirect, a default virtual host or an error page is not an API health check.
probe() {
  response=$(curl --noproxy '*' -sS --max-time 4 -w ' HTTP=%{http_code}' "$@") || return 1
  [ "$response" = '{"ok":true} HTTP=200' ]
}
wait_for_route() {
  attempt=1
  while ! probe "$@"; do
    if [ "$attempt" -ge 10 ]; then
      echo "Route check failed after $attempt attempts. Inspect the following response:" >&2
      curl --noproxy '*' -siS --max-time 5 "$@" | head -c 600 >&2
      echo >&2
      return 1
    fi
    sleep 1
    attempt=$((attempt + 1))
  done
}
probe http://127.0.0.1:8087/api/health || { echo 'SlipBook app health check failed.' >&2; exit 1; }
nginx -t
config=$(nginx -T 2>/dev/null)
if [ -f "$conf" ] && [ ! -L "$conf" ] && [ -L "$link" ] && [ "$(readlink -f "$link")" = "$(readlink -f "$conf")" ]; then
  if ! cmp -s "$template" "$conf"; then
    if probe --resolve "$domain:443:127.0.0.1" "https://$domain/api/health" 2>/dev/null; then
      echo "HTTPS already active: https://$domain"
      exit 0
    fi
    echo "Existing site differs from template. Left unchanged. Inspect $conf before continuing." >&2
    exit 1
  fi
  echo 'Resuming existing SlipBook HTTP configuration.'
elif [ -e "$conf" ] || [ -L "$conf" ] || [ -e "$link" ] || [ -L "$link" ] || printf '%s\n' "$config" | grep -Fq "$domain"; then
  echo 'Unexpected existing site configuration. Inspect nginx -T first.' >&2
  exit 1
else
  install -m 644 "$template" "$conf"
  ln -s "$conf" "$link"
  if ! nginx -t; then
    unlink "$link"
    unlink "$conf"
    exit 1
  fi
fi
systemctl reload nginx
# Old workers can still answer requests just after reload.
echo 'Checking HTTP route before requesting a certificate...'
wait_for_route --resolve "$domain:80:127.0.0.1" "http://$domain/api/health"
certbot --nginx --cert-name "$domain" -d "$domain" --redirect
nginx -t
wait_for_route --resolve "$domain:443:127.0.0.1" "https://$domain/api/health"
wait_for_route "https://$domain/api/health"
printf '\nReady: https://%s\n' "$domain"
