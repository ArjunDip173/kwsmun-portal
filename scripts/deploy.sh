#!/bin/bash
# Packs the portal on this laptop, uploads it to the rented server and installs it.
#
#   First time, with the conference data : bash scripts/deploy.sh <ip> <web address> --with-data
#   Later, app changes only              : bash scripts/deploy.sh <ip> <web address>
#
# The server keeps its own database: --with-data is refused once one exists there.
# After the first run, edit people and settings only on the server.
# SSH_KEY and SSH_USER can be set to use another key or login name.
set -euo pipefail
cd "$(dirname "$0")/.."

IP=${1:-}
DOMAIN=${2:-}
MODE=${3:-}
USER_NAME=${SSH_USER:-root}
KEY=${SSH_KEY:-$HOME/.ssh/id_ed25519}

die() { printf '\nSTOPPED: %s\n' "$*" >&2; exit 1; }
[[ "$IP" =~ ^[0-9]+(\.[0-9]+){3}$ ]] || die "Give the server's IP address first, for example 123.45.67.89"
[[ "$DOMAIN" =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || die "Give the web address second, without https://"
[ -z "$MODE" ] || [ "$MODE" = "--with-data" ] || die "The third word can only be --with-data"
[ -f "$KEY" ] || die "SSH key not found: $KEY"

SSH=(-i "$KEY" -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15 -o ServerAliveInterval=20)
SUDO=""
[ "$USER_NAME" = root ] || SUDO="sudo"

echo "==> Connecting to $IP"
ssh "${SSH[@]}" "$USER_NAME@$IP" 'umask 077; mkdir -p kwsmun-upload; . /etc/os-release; echo "$PRETTY_NAME, $(nproc) CPU, $(awk "/^MemTotal/{print int(\$2/1024)}" /proc/meminfo) MB memory"'

PACK=$(mktemp -d)
trap 'rm -f "$PACK"/kwsmun-release.tar.gz "$PACK"/kwsmun-2*.tar.gz; rmdir "$PACK" 2>/dev/null || true' EXIT

echo "==> Packing"
sh scripts/make-release.sh "$PACK/kwsmun-release.tar.gz"
DATA_NAME=""
if [ "$MODE" = "--with-data" ]; then
  sh scripts/backup.sh "$PACK"
  DATA_NAME=$(basename "$(ls "$PACK"/kwsmun-2*.tar.gz)")
fi

echo "==> Uploading"
scp "${SSH[@]}" "$PACK"/*.tar.gz scripts/server-setup.sh "$USER_NAME@$IP:kwsmun-upload/"

echo "==> Installing (several minutes the first time)"
# The data copy is removed from the upload folder whether or not the install works.
ssh "${SSH[@]}" "$USER_NAME@$IP" \
  "cd kwsmun-upload && status=0; $SUDO bash server-setup.sh '$DOMAIN' kwsmun-release.tar.gz $DATA_NAME || status=\$?; ${DATA_NAME:+rm -f '$DATA_NAME';} exit \$status"
