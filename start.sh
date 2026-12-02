#!/bin/bash
cd /app/backend
node booking_service.js &
node payment_service.js &
cd /app
uvicorn gateway.main:app --host 0.0.0.0 --port $PORT
