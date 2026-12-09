#!/bin/bash
cd /app/backend
PORT=5001 node booking_service.js &
node payment_service.js &
sleep 2
cd /app
exec uvicorn gateway.main:app --host 0.0.0.0 --port $PORT