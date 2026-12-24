#!/usr/bin/env bash
set -u
cd /app/backend
PORT=5001 node booking_service.js 2>&1 | sed 's/^/[booking] /' &
node payment_service.js 2>&1 | sed 's/^/[payment] /' &
sleep 3
cd /app
exec uvicorn gateway.main:app --host 0.0.0.0 --port "${PORT:-8000}" --workers 1 --timeout-graceful-shutdown 30
