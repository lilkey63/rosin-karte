@echo off
chcp 65001 >nul
title Rosin-Karte
cd /d "%~dp0"
set "NODE=C:\Program Files\nodejs\node.exe"
if not exist "%NODE%" (
  echo Node.js wurde nicht gefunden: %NODE%
  pause
  exit /b 1
)
start "" /b cmd /c "ping -n 2 127.0.0.1 >nul & start "" http://localhost:8840"
"%NODE%" server.mjs
pause
