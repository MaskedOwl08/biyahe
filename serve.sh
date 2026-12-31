#!/bin/sh
# TMO Cuyo Admin Hub - start the local server on this PC (Linux/Mac).
cd "$(dirname "$0")"
echo "Open http://localhost:8080/tmo-hub.html  (other devices: http://THIS-PC-IP:8080/tmo-hub.html)"
exec python3 -m http.server 8080 --bind 0.0.0.0
