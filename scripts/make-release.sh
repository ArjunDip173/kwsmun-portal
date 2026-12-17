#!/bin/sh
# Packs the source for the server: no personal data, secrets or local files.
# Usage: sh scripts/make-release.sh       -> kwsmun-release.tar.gz
set -eu
cd "$(dirname "$0")/.."
OUT=${1:-kwsmun-release.tar.gz}
COPYFILE_DISABLE=1 tar -czf "$OUT" \
  --exclude='.DS_Store' \
  src public scripts "For developers" \
  package.json package-lock.json next.config.ts next-env.d.ts \
  postcss.config.mjs tailwind.config.ts tsconfig.json \
  .env.example README.md
echo "Created $OUT"
