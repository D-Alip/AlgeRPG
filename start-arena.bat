@echo off
title AlgeRPG Arena
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo The arena needs Node.js, a free program: https://nodejs.org
  echo Install it, then open this file again.
  pause
  exit /b
)
node tools\arena-server.js --open
pause
