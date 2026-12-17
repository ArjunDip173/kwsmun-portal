@echo off
rem ------------------------------------------------------------------
rem KWSMUN 7.0 - Windows launcher
rem Double-click this file, or run it from Command Prompt.
rem ------------------------------------------------------------------
setlocal EnableExtensions

cd /d "%~dp0"

echo.
echo KWSMUN 7.0 - starting local portal
echo ----------------------------------

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS release from https://nodejs.org and run this again.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo npm is missing from this Node.js installation. Reinstall Node.js ^(LTS^) and try again.
  pause
  exit /b 1
)

node -e "const [a,b]=process.versions.node.split('.').map(Number); if(a<22){console.error('Node.js '+process.versions.node+' is too old. Install Node.js 22 or newer.');process.exit(1);}"
if errorlevel 1 (
  pause
  exit /b 1
)

rem 1. Data folders + .env
node scripts\setup.mjs
if errorlevel 1 (
  echo Setup failed. Check the message above.
  pause
  exit /b 1
)

rem 2. Dependencies
if not exist node_modules (
  echo Installing dependencies ^(first run can take a few minutes^)...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

rem 3. Rebuild native modules when the project moves between operating systems
node scripts\setup.mjs --check-platform
if errorlevel 2 (
  echo New operating system detected - rebuilding SQLite and image modules...
  call npm rebuild better-sqlite3
  call npm rebuild sharp
)

rem 3b. Guarantee the native modules actually load
node -e "require('better-sqlite3');require('sharp')" >nul 2>nul
if errorlevel 1 (
  echo Native modules could not load - rebuilding them...
  call npm rebuild better-sqlite3
  call npm rebuild sharp
  node -e "require('better-sqlite3');require('sharp')" >nul 2>nul
  if errorlevel 1 (
    echo Native modules still cannot load. Delete node_modules and run this launcher again.
    pause
    exit /b 1
  )
)

rem 4. Build when missing
if not exist ".next\BUILD_ID" (
  echo Building the production app...
  call npm run build
  if errorlevel 1 (
    echo Build failed.
    pause
    exit /b 1
  )
)

for /f "usebackq delims=" %%I in (`node scripts\lan-ip.mjs`) do set "LAN_IP=%%I"
if "%LAN_IP%"=="" set "LAN_IP=localhost"

echo.
echo Portal is starting. Keep this window open.
echo   Secure (HTTPS), use this one:
echo     This laptop   : https://localhost:3443
echo     Campus Wi-Fi  : https://%LAN_IP%:3443
echo     Admin login   : https://%LAN_IP%:3443/login
echo   (Plain http://%LAN_IP%:3000 redirects to the HTTPS address.)
echo.
echo If delegates cannot connect, allow incoming TCP 3000 and 3443 in Windows Defender
echo Firewall for Private networks, and keep this laptop awake and on charger.
echo.

call node scripts/serve.mjs

echo.
echo The server stopped. Press any key to close this window.
pause >nul
