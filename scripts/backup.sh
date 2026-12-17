#!/bin/sh
# Nightly copy of everything that cannot be rebuilt: database, passes, uploads.
# Usage: backup.sh /path/to/backup/folder      (run as the kwsmun user)
# The archive holds personal data. Keep the folder private and copy it to a
# second machine; a backup on the same disk does not survive a disk failure.
set -eu
umask 077

APP=$(cd "$(dirname "$0")/.." && pwd)
DEST=${1:?"usage: backup.sh <destination folder>"}
STAMP=$(date +%Y%m%d-%H%M%S)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

mkdir -p "$DEST" "$WORK/database"

# A consistent copy even while people are using the site.
cd "$APP"
node -e '
  const Database = require("better-sqlite3");
  const db = new Database("data/database/kwsmun7.sqlite", { readonly: true });
  db.backup(process.argv[1]).then(() => db.close()).catch((e) => { console.error(e); process.exit(1); });
' "$WORK/database/kwsmun7.sqlite"

for dir in passes resources seed; do
  [ -d "data/$dir" ] && cp -R "data/$dir" "$WORK/$dir"
done

COPYFILE_DISABLE=1 tar -czf "$DEST/kwsmun-$STAMP.tar.gz" -C "$WORK" .

# Keep the newest 14.
ls -1t "$DEST"/kwsmun-*.tar.gz | tail -n +15 | while read -r old; do rm -f "$old"; done
echo "Saved $DEST/kwsmun-$STAMP.tar.gz"
