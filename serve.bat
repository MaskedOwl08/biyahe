@echo off
rem TMO Cuyo Admin Hub - start the local server on this PC (Windows).
rem Double-click this file. Needs Python 3 (python.org, tick "Add to PATH") OR Node.js.
cd /d "%~dp0"
echo.
echo  Starting TMO Cuyo Admin Hub...
echo  On this PC open:   http://localhost:8080/tmo-hub.html
echo  Other PCs/phones on the same network open:  http://THIS-PC-IP:8080/tmo-hub.html
echo  (find THIS-PC-IP by running  ipconfig  and reading "IPv4 Address")
echo  Keep this window open. Close it to stop the server.
echo.
where python >nul 2>nul && (python -m http.server 8080 --bind 0.0.0.0 & goto :eof)
where py >nul 2>nul && (py -m http.server 8080 --bind 0.0.0.0 & goto :eof)
where npx >nul 2>nul && (npx --yes http-server -p 8080 -c-1 & goto :eof)
echo Could not find Python or Node.js. Install Python 3 from python.org (tick "Add to PATH") and run this again.
pause
