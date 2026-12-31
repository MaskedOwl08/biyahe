#!/bin/sh
# TMO Cuyo Admin Hub - start the office server (Linux/Mac).
cd "$(dirname "$0")"
exec python3 server.py
