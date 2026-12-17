#!/usr/bin/env bash
# ------------------------------------------------------------------
# KWSMUN 7.0 — macOS / Linux launcher
# Double-click on macOS (after chmod +x) or run ./start-mac-linux.sh
# ------------------------------------------------------------------
set -euo pipefail

cd "$(dirname "$0")"

echo ""
echo "KWSMUN 7.0 — starting local portal"
echo "----------------------------------"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install the LTS release from https://nodejs.org and run this again."
  exit 1
fi
if ! command -v npm >/dev/null 2>&1; then
  echo "npm is missing from this Node.js installation. Reinstall Node.js (LTS) and try again."
  exit 1
fi

node -e '
  if (Number(process.versions.node.split(".")[0]) < 22) {
    console.error(`Node.js ${process.versions.node} is too old. Install Node.js 22 or newer.`);
    process.exit(1);
  }
'

# 1. Data folders + .env
node scripts/setup.mjs

# 2. Dependencies
if [ ! -d node_modules ] || [ ! -f node_modules/.package-lock.json ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
  echo "• Installing dependencies (first run can take a few minutes)…"
  npm install
fi

# 3. Rebuild native modules when the project moves between operating systems
set +e
node scripts/setup.mjs --check-platform
PLATFORM_STATUS=$?
set -e
if [ "$PLATFORM_STATUS" -eq 2 ]; then
  echo "• New operating system detected — rebuilding SQLite and image modules…"
  npm rebuild better-sqlite3 sharp
fi

# 3b. Guarantee the native modules actually load
set +e
node -e 'require("better-sqlite3"); require("sharp")' >/dev/null 2>&1
NATIVE_STATUS=$?
set -e
if [ "$NATIVE_STATUS" -ne 0 ]; then
  echo "• Native modules could not load — rebuilding them…"
  npm rebuild better-sqlite3 sharp
  node -e 'require("better-sqlite3"); require("sharp")' || {
    echo "Native modules still cannot load. Delete node_modules and run this launcher again."
    exit 1
  }
fi

# 4. Build when missing or when source changed since the last build
NEEDS_BUILD=0
if [ ! -f .next/BUILD_ID ]; then
  NEEDS_BUILD=1
elif [ -n "$(find src -newer .next/BUILD_ID -print -quit 2>/dev/null)" ]; then
  NEEDS_BUILD=1
elif [ package.json -nt .next/BUILD_ID ] || [ next.config.ts -nt .next/BUILD_ID ]; then
  NEEDS_BUILD=1
fi
if [ "$NEEDS_BUILD" -eq 1 ]; then
  echo "• Building the production app…"
  npm run build
fi

LAN_IP="$(node scripts/lan-ip.mjs)"
LAN_IP="${LAN_IP:-localhost}"

echo ""
echo "Portal is starting. Keep this window open."
echo "  Secure (HTTPS), use this one:"
echo "    This laptop   : https://localhost:3443"
echo "    Campus Wi-Fi  : https://${LAN_IP}:3443"
echo "    Admin login   : https://${LAN_IP}:3443/login"
echo "  (Plain http://${LAN_IP}:3000 redirects to the HTTPS address.)"
echo ""
echo "If delegates cannot connect, allow incoming TCP 3000 and 3443 in the firewall"
echo "and keep this laptop awake and on the charger."
echo ""

exec node scripts/serve.mjs
