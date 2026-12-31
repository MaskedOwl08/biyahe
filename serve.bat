@echo off
rem TMO Cuyo Admin Hub - start the office server on this PC (Windows). Double-click to run.
rem Needs Python 3 (python.org). Everything else is included. Keeps itself running; close the window to stop.
cd /d "%~dp0"
set "PY="
py -3 --version >nul 2>nul && set "PY=py -3"
if not defined PY python --version >nul 2>nul && set "PY=python"
if not defined PY (
  echo Python 3 was not found. Install it from python.org ^(tick "Add python.exe to PATH"^), then run this again.
  pause
  exit /b 1
)
:loop
%PY% server.py
echo.
echo  The server stopped. Restarting in 5 seconds...  ^(close this window to stop for good^)
ping -n 6 127.0.0.1 >nul
goto loop
