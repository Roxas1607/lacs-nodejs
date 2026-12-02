@echo off
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"

echo.
echo === LACS Node.js ===
echo Demarrage sur http://localhost:3001/
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo ERREUR: Node.js introuvable. Installez-le ou ajoutez-le au PATH.
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo Installation des dependances...
  call npm install
)

start "" "http://localhost:3001/"
node server.js
pause
