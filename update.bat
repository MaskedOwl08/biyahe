@echo off
rem TMO Cuyo Admin Hub - update the app files from GitHub. Keeps your data (data folder) and config.json.
rem Double-click this file. The PC needs internet only for this step.
cd /d "%~dp0"
set "BRANCH=claude/jolly-tesla-l7pk8r"
set "ZIPURL=https://github.com/MaskedOwl08/biyahe/archive/refs/heads/%BRANCH%.zip"
set "TMP_DIR=%TEMP%\tmo-update"
echo.
echo  Downloading the latest version...
if exist "%TMP_DIR%" rmdir /s /q "%TMP_DIR%"
mkdir "%TMP_DIR%"
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { [Net.ServicePointManager]::SecurityProtocol='Tls12'; Invoke-WebRequest -UseBasicParsing '%ZIPURL%' -OutFile '%TMP_DIR%\app.zip'; Expand-Archive -Force '%TMP_DIR%\app.zip' '%TMP_DIR%\x'; exit 0 } catch { Write-Host $_; exit 1 }"
if errorlevel 1 (
  echo  Download failed. Check the internet connection and try again.
  pause
  exit /b 1
)
for /d %%d in ("%TMP_DIR%\x\*") do set "SRC=%%d"
echo  Copying new files ^(your data and config.json are kept^)...
robocopy "%SRC%" "%~dp0." /E /XD data .git /XF config.json update.bat >nul
if errorlevel 8 (
  echo  Copying failed.
  pause
  exit /b 1
)
echo  Restarting the server...
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":8080 " ^| findstr LISTENING') do taskkill /f /pid %%p >nul 2>&1
echo.
echo  Updated. The server restarts by itself in a few seconds.
echo  If it does not, double-click serve.bat.
rmdir /s /q "%TMP_DIR%" >nul 2>&1
pause
