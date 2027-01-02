@echo off
rem TMO Cuyo Admin Hub - one-time server setup. Right-click this file and choose "Run as administrator".
cd /d "%~dp0"
echo.
echo  === TMO Cuyo Admin Hub: server setup ===
echo.
net session >nul 2>&1
if errorlevel 1 (
  echo  Please close this window, right-click setup-server.bat and choose "Run as administrator".
  pause
  exit /b 1
)
set "PY="
py -3 --version >nul 2>nul && set "PY=py -3"
if not defined PY python --version >nul 2>nul && set "PY=python"
if not defined PY (
  echo  Python 3 was not found. Install it from python.org first ^(tick "Add python.exe to PATH"^).
  pause
  exit /b 1
)
echo  1/3  Allowing other office devices to open the hub ^(Windows Firewall, port 8080^)...
netsh advfirewall firewall delete rule name="TMO Hub 8080" >nul 2>&1
netsh advfirewall firewall add rule name="TMO Hub 8080" dir=in action=allow protocol=TCP localport=8080 profile=private,domain >nul
echo  2/3  Making the server start by itself every time this PC signs in...
schtasks /create /f /tn "TMO Hub Server" /sc onlogon /rl highest /tr "wscript.exe \"%~dp0serve-hidden.vbs\"" >nul
echo  3/3  Checking the first administrator account...
%PY% server.py users | findstr /r "." >nul
if errorlevel 1 (
  echo.
  %PY% server.py adduser admin admin
)
echo.
echo  Starting the server now...
schtasks /run /tn "TMO Hub Server" >nul
echo.
echo  Done. Open  http://localhost:8080/  on this PC.
echo  Other devices: use this PC's IPv4 address ^(run ipconfig^), for example http://192.168.1.8:8080/
echo.
echo  IMPORTANT: so it also comes back after a power cut, set this PC to sign in to Windows automatically
echo  ^(press Win+R, type  netplwiz  , untick "Users must enter a user name and password"^).
pause
