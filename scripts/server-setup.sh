#!/bin/bash
# Installs or updates the portal on a fresh Ubuntu 22.04 / 24.04 server.
#
#   From a Git copy, first time or update:
#     sudo bash scripts/server-setup.sh <web address>
#   From packed files (what scripts/deploy.sh sends):
#     sudo bash server-setup.sh <web address> kwsmun-release.tar.gz [data backup .tar.gz]
#
# Without a data backup the portal starts empty. The database can be uploaded
# later in the portal: Admin -> Data & backups -> Import a database -> Replace.
#
# <web address> is the bare name, for example kwsmun7.duckdns.org. It must already
# point at this server, and ports 80 and 443 must be open.
# The data backup is the file made by scripts/backup.sh. It is only ever unpacked
# on a server that has no database yet, so running this again never replaces data.
set -euo pipefail

DOMAIN=${1:-}
RELEASE=${2:-}
DATA=${3:-}
APP=/opt/kwsmun
DB=$APP/data/database/kwsmun7.sqlite

say() { printf '\n==> %s\n' "$*"; }
die() { printf '\nSTOPPED: %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || die "Run this with sudo."
[[ "$DOMAIN" =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || die "Give the web address without https://, for example kwsmun7.duckdns.org"
SRC=$(cd "$(dirname "$0")/.." && pwd)
if [ -z "$RELEASE" ]; then
  [ -f "$SRC/package.json" ] && [ -f "$SRC/scripts/make-release.sh" ] \
    || die "Run this from the downloaded project folder, or give the release file second."
  [ "$SRC" != "$APP" ] || die "Keep the Git copy somewhere else, for example /root/kwsmun, not in $APP."
else
  [ -f "$RELEASE" ] || die "Release file not found: $RELEASE"
fi
[ -z "$DATA" ] || [ -f "$DATA" ] || die "Data file not found: $DATA"
if [ -f "$DB" ] && [ -n "$DATA" ]; then
  die "This server already has a database. Leave out the data file to update the app only."
fi

say "Checking that $DOMAIN points here"
MY_IP=$(curl -fsS -m 3 -H 'Metadata-Flavor: Google' \
  http://metadata.google.internal/computeMetadata/v1/instance/network-interfaces/0/access-configs/0/external-ip 2>/dev/null || true)
[ -n "$MY_IP" ] || MY_IP=$(curl -fsS -m 3 \
  http://169.254.169.254/metadata/v1/interfaces/public/0/ipv4/address 2>/dev/null || true)  # DigitalOcean
DNS_IP=$(getent ahostsv4 "$DOMAIN" | awk 'NR==1{print $1}' || true)
[ -n "$DNS_IP" ] || die "$DOMAIN does not resolve yet. Point it at ${MY_IP:-this server} and run this again."
if [ -n "$MY_IP" ] && [ "$MY_IP" != "$DNS_IP" ]; then
  die "$DOMAIN points at $DNS_IP, but this server is $MY_IP. Correct it and run this again."
fi
echo "$DOMAIN -> $DNS_IP"

say "Installing Node.js, Caddy and fonts"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -yq ca-certificates curl gnupg build-essential python3 fonts-liberation fonts-noto-core
install -d -m 755 /etc/apt/keyrings
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /etc/apt/keyrings/caddy.gpg
chmod 644 /etc/apt/keyrings/nodesource.gpg /etc/apt/keyrings/caddy.gpg
echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main" \
  > /etc/apt/sources.list.d/nodesource.list
echo "deb [signed-by=/etc/apt/keyrings/caddy.gpg] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main" \
  > /etc/apt/sources.list.d/caddy.list
apt-get update -q
apt-get install -yq nodejs caddy
[ -x /usr/bin/node ] || die "Node.js did not install to /usr/bin/node."
timedatectl set-timezone Asia/Kathmandu || true

# The build needs more memory than a 2 GB server has free.
if [ "$(awk '/^MemTotal/{print int($2/1024)}' /proc/meminfo)" -lt 3500 ] && [ -z "$(swapon --noheadings --show)" ]; then
  say "Adding 2 GB of swap for the build"
  [ -f /swapfile ] || fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

say "Unpacking the portal"
id kwsmun >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin kwsmun
install -d "$APP"
install -d -m 700 "$APP/data"
if [ -z "$RELEASE" ]; then
  RELEASE=$(mktemp --suffix=.tar.gz)
  trap 'rm -f "$RELEASE"' EXIT
  sh "$SRC/scripts/make-release.sh" "$RELEASE"
fi
tar -xzf "$RELEASE" -C "$APP" --no-same-owner
if [ ! -f "$DB" ] && [ -n "$DATA" ]; then
  tar -xzf "$DATA" -C "$APP/data" --no-same-owner
  [ -f "$DB" ] || die "The data file has no database in it."
fi

if [ ! -f "$APP/.env" ]; then
  say "Writing the settings file with fresh secrets"
  (
    umask 077
    sed -e "s|^SESSION_SECRET=.*|SESSION_SECRET=$(openssl rand -hex 48)|" \
        -e "s|^PORTAL_URL=.*|PORTAL_URL=https://$DOMAIN|" \
        -e "s|^MASTER_ADMIN_PASS=.*|MASTER_ADMIN_PASS=$(openssl rand -hex 16)|" \
        "$APP/For developers/server-config/env.production.example" > "$APP/.env"
  )
fi
chown -R kwsmun:kwsmun "$APP"
chmod 600 "$APP/.env"

say "Building the portal (a few minutes)"
cd "$APP"
as_app() { sudo -u kwsmun env HOME="$APP" NEXT_TELEMETRY_DISABLED=1 "$@"; }
as_app npm ci --no-audit --no-fund
as_app npm run build

EMPTY=""
if [ ! -f "$DB" ]; then
  EMPTY=yes
  say "No database yet: the portal will start empty"
else
say "Setting the Portal URL used in emails"
as_app node -e '
  const db = new (require("better-sqlite3"))("data/database/kwsmun7.sqlite");
  db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run("portal_url", process.argv[1]);
  console.log("People:", db.prepare("SELECT COUNT(*) n FROM delegates").get().n,
    "| committees:", db.prepare("SELECT COUNT(*) n FROM committees").get().n,
    "| database check:", db.pragma("integrity_check", { simple: true }));
  db.close();
' "https://$DOMAIN"
fi

say "Starting the portal and HTTPS"
cp "$APP/For developers/server-config/kwsmun.service" /etc/systemd/system/kwsmun.service
sed "s|^mun\.example\.edu\.np {|$DOMAIN {|" "$APP/For developers/server-config/Caddyfile" > /etc/caddy/Caddyfile
grep -q "^$DOMAIN {" /etc/caddy/Caddyfile || die "Could not write the web address into the Caddyfile."
systemctl daemon-reload
systemctl enable -q kwsmun caddy
systemctl restart kwsmun
systemctl restart caddy

say "Nightly backup at 01:30 into /var/backups/kwsmun"
install -d -o kwsmun -g kwsmun -m 700 /var/backups/kwsmun
echo "30 1 * * * kwsmun sh $APP/scripts/backup.sh /var/backups/kwsmun" > /etc/cron.d/kwsmun-backup
chmod 644 /etc/cron.d/kwsmun-backup

say "Checking https://$DOMAIN"
for _ in $(seq 1 40); do
  if curl -fsS -m 5 -o /dev/null "https://$DOMAIN/login" 2>/dev/null; then
    printf '\nREADY: https://%s\n' "$DOMAIN"
    if [ -n "$EMPTY" ]; then
      echo "The portal is empty. Sign in as: master"
      echo "To see its password:  sudo grep MASTER_ADMIN_PASS $APP/.env"
      echo "Then upload the database: Admin -> Data & backups -> Import a database -> Replace."
      echo "After that, the password from the uploaded database applies."
      exit 0
    fi
    echo "Next: sign in, open Settings, and type the mail app password again"
    echo "(it was locked to the old computer). Then send yourself a test email."
    exit 0
  fi
  sleep 3
done
journalctl -u kwsmun -n 20 --no-pager || true
journalctl -u caddy -n 20 --no-pager || true
die "Installed, but https://$DOMAIN does not answer yet. The lines above show why."
